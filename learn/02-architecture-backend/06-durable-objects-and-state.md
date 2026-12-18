# 06 · Durable Objects and state

> **Time:** ~2–3 h · **Before this:** [04 · Architecture overview](04-architecture-overview.md), [05 · API routes with Hono](05-api-routes-with-hono.md) · **You'll be able to:** explain the actor model and why one character's requests can't race each other; describe how a character's database creates and migrates itself; read `do-db.ts` as an example of the adapter pattern; schedule work with alarms, safely; inspect a real character database from Python, read-only.

## Why this matters

"Where does state live, and who is allowed to change it at the same time?" is the hardest question in backend and ML systems alike. It shows up as race conditions, stale caches, double-sent emails and agents that forget what they were doing. Durable Objects are Cloudflare's answer: **one single-threaded object per key, with its own storage**. The idea, the *actor model*, also powers Ray actors, Microsoft Orleans, Akka and most "stateful agent" frameworks. Once you understand it here, you'll recognise it everywhere.

## Concepts

### The actor model in one picture

```
  requests for character A          requests for character B
  --> [ mailbox ] --> +-----------------+   --> [ mailbox ] --> +-----------------+
                      | CharacterDO "A" |                       | CharacterDO "B" |
                      | one at a time   |                       | one at a time   |
                      | own SQLite      |                       | own SQLite      |
                      | one alarm clock |                       | one alarm clock |
                      +-----------------+                       +-----------------+
```

An **actor** owns private state, handles one message at a time and talks to the world only through messages. Nobody else can touch its state, so you don't need locks. A **Durable Object** is an actor that:

- has a **global id**. `env.CHAR.idFromName("<character uuid>")` always gives the same object, and Cloudflare guarantees **at most one live instance** of it worldwide;
- is **created on demand** on first use and **evicted** from memory after it has been idle a while. Its storage stays; in-memory fields are lost;
- has **durable storage**. In this app that's a private SQLite database (`ctx.storage.sql`) plus **one alarm** (`setAlarm`) that wakes it later.

Python analogy: imagine one Python process per user, each owning `user_<id>.sqlite` and an APScheduler job, with a router that sends each user's requests to their own process, started on demand and stopped when idle. You'd never build that yourself; here it's one class.

### Single-threaded, plus input and output gates

JavaScript is single-threaded, but `await` lets *another* request run while you wait. Durable Objects add two protections:

```
request 1:  read balance ---(storage op: INPUT GATE closed)---> write balance+30 --> reply
request 2:                     (held at the gate) ...................................> runs
reply 1 is held by the OUTPUT GATE until the write is safely stored
```

- **Input gate:** while the object is doing storage work, no new event is delivered, so read-modify-write sequences don't interleave. SQLite calls here are *synchronous* (`sql.exec` returns at once), so a whole game action runs with no other request in between.
- **Output gate:** responses and outgoing `fetch`es wait until pending writes are durable. A client never sees "saved!" for data that could still be lost.
- **The catch:** awaiting a *network* call (`fetch` to a push service or an LLM) opens the gate, and other requests can run in the meantime. Code that does I/O mid-operation must still defend itself (see the alarm tour below).

### State: in memory vs durable

| Kept in | Survives eviction/redeploy? | Examples in `CharacterDO` |
|---|---|---|
| Object fields | No (lost when the object sleeps) | `this.writes` (rate-limit timestamps), `this.known` (a cache) |
| `ctx.storage.sql` (SQLite) | Yes | every game table, `_schema`, `_meta` |
| The alarm | Yes | the next phone reminder |

Rule of thumb: fields are a *cache*. Anything you can't afford to lose goes to storage.

### Two different "migrations"

- `"migrations": [{ "tag": "v1-characters", "new_sqlite_classes": ["CharacterDO"] }]` in `wrangler.jsonc` is a **Cloudflare class migration**: it tells the platform this class exists and uses SQLite storage.
- The `SCHEMA` array in `character.ts` holds **your SQL schema migrations**, applied by your own code inside each object. [Lesson 09](../03-databases/09-migrations-backups-data-safety.md) covers schema evolution in depth.

## Tour: where this lives in AP Life Quest

1. **Getting an object: `stub()` and `internal()` in [worker/index.ts](../../worker/index.ts).** `env.CHAR.get(env.CHAR.idFromName(id))` returns a *stub*, a client for that one object. The Worker talks to it with plain HTTP-style `fetch`:
   - game requests are proxied as `/api/...`;
   - account-level operations go to `https://character/__internal/<op>` (`init`, `summary`, `export-config`, `destroy`). The host `character` is a dummy, because a stub's `fetch` never touches the internet.

   Objects have **no public URL**: the only way in is through a Worker holding the `CHAR` binding, and the proxy only ever builds `/api/...` paths. Newer code can call methods on a stub directly (JavaScript RPC). This app uses `fetch` because it lets `gameApp` stay an ordinary Hono app.

2. **Birth and self-migration: the `constructor` and `migrate()` in [worker/character.ts](../../worker/character.ts).**
   ```ts
   void ctx.blockConcurrencyWhile(async () => {
     this.migrate();
     this.known = { char: this.meta("char_id"), origin: this.meta("origin") };
   });
   ```
   `blockConcurrencyWhile` holds every incoming request until the schema is ready. `migrate()` keeps a one-row table `_schema (version)` and applies each entry of `SCHEMA` that's newer, **each step in its own `transactionSync`** together with the version bump. A step either fully applies or not at all.

   `SCHEMA` lists `migrations/0001_init.sql` (the v1 single-player schema, reused) and then `worker/schema/0002_media.sql` to `0007_grace_clock.sql`. The comment says *"Only ever append."* Editing an old step would never re-run on objects that already passed it.

   The design choice is **lazy, per-tenant migration**: after a deploy, each character upgrades itself the next time it wakes. There's no "migrate 10,000 tenants" job. The trade-off is that a bad migration surfaces character by character, and there's no easy down-migration, hence the repo's *additive-only* rule.

3. **`splitSql()` in [worker/do-db.ts](../../worker/do-db.ts).** It turns a `.sql` file into separate statements: strip `--` comments, split on `;`. Its own comment admits the limit: *"our SQL has no ';' inside strings"*. A `;` or `--` inside a string literal, or a `CREATE TRIGGER ... BEGIN ...; END`, would break it. That's a fine trade-off for SQL you write yourself, and a bad one for SQL from anywhere else.

4. **The request path: `fetch()` in `character.ts`.** In order:
   - `/__internal/...` goes to `internal(op)`;
   - writes pass a **sliding-window rate limit** (`WRITES_PER_MINUTE = 120`, kept in `this.writes`, so it resets when the object sleeps, which is fine for a "gentle" limit) and a **storage budget** (`databaseSize` against `BUDGET`, answering 507 when full, except for requests that free space);
   - `remember(req)` saves the character id and site origin into `_meta` (needed later by alarms, which have no request);
   - then `gameApp.fetch(req, env, exec)`.

   The second argument is the `env` the game routes see as `c.env`, built here rather than by Cloudflare:
   ```ts
   gameApp.fetch(req, { DB: this.db.asD1(), VAPID: this.vapid(), CHAR_ID: this.known.char }, exec)
   ```
   - `DB` is this object's own SQLite, dressed up as D1;
   - `VAPID` holds the push signing keys, or `null` when they aren't set;
   - `CHAR_ID` lets a notification open the right character.

   Because the object chooses these "bindings", the same game code is automatically scoped to one character. That's the hook [lesson 16](../06-agentic-engineering/16-capstone-llm-pet-reply.md) uses for its LLM route.

5. **The adapter: [worker/do-db.ts](../../worker/do-db.ts).** The game engine was written against D1's API (`prepare().bind().all() / first() / run()`, `batch()`) back when the app had a single database. `DoDb` re-implements that small surface over the object's synchronous SQL: `execSync()` runs the statement and shapes a D1-like result, `batch()` becomes `transactionSync` (truly atomic), and `asD1()` casts it so TypeScript is happy. This is the **adapter (ports and adapters) pattern**: keep the core logic, swap the storage underneath. Gaps are honest and visible. `last_row_id` is always `0`, so the code uses `RETURNING id` instead.

6. **Alarms: `schedulePush()` and `alarm()` in `character.ts`, with `nextReminderAt()` and `deliver()` in [worker/push.ts](../../worker/push.ts).**
   - After every write, `schedulePush()` asks `nextReminderAt(ctx)` for the earliest due reminder (morning brief, evening check or a note reminder) and calls `ctx.storage.setAlarm(...)`, or `deleteAlarm()` if there's nothing to send. **One alarm per object**, so the app always stores just "the next one" and recomputes it after each wake-up.
   - When it fires, `alarm()` loads the game context, finds `dueReminders`, sends them with `deliver()` and reschedules.
   - Alarms are **at-least-once** (retried if the handler throws), and `deliver()` awaits network calls, which opens the input gate. So it **claims each reminder first**:
     ```ts
     const claim = await stmt(ctx.db, "INSERT OR IGNORE INTO push_sent (kind, ref) VALUES (?, ?)", r.kind, r.ref).run();
     if (!claim.meta.changes || !r.title) continue;
     ```
     That's an idempotency key: a retried or overlapping alarm finds the row already there and skips. The same trick guards quest completion in `completeQuest`.

7. **Forwarding only the headers the game needs (the proxy in `worker/index.ts`).** The Worker copies an allow-list (`content-type`, `x-width`, `x-height`, `if-none-match`, `range`), then sets `x-aplq-owner` and `x-aplq-char` itself. The object trusts those two headers *because* a client can never get them through. [Lesson 07](07-auth-and-security.md) covers this as a trust boundary.

## Lab: look inside a character's database, read-only (~40 min)

**Goal:** find the SQLite files behind the scratch database's Durable Objects and use Python to see the tables, the schema version and the `_meta` flags, without changing anything. ([Lesson 08](../03-databases/08-sqlite-and-data-modelling.md) analyses the game data itself; this lab is about the internals.)

1. **Have scratch data.** If `.wrangler/e2e-state` is missing or has no characters, start the scratch server (see the [lesson 04 lab](04-architecture-overview.md)), claim the owner, create a character and tick a quest. Then **stop the server** (Ctrl+C), so no process holds the files and SQLite has written everything back into the main file. Never point anything at `.wrangler/state`: that's the owner's real local data.
2. **Inspect the layout** from the repo root:
   ```powershell
   Get-ChildItem -Recurse .wrangler/e2e-state/v3 -Filter *.sqlite | Select-Object Length, FullName
   ```
   You'll find `d1/miniflare-D1DatabaseObject/<hash>.sqlite` (the account database) and `do/ap-life-quest-CharacterDO/<hash>.sqlite`, one per character, plus `metadata.sqlite` files. This is **Miniflare's local emulation layout**. In production there is no file you can open; you go through the object's own code (this app's backup export).
3. **Write `inspect_do.py` in a folder outside the repo** (e.g. `New-Item -ItemType Directory -Force $HOME\aplq-labs`), and run it from the repo root with `python $HOME\aplq-labs\inspect_do.py` (or `py`). It should:
   - open every file with `sqlite3.connect(Path(p).resolve().as_uri() + "?mode=ro", uri=True)`;
   - read the live characters (`id`, `name`) from the D1 file's `characters` table;
   - for each character file, print its table count, `SELECT version FROM _schema`, the keys in `_meta`, and the value in `__miniflare_do_name` (a Miniflare-only table holding the name passed to `idFromName`, i.e. the character id), matched to the D1 name.
4. Compare the schema version with `SCHEMA.length` in `worker/character.ts`.
5. Prove read-only really is read-only: on one connection, try `db.execute("CREATE TABLE x (y)")`.
6. Answer from your output:
   - (a) Some characters have `_meta` keys `char_id` and `origin`, others none. Why?
   - (b) Why does a *character* database contain `sessions` and `login_attempts` tables?
   - (c) What is a character file with no tables at all?

**You're done when** your script lists every character file with its id, name, schema version and `_meta` keys, step 5 raised an error, and you can answer (a) to (c).

<details><summary>Solution</summary>

```python
"""Read-only tour of the scratch database's character files (lesson 06)."""
import sqlite3
import sys
from contextlib import closing
from pathlib import Path

STATE = Path(sys.argv[1] if len(sys.argv) > 1 else ".wrangler/e2e-state") / "v3"
DO_DIR = STATE / "do" / "ap-life-quest-CharacterDO"
D1_DIR = STATE / "d1" / "miniflare-D1DatabaseObject"


def open_ro(path: Path) -> sqlite3.Connection:
    # mode=ro: SQLite refuses every write, so nothing can be damaged by accident
    return sqlite3.connect(path.resolve().as_uri() + "?mode=ro", uri=True)


d1_file = next(p for p in D1_DIR.glob("*.sqlite") if p.name != "metadata.sqlite")
with closing(open_ro(d1_file)) as d1:
    names = dict(d1.execute("SELECT id, name FROM characters WHERE deleted_at IS NULL"))
print(f"D1 knows {len(names)} live character(s)")

for f in sorted(DO_DIR.glob("*.sqlite")):
    if f.name == "metadata.sqlite":
        continue
    with closing(open_ro(f)) as db:
        tables = [r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type = 'table'")]
        if not tables:
            print(f"{f.name[:12]}...  empty (a deleted character)")
            continue
        char_id = db.execute("SELECT name FROM __miniflare_do_name").fetchone()[0]
        version = db.execute("SELECT version FROM _schema").fetchone()[0]
        meta = [k for (k,) in db.execute("SELECT key FROM _meta ORDER BY key")]
    print(f"{f.name[:12]}...  {char_id}  {names.get(char_id, '(not in D1)')!r}  "
          f"schema v{version}  {len(tables)} tables  _meta={meta}  {f.stat().st_size // 1024} KB")
```

Example output (your ids and names will differ):

```
D1 knows 2 live character(s)
3f1c0a9b2d4e...  0b6e4c1a-...-9d2f  'Mochi Fan'  schema v7  37 tables  _meta=['char_id', 'origin']  296 KB
a82d77e01c5b...  5d0f2e7c-...-11ab  'Test Hero'  schema v7  37 tables  _meta=['char_id', 'origin', 'owner_templates']  780 KB
```

- `_schema.version` is 7, the same as `SCHEMA.length`: every step has been applied. (The ~37 tables include Miniflare's helper table.)
- Step 5 raises `sqlite3.OperationalError: attempt to write a readonly database`.
- **(a)** `remember()` writes `char_id`/`origin` only when a *proxied game request* arrives. A character that was created (`__internal/init`) but never opened has none yet. `owner_templates` is set only when the owner creates a character.
- **(b)** Step 1 of `SCHEMA` reuses `migrations/0001_init.sql`, the v1 single-player schema, which included its own sessions and login-attempt tables. In a character database they're unused leftovers. Evolving systems collect warts like this, and the additive-only rule means they stay.
- **(c)** A deleted character: `__internal/destroy` calls `deleteAlarm()` then `deleteAll()`, which wipes the storage and leaves an empty file in local dev.
- **Windows tip:** the classic console can't print some Unicode characters (`UnicodeEncodeError: 'charmap'`). Keep prints ASCII, or run `$env:PYTHONIOENCODING="utf-8"` first.
</details>

**Clean up:** nothing to restore, since you changed no repo files. Keep the script in `$HOME\aplq-labs` for lesson 08, or delete it.

## Transfer it: beyond this app

- **Actors in Python/ML:**
  - A `@ray.remote` class is an actor: one instance, its methods run one at a time, state stays in the object. Ray uses this for parameter servers, model replicas and simulators.
  - Microsoft Orleans "virtual actors" (activated on demand, never explicitly created) are the closest match to Durable Objects.
- **Per-session state for LLM agents:**
  - An agent conversation is a natural actor: one thread id, ordered messages, its own memory and a timer for follow-ups.
  - Cloudflare's Agents SDK is built on Durable Objects. In Python, LangGraph-style checkpointers keyed by a thread id solve the same problem with an external database.
- **Per-tenant isolation:**
  - Database-per-tenant (as here) gives the strongest blast-radius control and easy per-customer export/delete, which matters for PDPA/GDPR.
  - The cost is that cross-tenant analytics needs a pipeline that fans in, like a warehouse fed by exports.
- **Single writer per key** is how Kafka partitions, sharded databases and feature-store online writers avoid locks: route every update for a key to one owner.
- **At-least-once scheduling everywhere:** Celery, Cloud Tasks, SQS and Airflow retries all may run your job twice. The `push_sent` claim is the pattern: write an idempotency key first, do the side effect second.
- **Lazy migration** (upgrade a record or tenant when it's next touched) is common in document stores and ML feature schemas. Pair it with additive-only changes and version fields.

## Check your understanding

1. Two phones tick the same daily quest at the same instant. What stops double AP?
2. `this.writes` is reset if the object is evicted. Why is that acceptable here, and what would you use if it weren't?
3. Why does `alarm()` need the `INSERT OR IGNORE INTO push_sent` claim when quest actions don't (much) need extra protection?
4. What would happen if someone edited `worker/schema/0003_notes.sql` after it had shipped?
5. Why does the Worker, not the client, set `x-aplq-owner`?

<details><summary>Answers</summary>

1. Both requests go to the *same* object (same id), which handles them one at a time. The second also hits the one-row claim in `completeQuest` (`INSERT ... WHERE NOT EXISTS ... RETURNING`) and gets 409 "Already done". That's belt and braces.
2. It's a gentle fairness limit, not security. A reset just allows a few extra writes. For a hard limit you'd store counts in SQLite (durable) or use a platform rate limiter.
3. `deliver()` awaits network calls to push services, which opens the input gate, and alarms are retried at-least-once. Without the claim, a retry or overlap could send the same reminder twice. Quest actions do only synchronous SQLite work, so nothing interleaves.
4. Characters already past version 3 would never see the change (their `_schema.version` is higher), while new characters would. Two populations, two schemas. Append a new step instead.
5. It grants the owner's larger storage budget. A client-supplied value can't be trusted, so the proxy builds the header set from an allow-list and sets this one itself.
</details>

## Go deeper

- [Durable Objects overview](https://developers.cloudflare.com/durable-objects/): the official starting point.
- [Rules of Durable Objects](https://developers.cloudflare.com/durable-objects/best-practices/rules-of-durable-objects/): input/output gates, `blockConcurrencyWhile`, design rules.
- [SQLite storage API](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/): `sql.exec`, `transactionSync`, `databaseSize`, point-in-time recovery.
- [Alarms](https://developers.cloudflare.com/durable-objects/api/alarms/): one alarm per object, at-least-once with retries.
- [Lifecycle of a Durable Object](https://developers.cloudflare.com/durable-objects/concepts/durable-object-lifecycle/): creation, hibernation and eviction.
- [Durable Objects: Easy, Fast, Correct, Choose Three](https://blog.cloudflare.com/durable-objects-easy-fast-correct-choose-three/): the original explanation of input/output gates.
- [Ray actors](https://docs.ray.io/en/latest/core/actors/index.html) and [Orleans overview](https://learn.microsoft.com/en-us/dotnet/orleans/overview): the same model in ML and .NET land.
- [SQLite URI filenames](https://www.sqlite.org/uri.html) and [Python sqlite3](https://docs.python.org/3/library/sqlite3.html): `mode=ro` and friends.

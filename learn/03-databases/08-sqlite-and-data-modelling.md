# 08 · SQLite and data modelling

> **Time:** ~3 h · **Before this:** [00 · Setup](../01-foundations/00-setup-and-orientation.md),
> [06 · Durable Objects and state](../02-architecture-backend/06-durable-objects-and-state.md) ·
> **You'll be able to:** read both of the app's schemas and say why each table looks the way it does;
> explain SQLite's quirks (type affinity, rowid reuse, dates as text) and when to pick PostgreSQL instead;
> query the app's databases from Python and pandas, including a running balance with a window function.

## Why this matters

You already write SQL against tables someone else designed. This lesson is about the other side: **designing**
tables that an application writes to thousands of times, where a modelling slip becomes a bug users can see.
AP Life Quest had exactly such a bug (a new quest inherited an old quest's history), and its fix is a small,
transferable lesson in how databases hand out ids. You'll also meet the pattern behind every finance system
and most good data pipelines: an append-mostly **ledger** as the source of truth, with balances derived from it.

## Concepts

### SQLite in one paragraph, and how it differs from PostgreSQL

SQLite is a **library**, not a server: the whole database is one file, opened in-process (Python's `sqlite3`
module is SQLite). PostgreSQL is a **server** you connect to over the network, with users, roles and many
concurrent writers.

| | SQLite | PostgreSQL |
|---|---|---|
| Runs as | a file + library inside your process | a separate server process |
| Types | **type affinity**: a column *prefers* a type but will store others | strict types; a wrong type is an error |
| Concurrency | many readers, **one writer at a time** | many concurrent writers (MVCC) |
| Booleans, dates | none built in: use `INTEGER` 0/1 and `TEXT` dates | `boolean`, `date`, `timestamptz` |
| Missing pieces | no `ALTER COLUMN`, no stored procedures, no user accounts | rich DDL, extensions (pgvector, PostGIS), roles |
| Pick it when | one app owns the data, embedded or per-user/per-tenant DBs, edge, tests, analytics files | many services or people write the same data; you need strong types, roles, extensions |

SQLite is not a toy: it's the most deployed database in the world, and the official
[“Appropriate uses”](https://www.sqlite.org/whentouse.html) page is the best guide to choosing it.

**Type affinity** in one experiment (you'll run this in the lab):

```
CREATE TABLE t (n INTEGER, s TEXT);
INSERT INTO t VALUES ('42', 42), ('abc', 3.5);
SELECT n, typeof(n), s, typeof(s) FROM t;
-- 42 | integer | '42' | text      ← converted to the column's preferred type
-- 'abc' | text | '3.5' | text     ← 'abc' can't be a number, so it's stored as text. No error!
```

`STRICT` tables (SQLite 3.37+) make SQLite reject wrong types like PostgreSQL does. This app doesn't use them;
instead it validates every value in code before it reaches SQL (`clean()` in `worker/crud.ts`).

### Ids: `INTEGER PRIMARY KEY` is the rowid, and rowids get reused

In SQLite, a column declared `INTEGER PRIMARY KEY` *is* the table's hidden **rowid**. A new row gets
`max(rowid) + 1`. So if you delete the row with the **highest** id, the next insert gets **that same id
again**. Adding `AUTOINCREMENT` changes the rule to "larger than any id ever used", at a small cost (the
`sqlite_sequence` table). PostgreSQL's `SERIAL`/`IDENTITY` sequences never reuse ids.

```
quests: 1 a · 2 b · 3 c        DELETE id 3        INSERT 'new'  →  3 'new'     (INTEGER PRIMARY KEY)
                                                  INSERT 'new'  →  4 'new'     (… AUTOINCREMENT)
```

Why care? Because **other tables point at ids**. If `quest_log` still has rows with `quest_id = 3`, the new
quest 3 silently inherits them.

### Dates as `YYYY-MM-DD` text, and JSON as text

SQLite has no date type. ISO-8601 strings (`'2026-12-09'`) **sort and compare correctly as text**, so
`date >= '2026-12-01'` works and can use an index. `'9/12/2026' < '10/12/2026'` is false, which is why
the format matters. Watch out: `date('now')` and `datetime('now')` are **UTC**.

JSON lives in `TEXT` columns, and SQLite's [JSON functions](https://www.sqlite.org/json1.html)
(`json_extract`, `json_each`, `json_group_array`) can read and build it inside SQL. It's ideal for small,
flexible, mostly-read-whole values (a voucher's rule, a list of picture ids). It's a poor fit for anything you
filter, join or aggregate on often: that belongs in real columns.

### Indexes

An index is a sorted copy of some columns that lets SQLite *search* instead of *scan*. A composite index on
`(quest_id, date)` serves `WHERE quest_id = ? AND date = ?` and `WHERE quest_id = ?`, but not
`WHERE date = ?` alone (left-most prefix rule, same as PostgreSQL). `EXPLAIN QUERY PLAN` tells you which one
you got: `SEARCH … USING INDEX` good, `SCAN table` means every row was read.

### A ledger as the source of truth

Instead of storing "balance = 605" and updating it, store every change as a row and **derive** the balance:

```
ledger                                   balance = SUM(ap) WHERE voided = 0
id │ date       │ kind    │ ap  │ voided        running balance = SUM(ap) OVER (ORDER BY id)
 1 │ 2026-12-15 │ earn    │ +28 │ 0
 2 │ 2026-12-15 │ spend   │ -50 │ 0
 3 │ 2026-12-16 │ earn    │  +5 │ 1   ← undone: flagged, not deleted
```

That's the core idea of event sourcing and of double-entry accounting: history is never lost, any past
balance can be recomputed, and audits are a `SELECT`.

## Tour: where this lives in AP Life Quest

1. **Two kinds of database.** The account database is **D1** (Cloudflare's managed SQLite service, reached
   from the Worker through the `DB` binding in [wrangler.jsonc](../../wrangler.jsonc)). Each **character** is
   a Durable Object with its **own** embedded SQLite file ([worker/character.ts](../../worker/character.ts),
   see [lesson 06](../02-architecture-backend/06-durable-objects-and-state.md)). Same SQL dialect,
   different operations: D1 is a separate service with its own migrations table, Time Travel backups and a
   50-queries-per-request cap on the free plan; Durable Object SQL is synchronous and sits next to the code.
   [worker/do-db.ts](../../worker/do-db.ts) (`DoDb`) wraps Durable Object SQL in a D1-shaped API so the
   game engine is written once.

2. **The account schema:** [migrations/0002_accounts.sql](../../migrations/0002_accounts.sql) and
   [0003_highway.sql](../../migrations/0003_highway.sql). [0001_init.sql](../../migrations/0001_init.sql)
   is the v1 single-player game, kept in D1 only so the owner's one-time v1 import still works.

   ```
   users(id, username UNIQUE, password_hash, totp_secret, role, max_characters, …)
     ├─< sessions(token_hash PK, user_id, expires_at, …)     devices(token_hash PK, user_id)
     ├─< characters(id TEXT PK  = the Durable Object's name, user_id, name, template, deleted_at)
     └─< highway(id, user_id, name, url, icon BLOB, sort, …)
   invites(code_hash PK, code_hint, expires_at, used_by, revoked)   login_attempts(ip, username, ts, ok)
   ```

   Note `characters.deleted_at`: a **soft delete** in the registry, while the character's own database is
   wiped for real (`destroy` → `deleteAll()` in `character.ts`).

3. **The character schema** is `migrations/0001_init.sql` **plus** `worker/schema/0002`–`0007`: the same
   0001 file is reused as every character's base. The main tables, derived from those files:

   ```
   settings(key PK, value JSON-text)   player(id = 1 CHECK, hp, streak, fainted, …)   seasons(id, …, summary JSON)
   quests(id, type, title, ap, xp, days '1111111', due_date, priority, repeat_rule JSON, repeat_of, images JSON, active)
     ├─< quest_log(id, quest_id, date, qty, ledger_id, season_id)      ← negative quest_id = a retired quest
     └─< promises(date, quest_id)  PK(date, quest_id)
   ledger(id, ts, date, kind, ap, xp, hp, source, ref_id, description, crit, voided, season_id)
   metrics(key PK, name, unit, mode, direction, target, quick_log) ─< metric_values(PK(metric_key, date), value)
   shop_items ─< purchases(item_id, voucher_id, total, ledger_id) ─< item_uses(purchase_id)
   shop_items ─< obligations(date, metric_key, item_id, status)         ← the Calorie Court
   vouchers(discount, scope, scope_values JSON, limit_type, rule JSON)
   achievements(key UNIQUE, rule JSON) ─< achievement_unlocks(PK(achievement_id, season_id))
   goals ─< milestones · sprints ─< sprint_tasks · events · day_closures(date PK) · rest_days(date PK)
   notebooks ─< notes(doc JSON, labels JSON, journal_date, rev, …) · note_labels · media(data BLOB)
   snapshots ─< snapshot_chunks(data JSON) · push_devices · push_sent(PK(kind, ref)) · _schema · _meta
   ```

   No table declares `FOREIGN KEY` constraints: relationships are enforced in code (each entity's `onDelete`
   cleanup in `ENTITIES`, [worker/crud.ts](../../worker/crud.ts)). Simpler migrations and imports, at the
   price of discipline: every delete path must remember its children.

4. **Settings as key/value with JSON values.** `settings(key, value)` stores `player_name` as `'"Alex"'`
   and `current_season` as `'1'`: everything goes through `JSON.stringify` (`settingStmt` in
   [worker/game.ts](../../worker/game.ts)) and back through `parseSettings`, which falls back to defaults so
   "a bad value (e.g. from an imported backup)" can't brick the app. Adding a setting needs no migration.
   The trade-off: no types or constraints in the database, so validation lives in code.

5. **The id-reuse bug and its fix.** Search for `RETIRE_QUEST` in [worker/crud.ts](../../worker/crud.ts):

   ```ts
   /**
    * A quest deleted forever keeps its history (log, stats, exports) under a negative id. Ids get
    * reused by SQLite, so otherwise a new quest could take the id and inherit old completions.
    */
   export const RETIRE_QUEST = [
     "UPDATE quest_log SET quest_id = -quest_id WHERE quest_id = ?",
     "UPDATE promises SET quest_id = -quest_id WHERE quest_id = ?",
     "UPDATE ledger SET ref_id = -ref_id WHERE source = 'quest' AND ref_id = ?",
   ];
   ```

   It runs in the same atomic batch as the `DELETE` (`deleteRow`, and `delete-archived` in
   [worker/game/api.ts](../../worker/game/api.ts)). Existing databases were cleaned once by
   [worker/schema/0006_lockin.sql](../../worker/schema/0006_lockin.sql), which negates orphaned references
   (`WHERE quest_id > 0 AND quest_id NOT IN (SELECT id FROM quests)`). Why not switch to `AUTOINCREMENT`?
   SQLite can't add it with `ALTER TABLE`; it would mean rebuilding the table, which the additive-only rule
   ([lesson 09](09-migrations-backups-data-safety.md)) forbids. The history stays countable (stats and
   exports still see it) but can never collide with a positive id.

6. **Dates.** [shared/dates.ts](../../shared/dates.ts) opens with "All game dates are plain "YYYY-MM-DD"
   strings in the player's timezone". The "game day" (`gameDate`) starts at `day_start_hour` (4 am by
   default), not midnight. `createRow` in `crud.ts` sets a quest's `created_at` to `ctx.today` because the
   column default `date('now')` would be the **UTC** date. `clean()` rejects any date that doesn't match
   `^\d{4}-\d{2}-\d{2}$`.

7. **JSON columns, validated.** `vouchers.rule` holds rules like `{"t":"month_earned","min":600}` (README
   §12). The whitelist marks it `["json", { nullable: true }]`, and `clean()` parses it, caps its size and
   runs `ruleProblem()` from [shared/rules.ts](../../shared/rules.ts) before saving. Rules are read whole
   and evaluated in TypeScript, never filtered in SQL: a good fit for JSON.

8. **The ledger.** `CREATE TABLE ledger` in `0001_init.sql` carries the comment *"Every AP / XP / HP change
   is a row here. Balance = SUM(ap) for the season."* The engine's `TOTALS_SQL` in `game.ts` is exactly
   that, filtered by `voided = 0`. Undo (`voidLedger`) sets `voided = 1` rather than deleting, so the
   audit trail survives. Two time columns: `date` (the game day the entry counts for, which can be a past
   day) and `ts` (when it was written). That's **event time vs processing time**, the same distinction
   streaming pipelines make. It's "append-mostly", not pure event sourcing: `player` keeps the live HP and
   streak as a snapshot for speed.

9. **Idempotent writes.** `completeQuest` in `game.ts` claims a completion in **one** statement:
   `INSERT INTO quest_log … SELECT … WHERE NOT EXISTS (…) RETURNING id`, so a double tap on two devices
   can't pay twice. `day_closures(date PRIMARY KEY)` is "inserted first in each day's batch, so a day can
   never be scored twice". Uniqueness constraints as idempotency keys: remember this one.

10. **Indexes for a quota.** The end of `0001_init.sql` is headed *"indexes (keep D1 "rows read" low on the
    free tier)"*. On a metered database, a scan isn't just slow, it's billed.
    [0003_notes.sql](../../worker/schema/0003_notes.sql) adds a **partial** index,
    `ON notes (journal_date) WHERE journal_date IS NOT NULL`: only journal entries are indexed.

## Lab: query the app's data like a data scientist (~60 min)

**Goal:** see SQLite's quirks for yourself, then query both databases on the **scratch** copy: the account
database through wrangler, a character's database read-only from Python and pandas.

Only the scratch database (`.wrangler/e2e-state`) is used. Never point these scripts at `.wrangler/state`.

**Part A: SQLite quirks in memory (10 min).** In PowerShell, run `py` and paste:

```python
import sqlite3
m = sqlite3.connect(":memory:")
m.execute("CREATE TABLE t (n INTEGER, s TEXT)")
m.execute("INSERT INTO t VALUES ('42', 42), ('abc', 3.5)")
print(m.execute("SELECT n, typeof(n), s, typeof(s) FROM t").fetchall())
for ddl in ("id INTEGER PRIMARY KEY", "id INTEGER PRIMARY KEY AUTOINCREMENT"):
    m.execute("DROP TABLE IF EXISTS q"); m.execute(f"CREATE TABLE q ({ddl}, title TEXT)")
    m.executemany("INSERT INTO q (title) VALUES (?)", [("a",), ("b",), ("c",)])
    m.execute("DELETE FROM q WHERE id = 3"); m.execute("INSERT INTO q (title) VALUES ('new')")
    print(ddl, "->", m.execute("SELECT * FROM q").fetchall())
print(m.execute("SELECT date('now'), '2026-12-09' < '2026-12-10', '9/12/2026' < '10/12/2026'").fetchall())
```

Predict each line before you press Enter.

**Part B: the account database (D1, 10 min).** The scratch database needs to exist. If
`.wrangler/e2e-state` is missing, create it: `npx wrangler d1 migrations apply ap-life-quest-db --local --persist-to .wrangler/e2e-state`.
Then, from the repo folder:

```powershell
npx wrangler d1 execute ap-life-quest-db --local --persist-to .wrangler/e2e-state --command "SELECT name, applied_at FROM d1_migrations"
npx wrangler d1 execute ap-life-quest-db --local --persist-to .wrangler/e2e-state --command "SELECT u.username, COUNT(c.id) AS live_characters FROM users u LEFT JOIN characters c ON c.user_id = u.id AND c.deleted_at IS NULL GROUP BY u.id"
```

`--local` means "the file on this PC", never the live database. Add `--json` for machine-readable output.

**Part C: a character's database from pandas (40 min).**

1. Your scratch data needs a character with some history. If you ran the e2e suite
   ([lesson 13](../05-devops/13-testing-strategy.md)), you have several. If not: start the dev server on the
   scratch database (terminal 1: `$env:APLQ_STATE=".wrangler/e2e-state"; npm run dev`), open
   http://localhost:5173, claim the owner with your **local setup password** (the one you chose with
   `npm run set-password -- --local`; `.dev.vars` stores only its hash), create a character and tick a few
   quests. Stop the server afterwards (Ctrl+C).
2. Make a lab folder **outside** the repo with pandas in a virtual environment:

   ```powershell
   py -m venv $HOME\aplq-lab\.venv
   & $HOME\aplq-lab\.venv\Scripts\python.exe -m pip install pandas
   ```

3. Find the files. Locally, Miniflare stores D1 under `.wrangler/e2e-state/v3/d1/miniflare-D1DatabaseObject/`
   and each character under `.wrangler/e2e-state/v3/do/ap-life-quest-CharacterDO/`, as `<hash>.sqlite`
   (ignore `metadata.sqlite`). Miniflare also writes a table `__miniflare_do_name` into each character
   file holding the Durable Object's name, which is the `characters.id` from D1. That table is a local-dev
   detail; production doesn't expose files at all.
4. Write `$HOME\aplq-lab\explore.py` that:
   - opens files **read-only** with `sqlite3.connect(f"file:{path}?mode=ro", uri=True)`;
   - lists live characters from D1 with `pd.read_sql_query`;
   - finds the file of one character and reads its `_schema` version;
   - builds the **current season's ledger with a running balance** using `SUM(...) OVER (ORDER BY id)`,
     counting voided rows as 0;
   - checks the last balance equals the app's own formula (`SUM(ap) … WHERE voided = 0 AND season_id = ?`)
     and recomputes it in pandas with `.cumsum()`;
   - summarises quest completions per active quest (count, distinct days, first and last date);
   - lists completions of retired quests (`quest_id < 0`).
5. Run it from the repo folder: `& $HOME\aplq-lab\.venv\Scripts\python.exe $HOME\aplq-lab\explore.py`.
6. Bonus: run `EXPLAIN QUERY PLAN SELECT 1 FROM quest_log WHERE quest_id = 5 AND date = '2026-12-17'` and
   the same with only `WHERE qty > 1`. Which uses an index?

**You're done when** the script prints a ledger tail whose final balance matches the app's formula (both
asserts pass), and you can explain why the ledger is ordered by `id` and not by `ts`.

<details><summary>Solution</summary>

```python
"""AP Life Quest lab: look inside the scratch databases, read-only."""
import sqlite3, sys
from contextlib import closing
from pathlib import Path
import pandas as pd

sys.stdout.reconfigure(encoding="utf-8")       # quest titles contain emoji
STATE = Path(".wrangler/e2e-state/v3")        # run from the repo folder
WANT = sys.argv[1] if len(sys.argv) > 1 else None  # optional character name

def ro(path: Path) -> sqlite3.Connection:
    return sqlite3.connect(f"file:{path.resolve().as_posix()}?mode=ro", uri=True)

def sqlite_files(folder: str) -> list[Path]:
    return [p for p in (STATE / folder).glob("*.sqlite") if p.name != "metadata.sqlite"]

(d1_file,) = sqlite_files("d1/miniflare-D1DatabaseObject")
with closing(ro(d1_file)) as acct:   # sqlite3's own "with" commits; it doesn't close
    chars = pd.read_sql_query("SELECT id, user_id, name, template FROM characters "
                              "WHERE deleted_at IS NULL ORDER BY created_at", acct)
print(chars.to_string(index=False), "\n")

def character_file(char_id: str) -> Path:
    for p in sqlite_files("do/ap-life-quest-CharacterDO"):
        with closing(ro(p)) as con:
            try:
                (name,) = con.execute("SELECT name FROM __miniflare_do_name").fetchone()
            except (sqlite3.Error, TypeError):
                continue                      # an emptied file (a deleted character)
        if name == char_id:
            return p
    raise LookupError(char_id)

row = chars[chars["name"] == WANT].iloc[0] if WANT else chars.iloc[0]
SEASON = "(SELECT CAST(value AS INTEGER) FROM settings WHERE key = 'current_season')"
LEDGER = f"""
SELECT id, date, kind, source, ap, voided,
       SUM(CASE WHEN voided = 0 THEN ap ELSE 0 END)
         OVER (ORDER BY id ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS balance
FROM ledger WHERE season_id = {SEASON} ORDER BY id"""
QUESTS = """
SELECT q.id, q.emoji || ' ' || q.title AS quest, q.type,
       COUNT(l.id) AS completions, COUNT(DISTINCT l.date) AS days,
       MIN(l.date) AS first_done, MAX(l.date) AS last_done
FROM quests q LEFT JOIN quest_log l ON l.quest_id = q.id
WHERE q.active = 1 GROUP BY q.id ORDER BY completions DESC, q.sort"""

with closing(ro(character_file(row["id"]))) as db:
    print("character:", row["name"], "| schema version:", db.execute("SELECT version FROM _schema").fetchone()[0])
    ledger = pd.read_sql_query(LEDGER, db)
    quests = pd.read_sql_query(QUESTS, db)
    retired = pd.read_sql_query("SELECT quest_id, COUNT(*) AS n FROM quest_log WHERE quest_id < 0 GROUP BY quest_id", db)
    app_total = db.execute(f"SELECT COALESCE(SUM(ap),0) FROM ledger WHERE voided = 0 AND season_id = {SEASON}").fetchone()[0]

print(ledger.tail(10).to_string(index=False))
ledger["balance_pd"] = ledger["ap"].where(ledger["voided"] == 0, 0).cumsum()
assert (ledger["balance"] == ledger["balance_pd"]).all()
final = int(ledger["balance"].iloc[-1]) if len(ledger) else 0
assert final == app_total, (final, app_total)
print("final balance", final, "== app formula", app_total)
print(quests.head(10).to_string(index=False))
print(retired.to_string(index=False) if len(retired) else "no retired quests")
```

Why `ORDER BY id`: `ts` has one-second resolution (ties), and `date` is the game day, which can be in the
past ("log any day"). `id` is the insertion order: ledger rows are voided, never deleted, so the highest id
is never freed for reuse. In the e2e data you may even see a retired `-24` next to a live quest `24`: the
id-reuse fix doing its job. The bonus: the first query is a `SEARCH … USING COVERING INDEX
idx_quest_log_quest`, the second a `SCAN quest_log`.
</details>

**Clean up:** nothing in the repo changed. Keep `$HOME\aplq-lab` for lesson 09, or delete it.

## Transfer it: beyond this app

- **OLTP vs OLAP.** These tables are **OLTP**: many small writes, row at a time, normalised. Analytics wants
  **OLAP**: columnar, scan-heavy (DuckDB on your laptop, BigQuery/Snowflake/Redshift in the cloud). The usual
  path is "copy from OLTP into a warehouse, model there" (ELT). DuckDB can even attach a SQLite file directly.
- **Modelling for analytics.** The ledger is already a **fact table** (one row per event, with a date and a
  measure); quests, shop items and metrics are **dimensions**. Star schemas, dbt models and feature tables
  start from exactly this shape. A running balance is a window function in every warehouse dialect.
- **Ids and idempotency everywhere.** Pipelines rerun. Use natural keys or `UNIQUE` constraints (like
  `day_closures.date`) so reprocessing a day can't double-count, and never let a recycled surrogate key join
  to stale history. PostgreSQL's `INSERT … ON CONFLICT DO NOTHING` is the server-side twin of the
  `WHERE NOT EXISTS` claim here.
- **Event time vs processing time.** `ledger.date` vs `ledger.ts` is the same split as Kafka/Spark/Flink
  event time vs ingestion time, and as **point-in-time correct** joins in feature stores (no leakage from the
  future into training data).
- **JSON vs columns.** PostgreSQL's `jsonb` (with GIN indexes) is far stronger than JSON-in-TEXT, but the rule
  is the same: semi-structured for rarely-queried, evolving payloads (LLM tool-call arguments, model configs);
  real columns for anything you filter or aggregate.
- **Embeddings.** When an AI feature needs vector search, PostgreSQL + **pgvector** keeps vectors next to the
  relational data (one backup, one transaction). SQLite has extensions for this too, but at team scale the
  Postgres route is the common default.

## Check your understanding

1. A user deletes their newest quest forever and creates another. Without `RETIRE_QUEST`, what would they see,
   and why?
   <details><summary>Answer</summary>The new quest gets the same id (max rowid + 1 after the max was deleted), so it would
   show the old quest's completions in its log and streaks. Retiring flips the old references to negative ids.</details>
2. Why is `'2026-12-09' < '2026-12-10'` safe but storing dates as `DD/MM/YYYY` text is not?
   <details><summary>Answer</summary>ISO-8601 puts the most significant part first, so text order equals date order (and
   indexes work). `DD/MM` sorts by day first.</details>
3. Give one reason to keep `vouchers.rule` as JSON and one situation where you'd move it into columns.
   <details><summary>Answer</summary>JSON: rules are nested (`all` of several), evolve without migrations and are read whole.
   Columns: if you needed to query "all vouchers with a `min` over 500" often, or enforce constraints in the DB.</details>
4. What does `voided = 1` buy you compared with `DELETE FROM ledger`?
   <details><summary>Answer</summary>An audit trail and recomputable history: the entry still exists, balances just exclude
   it, and exports still show it. Deleting would lose the fact that it happened.</details>
5. When would you move this app's account data from D1 to PostgreSQL?
   <details><summary>Answer</summary>When several services or people need to write it concurrently, you need roles/row-level
   security, extensions (pgvector), or sizes past D1's per-database limit. Not for a private invite-only app.</details>

## Go deeper

- [SQLite: Datatypes in SQLite](https://www.sqlite.org/datatype3.html): type affinity, from the source.
- [SQLite: AUTOINCREMENT](https://www.sqlite.org/autoinc.html): exactly when rowids are reused.
- [SQLite: Appropriate uses](https://www.sqlite.org/whentouse.html): when SQLite is the right tool.
- [SQLite: Window functions](https://www.sqlite.org/windowfunctions.html): `OVER`, frames, running totals.
- [SQLite: JSON functions](https://www.sqlite.org/json1.html): `json_extract`, `json_each`, `json_group_array`.
- [SQLite: EXPLAIN QUERY PLAN](https://www.sqlite.org/eqp.html) and [partial indexes](https://www.sqlite.org/partialindex.html).
- [Cloudflare D1 docs](https://developers.cloudflare.com/d1/) and [D1 limits](https://developers.cloudflare.com/d1/platform/limits/).
- [PostgreSQL: Data types](https://www.postgresql.org/docs/current/datatype.html): what you get with a strict server database.
- [pandas `read_sql_query`](https://pandas.pydata.org/docs/reference/api/pandas.read_sql_query.html): SQL straight into DataFrames.
- [Martin Fowler: Event Sourcing](https://martinfowler.com/eaaDev/EventSourcing.html): the ledger idea, generalised.

Next: [09 · Migrations, backups and data safety](09-migrations-backups-data-safety.md).

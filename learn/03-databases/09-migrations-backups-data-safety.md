# 09 · Migrations, backups and data safety

> **Time:** ~2–3 h · **Before this:** [08 · SQLite and data modelling](08-sqlite-and-data-modelling.md),
> [03 · Git and GitHub](../01-foundations/03-git-and-github.md) ·
> **You'll be able to:** write an additive migration and explain why "additive only" keeps rollbacks safe;
> compare the app's two migration systems; describe every backup layer the app has, with its RPO and RTO;
> say what a safe import does before it trusts a file.

## Why this matters

Code is easy to undo: redeploy the old version. **Data is not.** The moment a schema change or a bad import
touches real rows, "undo" depends on decisions made earlier: how migrations are written, what's backed up,
and whether restores were ever tried. These habits carry straight over to warehouses, feature stores and
model registries, where the "users" are dashboards and models that silently break when a column disappears.

## Concepts

### Migrations

A **migration** is a small, numbered script that moves a schema from version N to N+1. A tool records which
ones have run, so each runs **exactly once, in order**, on every copy of the database (your laptop, the
scratch DB, production). If you've used **Alembic**, this is the same idea: `migrations/0003_highway.sql` ≈
an Alembic revision, and D1's `d1_migrations` table ≈ `alembic_version`. Two differences: these are plain SQL
files (no Python, no autogenerate), and there are **no down-migrations**. Going back is done differently, below.

### Additive only, and why it protects rollbacks

The deploy order is **migrate the database, then ship the code** ([lesson 14](../05-devops/14-build-deploy-operate.md)).
So for a while, and again after any rollback, **old code runs against the new schema**. Cloudflare's own
rollback docs warn: *"Resources connected to your Worker will not be changed during a rollback."*

```
                    schema v8            schema v9 (+ column energy)
code v3.0   ──────  works                works: it never mentions energy        ← additive: rollback safe
code v3.1   ──────  (never runs here)    works
                    schema v9' (column notes RENAMED to memo)
code v3.0   ──────  BREAKS: SELECT notes … → "no such column"                   ← rename: rollback unsafe
```

Rules that follow: add tables; add columns that are nullable or have a `DEFAULT`; never drop, rename or
change the meaning of a column. To really rename, use **expand/contract**: (1) add the new column, (2) ship
code that writes both and reads the new one, (3) backfill, (4) much later, once no old code can come back,
stop using the old column. In a one-person app, step 4 is usually "never": an unused column costs nothing.

### Backups: logical vs point-in-time, RPO and RTO

- **Logical backup:** the data written out as SQL or JSON (`wrangler d1 export`, the app's backup file).
  Portable and inspectable; you choose when to take one.
- **Point-in-time recovery (PITR):** the platform keeps a log of changes so you can rewind to any minute
  in a window (D1 Time Travel; Durable Objects have a PITR API too).
- **RPO (recovery point objective):** how much recent data you can afford to lose. "Weekly backups" means
  an RPO of up to a week.
- **RTO (recovery time objective):** how long getting back to working takes.
- A backup you've never restored is a hope, not a backup. And a backup stored **inside** the thing it backs
  up protects against mistakes, not against losing that thing.

## Tour: where this lives in AP Life Quest

1. **System 1, the account database (D1).** SQL files in [migrations/](../../migrations/), applied by
   wrangler: `npm run db:migrate:local` locally, and as a step of `npm run deploy` remotely
   ([package.json](../../package.json)). Wrangler records each file **by name** in `d1_migrations`; you saw
   that table in lesson 08's lab. The first lines of [0001_init.sql](../../migrations/0001_init.sql) state
   the rule: *"only ADD things (tables/columns with defaults) so an older app version can still run against
   a newer database (safe code rollback)."*

2. **System 2, every character's database (self-migrating).** Each Durable Object upgrades **itself** the
   first time it wakes up after a deploy. In [worker/character.ts](../../worker/character.ts):

   ```ts
   /** Character database schema, applied in order. Only ever append. */
   const SCHEMA = [schema1, schema2, schema3, schema4, schema5, schema6, schema7, schema8];
   …
   private migrate() {
     const sql = this.ctx.storage.sql;
     sql.exec("CREATE TABLE IF NOT EXISTS _schema (version INTEGER NOT NULL)");
     …
     let v = row ? Number(row.version) : 0;
     while (v < SCHEMA.length) {
       const stmts = splitSql(SCHEMA[v]);
       const next = v + 1;
       this.ctx.storage.transactionSync(() => {
         for (const s of stmts) sql.exec(s);
         sql.exec("UPDATE _schema SET version = ?", next);
       });
   ```

   Design choices: the files are bundled into the code (`?raw` imports; types in
   [worker/env.d.ts](../../worker/env.d.ts)), so code and schema can't drift; each file runs in **one
   transaction** together with the version bump, so a failure leaves the character on the old version, not
   half-migrated; it runs inside `blockConcurrencyWhile` in the constructor, so no request sees a
   half-upgraded database. Trade-offs: the version is **a single counter**, not a list of names (unlike
   D1), so a file must never be inserted in the middle or edited after release; and characters nobody opens
   stay on old versions until they're opened (a "lazy" migration, fine here, painful for analytics on all
   tenants at once).

3. **A naive SQL splitter.** `splitSql` in [worker/do-db.ts](../../worker/do-db.ts) strips `--` comments and
   splits on `;`. Its comment admits the limit: *"our SQL has no ';' inside strings"*. A migration with
   `'a;b'` or `'--'` inside a string literal would break. Small tools have sharp edges: know them.

4. **The guard rule.** Migrations run **before** a new character is seeded, and the app treats a non-empty
   `settings` table as "this character exists" (`seeded()` in `character.ts`; `init` answers *409 Character
   already exists*). So a migration that inserts starter content must only do it for characters that already
   exist. From [worker/schema/0003_notes.sql](../../worker/schema/0003_notes.sql):

   ```sql
   INSERT INTO notebooks (name, emoji, color, kind, sort)
     SELECT 'Notes', '📒', 'lemon', 'notes', 1 WHERE EXISTS (SELECT 1 FROM settings);
   ```

   On a brand-new character the `WHERE EXISTS` is false, nothing is inserted, and the template seeds it
   later. Note the extra `AND NOT EXISTS (…)` on the other inserts: idempotency, so rerunning can't duplicate.

5. **Data migrations, applied twice on purpose.** [0007_grace_clock.sql](../../worker/schema/0007_grace_clock.sql)
   converts a setting's meaning ("grace hours" became a clock hour) and leaves a marker (`grace_clock`) so it
   runs once. The *same* SQL lives in `GRACE_TO_CLOCK` in [worker/seeding.ts](../../worker/seeding.ts) and is
   re-run after every import and save-point load, because an **old backup file carries old-format data**.
   General lesson: migrate data at every entrance, not only at deploy time.

6. **Save points, built inside SQLite.** [worker/backup.ts](../../worker/backup.ts) (`createSnapshot`) turns
   each table into JSON with `json_group_array(json_object(...))`, in chunks (500 rows, 10 for notes, to stay
   under the 2 MB value limit), and writes everything plus a retention clean-up (`KEEP`: 8 weekly, 5 pre-reset,
   5 pre-restore) in one atomic batch. Each chunk records the **columns at save time**, and
   `restoreSnapshot` only restores columns that still exist: a save point taken on schema v5 loads fine on v8.
   Loading one first makes a *"Before loading a save point"* save point, so a restore can itself be undone.

7. **Backup files and validated imports.** "Download backup" (`exportJson`) writes the same JSON as a file.
   `importAll` treats that file as **untrusted input**: it checks the `app` tag and that `settings` and
   `player` exist, caps the size (`MAX_IMPORT_ROWS`), ignores unknown tables and columns, cleans values with
   `sanitise()` (links must be `http(s)`, picture lists must be small arrays of ids, strings are capped),
   lets a `null` in a `NOT NULL` column fall back to its default, batches rows at 90 parameters per statement
   (D1 allows 100), and runs everything as **one atomic batch**. Pictures (`media`) aren't in the file.

8. **The account database's backups.** [scripts/backup.mjs](../../scripts/backup.mjs) (`npm run backup`)
   runs `wrangler d1 export` into `backups/` (git-ignored: it holds password hashes and personal data). For
   the last 7 days, **D1 Time Travel** restores to any minute (README §10). Under it all, Cloudflare stores
   D1 and Durable Object data durably; Durable Object SQLite also has a PITR API (30 days) that the app
   doesn't use yet.

9. **The app's recovery picture, in plain words:**

   | What goes wrong | Layer | RPO (data you might lose) | RTO |
   |---|---|---|---|
   | "I voided the wrong thing" | ↩ Void / ± Adjust in the Log | none | seconds |
   | A reset or import went badly | automatic save point taken just before | none | a minute (Settings → Save points → Load) |
   | Silent data damage noticed late | weekly auto save point | up to 7 days | a minute |
   | A character's database lost or corrupted | downloaded backup file (manual) | since your last download | minutes |
   | Account database damaged | D1 Time Travel / `npm run backup` dump | minutes / since the dump | minutes |
   | Bad code deploy | `npm run rollback` (code only, data untouched) | none | about a minute |

## Lab: an additive migration, and a rollback that survives it (~45 min)

**Goal:** add a nullable column to every character, watch a character migrate itself, then "roll back" the
code and see the old code still run on the new schema.

Never run experimental migrations against `.wrangler/state` (your own local data): a character's version
counter only moves forward, and there are no down-migrations. Everything below uses the scratch database.

1. Practice branch: `git switch main`, then `git switch -c learn/migration`.
2. Create `worker/schema/0009_quest_energy.sql`:
   - a comment line saying what it's for (practice only: how draining a quest feels, 1–5, NULL = not rated);
   - one statement adding a nullable `INTEGER` column `energy` to `quests`.
3. In `worker/character.ts`, import it next to the others (as `schema9`, with `?raw`) and **append** it to
   `SCHEMA`. Run `npm run typecheck`.
4. Fresh scratch database (no dev server running): delete the folder `.wrangler/e2e-state`, then
   `npx wrangler d1 migrations apply ap-life-quest-db --local --persist-to .wrangler/e2e-state`.
5. Terminal 1: `$env:APLQ_STATE=".wrangler/e2e-state"; npm run dev`. Open http://localhost:5173, claim the
   owner with your local setup password, create a character (any template) and open it.
6. Terminal 2 (repo folder): save this as `$HOME\aplq-lab\check_schema.py` and run it with `py`:

   ```python
   import sqlite3
   from contextlib import closing
   from pathlib import Path

   DO = Path(".wrangler/e2e-state/v3/do/ap-life-quest-CharacterDO")
   for p in sorted(DO.glob("*.sqlite")):
       if p.name == "metadata.sqlite":
           continue
       with closing(sqlite3.connect(f"file:{p.resolve().as_posix()}?mode=ro", uri=True)) as db:
           try:
               (version,) = db.execute("SELECT version FROM _schema").fetchone()
               (name,) = db.execute("SELECT name FROM __miniflare_do_name").fetchone()
           except (sqlite3.Error, TypeError):
               continue  # an emptied file (a deleted character)
           cols = [row[1] for row in db.execute("PRAGMA table_info(quests)")]
           print(f"{name[:8]}  schema v{version}  energy column: {'energy' in cols}")
   ```

7. **The rollback test.** Stop the server (Ctrl+C). Commit on the practice branch
   (`git add -A; git commit -m "practice: quest energy column"`), then `git switch main`: the code no longer
   knows about `energy`. Start the server again with the **same** scratch database (step 5's command) and
   open the character. Run the check script again.

**You're done when** step 6 prints `schema v9  energy column: True`, and after step 7 the app still works on
`main` while the script still says `v9 … True`.

<details><summary>Solution</summary>

`worker/schema/0009_quest_energy.sql`:

```sql
-- Character schema v9 (practice only): how draining a quest feels, 1-5. NULL = not rated yet.
ALTER TABLE quests ADD COLUMN energy INTEGER;
```

In `worker/character.ts`:

```ts
import schema8 from "./schema/0008_world.sql?raw";
import schema9 from "./schema/0009_quest_energy.sql?raw";
…
const SCHEMA = [schema1, schema2, schema3, schema4, schema5, schema6, schema7, schema8, schema9];
```

What happened: the new character's Durable Object started at version 0 and ran all nine files in order
(the `WHERE EXISTS` inserts in 0003 did nothing, because settings was still empty), then the template seeded
it. Existing rows got `energy = NULL`; the app's `SELECT *` queries just carry an extra field that nobody
reads.

Step 7 is the point of the rule: `main`'s `SCHEMA` has 8 entries and the database says 9, so
`while (v < SCHEMA.length)` runs nothing, and the old code works because it never names `energy`. Had the
migration renamed or dropped a column the old code uses, the character would now fail to load.

The hidden hazard: this scratch database is now "ahead" of `main`. If `main` later gets a *different*
`0009_*.sql`, this database would skip it, because a single counter can't tell two different "version 9"s
apart. D1's name-based tracking would notice; that's the trade-off of the simpler design, and why
experiments never touch real data.

Making the column editable would be the next step (README §12): add `energy` to `ENTITIES.quests` in
`worker/crud.ts` (for example `["int", { min: 1, max: 5, nullable: true }]`) and to the editor's field list.
</details>

**Clean up:** stop the server. `git switch main` (if you aren't there), `git branch -D learn/migration`.
Delete `.wrangler/e2e-state` (its counter is ahead of `main`); recreate it fresh when a later lab needs it.

## Transfer it: beyond this app

- **Alembic, Flyway, Django, Prisma, dbt.** Same contract everywhere: ordered, recorded, run once. Review
  autogenerated migrations like code; Alembic happily generates a `drop_column` when you rename a model field.
- **Expand/contract is how zero-downtime teams change schemas** in PostgreSQL, and the same discipline
  applies to **data contracts** between pipelines: add fields freely, deprecate before removing, version
  breaking changes (Avro/Protobuf schema registries enforce "backward compatible" automatically).
- **Datasets and models are migrations too.** Version the data a model was trained on (DVC, lakeFS, Delta
  Lake / Iceberg time travel) and register model versions (MLflow) so "roll back the model" is as boring as
  `npm run rollback`. Keep the feature schema compatible with the model currently serving.
- **Backfills** are data migrations at warehouse scale: make them idempotent (`MERGE`/`ON CONFLICT`,
  partition overwrite), resumable and run on a copy first, like `GRACE_TO_CLOCK`'s marker row.
- **Validate at every boundary.** `importAll` is a mini data-quality gate: schema check, size caps, type
  sanitising, all-or-nothing load. Pipelines do the same with Great Expectations / pandera checks before a
  load, and LLM apps do it on model output before trusting it.
- **Practise restores.** Cloud databases (RDS, Cloud SQL, Azure SQL) all offer PITR; teams that meet their
  RTO are the ones that rehearse restoring into a scratch instance, exactly like this lab.

## Check your understanding

1. Why does the app forbid `DROP COLUMN` even when no current code uses the column?
   <details><summary>Answer</summary>A rollback may bring back code that does use it, and rollbacks don't touch the data.
   Additive changes keep every recent code version compatible with the current schema.</details>
2. A new migration inserts a default "Inbox" notebook without `WHERE EXISTS (SELECT 1 FROM settings)`.
   What breaks?
   <details><summary>Answer</summary>Existing characters are fine. A new character runs the migration before seeding, so
   "Inbox" lands in an empty database; `seedAll` then skips the starter binders (it only adds them `WHERE NOT
   EXISTS (SELECT 1 FROM notebooks)`), and new characters lose Notes and Journal. Had it inserted into
   `settings`, the character would look already created and `init` would fail with 409.</details>
3. D1 tracks migrations by file name; characters track a single number. Give one advantage of each.
   <details><summary>Answer</summary>Names: detects a missing or out-of-order file and survives branches. Counter: tiny, fast,
   no table to scan, trivially atomic with the migration itself.</details>
4. Your weekly save point lives inside the character's own database. What does it not protect against?
   <details><summary>Answer</summary>Losing or corrupting that database itself. That needs an off-site copy: the downloaded
   backup file, or platform-level PITR.</details>
5. State an RPO and RTO for "I imported the wrong backup file five minutes ago".
   <details><summary>Answer</summary>RPO zero: importing makes a save point first. RTO about a minute: load it from Settings →
   Save points.</details>

## Go deeper

- [Cloudflare D1: Migrations](https://developers.cloudflare.com/d1/reference/migrations/): how `d1_migrations` works.
- [Cloudflare D1: Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/): point-in-time restore, 7/30 days.
- [Cloudflare Workers: Rollbacks](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/): read the caution about data.
- [Durable Objects SQLite storage API](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/): `sql.exec`, transactions, PITR.
- [SQLite: ALTER TABLE](https://www.sqlite.org/lang_altertable.html): what can and can't be altered, and the 12-step rebuild.
- [Alembic tutorial](https://alembic.sqlalchemy.org/en/latest/tutorial.html): the same ideas in Python.
- [Martin Fowler: Parallel Change](https://martinfowler.com/bliki/ParallelChange.html): expand/contract, by name.
- [Martin Fowler & Pramod Sadalage: Evolutionary Database Design](https://martinfowler.com/articles/evodb.html): migrations as a team practice.
- [Google SRE book: Data Integrity](https://sre.google/sre-book/data-integrity/): backups vs restores, defence in depth.

Next: [10 · React fundamentals](../04-frontend/10-react-fundamentals.md).

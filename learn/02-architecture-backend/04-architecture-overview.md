# 04 · Architecture overview

> **Time:** ~2 h · **Before this:** [01 · The web and HTTP](../01-foundations/01-web-and-http.md), [02 · TypeScript for Python developers](../01-foundations/02-typescript-for-python-devs.md) · **You'll be able to:** draw the whole system from memory and say what runs where; trace one tap (ticking a daily quest) from the button to the database and back; explain why every character gets its own Durable Object, and what that choice gives up; place an ML model or LLM call into the design and defend where it goes.

## Why this matters

A model that works in a notebook becomes a product only when someone answers: where does it run, where does its state live, who may call it, what happens when it's slow, and what does it cost each month? Those are architecture questions. AP Life Quest is small, but it makes the same decisions as a large system: stateless compute at the edge, a central account database, per-tenant state, scheduled background work and push notifications. Learn to read it and you can read (and design) an ML platform or an LLM service.

## Concepts

### The whole system on one page

```
   iPhone home-screen PWA / laptop browser
   +--------------------------------------------+
   | React UI (built into dist/client) + sw.js  |
   +----------------------+---------------------+
                          | HTTPS, cookie __Host-aplq_session
                          v
+------------------ Cloudflare edge (a data centre near you) ------------------+
|                                                                               |
|  /, /assets/*, icons ---> static assets: files only, no code runs             |
|                                                                               |
|  /api/* ---> Worker  worker/index.ts  (Hono app in a V8 isolate, stateless)   |
|               1 CSRF guard + security headers                                 |
|               2 session check (who are you?)                                  |
|               3 ownership check (is this your character?)                     |
|               |                                                               |
|               +-- env.DB  ---> D1 "ap-life-quest-db": users, sessions,        |
|               |                invites, the character registry, the Highway   |
|               |                                                               |
|               +-- env.CHAR --> Durable Object CharacterDO, ONE PER CHARACTER  |
|                                worker/character.ts runs gameApp               |
|                                (worker/game/api.ts) on its own private SQLite |
|                                alarm() --+                                    |
+-------------------------------------------|-----------------------------------+
                                            v  encrypted Web Push
                          Apple / Google / Microsoft / Mozilla push services
                                            v
                                     the phone's lock screen
```

Three kinds of thing: **files** (served as-is), **stateless code** (the Worker) and **stateful objects** (one Durable Object per character, each with its own database). Everything else in this module zooms into one of those boxes.

### Isolates vs containers, and cold starts

| | Cloudflare Worker (this app) | Typical Python service (FastAPI on Cloud Run / a VM) |
|---|---|---|
| Unit of compute | a **V8 isolate**: a sandboxed JavaScript heap inside a runtime process shared with thousands of others | a **container**: your own OS process with its own Python interpreter |
| Start-up ("cold start") | milliseconds | hundreds of ms to seconds (image pull, imports, model load) |
| Limits (free plan) | 10 ms CPU per request (waiting on I/O doesn't count), 128 MB memory | whatever CPU/RAM you pay for |
| Languages and libraries | JavaScript/TypeScript, WebAssembly (Python Workers exist, with limits) | anything: numpy, pandas, PyTorch |
| Local disk, threads, long jobs | none | yes |

Isolates are why the app costs nothing and needs no servers. They're also why it can't `import torch`: heavy ML belongs in a separate service (see the lab).

### Stateless Workers, stateful objects

A Worker keeps nothing you can rely on between requests: two taps may run in different isolates, even different cities. That's the twelve-factor rule "processes are stateless", the same rule you follow when you run four uvicorn workers behind a load balancer. State lives in two places:

- **D1**: Cloudflare's managed SQLite database. One central database for *accounts*.
- **Durable Objects (DOs)**: an object with a unique id. For any id there is **at most one live instance in the world**, it processes requests one at a time, and it has its own SQLite storage. This app makes one per character. [Lesson 06](06-durable-objects-and-state.md) goes deep.

### Bindings: `env.DB` and `env.CHAR`

You never write a connection string. `wrangler.jsonc` declares *bindings*, and the platform injects ready-made, already-authorised handles into `env` on every request. Python analogy: FastAPI's `Depends(get_db)`, except the platform builds the dependency and no credential ever appears in code or config. Twelve-factor calls this "backing services as attached resources".

### Architecture characteristics: what to optimise for

Before choosing a stack, name the few qualities that matter most, because every choice trades some away. This app chose:

- **Cost:** fits Cloudflare's free plan for a handful of people.
- **Nothing to operate:** no servers to patch, no database to back up by hand.
- **Isolation and privacy:** each character's data is physically separate.
- **Correctness under concurrency:** a character's requests run one at a time, so double taps can't double-pay.
- **Speed:** UI files come from the nearest edge and can be cached on the phone.

And gave up:

- **Portability:** Durable Objects and D1 are Cloudflare-only (Hono itself runs anywhere).
- **Cross-tenant queries:** there's no `SELECT ... FROM all characters`; analytics means asking each object in turn.
- **Heavy compute:** 10 ms of CPU means only 10,000 PBKDF2 iterations for passwords ([lesson 07](07-auth-and-security.md)) and no Python ML in-process.
- **Fidelity of local dev:** depends on Miniflare, Cloudflare's local emulator.

## Tour: where this lives in AP Life Quest

1. **[wrangler.jsonc](../../wrangler.jsonc): the deployment manifest.** Read it top to bottom; it's short.
   ```jsonc
   "main": "./worker/index.ts",
   "assets": {
     "binding": "ASSETS",
     "not_found_handling": "single-page-application",
     "run_worker_first": ["/api/*"]
   },
   "durable_objects": { "bindings": [{ "name": "CHAR", "class_name": "CharacterDO" }] },
   "migrations": [{ "tag": "v1-characters", "new_sqlite_classes": ["CharacterDO"] }],
   "d1_databases": [{ "binding": "DB", "database_name": "ap-life-quest-db", "migrations_dir": "migrations" }]
   ```
   `run_worker_first` means only `/api/*` costs a Worker invocation; every other path is a file. `single-page-application` returns `index.html` for unknown paths, so a refresh on any screen still loads the app. The bindings become `env.CHAR`, `env.DB` and `env.ASSETS` (the static files, for the few the Worker hands out itself: the songs, behind the login).

2. **[worker/index.ts](../../worker/index.ts): the front door.** Search for `export interface Env`: the bindings plus optional secrets (`ADMIN_PASSWORD_HASH`, `VAPID_*`). Then read in order:
   - the first `app.use("/api/*", ...)`: CSRF guard and security headers ([lesson 07](07-auth-and-security.md));
   - the second `app.use("/api/*", ...)` with the `PUBLIC` set: it looks up the session and stores the user with `c.set("user", user)`;
   - the account, invite and admin routes, which talk to **D1** only;
   - `app.all("/api/c/:cid/*", ...)`: **the proxy**. It checks ownership with `requireCharacter`, rewrites `/api/c/<id>/quests/7/complete` to `/api/quests/7/complete`, copies only an allow-list of headers, and forwards the request with `stub(c.env, ch.id).fetch(...)`.
   ```ts
   const stub = (env: Env, id: string) => env.CHAR.get(env.CHAR.idFromName(id));
   ```
   `idFromName` turns the character's UUID into a Durable Object id. The same name always gives the same object, anywhere in the world.

   The file ends with `export { CharacterDO }` and `export default app`. Cloudflare needs both: the default export handles HTTP requests, and the named class is what `env.CHAR` creates instances of.

3. **[worker/character.ts](../../worker/character.ts): the per-character server.** `class CharacterDO extends DurableObject`. Its `fetch()` applies a write rate limit and a storage budget, then hands the request to `gameApp`:
   ```ts
   const res = await gameApp.fetch(req, { DB: this.db.asD1(), VAPID: this.vapid(), CHAR_ID: this.known.char }, exec as unknown as ExecutionContext);
   ```
   This is the key trick: **the game API is a normal Hono app that runs inside the object**, and its `DB` is the object's own SQLite (wrapped to look like D1). The game engine never knows which character it serves.

4. **[worker/game/api.ts](../../worker/game/api.ts) and [worker/game.ts](../../worker/game.ts): the game.** Routes and engine for *one* character. [Lesson 05](05-api-routes-with-hono.md) covers the routes.

5. **[shared/](../../shared/): code both sides import.** Pure TypeScript with no browser or Worker APIs: levels, dates, BMI/EMA maths, rules. `worker/character.ts` imports `levelInfo` from `shared/levels.ts`, and so does the UI. `tsconfig.worker.json` includes `worker` and `shared`, so one `npm run typecheck` proves both sides agree. Python analogy: one package of pure functions shared by your API and your Streamlit app, so a business rule is written once.

6. **[vite.config.ts](../../vite.config.ts): local dev.** `@cloudflare/vite-plugin` runs the Worker, the Durable Objects and D1 inside `workerd` (Cloudflare's open-source runtime) behind `npm run dev`. `APLQ_STATE` points it at a different folder of local data, which is how the scratch database works.

### Trace: one tap on a daily quest

```
QuestRow.tsx   complete() -> act("quests/7/complete", { date })            (browser)
store.tsx      act() -> api(g(path), { method: "POST", body })
api.ts         fetch("/api/c/<cid>/quests/7/complete", headers: x-requested-with: aplq)
                 |  cookie goes along automatically (same origin)
edge           run_worker_first matches /api/* -> Worker
index.ts       mw 1: method is POST -> custom header + Origin checked
               mw 2: checkSession() + userById()               (D1 queries 1-2)
               route /api/c/:cid/*: requireCharacter()          (D1 query 3)
               stub(env, cid).fetch("/api/quests/7/complete")   -> Durable Object
character.ts   fetch(): write limiter, storage budget, remember()
               gameApp.fetch(req, { DB: own SQLite, ... })
game/api.ts    POST /api/quests/:id/complete -> act(): loadCtx -> completeQuest -> finalize
               <- { ok: true, fx: [...rewards, level-ups...], data }
character.ts   schedulePush(): maybe move the next reminder alarm
index.ts       new Response(res.body, res)  (copy so headers stay mutable)
store.tsx      then GET .../state again, setState(), play the fx animations
```

Things worth noticing:

- **D1 is touched about three times per game request**, all for identity. Everything else hits the character's own SQLite, which doesn't count against D1's free daily quota. That's how a free-plan app can afford a rich game.
- **Two round trips per tap** (the action, then a fresh `state`). It's simpler and always correct, at the cost of extra latency. A busier app would return the new state in the first response.
- **Background work after the response:** for `process`, the proxy calls `c.executionCtx.waitUntil(...)` to update `last_played` without making the user wait. That's FastAPI's `BackgroundTasks`, without a worker queue.

## Lab: watch a request cross the system (~45 min)

**Goal:** see the Worker-to-Durable-Object hop happen live, prove the ownership check stops foreign ids at the Worker, then design where an ML or LLM feature would go.

**Part A: logs**

1. Practice branch (PowerShell, repo root):
   ```powershell
   git switch main
   git status            # note any changes that aren't yours; leave them alone
   git switch -c learn/architecture
   ```
2. Start from a fresh scratch database and two terminals, exactly as in the [lesson 00 lab](../01-foundations/00-setup-and-orientation.md) (never the real `.wrangler/state`):
   ```powershell
   # server stopped
   Remove-Item -Recurse -Force .wrangler/e2e-state -ErrorAction SilentlyContinue
   npx wrangler d1 migrations apply ap-life-quest-db --local --persist-to .wrangler/e2e-state
   ```
3. Add two temporary log lines.
   - In `worker/index.ts`, inside `app.all("/api/c/:cid/*", ...)`, right after the line `const res = await stub(c.env, ch.id).fetch(...)`:
     ```ts
     console.log("[learn] worker", method, `/${rest}`, "->", res.status, "char", ch.id.slice(0, 8));
     ```
   - In `worker/character.ts`, inside `fetch()`, just before `const exec = ...`:
     ```ts
     console.log("[learn] DO", req.method, url.pathname, "writes this minute:", this.writes.length);
     ```
4. Terminal 1: `$env:APLQ_STATE=".wrangler/e2e-state"; npm run dev`. Open http://localhost:5173, claim the owner (lesson 00 explains the setup password), create a character and tick a daily quest.
5. Watch terminal 1. For one tap you should see a `DO POST /api/quests/<n>/complete` line, then `worker POST /quests/<n>/complete -> 200`, then the same pair for `GET .../state`.
6. Open DevTools (F12) and go to the **Console** tab. Ask for a character that isn't yours:
   ```js
   (await fetch("/api/c/not-my-character-123/state")).status
   ```

**Part B: design (on paper or in a Markdown note outside the repo).** Sketch how you would add *"Mochi predicts whether you'll hit this week's calorie target"* (a small model) **or** *"Mochi replies in free text"* (an LLM). Answer:

- Where does inference run? Options: a `fetch` to a hosted model API from the Worker or the DO, Cloudflare Workers AI, or your own Python service on Cloud Run.
- Where do the inputs come from? Which tables, and from which database?
- Is it computed on request, or ahead of time on an alarm?
- Where does the API key live?
- What leaves Cloudflare? It's health data.
- What happens on a timeout?
- How do you cap cost per character?

**You're done when** you've seen both log lines for one tap, explained why the DO line prints first, seen the foreign id rejected without any `DO` line, and written a half-page design with a diagram.

<details><summary>Solution</summary>

- The DO line prints first because the Worker logs only *after* `await stub(...).fetch(...)` returns. The inner work finishes before the outer log line runs.
- The foreign id returns **404** ("Character not found") with no `[learn] DO` line. `requireCharacter` queried D1 for `id = ? AND user_id = ?`, found nothing and threw before any object was contacted. Authorisation happens at the edge, once, and the object never has to know about users.
- A reasonable design: the client calls `POST /api/c/<cid>/pet/ask`. The Worker checks session and ownership as usual. The DO gathers a **minimal** context (this week's calorie totals, not the whole notebook) and calls the model API with `fetch` using a key held in a Cloudflare secret (`wrangler secret put`). It caches the answer in its SQLite, and the write limiter plus a daily counter cap the cost. On a 10-second timeout it falls back to a canned reply. Waiting on the model doesn't use the 10 ms CPU budget, because I/O wait isn't CPU time. A model that needs numpy/PyTorch runs as a separate container service (Cloud Run) behind its own API key, and the DO calls it the same way. [Lesson 16](../06-agentic-engineering/16-capstone-llm-pet-reply.md) builds the LLM version for real.
</details>

**Clean up:** stop the server (Ctrl+C). Then:

```powershell
git status
git restore worker/index.ts worker/character.ts
git switch main
git branch -D learn/architecture
```

## Transfer it: beyond this app

- **Multi-tenancy patterns:**
  - FastAPI + PostgreSQL usually puts a `tenant_id` column on every table and adds row-level security. That's cheap to run, but one bad query can leak across tenants.
  - Schema-per-tenant and database-per-tenant are stronger.
  - One Durable Object per character is database-per-tenant taken to the extreme, made cheap by the platform.
- **Model serving:**
  - Stateless inference replicas behind a load balancer (Cloud Run, KServe, SageMaker endpoints) are the "Worker" box.
  - Per-user state (conversation history, a user's feature vector) needs a home: Redis, a database row, or an actor.
- **Background work:**
  - A DO alarm plays the same role as Celery beat, APScheduler, Cloud Scheduler or EventBridge.
  - All of them are at-least-once, so the work must be idempotent (lesson 06).
- **Edge vs region:** put cheap, latency-sensitive logic (auth, routing, caching) at the edge, and heavy compute (GPUs, big models) in a region. Most production LLM apps split exactly this way.
- **Write the characteristics down** before choosing a stack, in an Architecture Decision Record. "Optimise for cost and isolation; accept vendor lock-in" is a sentence a reviewer can argue with.

## Check your understanding

1. Why does a request for `/assets/index-abc123.js` never run any of the app's code?
2. Where is the owner's quest log stored, and where is the list of which characters the owner has?
3. Why is "is this your character?" checked in the Worker rather than inside the Durable Object?
4. Name two things that are easy with FastAPI + PostgreSQL but awkward here.
5. The free plan allows 10 ms of CPU per request, yet a tap waits on D1 and on a Durable Object. Why doesn't it run out?

<details><summary>Answers</summary>

1. `run_worker_first` lists only `/api/*`. Other paths are served straight from the static assets built into `dist/client`.
2. The quest log is in that character's Durable Object SQLite. The character list is in D1's `characters` table (`listCharacters` in `worker/accounts.ts`).
3. Users, sessions and the character registry live in D1, which the Worker can reach. Checking once at the front door keeps the DO simple: it trusts its caller, and nothing on the internet can call it directly.
4. Any two of: a cross-tenant SQL query (e.g. average streak across all users); using Python ML libraries in-process; long CPU-heavy jobs; moving to another cloud.
5. CPU time counts only while your code is executing. Waiting for D1, a Durable Object or `fetch` is I/O and isn't counted.
</details>

## Go deeper

- [How Workers works](https://developers.cloudflare.com/workers/reference/how-workers-works/): isolates explained by the people who built them.
- [What are Durable Objects?](https://developers.cloudflare.com/durable-objects/concepts/what-are-durable-objects/): the one-instance-per-id model.
- [Bindings](https://developers.cloudflare.com/workers/runtime-apis/bindings/): how `env.DB` and `env.CHAR` get injected.
- [Static assets: routing with a Worker](https://developers.cloudflare.com/workers/static-assets/routing/worker-script/): the `run_worker_first` behaviour.
- [Workers limits](https://developers.cloudflare.com/workers/platform/limits/): CPU, memory and subrequests on each plan.
- [Cloudflare Vite plugin](https://developers.cloudflare.com/workers/vite-plugin/): what `npm run dev` runs.
- [The Twelve-Factor App](https://12factor.net/): stateless processes, config and backing services; still the best short checklist.
- [Martin Fowler: Software Architecture Guide](https://martinfowler.com/architecture/): what architecture is and how to reason about trade-offs.
- [Cloud Run overview](https://docs.cloud.google.com/run/docs/overview/what-is-cloud-run) and the [AWS Lambda execution environment](https://docs.aws.amazon.com/lambda/latest/dg/lambda-runtime-environment.html): the container-based alternatives, for comparison.

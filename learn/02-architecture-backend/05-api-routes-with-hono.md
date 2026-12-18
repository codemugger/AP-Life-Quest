# 05 · API routes with Hono

> **Time:** ~3 h · **Before this:** [04 · Architecture overview](04-architecture-overview.md) · **You'll be able to:** read any Hono route and translate it to FastAPI in your head; explain how `/api/c/<id>/...` reaches `worker/game/api.ts`; add a validated, read-only JSON endpoint and call it from the browser; apply API design rules (naming, status codes, idempotency, validation, error shape, versioning) in any stack.

## Why this matters

Every model you serve, every tool an AI agent calls and every LLM provider you use sits behind an HTTP API. A good API checks its input at the boundary, returns predictable errors and can be retried safely. Hono is to TypeScript roughly what FastAPI is to Python: small, typed and built on web standards. The principles in this lesson apply unchanged in FastAPI.

## Concepts

### Hono vs FastAPI, side by side

```ts
// Hono (TypeScript)
import { Hono } from "hono";
const app = new Hono();
app.get("/api/hello/:name", (c) => c.json({ hello: c.req.param("name"), lang: c.req.query("lang") ?? "en" }));
export default app;
```

```python
# FastAPI (Python)
from fastapi import FastAPI
app = FastAPI()

@app.get("/api/hello/{name}")
def hello(name: str, lang: str = "en"):
    return {"hello": name, "lang": lang}
```

| Idea | Hono | FastAPI |
|---|---|---|
| Path parameter | `/:id` then `c.req.param("id")` (always a string) | `{id}` plus a type hint (converted for you) |
| Query string | `c.req.query("date")` | function argument |
| JSON body | `await c.req.json()` | Pydantic model argument |
| Response | `c.json(obj, status)` | return a dict / `JSONResponse` |
| Per-request values | `c.set("user", u)` / `c.get("user")` | `request.state`, or `Depends()` |
| Platform resources | `c.env.DB` (bindings) | app state / dependency injection |
| Middleware | `app.use(path, async (c, next) => { ...; await next(); ... })` | `@app.middleware("http")` with `call_next` |
| Errors | `throw` then `app.onError(...)` | `raise HTTPException` + exception handlers |
| Sub-apps | `app.route("/prefix", subApp)` | `app.include_router(router)` |

The big difference is **validation**. FastAPI validates from type hints (Pydantic) automatically. Hono doesn't unless you add a validator middleware (Hono has one, often paired with Zod). This repo validates by hand, which is explicit and dependency-free but easier to forget.

### The context `c`

Each handler gets one argument, `c` (the *context*): the request (`c.req`), the bindings (`c.env`), per-request variables (`c.get`/`c.set`), response helpers (`c.json`, `c.header`, `c.body`) and `c.executionCtx.waitUntil()` for work that finishes after the response. `new Hono<AppEnv>()` passes in a type describing the bindings and variables, so `c.env.DB` and `c.get("user")` are fully typed. A typo is a compile error, not a 3 am `KeyError`.

### Middleware is an onion

```
request -> [mw 1: CSRF + headers] -> [mw 2: session] -> route handler
response <- [mw 1 adds headers]   <- [mw 2 refreshes cookie] <-
```

Code before `await next()` runs on the way in; code after it runs on the way out. Order of registration is order of execution.

### Route order matters (catch-alls last)

Hono tries handlers in the order you registered them. Both apps here end with a catch-all `app.all("/api/*", ...)` that throws 404. **A route registered after it is unreachable**, which is a classic bug you'll meet in the lab.

## Tour: where this lives in AP Life Quest

1. **[worker/index.ts](../../worker/index.ts): the account API and the proxy.**
   - `type AppEnv = { Bindings: Env; Variables: { user: User } }` is the typed context.
   - The helper `body(c)` parses JSON but returns `{}` on bad input instead of crashing, so validation decides what's wrong.
   - The two `app.use("/api/*", ...)` middlewares run first. The second one skips the routes in `PUBLIC` (login, setup, join...) and otherwise sets `c.set("user", user)` or throws 401.
   - Small guards are plain functions you call inside handlers, a style worth copying: `ownerOnly(c)` throws 403; `confirmPassword(c, pw)` re-checks the password for sensitive actions; `hwId(c)` turns `:id` into a positive integer or throws 400.
   - `app.all("/api/c/:cid/*", ...)` is the proxy into the character's Durable Object (lesson 04).
   - At the end, `app.onError` turns errors into JSON:
   ```ts
   app.onError((err, c) => {
     if (err instanceof HttpError) return c.json({ error: err.message }, err.status as 400);
     console.error(err);
     return c.json({ error: "Something went wrong on the server" }, 500);
   });
   ```
   Expected errors (`HttpError`) show their message. Unexpected ones are logged on the server, and the user sees a generic message. Stack traces never leak to clients.

2. **[worker/db.ts](../../worker/db.ts): the error helpers.** `class HttpError` carries a status. `bad(msg)` creates a 400 and `notFound()` a 404. Handlers just `throw bad("Bad id")`, like `raise HTTPException(400, ...)`. The same file has `stmt()`, which always binds values with `?` placeholders: never string-format user input into SQL.

3. **[worker/game/api.ts](../../worker/game/api.ts): the game API for one character.** `export const gameApp = new Hono<GameEnv>()`. Its `DB` binding is the character's own SQLite, passed in by `worker/character.ts` when it calls `gameApp.fetch(req, env, exec)`. That's a "sub-app" on the far side of a network hop, rather than mounted with `app.route`. The file is organised in commented sections (quests, trackers, shop, settings, notebook, media, save points). Patterns to notice:
   - `act(c, fn)` wraps every game action: parse body, `loadCtx`, run the mutation, `finalize` (level-ups, achievements, fainting), then reply `{ ok: true, fx, data }`. Every action gets the same rules and the same response shape.
   - `id(c)` validates `:id` as a positive integer.
   - **PUT `/api/settings`** is validation at the boundary, done thoroughly:
     ```ts
     for (const [k, v] of Object.entries(b)) {
       if (!EDITABLE_SETTINGS.includes(k)) throw bad(`Unknown setting: ${k}`);
       ...
       if (k === "lang" && !isLang(val)) throw bad("Language must be en or zh");
     ```
     The loop goes key by key: allow-listed names, numbers checked against `RANGES`, then specific checks (`isLang` from `shared/i18n.ts` is a TypeScript *type guard*: `(x: unknown): x is Lang`). All the writes go into one `ctx.db.batch(stmts)`, so either every setting saves or none do.
   - `export const VERSION = "2.11.0"` is passed into `buildState`, so the UI can show *"App v… · server v…"* in Settings.

4. **[worker/crud.ts](../../worker/crud.ts): generic create/update/delete, by allow-list.**
   - `ENTITIES` lists every editable table and, for each, every editable column with its kind and limits (`["int", { min: 0, max: 100000 }]`, enums, `url`, `images`...).
   - `clean()` walks the **allow-listed fields** and reads only those from the body, so an attacker's extra `"role": "owner"` key is simply never looked at.
   - Table and column names come from code, while values are bound.
   - `entity()` uses `Object.hasOwn(ENTITIES, name)`. Plain `ENTITIES[name]` would also "find" inherited keys such as `constructor`.

   Why allow-lists beat block-lists: a block-list ("reject these dangerous fields") fails *open*. Add a sensitive column next year and it's writable until someone remembers to block it. An allow-list fails *closed*: a new column is read-only until you choose to expose it. Note that `crud.ts` *ignores* unknown keys while PUT settings *rejects* them (400). Both are defensible; Pydantic offers the same choice with `extra="ignore"` vs `extra="forbid"`.

5. **[src/api.ts](../../src/api.ts): the client side of the contract.** `api()` sends the CSRF header on writes, retries a GET once on a 5xx, and turns any non-2xx into `ApiError` using `data.error`. Because every server error has the shape `{ error: string }`, one client function handles them all.

### API design rules this code follows (and you should too)

| Rule | In this repo | Why it transfers |
|---|---|---|
| Nouns for resources, verbs only for actions | `/api/data/:entity/:pk`, `/api/notes/:id`; actions as sub-paths: `/api/quests/:id/complete` | Google's API guide calls these "custom methods"; ML APIs use `/models/{name}:predict` |
| Status codes mean something | 400 bad input, 401 not logged in, 403 not allowed, 404 not found/not yours, 409 conflict ("Already done"), 413 too big, 429 slow down, 507 storage full | Clients and monitoring act on codes, not on message text |
| Safe retries | GET/PUT/DELETE are idempotent. POST `complete` is made safe by a one-row "claim" (`INSERT ... WHERE NOT EXISTS`), so a double tap gets 409, not double AP | Networks retry; payment and inference APIs use idempotency keys for the same reason |
| Validate at the boundary | `id()`, `RANGES`, `isLang`, `clean()`, magic-byte checks on uploads | Never trust a client, including your own UI |
| One error shape | `{ error }`; actions `{ ok, fx, data }` | RFC 9457 "problem details" is the standard version of this idea |
| Versioning | No `/v1/`: UI and API ship in one deploy; `VERSION` is reported for debugging | Public or mobile APIs (clients you can't update) need explicit versions |

## Lab: add a validated day-summary endpoint (~60 min)

**Goal:** `GET /api/c/<character id>/day-summary?date=YYYY-MM-DD` returns `{ date, is_today, dailies_active, completions, ap, hp, level }` for one game day (default: today). Bad or future dates get a 400.

1. Practice branch:
   ```powershell
   git switch main; git status; git switch -c learn/hono-endpoint
   ```
2. **Work out the path before writing code.** Read the proxy route in `worker/index.ts` and answer: which route catches `/api/c/abc12345-.../day-summary`? What does `rest` become? What path does the Durable Object receive? So which file must define the route, and with what exact path string?
3. Write the route in `worker/game/api.ts`. Hints:
   - `loadCtx(c.env.DB)` gives `ctx.today` (the *game* day, which respects the day-start hour), `ctx.before.ap`, `ctx.before.xp` and `ctx.player.hp`.
   - `levelInfo`, `first` and `bad` are already imported.
   - Count active daily quests in `quests` (`active = 1 AND type = 'daily'`), and rows in `quest_log` for the date (`quest_id > 0` skips retired quests: see `RETIRE_QUEST`).
   - Validate `date` with a regex, then refuse future dates. ISO dates compare correctly as strings.
4. `npm run typecheck`. It must pass.
5. Scratch server (terminal 1: `$env:APLQ_STATE=".wrangler/e2e-state"; npm run dev`), log in, open DevTools, and in the **Console** run:
   ```js
   const acct = await (await fetch("/api/account")).json();
   const cid = acct.user.last_character ?? acct.characters[0].id;
   const get = async (q = "") => { const r = await fetch(`/api/c/${cid}/day-summary${q}`); return [r.status, await r.json()]; };
   await get();                      // today
   await get("?date=2026-1-5");      // bad format
   await get("?date=2999-01-01");    // future
   ```
   Tick a daily quest in the app, then `await get()` again.
6. Break it on purpose: move your route *below* `gameApp.all("/api/*", ...)`, save, and call `get()` again. Then move it back.

**You're done when:**
- typecheck passes;
- `get()` returns 200 with your JSON;
- the two bad dates return 400 with a readable `error`;
- `completions` goes up by one after ticking a quest;
- you can explain the 404 you got in step 6.

<details><summary>Solution</summary>

**Path:** `app.all("/api/c/:cid/*")` in `worker/index.ts` catches it. `rest = url.pathname.split("/").slice(4).join("/")` drops `"", "api", "c", "<cid>"`, so `rest` is `day-summary` (the query string stays on the URL). The proxy sets `url.pathname = "/api/day-summary"`, and the Durable Object passes the request to `gameApp`. So the route is `gameApp.get("/api/day-summary", ...)` in `worker/game/api.ts`, **above** the catch-all:

```ts
/** A read-only summary of one game day (?date=YYYY-MM-DD, default today). */
gameApp.get("/api/day-summary", async (c) => {
  const ctx = await loadCtx(c.env.DB);
  const date = c.req.query("date") ?? ctx.today;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw bad("date must look like 2026-12-01");
  if (date > ctx.today) throw bad("That day hasn't happened yet");
  const [dailies, done] = await Promise.all([
    first<{ n: number }>(c.env.DB, "SELECT COUNT(*) AS n FROM quests WHERE active = 1 AND type = 'daily'"),
    first<{ n: number }>(c.env.DB, "SELECT COUNT(*) AS n FROM quest_log WHERE date = ? AND quest_id > 0", date),
  ]);
  return c.json({
    date,
    is_today: date === ctx.today,
    dailies_active: dailies?.n ?? 0,
    completions: done?.n ?? 0,
    ap: ctx.before.ap,
    hp: ctx.player.hp,
    level: levelInfo(ctx.before.xp).level,
  });
});
```

This was checked by running the real `gameApp` in-process against a freshly migrated and seeded character database: 200 before and after a quest, `completions` 0 then 1, and 400 for both bad dates.

Notes:
- **Step 6:** Hono runs handlers in registration order. The catch-all throws 404 "No such endpoint" before your route is ever reached.
- **No CSRF header needed:** it's a GET, and the CSRF guard only checks writes. A GET also skips the Durable Object's write limiter. That's one reason a read-only endpoint must really be read-only.
- **The date may look one day behind** just after midnight: `ctx.today` is the game day, which starts at the character's day-start hour.
- **The regex accepts `2026-02-31`.** That's harmless here (it simply matches no rows), but a stricter check would parse the date.
</details>

**Clean up:** stop the server. Then `git status`, `git restore worker/game/api.ts`, `git switch main` and `git branch -D learn/hono-endpoint`. (If you committed on the practice branch, the `-D` deletes that too.)

## Transfer it: beyond this app

- **FastAPI:**
  - Your `day-summary` is a `@router.get("/day-summary")` with `date: date | None = None`, where FastAPI parses and validates the date for you.
  - Use `HTTPException(400, ...)` for errors.
  - Use a `Depends(get_current_user)` for what the middlewares do here.
  - Organise routes with `APIRouter` the way `api.ts` uses sections.
- **Model-serving endpoints:**
  - A `/predict` route is this lesson's pattern: validate input against the training schema (types, ranges, allowed categories: that's `RANGES` and `ENTITIES` again).
  - Return a consistent error shape.
  - Report the model version the way `VERSION` reports the server version, so you can tie a prediction to a model.
- **LLM tools and agents:** a tool you expose to an agent is an API endpoint whose caller can be manipulated by prompt injection. Use an allow-list of operations (like `ENTITIES`), validate every argument, and make actions idempotent so an agent's retries can't double-charge.
- **Schemas as contracts:** FastAPI generates OpenAPI from types, and Hono can too (with Zod). When a team or an agent consumes your API, a machine-readable schema beats a README.
- **Status codes in pipelines:** retry on 429/503 with backoff, never on 400. The e2e harness in `tests/api-regression.mjs` retries 429 for exactly this reason.

## Check your understanding

1. What's the FastAPI equivalent of `c.set("user", user)` in a middleware followed by `c.get("user")` in a handler?
2. Why does `act()` return `{ ok, fx, data }` for every game action instead of each route inventing its own shape?
3. A client sends `PUT /api/data/quests/5` with `{ "title": "Run", "season_id": 99 }`. What happens to `season_id`, and why?
4. Why is a 409 the right answer to a second "complete" for the same daily quest, rather than 200 with zero AP?
5. Why doesn't this app put `/v1/` in its URLs, and when would you?

<details><summary>Answers</summary>

1. A dependency (`Depends(get_current_user)`) that the handler declares, or `request.state.user` set in an HTTP middleware.
2. One client function (`act` in `src/store.tsx`) can handle every action: refresh state, play `fx` animations, surface `data`. Consistency is what makes generic clients and tests possible.
3. It's ignored: `clean()` only reads fields listed in `ENTITIES.quests.fields`, and `season_id` isn't there. Allow-listing means unknown input can't reach SQL.
4. It tells the client the truth: the state didn't change because it was already done. The UI can show "Already done", and a retry can't be mistaken for a fresh success.
5. The UI and API are deployed together, so they never disagree for long, and `VERSION` helps debugging. A public API, a mobile app that users don't update, or a model API with external consumers needs explicit versions.
</details>

## Go deeper

- [Hono docs](https://hono.dev/docs/): start with [Routing](https://hono.dev/docs/api/routing) and [Context](https://hono.dev/docs/api/context).
- [Hono middleware guide](https://hono.dev/docs/guides/middleware): the onion model and built-in middleware.
- [Hono validation](https://hono.dev/docs/guides/validation): how you'd add schema validation (Zod) instead of hand-written checks.
- [FastAPI: Bigger applications](https://fastapi.tiangolo.com/tutorial/bigger-applications/) and [Handling errors](https://fastapi.tiangolo.com/tutorial/handling-errors/): the Python mirror of this lesson.
- [MDN: HTTP response status codes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status): what each code promises.
- [RFC 9110: HTTP Semantics](https://www.rfc-editor.org/rfc/rfc9110.html): the definition of safe and idempotent methods (section 9.2).
- [RFC 9457: Problem Details for HTTP APIs](https://www.rfc-editor.org/rfc/rfc9457.html): a standard error shape.
- [Google AIP-121 (resource-oriented design)](https://google.aip.dev/121) and [AIP-136 (custom methods)](https://google.aip.dev/136): naming rules used across Google's APIs.
- [OWASP Input Validation Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html): allow-lists, and syntactic vs semantic checks.

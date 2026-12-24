# 01 · Web and HTTP

> **Time:** ~2–3 h · **Before this:** [00 · Setup and orientation](00-setup-and-orientation.md) ·
> **You'll be able to:** read any HTTP exchange (method, status, headers, body, cookies); explain the
> same-origin policy and how this app blocks CSRF; tell static assets from API calls in a deployed app;
> poke an API from the browser, PowerShell and Python.

## Why this matters

HTTP is the one protocol every part of your career touches: serving a model behind FastAPI, calling an
LLM API, a vector database, a feature store, a webhook from GitHub, an MCP server over HTTP. If you can
read a raw request and response, you can debug any of them, whatever language or framework sits on top.

## Concepts

### A request and a response

```
REQUEST                                         RESPONSE
POST /api/auth/logout HTTP/1.1                  HTTP/1.1 200 OK
Host: localhost:5173                            Content-Type: application/json
Origin: http://localhost:5173                   Set-Cookie: __Host-aplq_session=; Max-Age=0; ...
Cookie: __Host-aplq_session=Xk3...              Cache-Control: no-store
x-requested-with: aplq                          X-Content-Type-Options: nosniff
Content-Type: application/json
                                                {"ok":true}
{}
```

A request is a **method**, a **path**, **headers** (key: value metadata) and an optional **body**. A
response is a **status code**, headers and a body. HTTP is stateless: each request stands alone, which is
why the browser re-sends a cookie with every request to say who you are.

A URL splits as `scheme://host:port/path?query#fragment`. The **fragment** (`#/quests`) is never sent to
the server. That's why this app's hash routing (`#/camp`, `#/quests`; see `useRoute` in
[src/App.tsx](../../src/App.tsx)) needs no server configuration at all.

### Methods and status codes (the ones this app uses)

| Method | Meaning | Safe? | Idempotent? |
|---|---|---|---|
| GET | read | yes | yes |
| POST | create / do an action | no | no |
| PUT | replace / update | no | yes |
| DELETE | remove | no | yes |

"Safe" means it must not change anything; "idempotent" means repeating it has the same effect as doing
it once. That's why [src/api.ts](../../src/api.ts) retries a failed **GET** but never a POST.

| Code | Meaning | Where you'll find it in [worker/index.ts](../../worker/index.ts) |
|---|---|---|
| 200 | OK | every `c.json(...)` |
| 400 | bad input | `bad("...")` (an `HttpError(400, ...)`) |
| 401 | not logged in (or wrong password) | `"Please log in"` |
| 403 | logged in, but not allowed | `"Only the owner can do that"`, `"Bad request origin"` |
| 404 | no such thing | `"No such endpoint"` |
| 409 | conflicts with current state | `"This castle already has an owner"` |
| 413 | body too large | `"That's too big (max 8 MB)"` |
| 429 | too many requests | the login lock-out |
| 500 / 503 | server broke / not ready | `app.onError`; setup password not set |

### JSON

JSON is the lingua franca of APIs: objects `{}`, arrays `[]`, strings, numbers, `true`/`false`, `null`.
It maps onto Python `dict`/`list`/`str`/`float`/`bool`/`None` almost one to one (`json.loads`). The
`Content-Type: application/json` header tells the other side how to parse the body.

### Cookies

The server sets a cookie with a `Set-Cookie` response header; the browser stores it and sends it back in
a `Cookie` request header to the same site. This app's session cookie, from `cookieHeader` in
[worker/auth.ts](../../worker/auth.ts):

```ts
return `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAgeSec}`;
```

| Attribute | Effect |
|---|---|
| `HttpOnly` | JavaScript can't read it (`document.cookie` won't show it), so injected script can't steal it. |
| `Secure` | Only sent over HTTPS. Browsers make an exception for `http://localhost`, which is why dev works. |
| `SameSite=Lax` | Not sent on cross-site sub-requests (a POST from another site's form or `fetch`); still sent when you click a link to the site. |
| `Max-Age` | Lifetime in seconds; `Max-Age=0` deletes it (that's how logout clears it). |
| `__Host-` name prefix | The browser only accepts it if `Secure`, `Path=/` and no `Domain`: it can't be planted by a sub-domain. |

The token itself is random and the database stores only its SHA-256 hash, so a leaked database doesn't
leak live sessions. Sessions in depth: [07 · Auth and security](../02-architecture-backend/07-auth-and-security.md).

### Same-origin policy, CORS and CSRF

An **origin** is scheme + host + port: `http://localhost:5173` and `http://localhost:5174` are
different origins. Browsers let a page *send* many requests to other origins but not *read* the answers
unless the other server opts in with CORS headers (`Access-Control-Allow-Origin`).

**CSRF** (cross-site request forgery) abuses the fact that cookies ride along automatically: a page on
`evil.example` submits a hidden form to your app, the browser attaches your session cookie, and the
server acts on it. This app has three layers against that:

```
evil.example page --POST--> /api/account (DELETE me!)
   1. SameSite=Lax ........ browser doesn't attach the session cookie to cross-site POSTs
   2. x-requested-with .... forms can't set custom headers; fetch() with one triggers a CORS
                            "preflight" OPTIONS request, which this server never approves
   3. Origin check ........ if the browser says Origin: https://evil.example -> 403
```

Layer 2 is the clever one: requiring a header that only JavaScript *from the same origin* can attach
turns the browser's own CORS rules into the guard. The OWASP name for it is "custom request header".

### SPA vs server-rendered, static assets vs API

A **server-rendered** app (Django templates, Flask + Jinja) builds HTML per request. A **single-page
application (SPA)** ships one `index.html` plus a JavaScript bundle once; after that, the page only
fetches JSON and redraws itself. AP Life Quest is an SPA:

```
                      Cloudflare (or Vite in dev)
GET /, /assets/*.js  ---> static assets: index.html, JS, CSS, fonts   (cacheable, no code runs)
GET /anything-else   ---> no such file -> index.html  ("single-page-application" fallback)
ANY /api/*           ---> the Worker (worker/index.ts): JSON only, never cached
```

## Tour: where this lives in AP Life Quest

1. **The routing rule**, in [wrangler.jsonc](../../wrangler.jsonc) (`assets`):

   ```jsonc
   "assets": {
     // Static files (the game UI) are served directly; only /api/* runs the Worker. …
     "binding": "ASSETS",
     "not_found_handling": "single-page-application",
     "run_worker_first": ["/api/*"]
   },
   ```

   Static files never wake the Worker, which keeps them fast and free of Worker CPU time. Why
   `run_worker_first`? In SPA mode Cloudflare answers a browser *navigation* (typing a URL, clicking a
   link) to an unknown path with `index.html`. Without this line, opening `/api/auth/me` in a tab would
   show the app instead of JSON. The pattern says: anything under `/api/` always goes to the code.
   The soundtrack uses this on purpose: the songs are static files stored under `/api/music/`, so the
   Worker checks the login first and only then hands one over (`env.ASSETS.fetch`).

2. **Headers for static files** live in [public/_headers](../../public/_headers): a strict
   Content-Security-Policy (only this site's own scripts may run), `X-Frame-Options: DENY`, long caching
   for `/assets/*` (their file names contain a content hash) and `no-cache` for `index.html` so a new
   deploy is picked up. `_headers` only applies to static files; API responses get theirs from code.

3. **The security middleware** at the top of [worker/index.ts](../../worker/index.ts) (search
   `security headers + CSRF guard`). It runs before every `/api/*` route:

   ```ts
   app.use("/api/*", async (c, next) => {
     try {
       if (c.req.method !== "GET" && c.req.method !== "HEAD") {
         // Custom header => browsers must preflight cross-site requests, which we never allow.
         if (c.req.header("x-requested-with") !== "aplq") throw new HttpError(403, "Bad request origin");
         const origin = c.req.header("origin");
         if (origin && origin !== new URL(c.req.url).origin) throw new HttpError(403, "Bad request origin");
       }
       await next();
     } finally {
       // Always drain unread request bodies so keep-alive connections stay healthy.
       if (c.req.raw.body && !c.req.raw.bodyUsed) await c.req.raw.arrayBuffer().catch(() => undefined);
     }
     if (!c.res.headers.get("Cache-Control")) c.header("Cache-Control", "no-store");
     c.header("X-Content-Type-Options", "nosniff");
   ```

   Read it as a Python decorator wrapped around every view: checks before `await next()`, response
   headers after it. Choices and trade-offs: GETs skip the CSRF check, which is only safe because no GET
   changes anything (a rule you must keep). `Origin` is checked only when present, because some
   non-browser clients don't send it; layer 2 still holds. `no-store` stops a shared computer's cache from
   keeping private JSON.

4. **A public endpoint:** `app.get("/api/auth/me", ...)` returns `{ authed, user, needs_setup, ... }`.
   It's the first thing the UI asks (`loadMe` in `src/App.tsx`): "who am I, and is there an owner yet?"

5. **The login wall.** A second `app.use("/api/*", ...)` lets through only the paths in the `PUBLIC` set
   and otherwise throws `HttpError(401, "Please log in")`. Middleware runs in registration order, so an
   unknown path like `/api/nope` answers **401** to a stranger, not 404: the server doesn't reveal which
   endpoints exist until you're logged in.

6. **Errors become JSON.** `app.onError` turns any `HttpError` into `{ "error": message }` with its
   status; anything else is logged and becomes a generic 500, so stack traces never reach the browser.
   `HttpError` and `bad()` live in [worker/db.ts](../../worker/db.ts).

7. **The client side:** `api()` in [src/api.ts](../../src/api.ts):

   ```ts
   fetch(`/api/${path}`, {
     method,
     credentials: "same-origin",
     headers: method === "GET" ? {} : { "content-type": "application/json", "x-requested-with": "aplq" },
     body: method === "GET" ? undefined : JSON.stringify(opts.body ?? {}),
   });
   ```

   Every write carries the custom header; reads retry once after 400 ms on a network error or 5xx
   (mobile networks, cold starts); a 401 wipes cached game data from the device; non-2xx answers become
   an `ApiError` whose message is translated with `trServer`. Routes and Hono in depth:
   [05 · API routes with Hono](../02-architecture-backend/05-api-routes-with-hono.md).

## Lab: talk to the API by hand (~45 min)

**Goal:** observe real requests in DevTools, then reproduce them from PowerShell and Python, and trigger
the CSRF guard on purpose.

**Setup:** the scratch server from lesson 00 (terminal 1:
`$env:APLQ_STATE=".wrangler/e2e-state"; npm run dev`), logged in as your scratch owner. Run the commands
below in **terminal 2**. In Windows PowerShell, `curl` is an alias for `Invoke-WebRequest`; type
**`curl.exe`** to get the real curl that ships with Windows.

1. **DevTools.** In Edge or Chrome on <http://localhost:5173>, press `F12` → **Network**, tick *Preserve
   log*, reload. Click the `me` request. Note the status, the request's `Cookie` header and the response
   headers. Then **Application → Cookies → http://localhost:5173**: find `__Host-aplq_session` and check
   the HttpOnly, Secure and SameSite columns. In **Console**, type `document.cookie`.

2. **Public GET, no cookie** (curl.exe has no cookie jar, so it's a stranger):

   ```powershell
   curl.exe -i http://localhost:5173/api/auth/me
   curl.exe -i http://localhost:5173/api/account
   curl.exe -i http://localhost:5173/api/nope
   ```

3. **Trip the CSRF guard.** Logout is public and harmless without a cookie:

   ```powershell
   curl.exe -i -X POST http://localhost:5173/api/auth/logout
   curl.exe -i -X POST -H "x-requested-with: aplq" http://localhost:5173/api/auth/logout
   curl.exe -i -X POST -H "x-requested-with: aplq" -H "Origin: https://evil.example" http://localhost:5173/api/auth/logout
   ```

4. **Be yourself from the terminal.** In DevTools → Application → Cookies, copy the *value* of
   `__Host-aplq_session` (treat it like a password; it's scratch data, but build the habit):

   ```powershell
   $sid = "PASTE-THE-VALUE"
   curl.exe -s -H "Cookie: __Host-aplq_session=$sid" http://localhost:5173/api/auth/me
   ```

5. **The PowerShell-native way.** `Invoke-RestMethod` parses JSON into an object; in Windows PowerShell
   5.1 a non-2xx status throws, so catch it:

   ```powershell
   (Invoke-RestMethod http://localhost:5173/api/auth/me).authed
   try { Invoke-WebRequest -UseBasicParsing -Method Post http://localhost:5173/api/auth/logout }
   catch { [int]$_.Exception.Response.StatusCode }
   ```

6. **The Python way** (in any venv with `pip install requests`):

   ```python
   import requests
   BASE = "http://localhost:5173/api"
   print(requests.get(f"{BASE}/auth/me").json())
   r = requests.post(f"{BASE}/auth/logout")
   print(r.status_code, r.json())
   r = requests.post(f"{BASE}/auth/logout", headers={"x-requested-with": "aplq"})
   print(r.status_code, r.json(), r.headers.get("set-cookie"))
   ```

7. **Spot the difference.** Put the headers of the 403 from step 3 next to the 401 from
   `/api/account` in step 2. Which security headers does one have and the other lack? Explain it from the
   middleware code in the Tour.

**You're done when** you can predict, before pressing Enter, the status code of each command above and
explain each one with a line of code.

<details><summary>Solution</summary>

1. `me` is **200**. The request carries `Cookie: __Host-aplq_session=...`. The cookie shows HttpOnly ✓,
   Secure ✓, SameSite `Lax`. `document.cookie` returns `''`: HttpOnly hides it from JavaScript.
2. `/api/auth/me` → **200** with `"authed":false`. `/api/account` → **401** `{"error":"Please log in"}`.
   `/api/nope` → **401** as well, because the login wall runs before the `app.all("/api/*")` 404 handler.
3. No header → **403** `{"error":"Bad request origin"}`. With the header → **200** `{"ok":true}` plus a
   `Set-Cookie: __Host-aplq_session=; ... Max-Age=0` that tells a browser to delete its cookie. With a
   foreign `Origin` → **403** again.
4. `"authed":true` and your scratch user. The server can't tell curl from a browser: the cookie *is* the
   identity, which is why it's HttpOnly, Secure and stored hashed.
5. `False` (no cookie, so you're a stranger again), then `403`. On PowerShell 7 you can use
   `-SkipHttpErrorCheck` instead of try/catch.
6. `{... 'authed': False ...}`, then `403 {'error': 'Bad request origin'}`, then `200 {'ok': True}` and
   the clearing cookie. Python's `requests` sends no `Origin` header, so only layer 2 applies.
7. The 401 has `Cache-Control: no-store`, `X-Content-Type-Options`, `X-Frame-Options`,
   `Referrer-Policy` and `X-Robots-Tag`; the CSRF 403 has none of them. The 401 is thrown by a *later*
   middleware, so Hono turns it into a response inside `await next()` and the security middleware
   continues to its header lines. The 403 is thrown by the security middleware *itself*, before
   `await next()`, so `app.onError` answers directly and the header lines below the `try/finally` never
   run. Harmless here (a tiny JSON error), but a classic middleware-ordering lesson: put "always add
   these headers" logic in a `finally` or an outermost layer if it must apply to every response.
</details>

**Clean up:** nothing to undo; you only read. Close terminal 2. Optionally `Ctrl+C` the server.

## Transfer it: beyond this app

- **Model serving.** A FastAPI endpoint is the same anatomy: `@app.post("/predict")` ↔ `app.post(...)`,
  `HTTPException(status_code=422)` ↔ `HttpError(400, ...)`, `@app.middleware("http")` ↔ `app.use(...)`.
  Return honest status codes: monitoring, retries and clients all key off them.
- **Calling LLM APIs is HTTP.** An Anthropic or OpenAI call is a POST with a JSON body and an API-key
  header. 429 means back off (respect `retry-after`, use exponential backoff with jitter), 5xx may be
  retried, 4xx means fix your request. Retry only idempotent work, exactly as `api()` does.
- **Cookies vs tokens.** Browser apps use cookies, so they need CSRF defences. Machine-to-machine APIs
  (your model endpoint, an MCP server) use `Authorization: Bearer ...` headers, which browsers don't attach
  automatically, so CSRF doesn't apply; the risk moves to keeping the token secret.
- **Static vs dynamic everywhere.** S3 + CloudFront or GCS + Cloud CDN for assets and API Gateway or
  Cloud Run for `/api` is the same split as `run_worker_first`. A Streamlit or Gradio demo is
  server-rendered-ish; a React dashboard over a FastAPI backend is an SPA.
- **Streaming.** LLM token streams use Server-Sent Events (`Content-Type: text/event-stream`): still
  plain HTTP, just a response body that arrives in pieces.

## Check your understanding

1. Why can the app retry a GET automatically but not a POST?
2. An attacker's page runs `fetch("https://your-app/api/account", { method: "DELETE", credentials: "include", headers: { "x-requested-with": "aplq" } })`. Walk through what the browser and server do.
3. Why does an unauthenticated `GET /api/nope` return 401 instead of 404, and is that good?
4. What would break if someone added a GET route that deletes a note?

<details><summary>Answers</summary>

1. GET is safe and idempotent: repeating it can't double an effect. A POST might have succeeded on the
   server before the network failed; retrying could do it twice (two quest completions, two purchases).
2. The custom header makes it a non-simple cross-origin request, so the browser first sends a CORS
   preflight `OPTIONS`. The server never answers with `Access-Control-Allow-Origin` for that origin, so
   the browser refuses to send the DELETE at all. Even if it did, `SameSite=Lax` keeps the cookie off a
   cross-site sub-request and the `Origin` check would return 403.
3. The login wall middleware is registered before the 404 catch-all, so it runs first. It's good: a
   stranger learns nothing about which routes exist.
4. The CSRF guard skips GET and HEAD, and `SameSite=Lax` *does* send cookies on top-level GET
   navigations. A link or image tag on another site could delete notes. GET must stay read-only.
</details>

## Go deeper

- [MDN: An overview of HTTP](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Overview) — the best short introduction.
- [MDN: HTTP response status codes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status) — look codes up as you meet them.
- [MDN: Using HTTP cookies](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies) — attributes, prefixes, SameSite.
- [MDN: Same-origin policy](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Same-origin_policy) and [CORS](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS) — what browsers allow, and preflights.
- [OWASP CSRF Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html) — the custom-header and origin-check techniques used here.
- [RFC 9110: HTTP Semantics](https://www.rfc-editor.org/rfc/rfc9110) — the standard itself; read §9 (methods) and §15 (status codes).
- [Cloudflare: Single Page Application routing](https://developers.cloudflare.com/workers/static-assets/routing/single-page-application/) — navigation requests and `run_worker_first`.
- [Hono: Middleware](https://hono.dev/docs/guides/middleware) — the onion model behind `app.use` and `await next()`.
- [FastAPI: Middleware](https://fastapi.tiangolo.com/tutorial/middleware/) — the same idea in Python.
- [Microsoft Edge DevTools: Network features](https://learn.microsoft.com/en-us/microsoft-edge/devtools/network/reference) — every column and panel you used in the lab.

Next: [02 · TypeScript for Python devs](02-typescript-for-python-devs.md).

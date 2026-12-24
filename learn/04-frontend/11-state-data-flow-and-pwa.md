# 11 · State, data flow and the PWA

> **Time:** ~3 h · **Before this:** [10 React fundamentals](10-react-fundamentals.md), [01 The web and HTTP](../01-foundations/01-web-and-http.md) · **Next:** [12 Styling, i18n and accessibility](12-styling-i18n-accessibility.md)
> **You'll be able to:** trace one click from the button to the server and back to the screen · tell server state, UI state and cached copies apart, and say where each lives · inspect a service worker, Cache Storage and `localStorage` in DevTools · choose between optimistic and server-confirmed updates for a feature.

## Why this matters

Most front-end bugs are state bugs: a stale number, a double submit, a spinner that never stops, data that
vanishes offline. In data and AI tools the same questions decide whether people trust the screen: is this
the latest eval result? Did my approval actually save? What happens on a flaky train Wi-Fi? This lesson
shows one complete, small answer, and names the libraries that package it for bigger apps.

## Concepts

### Where state lives

```
  ┌─────────────── server (truth) ───────────────┐
  │ the character's SQLite Durable Object        │  lessons 06, 08
  └───────────────▲──────────────┬───────────────┘
        POST action│              │GET state (whole GameState)
  ┌───────────────┴──────────────▼───────────────┐
  │ GameProvider (src/store.tsx): one copy in React state, shared through context
  │   ├─ writeCache → localStorage "aplq-state:<id>"   (last-known copy, for instant/offline start)
  │   └─ view = localizeState(state)                   (translated for the screen)
  │ components: UI state (chat open, typed text) in useState
  │ URL hash: which page (#/body)
  └──────────────────────────────────────────────┘
  service worker (public/sw.js): caches the app's CODE (HTML, JS, CSS, fonts), never /api data
```

- **Server state:** owned by the server; the browser holds a copy that can go stale.
- **UI state:** owned by one component (is the chat open, what's typed in a box).
- **URL state:** the page you're on, shareable and survives reloads.
- **Caches:** copies kept for speed or offline use. Every cache needs a rule for when it is wrong.

### Context: dependency injection for components

`createContext` + a `<Provider value={…}>` high in the tree + `useContext` anywhere below. Any component can
call `useGame()` and get the state and actions without threading props through ten levels. Think of Flask's
`g`, or a FastAPI dependency. When the provider's value changes, every consumer re-renders.

### Mutations: optimistic or server-confirmed?

| | Optimistic | Server-confirmed (this app) |
|---|---|---|
| On click | change the screen at once, send the request | send the request, disable the button |
| On success | keep it (maybe reconcile) | fetch the new truth, then redraw |
| On failure | roll back and apologise | show an error; nothing to undo |
| Feels | instant | one or two round trips |
| Good for | likes, renames, reordering | anything the server computes: rewards, prices, model output |

### Code splitting

`lazy(() => import("./pages/Body"))` tells the bundler (Vite) to put that page in its own file, fetched the
first time it's shown. Smaller first download; the price is a short wait (and no page offline) the first time.

### Progressive Web App (PWA)

- A **web app manifest** makes the site installable to a home screen, in its own window, with an icon.
- A **service worker** is a script the browser runs *beside* your page, which can answer the page's
  network requests itself (a programmable proxy). It has a lifecycle: `install` → `activate` → `fetch` events.
- **Web Push** lets a server wake that service worker with an encrypted message, even when the app is closed.

## Tour: where this lives in AP Life Quest

1. **The fetch wrapper: `api` in [src/api.ts](../../src/api.ts).** Every call goes through one function:
   - The method defaults to POST when there's a body. Writes send the header `x-requested-with: aplq`: the
     server rejects writes without it, a CSRF guard ([lesson 07](../02-architecture-backend/07-auth-and-security.md)).
   - **Only GETs are retried** (once, after 400 ms, on a network error or 5xx). Retrying a POST could log
     your calories twice; reads are safe to repeat. That's idempotency in one line.
   - A 401 or a logout clears every cached state on the device (`clearCachedStates`), so no game data stays
     behind after you sign out.
   - Failures become an `ApiError` with an HTTP `status` (0 = network failure) and a message translated
     with `trServer` (the server writes English).
   - `g("state")` builds `c/<current character>/state`: every game call is scoped to one character.

   The last-known copies are versioned with the app:

   ```ts
   export function readCache<T>(key: string): T | null {
     try {
       const v = JSON.parse(localStorage.getItem(STATE_KEY + key) ?? "null");
       return v && v.app === __APP_VERSION__ ? (v.state as T) : null;
     } catch {
       return null;
     }
   }
   ```

   A new release ignores old copies whose shape may differ: the same reason you'd version a pickled model.

2. **The store: `GameProvider` in [src/store.tsx](../../src/store.tsx).**
   - The first state comes from the cache: `useState(() => (cid ? readCache<GameState>(cid) : null))`. The
     screen draws instantly; fresh data replaces it a moment later (stale-while-revalidate).
   - `load()` first calls `POST process` until `remaining` is 0, which closes finished days (penalties,
     streaks), then `GET state`. It runs on mount and whenever the tab becomes visible again
     (`visibilitychange`), which is how an iPhone PWA left open overnight catches up.
   - `loadingRef` stops two loads overlapping, and `stateRef` lets callbacks read the latest state without
     being recreated: refs as instance variables again.
   - `view = useMemo(() => localizeState(state), [state])` translates once per new state, not per component.
   - `children` is a function, `{(loading) => (loading ? <Splash /> : <GameShell />)}`, a "render prop".

3. **One mutation, end to end.** The `act` helper:

   ```ts
   const act = useCallback(
     async (path: string, body?: unknown, method?: string) => {
       setBusy(true);
       try {
         const r = await api<{ fx?: Fx[]; data?: unknown }>(g(path), { method: method ?? "POST", body: body ?? {} });
         const s = await api<GameState>(g("state"));
         setState(s);
         applyAudio(s.settings);           // sound effects and music on or off
         if (r.fx?.length) fx.play(r.fx, localizeState(s));
         return r.data;
       } catch (e) { handleErr(e); throw e; } finally { setBusy(false); }
     }, [fx, handleErr, setState]);
   ```

   Logging calories in the Camp Quick log:

   ```
   SetRow.save (src/pages/Camp.tsx)  ──  act("metrics/calories/log", { date, value })
     └─ busy = true (Save buttons disable)
     └─ POST /api/c/<id>/metrics/calories/log      worker/index.ts checks login, proxies to the character
          └─ gameApp.post("/api/metrics/:key/log")  worker/game/api.ts → setMetric() in worker/game.ts
          ◄─ { ok: true, fx: [...toasts/rewards], data }
     └─ GET /api/c/<id>/state                       the whole, fresh GameState
     └─ setState(s) → writeCache → view re-translated → every useGame() consumer re-renders
     └─ fx.play(r.fx) → toasts, sounds (e.g. a daily quest that auto-completed)
     └─ busy = false
   ```

   **It is server-confirmed, not optimistic.** The engine decides what a click is worth (random crits,
   chests, streaks, HP), so the browser couldn't predict the result anyway. One source of truth and no
   rollback code, at the cost of two round trips per action and a full state download. For one person's
   data on Cloudflare's edge that's a good trade; for a feed with thousands of rows it wouldn't be.

   One more trade-off to notice: the provider's `value` is a new object on every render, so every consumer
   re-renders on any change. Fine at this size; large apps split contexts or use a store with selectors.

4. **Code splitting.** In [src/App.tsx](../../src/App.tsx), Camp and Quests (the first screens) are imported
   normally; Body, Notes, Shop, Settings and the rest are lazy, through `lazyPage`
   ([Boundary.tsx](../../src/components/Boundary.tsx)): after a deploy, an app that was still open asks for
   page files that no longer exist, so it reloads itself once instead of failing. Other on-demand pieces: the notes editor
   (`NoteEditor` in `src/pages/Notes.tsx`, the heavy TipTap library), the Excel export
   (`await import("../export")` in Settings), and the Chinese dictionaries (`import("./i18n/zh")` in
   [src/i18n.tsx](../../src/i18n.tsx)), so English users never download them.

5. **Offline behaviour.** There's no special offline mode, just layered fallbacks:
   - `App` keeps the last login (`readCache("me")`) and shows "Can't reach the castle" only when there's none.
   - `AccountProvider` and `GameProvider` start from cached copies.
   - When `load()` fails with a saved view on screen, a toast says "Can't reach the server right now:
     showing what you last saw…". There's no permanent banner.
   - Writes fail with "Network error — check your connection". There's **no offline write queue**: queuing
     actions would need conflict rules (what if the day closed meanwhile?), so the app refuses honestly.

6. **The manifest: [public/manifest.webmanifest](../../public/manifest.webmanifest).** `"display":
   "standalone"` (no browser bars), `start_url`, colours and icons, including a `maskable` one Android can
   crop. `index.html` adds `theme-color` (light and dark) and Apple's home-screen tags.

7. **The service worker: [public/sw.js](../../public/sw.js).** Plain JavaScript, served as-is.

   ```js
   self.addEventListener("fetch", (event) => {
     const req = event.request;
     if (req.method !== "GET") return;
     const url = new URL(req.url);
     if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
     if (url.pathname.startsWith("/assets/")) event.respondWith(cacheFirst(req));
     else if (req.mode === "navigate") event.respondWith(networkFirst(req));
   });
   ```

   - **Build assets: cache-first.** Vite gives every built file a content hash in its name
     (`Body-BUpk-gTz.js`), so a cached copy can never be the wrong version. `public/_headers` tells browsers
     the same thing (`/assets/*` → `immutable`).
   - **The page: network-first with a 2.5 s race.** A fresh page if the network answers quickly, otherwise
     the cached one: a fast open on a weak signal.
   - **Never `/api/`.** Game data must be fresh and private; its last-known copy lives in `localStorage`,
     which logout wipes. `trim()` caps the cache at 150 files; `activate` deletes old cache versions.
   - **Never the page under a file's name.** Ask for a deleted build file and the server answers with
     `index.html` (the single-page fallback), status 200. `isPage()` checks the content type, so that answer
     isn't cached for good as if it were the script.
   - It registers **only in production** (`import.meta.env.PROD` in `src/main.tsx`). In development Vite
     serves unbundled, constantly changing modules, and a caching proxy would serve you yesterday's code.

8. **Web Push on the client: `PhoneReminders` in [src/components/Reminders.tsx](../../src/components/Reminders.tsx).**
   `turnOn` asks for permission, gets the service worker registration, then
   `reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey })` with the server's public VAPID
   key, and saves the subscription with `act("push/devices", …)`. If the server key changed, the old
   subscription is replaced. On iPhone, push works only for an installed home-screen app (`installed()`).
   Later, `sw.js` handles `push` (show the notification) and `notificationclick` (open
   `/?play=<character>#/…`, which `usePlayLink` in `App.tsx` turns into "switch to that character").
   Signing and encrypting the messages happens server-side in `worker/webpush.ts`.

## Lab: watch the data flow (~50 min)

**Goal:** see the two requests behind one click, find the cached copies, and watch the app survive going
offline.

**Safety:** practice branch only; scratch server from [lesson 00](../01-foundations/00-setup-and-orientation.md)
(steps 3–6), never your real data. The `console.log` lines are temporary.

**Part A: trace a mutation (dev server)**

1. `git switch main`, then `git switch -c learn/data-flow`.
2. Add three temporary logs:
   - in `SetRow`'s `save` in [src/pages/Camp.tsx](../../src/pages/Camp.tsx), first line: `console.log("[save] click", m.key, v);`
   - in `act` in [src/store.tsx](../../src/store.tsx): after the first `await api(...)` line,
     `console.log("[act] POST done", r);` and after `setState(s);`, `console.log("[act] new state", s.today);`
   - in `api` in [src/api.ts](../../src/api.ts), first line: `console.log("[api]", opts.method ?? (opts.body !== undefined ? "POST" : "GET"), path);`
3. Terminal 1: `$env:APLQ_STATE=".wrangler/e2e-state"; npm run dev`. Open <http://localhost:5173>, press
   `F12`, open **Console** and **Network** (filter: Fetch/XHR). Tick *Preserve log*.
4. On Camp → 📝 Quick log, type `1500` in the calories box and press **Save**.
5. Read the order in the Console and the two rows in Network. Click the POST row → **Response**: find
   `ok`, `fx` and `data`. Check the **Timing** of each request.
6. Network → throttling **Slow 4G** and save again: watch the Save button stay disabled (`busy`) until both
   requests finish. Set throttling back to **No throttling**.

**Part B: cached copies and offline (still dev)**

7. **Application** tab → *Local storage* → `http://localhost:5173`: find `aplq-state:me`,
   `aplq-state:account` and `aplq-state:<character id>`. Expand one: `{ app: "2.11.0", state: {...} }`.
8. Network → **Offline**. Switch to another browser tab and back (that fires `visibilitychange` → `load()`).
   You'll get the "showing what you last saw" toast, and the numbers stay on screen.
9. Try to save calories while offline: "Network error — check your connection". Nothing changes.
10. Still offline, reload the page: it fails completely. In dev there's no service worker. Go back **online**.

**Part C (optional, ~15 min): the real PWA in a production build**

11. Stop the dev server (`Ctrl+C`). Run `npm run build` and read the list of output files: separate
    chunks such as `Body-….js` and `zh-….js` (lazy pages and the Chinese dictionary).
12. `$env:APLQ_STATE=".wrangler/e2e-state"; npm run preview` and open the URL it prints (usually
    <http://localhost:4173>). A new port is a new *origin*, so `localStorage` is empty: log in again (same
    scratch user).
13. Application → **Service workers**: `sw.js` is activated. **Cache storage** → `aplq-shell-v1`: `/` and
    `/assets/…` files. **Manifest**: name, icons, display mode.
14. Go to a few pages, then Network → **Offline** and reload. The app opens with your last-known data.
15. Back online, then Application → *Storage* → **Clear site data** (removes the service worker for this
    origin only). Stop preview with `Ctrl+C`.

**You're done when** you can draw the click → POST → GET → re-render sequence from memory, name the two
endpoints, and (Part C) show the app opening offline.

<details><summary>Solution and expected observations</summary>

Console order for one Save:

```
[save] click calories 1500
[api] POST c/<id>/metrics/calories/log
[act] POST done {ok: true, fx: Array(n), data: 1500}
[api] GET c/<id>/state
[act] new state 2026-…
```

- Two requests per click: `POST …/metrics/calories/log`, then `GET …/state`.
- Not optimistic: the bar and numbers change only after the GET returns. To make it optimistic you would
  set the new value into the state copy before the POST and roll back on error; the author avoided it
  because the server computes rewards and quest completions the browser can't predict.
- `fx` may contain a toast or reward: the daily quest "Log today's calories" can auto-complete
  (`syncMetricQuests` in `worker/game.ts`).
- `data` is the value the server stored (`setMetric` returns it); `act` hands it back to the caller.
- On the first page load you may see `auth/me` and `account` twice: StrictMode runs effects twice in dev
  ([lesson 10](10-react-fundamentals.md)). `process` and `state` appear once, because `loadingRef` makes
  the second `load()` return early.
- Offline in dev: the saved view stays (from React state and `localStorage`), but a reload has no service
  worker to serve the page. In preview, `sw.js` serves `/` and the assets from Cache Storage and the data
  comes from `localStorage`. Pages you never opened before going offline can't load: their lazy chunk was
  never cached.
</details>

**Clean up:**

```powershell
git restore .            # removes the console.log lines
git switch main
git branch -D learn/data-flow
```

`dist/` is git-ignored and rebuilt on every build, so it can stay.

## Transfer it: beyond this app

- **Server-state libraries.** TanStack Query (React, Vue, Svelte) and SWR package what `store.tsx` does by
  hand: a cache keyed by request, refetch on window focus (our `visibilitychange`), retries for reads,
  "invalidate after mutation" (our `GET state` after `act`), and optimistic updates with rollback. Reach
  for one as soon as you have more than one kind of server data.
- **Streaming LLM responses.** Instead of one JSON reply, the server streams tokens with Server-Sent Events
  or a `fetch` `ReadableStream`. The client appends each chunk to the last message with a functional
  update, keeps a busy guard, and offers Stop through an `AbortController`. The rest of this lesson (one
  source of truth, error states, no double submits) is unchanged.
- **Optimistic UI for agent actions.** Show an agent's proposed action as *pending* at once, confirm it
  from the server, roll back on rejection. Human approvals stay server-confirmed: never pretend a decision
  saved before it did.
- **Dashboards.** Showing the last snapshot instantly and refreshing in the background is
  stale-while-revalidate. Version the cached data (as `readCache` does), and show "as of" times, so
  nobody mistakes a cached chart for a live one.
- **Offline-first data collection** (field surveys, clinic sites) needs what this app chose not to build:
  IndexedDB, a write queue and conflict rules. Know the cost before promising "works offline".
- **Push for long jobs.** Web Push is a neat way to say "your training run / eval / batch job finished"
  without email: the same subscribe → store endpoint → send → service worker flow.

## Check your understanding

1. Why does `api()` retry GETs but never POSTs?
2. When you open the app on a train with no signal, where do the code and the data on screen come from?
3. Is logging calories optimistic? Give one reason the author chose this.
4. Why does `sw.js` never cache `/api/` responses?
5. Why is the service worker registered only in production builds?

<details><summary>Answers</summary>

1. GETs are idempotent: repeating one can't change anything. A retried POST might apply twice (two calorie
   logs, double rewards).
2. Code: the service worker's Cache Storage (`aplq-shell-v1`). Data: the versioned copies in
   `localStorage` (`aplq-state:*`).
3. No, it's server-confirmed (`act` waits for the POST, then fetches state). The server decides the outcome
   (crits, chests, streaks, auto-completed quests), so the client can't predict it, and there's no
   rollback code to get wrong.
4. Game data must be fresh and private. A cached response could show stale numbers, or survive a logout in
   a cache the app doesn't clear; `localStorage` copies are wiped on logout and 401.
5. Dev code changes on every save and isn't bundled; a cache-first proxy would keep serving old modules and
   make debugging miserable. Built assets have content-hashed names, so caching them is safe.
</details>

## Go deeper

- [Passing data deeply with context](https://react.dev/learn/passing-data-deeply-with-context): providers and consumers, and when not to use them.
- [`useOptimistic`](https://react.dev/reference/react/useOptimistic): React 19's built-in for optimistic UI.
- [TanStack Query overview](https://tanstack.com/query/latest/docs/framework/react/overview): the standard server-state library and its vocabulary (stale, invalidate, mutate).
- [MDN: Using Fetch](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch) and [Using readable streams](https://developer.mozilla.org/en-US/docs/Web/API/Streams_API/Using_readable_streams): reading a streamed LLM reply.
- [MDN: Using server-sent events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events): the simplest streaming protocol.
- [MDN: Using service workers](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers): lifecycle and fetch handling.
- [web.dev: The offline cookbook](https://web.dev/articles/offline-cookbook): cache-first, network-first and friends, by the people who designed them.
- [web.dev: Learn PWA](https://web.dev/learn/pwa/): manifests, installability, updates.
- [web.dev: Push notifications overview](https://web.dev/articles/push-notifications-overview): the full push flow.
- [MDN: HTTP caching](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Caching): what `immutable` and `no-cache` in `public/_headers` mean.
- [Chrome DevTools: debug PWAs](https://developer.chrome.com/docs/devtools/progressive-web-apps) (Edge's DevTools are the same): the Application panel used in the lab.

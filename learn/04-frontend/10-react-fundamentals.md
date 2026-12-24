# 10 · React fundamentals: the UI is a function of state

> **Time:** ~3 h · **Before this:** [01 The web and HTTP](../01-foundations/01-web-and-http.md), [02 TypeScript for Python developers](../01-foundations/02-typescript-for-python-devs.md) · **Next:** [11 State, data flow and PWA](11-state-data-flow-and-pwa.md)
> **You'll be able to:** read any component in `src/` and say what it renders and why it re-renders · use state, effects, refs, lists and keys correctly · add a feature to the pet chat, including its translations · explain why React runs your effects twice in development.

## Why this matters

Most AI products are now a stateful screen on top of a model: a chat, a review queue, an eval dashboard, an
approve/reject panel for an agent's actions. React is the common language for those screens. Next.js, the
Vercel AI SDK's chat hooks, assistant-ui and Streamlit's custom components are React, and Dash renders
React components under the hood. Learn the model once and you can read most front-end code you will meet.

You already know the idea from Streamlit. **Streamlit re-runs your whole script on every interaction and
keeps `st.session_state`. React re-runs only the component function whose state changed (and its children),
keeps that component's state, and then patches only the parts of the page that changed.** Text you typed,
scroll position and focus survive, because the page is never rebuilt from scratch.

## Concepts

### The one idea: UI = f(state)

```
 click ──► setState(newValue) ──► React calls your component function again ──► new JSX (a description)
                                                                                       │
 page (DOM) ◄── React applies only the differences ◄── compare old vs new description ◄┘
```

You never write "find the bubble and change its text". You change **state**, and describe what the screen
should look like **for that state**. The DOM (Document Object Model) is the browser's live tree of
elements; React owns it and edits it for you.

### JSX/TSX: HTML-shaped TypeScript

A `.tsx` file is TypeScript that may contain JSX, which compiles to plain function calls:

```tsx
<button className="btn xs" onClick={onClose}>✕</button>
// becomes roughly: jsx("button", { className: "btn xs", onClick: onClose, children: "✕" })
```

- `{ … }` is a hole for any TypeScript expression, like `{}` in a Python f-string.
- `className` (not `class`), `style={{ fontSize: 20 }}` (an object), `onClick={fn}` (pass the function, don't call it).
- There are no template tags like Jinja's `{% for %}`: loops are `array.map(...)`, conditions are `&&` or `a ? b : c`.
- `<>…</>` is a Fragment: a wrapper that adds no element to the page.

### Components and props

A component is a function whose name starts with a capital letter. It takes one argument, an object of
**props** (read-only inputs, like function arguments), and returns JSX. `children` is the special prop for
whatever you nest inside the tag, like passing a block of content to a Jinja macro.

### State with `useState`

```tsx
const [typing, setTyping] = useState(false);       // a value that survives re-renders
setTyping(true);                                   // schedules a re-render with the new value
setMsgs((m) => [...m, newMsg]);                    // "functional update": computed from the latest value
```

Treat state as immutable, like a frozen dataclass: build a new array (`[...m, x]`), never `m.push(x)`. React
compares old and new by identity, so a mutated array looks "unchanged" and nothing redraws.

### Effects with `useEffect`

An effect syncs your component with something **outside** React: a timer, a browser API, a subscription.

```tsx
useEffect(() => {
  const timer = setInterval(tick, 20_000);   // set up
  return () => clearInterval(timer);         // clean up (like a context manager's __exit__)
}, [deps]);                                  // re-run only when these values change
```

If a value can be computed from props and state, compute it during render instead: no effect needed.

### Refs with `useRef`

A ref is a mutable box (`ref.current`) that survives re-renders but **doesn't cause** one when changed. Two
uses: a handle to a real DOM element (`<div ref={logRef}>` then `logRef.current.scrollTop = …`), and
"instance variables" such as a counter, a timer id or a busy flag.

### Lists, keys and conditional rendering

`items.map((x) => <li key={x.id}>…</li>)`. The `key` is the row's identity across renders, like a DataFrame
index used for alignment: it lets React keep the right state with the right row when the list changes. Use a
stable id; an array index is only safe for lists that never reorder. A *changed* key means "this is a new
thing": React throws the old component and its state away. That's also a deliberate reset tool.

Show things conditionally with `{typing && <Dots />}`, `{a ? <A /> : <B />}`, or `return null`.

### Hooks and their one rule

`useState`, `useEffect`, `useRef`, `useMemo`, `useContext`… are **hooks**. Call them at the top level of a
component (never inside `if` or loops), so they run in the same order each render. A function that calls
hooks and starts with `use` is a **custom hook**: reusable stateful logic (`useRoute`, `useGame`).

### StrictMode: why things run twice in development

`<StrictMode>` (in `src/main.tsx`) makes React, **in development only**, call component functions and state
initialisers twice and run every effect as *set up → clean up → set up*. It's a smoke test: an effect with
a missing cleanup shows its bug straight away. So two identical requests in the Network tab on page load
in dev are expected; production runs each effect once.

## Tour: where this lives in AP Life Quest

1. **The root: [src/main.tsx](../../src/main.tsx).** `index.html` has one empty `<div id="root">`;
   everything else is drawn by React:

   ```tsx
   const lang = deviceLang();
   void (lang === "en" ? Promise.resolve() : loadLang(lang).catch(() => {})).then(() =>
     createRoot(document.getElementById("root")!).render(
       <StrictMode>
         <LangRoot>
           <Boundary outer>
             <App />
           </Boundary>
         </LangRoot>
       </StrictMode>,
     ),
   );
   ```

   The Chinese words are loaded *before* the first paint, so a Chinese user never sees an English flash.
   `LangRoot` wraps everything in `<Fragment key={lang}>`: switching language changes the key, so React
   remounts the whole app in the new language (a key used as a reset button). `Boundary` is an *error
   boundary*: if a component below it throws while rendering, React shows its Reload card instead of a
   blank page ([src/components/Boundary.tsx](../../src/components/Boundary.tsx), the one class component
   here, because hooks can't catch render errors). The service worker is
   registered here too, only in production builds ([lesson 11](11-state-data-flow-and-pwa.md)).

2. **Routing: `useRoute` in [src/App.tsx](../../src/App.tsx).** The page lives in the URL hash
   (`#/quests/todo`). A custom hook turns it into state and listens for changes:

   ```tsx
   const [r, setR] = useState(parse);
   useEffect(() => {
     const on = () => { setR(parse()); window.scrollTo(0, 0); };
     window.addEventListener("hashchange", on);
     return () => window.removeEventListener("hashchange", on);
   }, []);
   ```

   Hash routing needs no server routes and works offline: the server always serves the same page, and the
   part after `#` never leaves the browser. Trade-off: less tidy URLs, and no server-side rendering (fine for
   a private app; a public site would use real paths as Next.js does). `GameShell` then `switch`es on `page`
   to pick a component. Note `<Quests sub={sub} key={sub} />`: moving between Quest tabs resets that page's
   state on purpose. Rarely used pages are `lazyPage(() => import(...))` (React's `lazy` plus one reload if the file is gone after an update) inside `<Suspense>`, so their code
   downloads only when opened ([lesson 11](11-state-data-flow-and-pwa.md)).

   The nav lists use `N("Camp")`: a marker so the translation test can find the label; it's translated
   where drawn, `t(n.label)` ([lesson 12](12-styling-i18n-accessibility.md)). Both the phone tab bar and
   the laptop side nav are always rendered; CSS shows one of them.

3. **The gate chain: `App` in [src/App.tsx](../../src/App.tsx).** Plain `if`/`else` on state decides the
   whole screen: offline with no saved login → "Can't reach the castle"; not loaded → splash; logged out →
   `Login`/`Setup`/`Join`; logged in → `AccountProvider` → `Authed` → `GameProvider key={cid}` → `GameShell`.
   `key={cid}` again: switching character throws away all the old character's state.

4. **A small component family: [src/components/Big3.tsx](../../src/components/Big3.tsx).**
   - `usePromises` is a custom hook that only *derives* data from the game state (today's promises, open
     to-dos). No effect, no extra state: it's recomputed each render, which is cheap and never stale.
   - `Big3Chip` returns `null` when there's nothing to show.
   - `PromiseRow` composes `QuestRow` (the same row as on the Quest board) rather than copying it.
   - `Big3Panel` has two effects: open the chooser once a day (remembered in `localStorage`), and an
     interval that re-renders every 20 s so the "take back (N min left)" countdown moves, cleaned up with
     `clearInterval`.
   - `Chooser` keeps the picked ids in local state and toggles them immutably:
     `setPick((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : … [...xs, id]))`.

5. **Row-level busy state: `QuestRow` in [src/components/QuestRow.tsx](../../src/components/QuestRow.tsx).**
   `const busy = mine || storeBusy;` combines this row's own "saving…" flag with the global one, and every
   button gets `disabled={busy}`: the standard guard against double-submits.

6. **The pet chat: `PetChat` in [src/components/PetChat.tsx](../../src/components/PetChat.tsx).** It's
   opened by the 💬 Chat button in `PetStage` ([src/components/Hud.tsx](../../src/components/Hud.tsx)):
   `{chat && <PetChat onClose={() => setChat(false)} />}`. Closing it unmounts it, so the history goes.
   - **Data:** `CHIPS` (module-level, labels marked with `N()`) and the union type `Ask`.
   - **State:** `msgs` (the conversation) and `typing` (the "…" bubble).
   - **Refs:** `busy`, `nextId`, `timer`, and two DOM handles, `logRef` and `boxRef`.
   - **Effects:** one scrolls the log to the bottom whenever `msgs` or `typing` change; one scrolls the
     panel into view on mount and clears the pending timer on unmount.
   - **The handler:**

   ```tsx
   const ask = (id: Ask) => {
     if (busy.current) return;
     busy.current = true;
     const chip = CHIPS.find((c) => c.id === id)!;
     setMsgs((m) => [...m, { id: nextId.current++, from: "me", body: t(chip.ask) }]);
     setTyping(true);
     clearTimeout(timer.current);
     timer.current = setTimeout(() => {
       busy.current = false;
       setTyping(false);
       setMsgs((m) => [...m, { id: nextId.current++, from: "pet", body: answer(id) }]);
       petBus.dispatchEvent(new CustomEvent("anim", { detail: "jump" }));
     }, 450);
   };
   ```

   Three design choices worth stealing:
   - **The busy guard is a ref, not state.** The "🔁 Again" button inside an *older* answer is a function
     created during an earlier render, so it sees that render's state values (a "stale closure"). A ref is
     one shared box, so every button sees the live value.
   - **Functional updates.** Inside the timeout, `msgs` from the closure is the list *before* the "me"
     message was added. `setMsgs([...msgs, x])` would silently drop the question; `setMsgs((m) => …)` can't.
   - **Answers are snapshots.** `answer(id)` returns finished JSX that is stored in state, so a later data
     change doesn't rewrite what the pet "said". Trade-off: JSX can't be saved or sent anywhere. A real
     LLM chat stores data (`{ role, content }`) and renders it; [lesson 16](../06-agentic-engineering/16-capstone-llm-pet-reply.md)
     adds exactly that kind of reply.

   `petBus` (in [src/fx.tsx](../../src/fx.tsx)) is a tiny event bus: the chat makes the Camp pet hop without
   the two components sharing state. The answers themselves are pure functions in
   [src/petchat.ts](../../src/petchat.ts), unit-tested in `tests/petchat.test.ts` without any browser.

7. **Controlled inputs: `SetRow` in [src/pages/Camp.tsx](../../src/pages/Camp.tsx).** The calorie box is
   `value={v} onChange={(e) => setV(e.target.value)}`: React state is the single source of truth for what
   the box shows (Streamlit's `st.text_input(key=…)` is the same idea). You'll need this pattern in lesson 16.

## Lab: teach the pet a new question (~45 min)

**Goal:** add a 7th chip, **📅 Weekend**, that answers "how long until the weekend?" from data the app
already has (`state.today`). Along the way you'll meet a contract test that refuses untranslated text.

**Safety:** work on a practice branch, never commit to `main`, never push or deploy. Use the scratch server
from [lesson 00](../01-foundations/00-setup-and-orientation.md) (steps 3–6), never your real local data.

1. **Branch.**

   ```powershell
   git switch main
   git switch -c learn/react-pet-weekend
   ```

2. **Read the helper.** In [shared/dates.ts](../../shared/dates.ts), find `weekday`: it returns 0 for Monday
   … 6 for Sunday from a `"YYYY-MM-DD"` string.

3. **Edit `src/components/PetChat.tsx`:**
   - add `weekday` to the existing `import { prettyDate } from "../../shared/dates";`
   - add `"weekend"` to the `Ask` union type;
   - add a chip to `CHIPS`: `{ id: "weekend", label: N("📅 Weekend"), ask: N("📅 How long until the weekend?") }`;
   - add `case "weekend": return weekend();` to the `switch` inside `answer`;
   - write a `function weekend()` next to `quote()`. Saturday and Sunday: say it's the weekend. Otherwise
     use `tp(n, "… {n} day.", "… {n} days.")` for the number of days until Saturday (`5 - weekday(...)`).

4. **Typecheck:** `npm run typecheck`. It should pass. Now an experiment: comment out your `case "weekend"`
   line and typecheck again. It *still* passes, and the pet would answer with an empty bubble. Put it back.
   (Stretch: the `never` trick in the solution makes the compiler catch this.)

5. **Run the translation contract test:**

   ```powershell
   npx vitest run tests/i18n.test.ts
   ```

   It fails, listing every new text that has no Chinese, e.g.
   `"src/components/PetChat.tsx: 📅 Weekend"`. [tests/i18n.test.ts](../../tests/i18n.test.ts) scans every
   `t()`, `tp()`, `tx()` and `N()` call in `src/` and `shared/` and checks the dictionary covers them.

6. **Translate.** Add your texts to [src/i18n/zh/pet.ts](../../src/i18n/zh/pet.ts), questions near the
   other questions, answers near the answers. Use the glossary in
   [src/i18n/README.md](../../src/i18n/README.md) (周末 = weekend; full-width punctuation `！？，`).
   Both `tp` keys get the same Chinese. Then misspell one slot on purpose (`{number}` instead of `{n}` in
   the *key*) and re-run: three checks fail (missing, slot mismatch, stale entry). Fix it.

7. **All green:** `npm run typecheck` and `npx vitest run` (all tests pass).

8. **See it.** With the scratch server running (`$env:APLQ_STATE=".wrangler/e2e-state"; npm run dev`),
   open Camp → 💬 Chat → 📅 Weekend. Vite hot-reloads your edit, usually without losing the page. Then
   Settings → Look & sound → Language · 语言 → 简体中文, ask again, and switch back to English.

**You're done when** the chip answers correctly in both languages, `npx vitest run` is green, and you can
explain why `tests/i18n.test.ts` failed before step 6.

<details><summary>Solution</summary>

`src/components/PetChat.tsx` (changed parts only):

```tsx
import { prettyDate, weekday } from "../../shared/dates";

type Ask = "stats" | "trends" | "todos" | "quote" | "4d" | "toto" | "weekend";

const CHIPS: { id: Ask; label: string; ask: string }[] = [
  // ...the six existing chips...
  { id: "weekend", label: N("📅 Weekend"), ask: N("📅 How long until the weekend?") },
];

// in answer():
      case "weekend":
        return weekend();

// next to quote():
  function weekend() {
    const wd = weekday(state.today); // 0 = Monday … 6 = Sunday
    if (wd >= 5) return <>{t("It's the weekend! 🎉 Rest well and have fun.")}</>;
    const n = 5 - wd; // days until Saturday
    return (
      <>
        <p className="pc-lead">{tp(n, "The weekend starts in {n} day.", "The weekend starts in {n} days.")}</p>
        <p className="tiny muted" style={{ margin: 0 }}>
          {t("Keep going, you're nearly there! 💪")}
        </p>
      </>
    );
  }
```

`src/i18n/zh/pet.ts` (add inside the object):

```ts
  "📅 Weekend": "📅 周末",
  "📅 How long until the weekend?": "📅 还有多久到周末？",
  "It's the weekend! 🎉 Rest well and have fun.": "周末到啦！🎉 好好休息，玩得开心。",
  "The weekend starts in {n} day.": "还有{n}天就到周末。",
  "The weekend starts in {n} days.": "还有{n}天就到周末。",
  "Keep going, you're nearly there! 💪": "加油，快到了！💪",
```

Stretch, the exhaustiveness check: add a `default` to the `switch` in `answer`. If an `Ask` value has no
`case`, `id` isn't `never` there and `tsc` reports `Type '"weekend"' is not assignable to type 'never'`.

```tsx
      default: {
        const unhandled: never = id; // compile error if an Ask has no case above
        return unhandled;
      }
```

Why it uses `state.today` and not `new Date()`: the game's "today" respects your time zone and day-start
hour, so the pet agrees with the rest of the app.
</details>

**Clean up:**

```powershell
git restore .                     # drop uncommitted edits
git switch main
git branch -D learn/react-pet-weekend
```

Stop the dev server with `Ctrl+C` when you're finished.

## Transfer it: beyond this app

- **Chat UIs for LLM apps.** The skeleton is identical: a `msgs` array, a "typing" flag, a busy guard,
  functional updates and an `aria-live` log. For streaming, append each chunk to the *last* message with a
  functional update. Store `{ role, content }` data, not JSX, so you can persist history and send it back
  to the model. The Vercel AI SDK's `useChat` is this pattern packaged.
- **Streamlit, Gradio, Dash.** Streamlit reruns the script; its `st.fragment` limits a rerun to one part of
  the page, which is what a component boundary gives you in React. Dash makes the dependency graph explicit
  (callbacks with Inputs/Outputs); React makes it implicit through state. Once a Streamlit app needs
  per-row busy states or a custom widget, you're writing React anyway (custom components).
- **Vue, Svelte, Solid.** Same components, props and one-way data flow. The difference is reactivity:
  they track which values a piece of UI reads (signals) and update just that, so there are no hook rules
  and no re-running whole functions. The concepts carry over; the syntax doesn't.
- **Next.js.** Plain React plus file-based routing instead of hash routing, and server components that
  render on the server. Everything in this lesson applies unchanged inside a client component.
- **Contract tests.** `tests/i18n.test.ts` scans the codebase and asserts an invariant ("every visible text
  has a translation"). The same move works for data: a test that every column in a dbt model is documented,
  or every prompt template has an eval case.
- **Human-in-the-loop review screens.** Lists with stable keys, per-row busy flags (`QuestRow`'s `mine`),
  and disabled buttons while a decision is saving are exactly what an "approve the agent's action" queue needs.

## Check your understanding

1. In `PetChat`, why is `busy` a ref while `typing` is state?
2. Inside the 450 ms timeout, why is `setMsgs((m) => [...m, x])` correct and `setMsgs([...msgs, x])` a bug?
3. You open the app in dev and see `GET /api/auth/me` twice in the Network tab. Bug or not?
4. What does `key={sub}` on `<Quests sub={sub} key={sub} />` do?
5. You change the language while the chat is open. What happens to the conversation, and why?

<details><summary>Answers</summary>

1. `typing` must redraw the screen (show the dots, disable the chips), so it's state. `busy` only has to be
   *read* correctly by every handler, including old "Again" buttons holding stale closures, and must not
   cause a render: a ref.
2. The closure's `msgs` is the list from the render in which `ask` ran, *before* the "me" message was
   added. Copying it would drop the question. The functional form receives the latest list.
3. Not a bug: StrictMode runs effects twice in development (`App`'s `useEffect(() => loadMe(), …)`).
   Production runs it once. Effects should be safe to repeat; `GameProvider`'s `loadingRef` guard and
   `usePlayLink` (which removes `?play=` on the first run) are examples.
4. A different `sub` is a different key, so React unmounts the old `Quests` and mounts a fresh one: each
   tab starts with clean local state.
5. It's gone. `LangRoot` changes its `Fragment` key, which remounts the whole app; `PetStage`'s `chat` state
   resets to `false`, so the chat closes and its history is discarded.
</details>

## Go deeper

- [react.dev: Learn React](https://react.dev/learn): the official tutorial; do "Thinking in React" first.
- [Thinking in React](https://react.dev/learn/thinking-in-react): how to split a screen into components and find the minimal state.
- [State: a component's memory](https://react.dev/learn/state-a-components-memory) and [Render and commit](https://react.dev/learn/render-and-commit): what "re-render" really means.
- [You might not need an effect](https://react.dev/learn/you-might-not-need-an-effect): the most useful page for avoiding effect bugs.
- [Referencing values with refs](https://react.dev/learn/referencing-values-with-refs): refs vs state, with the stale-closure trap.
- [Rendering lists](https://react.dev/learn/rendering-lists) and [Preserving and resetting state](https://react.dev/learn/preserving-and-resetting-state): keys, and keys as a reset.
- [StrictMode reference](https://react.dev/reference/react/StrictMode): exactly what runs twice and why.
- [TypeScript handbook: narrowing](https://www.typescriptlang.org/docs/handbook/2/narrowing.html): unions, `switch` and the `never` exhaustiveness check.
- [React Developer Tools](https://react.dev/learn/react-developer-tools): browser extension to inspect components, props and state live.
- [Streamlit main concepts](https://docs.streamlit.io/get-started/fundamentals/main-concepts) and [fragments](https://docs.streamlit.io/develop/concepts/architecture/fragments): the rerun model to compare against.

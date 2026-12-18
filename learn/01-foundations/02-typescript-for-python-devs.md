# 02 · TypeScript for Python devs

> **Time:** ~3 h · **Before this:** [00 · Setup](00-setup-and-orientation.md); keep
> [the Python → TypeScript cheat-sheet](../cheatsheets/python-to-typescript.md) open ·
> **You'll be able to:** read any file in this repo; write and test a pure TypeScript function; explain
> what the type checker does and doesn't guarantee; avoid the JavaScript traps that bite Python people.

## Why this matters

TypeScript is now the second language of AI engineering. LLM app tooling (the Anthropic and OpenAI
TypeScript SDKs, the Vercel AI SDK, most MCP servers, LangChain.js) and every web UI you'll ever put in
front of a model are written in it. The good news: if you write typed Python with mypy or Pydantic, you
already think the right way. This lesson maps what you know onto TypeScript and flags what's different.

## Concepts

### Types vs type hints

| | Python + mypy | TypeScript |
|---|---|---|
| Who checks? | `mypy`, a separate tool; Python ignores hints at runtime | `tsc`; types are erased when compiled to JavaScript |
| Runtime checks? | none (unless Pydantic) | none (unless zod or hand-written guards) |
| Here | — | `npm run typecheck` runs `tsc` twice (see below) |

Same deal in both languages: **types are a compile-time promise, not a runtime guarantee.** Data that
crosses a boundary (JSON from a request, a database row, an LLM's output) must be validated at runtime.
This repo does that by hand: `bandsProblem(x: unknown)` in [shared/emaplan.ts](../../shared/emaplan.ts)
takes `unknown` and checks every field before trusting it.

### Structural typing

TypeScript compares **shapes**, not class names, like Python's `typing.Protocol`:

```ts
export interface Pt { date: string; value: number }      // src/insights.ts
const p = { date: "2026-01-05", value: 61.2, note: "x" };
weightMove([p], 7);   // fine: p has every field Pt needs (extra fields are allowed for variables)
```

### Interfaces, type aliases, unions and narrowing

```ts
export type Priority = "do" | "schedule" | "delegate" | "later";   // shared/priority.ts: a union of literals
export type Rarity = (typeof RARITIES)[number];                     // shared/levels.ts: derived from data
export type Fx = { t: "ap"; v: number } | { t: "levelup"; level: number; title: string } | ...;  // shared/types.ts
```

A **union** (`A | B`) is `typing.Union` / `A | B` in Python. A union of literals is like `Literal["do",
"schedule"]`, and the checker rejects `"urgent"`. `Fx` is a **discriminated union**: every variant has a
`t` field with a unique literal, so `switch (fx.t) { case "levelup": ... }` *narrows* the type and lets
you use `fx.level` only in that branch. Narrowing also happens with `typeof x === "string"`,
`x === null`, `Array.isArray(x)` and custom **type guards**:

```ts
export const isLang = (x: unknown): x is Lang => x === "en" || x === "zh";   // shared/i18n.ts
```

`x is Lang` is like Python's `TypeGuard[Lang]`: after `if (isLang(v))`, `v` is a `Lang`.

### Optional, null and undefined

JavaScript has **two** "nothing" values. `undefined` = never set (missing key, missing argument);
`null` = deliberately empty (what SQL `NULL` and JSON `null` become). `field?: T` means "may be
missing", `T | null` means "present but maybe empty". Two operators handle them:

```ts
s.values.find((v) => ...)?.value ?? null      // src/util.ts valueOn: optional chaining, then a default
```

`a?.b` is `a.b` unless `a` is null/undefined (then `undefined`). `x ?? y` is `y` only when `x` is
null/undefined; `x || y` is `y` whenever `x` is *falsy* (`0`, `""`, `NaN` too). With numbers, `||` is a
bug waiting: `0 || 10` is `10`.

### Generics and `as const`

```ts
export function readCache<T>(key: string): T | null { ... }   // src/api.ts; like def f(k) -> T | None with TypeVar T
const s = await api<GameState>(g("state"));                    // src/store.tsx: "trust me, it's a GameState"
export const RARITIES = ["common", "rare", "epic", "legendary"] as const;   // shared/levels.ts
```

`api<GameState>` is an unchecked promise about the JSON's shape, the TypeScript equivalent of
`cast(GameState, resp.json())`. `as const` freezes a literal so TypeScript keeps the exact values
(`readonly ["common", ...]` instead of `string[]`); `(typeof RARITIES)[number]` then derives the union
type from the data, so the list and the type can never drift apart.

### Modules, imports and exports

Every file is a module. Names are private unless `export`ed; you import them by relative path, without
the `.ts` extension: `import { bmi, ema } from "../shared/health";`. `import type { ... }` imports
something used only as a type (erased at compile time). `export default` exists (`App.tsx`) but named
exports are easier to search for.

### Promises and async/await vs asyncio

```ts
const characters = await Promise.all(chars.map(async (ch) => ({ ...ch, summary: await internal(...) })));
```

That's `asyncio.gather(*(f(ch) for ch in chars))` (from `app.get("/api/account")` in
[worker/index.ts](../../worker/index.ts)). A `Promise<T>` is roughly an `asyncio.Task`. Two differences:
JavaScript *always* has an event loop running (no `asyncio.run`), and calling an `async` function
**starts it immediately**, whereas a Python coroutine does nothing until awaited. A promise nobody awaits
still runs; its errors may go unnoticed. The repo marks deliberate fire-and-forget with `void`
(`void api(...)` in `src/App.tsx`).

### Packaging: npm vs pip

| Python | Node / npm |
|---|---|
| `pyproject.toml` | `package.json` (deps, `scripts`, `"type": "module"`) |
| `poetry.lock` / `uv.lock` / pinned requirements | `package-lock.json` (commit it) |
| venv `site-packages` | `node_modules/` (per project, git-ignored) |
| `pip install x` / `uv add x` | `npm install x` (`-D` for dev-only tools) |
| `uv sync --frozen` | `npm ci` |
| `make test` / `uv run pytest` | `npm run test` (`scripts` in `package.json`) |

Version ranges: `"hono": "^4.13.13"` means "4.x.y, at least 4.13.13" (semver caret). The lock file pins
the exact version actually installed.

### Why two `tsconfig` files

```
tsconfig.json         lib: ES2023 + DOM     types: vite/client          include: src, shared, vite.config.ts
tsconfig.worker.json  lib: ES2023 (no DOM)  types: @cloudflare/workers-types   include: worker, shared
```

The browser has `document`, `window` and `localStorage`; a Cloudflare Worker has none of them but has
`D1Database`, `DurableObject` and friends. One config per runtime means a UI file can't accidentally call
a Worker API and vice versa. **`shared/` is in both**, so it's checked twice and must only use what both
runtimes have: that's the guarantee behind "pure code shared by client and server". Both configs use
`"strict": true` (the equivalent of `mypy --strict`).

One honest gap: `tests/` is in **neither** `include` list, so `npm run typecheck` doesn't check test files,
and vitest strips types without checking them. A type error in a test only shows up in VS Code.

### JavaScript gotchas for Python people

| Trap | Example | Do this |
|---|---|---|
| `==` converts types | `"5" == 5` is `true` | Always `===` / `!==` (the repo does) |
| Truthiness | `[]` and `{}` are truthy; `0`, `""`, `NaN` are falsy | Test lengths and nulls explicitly |
| One number type | `0.1 + 0.2` → `0.30000000000000004`; integers exact only to 2^53 | Round for display (`fmt` in `src/util.ts`); `BigInt` if needed |
| `sort()` sorts as text, in place | `[10, 9, 1].sort()` → `[1, 10, 9]` | `[...xs].sort((a, b) => a - b)` |
| Integer division | `7 / 2` → `3.5` | `Math.floor`, `Math.trunc`, `Math.round` |
| Dates | `new Date("2026-12-18")` is UTC midnight but `new Date("2026-12-18T00:00")` is *local*; months count from 0 | This repo stores dates as `"YYYY-MM-DD"` strings and does maths in UTC (`addDays` in `shared/dates.ts`) |
| Missing keys | `obj.typo` is `undefined`, no `KeyError` | Let types catch it; use `?.` and `??` deliberately |

## Tour: where this lives in AP Life Quest

1. **[shared/priority.ts](../../shared/priority.ts):** a literal union (`Priority`), an `interface` with
   doc comments, a typed lookup table `Record<Priority, PriorityInfo>`, and `priorityOf`, which narrows an
   untrusted `string | null | undefined` into `PriorityInfo | null` with `Object.hasOwn`. Notice
   `todoPay` returns an object `{ mult, tag }`, the TypeScript habit where Python would return a tuple.

2. **[shared/health.ts](../../shared/health.ts):** the simplest possible pure functions. `ema(values,
   period)` is a hand-written exponential moving average; compare it with
   `pd.Series(values).ewm(span=period, adjust=False).mean()`: the same `alpha = 2 / (period + 1)`.
   `bmiBand` returns a small object whose `tone` is the union `"good" | "warn" | "bad"`.

3. **[shared/emaplan.ts](../../shared/emaplan.ts):** validation at a boundary. `bandsProblem(x: unknown)`
   checks a user-supplied list field by field (`typeof`, `Number.isInteger`, a regex) and returns an
   error message or `null`; `bandsOf` falls back to defaults when the saved value is invalid.
   `whatIfToday` takes a single destructured options object with a default (`period = 30`), the TypeScript
   stand-in for Python keyword arguments. `ema(prior, period).at(-1)!` uses `.at(-1)` (Python's `[-1]`)
   and `!`, a non-null assertion: "I know this isn't undefined" (true because `prior.length` was checked).

4. **`randInt` in [src/petchat.ts](../../src/petchat.ts):**

   ```ts
   const cryptoU32 = () => crypto.getRandomValues(new Uint32Array(1))[0];

   export function randInt(n: number, rnd: () => number = cryptoU32): number {
     const limit = Math.floor(0x1_0000_0000 / n) * n;
     let x = rnd();
     while (x >= limit) x = rnd();
     return x % n;
   }
   ```

   Three lessons in seven lines: a **function type** (`() => number`) as a parameter, which is dependency
   injection for randomness so [tests/petchat.test.ts](../../tests/petchat.test.ts) can pass a fixed
   sequence (the `seq(...)` helper); **rejection sampling**, because `x % n` alone would be biased
   whenever 2^32 isn't a multiple of `n`; and `const` vs `let` (`let` only where reassigned).

5. **[tests/petchat.test.ts](../../tests/petchat.test.ts):** vitest reads like pytest.
   `describe("quick picks", () => { it("...", () => { expect(x).toBe(y) }) })` ↔ a test class with
   `def test_...: assert x == y`. `toBe` is identity (`is` for objects, `==` for numbers and strings);
   `toEqual` is deep equality (Python's `==` on lists and dicts).

## Lab: a median helper, test-first (~45 min)

**Goal:** add a pure `median` function to `shared/` with a vitest test, watch two classic JavaScript bugs
fail the test, then let the type checker prevent one of them for good.

1. **Branch.** `git status` (note any changes already there), then `git switch -c learn/typescript`.
   Never commit to `main`, push or deploy from this branch.
2. **Check it doesn't exist yet:** search the repo for `median` (`Ctrl+Shift+F`). `shared/health.ts` has
   `ema` and `sma` (and `src/insights.ts` a private `avg`), but no median.
3. **Write the test first**, `tests/stats.test.ts`:

   ```ts
   import { describe, expect, it } from "vitest";
   import { median } from "../shared/stats";

   describe("median", () => {
     it("is null for an empty list", () => {
       expect(median([])).toBeNull();
     });
     it("picks the middle of an odd-length list", () => {
       expect(median([3, 1, 2])).toBe(2);
     });
     it("averages the two middle values of an even-length list", () => {
       expect(median([4, 1, 3, 2])).toBe(2.5);
     });
     it("sorts numbers as numbers, not as text", () => {
       expect(median([10, 9, 1])).toBe(9);
     });
     it("leaves the caller's array alone", () => {
       const xs = [3, 1, 2];
       median(xs);
       expect(xs).toEqual([3, 1, 2]);
     });
   });
   ```

4. **Write the "obvious" version**, `shared/stats.ts`, exactly as a Python habit would:

   ```ts
   /** The middle value (mean of the two middle values for an even count); null for an empty list. */
   export function median(values: number[]): number | null {
     if (values.length === 0) return null;
     const xs = values.sort();
     const mid = Math.floor(xs.length / 2);
     return xs.length % 2 === 1 ? xs[mid] : (xs[mid - 1] + xs[mid]) / 2;
   }
   ```

   Run `npx vitest run tests/stats.test.ts`. Read both failures carefully.
5. **Make the bug impossible.** Change the parameter to `values: readonly number[]` and run
   `npm run typecheck`. Then fix the function until both the type check and the tests pass.
6. **Break it on purpose.** Add `export const pageTitle = () => document.title;` to `shared/stats.ts`
   and run `npm run typecheck`. Which of the two `tsc` runs fails, and why? Remove the line again.
7. Run the whole suite: `npx vitest run`.

**You're done when** `npx vitest run` and `npm run typecheck` both pass with your `shared/stats.ts` and
`tests/stats.test.ts`, and you can explain each failure you saw.

<details><summary>Solution</summary>

Step 4 fails two tests: `expected 10 to be 9` (`sort()` compared `"10" < "9"` as text) and
`expected [ 1, 2, 3 ] to deeply equal [ 3, 1, 2 ]` (`sort()` sorts in place, mutating the caller's
array, unlike Python's `sorted()`).

Step 5: `tsc` reports `Property 'sort' does not exist on type 'readonly number[]'`: a `readonly` array
type has no mutating methods, so the in-place bug can't compile. The fix:

```ts
// Small statistics helpers. Pure: no I/O and no browser or Worker globals, so both sides can use them.

/** The middle value (mean of the two middle values for an even count); null for an empty list. */
export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const xs = [...values].sort((a, b) => a - b); // copy, then sort as numbers
  const mid = Math.floor(xs.length / 2);
  return xs.length % 2 === 1 ? xs[mid] : (xs[mid - 1] + xs[mid]) / 2;
}
```

Step 6: only the **Worker** run (`tsc -p tsconfig.worker.json`) fails, with `Cannot find name 'document'`.
`shared/` is compiled for both runtimes and the Worker has no DOM. That's the two-tsconfig design doing
its job.

Step 7: all test files pass (one more file and five more tests than before). The new file has no `t()`
calls, so the translation test isn't affected.

Stretch: add `mad(values)` (median absolute deviation, a robust spread measure for outlier detection)
that reuses `median`, with its own tests.
</details>

**Clean up:** `git restore .` doesn't remove *new* files, so delete them first, then leave the branch:

```powershell
Remove-Item shared/stats.ts, tests/stats.test.ts
git status            # should show nothing from this lab
git switch main
git branch -D learn/typescript
```

## Transfer it: beyond this app

- **Pydantic ↔ zod.** Static types describe; runtime validators enforce. In TypeScript, zod (or Valibot,
  ArkType) gives you Pydantic's "parse, don't validate" and derives the static type from the schema, as
  `as const` did above. Use it wherever untrusted JSON enters, especially LLM tool-call arguments.
- **LLM and agent tooling.** The Anthropic and OpenAI TypeScript SDKs, the Vercel AI SDK and the MCP
  TypeScript SDK all describe tools with typed schemas. Reading their types is reading their docs.
- **Typed Python benefits from the same habits:** `Literal` unions instead of loose strings, `TypedDict`
  or dataclasses for shapes, `Protocol` for structural typing, `Sequence[float]` (read-only) instead of
  `list[float]` for parameters you won't mutate, `mypy --strict` in CI.
- **Pure functions + injected randomness** (`randInt(n, rnd)`) is how you make simulations, samplers and
  data augmentation testable: pass a seeded generator (`np.random.default_rng(seed)`) instead of calling
  global randomness.
- **Test-first for numeric code.** Small hand-checked cases (empty, odd, even, unsorted, ties) catch
  more bugs in metrics and feature code than eyeballing a notebook plot.

## Check your understanding

1. `api<GameState>(g("state"))` compiles. Does it guarantee the server returned a valid `GameState`?
2. Why is `x ?? 0` safer than `x || 0` for a calorie count?
3. A function in `shared/` calls `localStorage.getItem`. What happens, and where should that code live?
4. What does `(typeof RARITIES)[number]` give you, and why derive it instead of writing the union by hand?
5. In Python, `asyncio.gather(f(), g())` runs both concurrently. What's the TypeScript equivalent, and
   what's different about when `f()` starts?

<details><summary>Answers</summary>

1. No. The type argument is an unchecked assertion about JSON from the network. It's acceptable here
   because the same team writes both sides from shared types (`shared/types.ts`); for third-party or
   LLM-generated data, validate at runtime.
2. A logged value of `0` is real data; `||` would replace it, `??` only replaces `null`/`undefined`.
3. `npm run typecheck` fails on the Worker config (`localStorage` doesn't exist there). Browser storage
   code belongs in `src/` (see `readCache` in `src/api.ts`).
4. The union `"common" | "rare" | "epic" | "legendary"`, computed from the array. Add a rarity to the
   list and the type updates itself: one source of truth.
5. `await Promise.all([f(), g()])`. In TypeScript `f()` starts running the moment you call it; the
   `await` only waits for the result. A Python coroutine object does nothing until it's awaited or
   scheduled.
</details>

## Go deeper

- [TypeScript Handbook: The Basics](https://www.typescriptlang.org/docs/handbook/2/basic-types.html) — start here, then follow the handbook's order.
- [TypeScript Handbook: Narrowing](https://www.typescriptlang.org/docs/handbook/2/narrowing.html) — unions, type guards and discriminated unions.
- [TypeScript Handbook: Generics](https://www.typescriptlang.org/docs/handbook/2/generics.html) — `<T>` explained properly.
- [TSConfig reference: strict](https://www.typescriptlang.org/tsconfig/#strict) — what the repo's `"strict": true` switches on.
- [Announcing TypeScript 7.0](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/) — the native compiler this repo uses (`typescript` ^7).
- [MDN: Using promises](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Using_promises) and [async function](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/async_function) — the event-loop model.
- [MDN: Array.prototype.sort()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/sort) — why the default sort compares strings.
- [Vitest: Getting started](https://vitest.dev/guide/) — the pytest of this repo.
- [zod](https://zod.dev/) — runtime schemas with inferred static types, the closest thing to Pydantic.
- [mypy: Protocols and structural subtyping](https://mypy.readthedocs.io/en/stable/protocols.html) — the Python side of structural typing.

Next: [03 · Git and GitHub](03-git-and-github.md).

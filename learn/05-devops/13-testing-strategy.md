# 13 · Testing strategy

> **Time:** ~3 h · **Before this:** [02 · TypeScript for Python devs](../01-foundations/02-typescript-for-python-devs.md),
> [09 · Migrations, backups and data safety](../03-databases/09-migrations-backups-data-safety.md) ·
> **You'll be able to:** name the app's test layers and what each one catches; write a vitest test before
> the code it tests; run and read the end-to-end suite on scratch data; judge what a small project can
> safely leave untested.

## Why this matters

A test suite is an executable description of what "working" means. For a data scientist it's the difference
between "the notebook ran once" and "the pipeline still gives the right answer after anyone changes it".
In the agentic era it matters even more: an AI coding agent writes code faster than you can read it, and the
tests are what make its output trustworthy. AP Life Quest was built mostly by an agent; its rules
(translations, contrast, money maths, privacy) survive because they're **tests**, not wishes.

## Concepts

### Layers, cheapest first

```
                    ▲ slower, more realistic, fewer
   visual sweep     │  real browser, screenshots, a human looks           (ui-sweep.cjs)
   end-to-end API   │  real server + database over HTTP, ≈230 checks       (tests/api-regression.mjs)
   contract tests   │  scan the source for rules ("every text is translated")  (tests/i18n.test.ts)
   unit tests       │  pure functions, milliseconds, 96 tests              (tests/*.test.ts, vitest)
   type checking    │  whole program, no running at all                    (tsc, two configs)
                    ▼ faster, cheaper, more of them
```

Push each check as low as it can go: a bug a type or unit test can catch should never need the e2e suite.

### vitest for pytest users

| pytest | vitest |
|---|---|
| `def test_adds_up():` in `test_x.py` | `it("adds up", () => { … })` in `x.test.ts`, grouped by `describe(…)` |
| `assert f(2) == 4` | `expect(f(2)).toBe(4)` (same value/identity) |
| `assert result == [1, 2]` | `expect(result).toEqual([1, 2])` (deep equality) |
| `pytest.raises(ValueError)` | `expect(() => f()).toThrow()` |
| `pytest -k balance` | `npx vitest run balance` (filters by file name) |
| `monkeypatch` / fixtures | pass the dependency in (below), or `vi.fn()` / `vi.spyOn` |

### Testable code takes its dependencies as arguments

`randInt(n, rnd = cryptoU32)` in [src/petchat.ts](../../src/petchat.ts) uses real crypto randomness by
default, but a test can pass a fake `rnd` that returns chosen numbers. Same trick as passing a seeded
`np.random.Generator` into a function instead of calling the global RNG: deterministic tests, no mocking.

### Kinds of test worth knowing by name

- **Example test:** one input, one expected output.
- **Property-style test:** many (random) inputs, checking an invariant that must always hold ("TOTO is 6
  different numbers between 1 and 49"). Hypothesis in Python does this properly, with shrinking.
- **Contract test:** checks an agreement between parts (UI text ↔ dictionary), often by scanning code.
- **Regression test:** written right after a bug, so the bug can't come back.
- **Mutation testing:** deliberately break the code; a good suite must fail. You'll do it by hand in the lab.

## Tour: where this lives in AP Life Quest

1. **Type checking is the first test.** `npm run typecheck` is `tsc -p tsconfig.json && tsc -p
   tsconfig.worker.json` ([package.json](../../package.json)). [tsconfig.json](../../tsconfig.json) covers
   `src` and `shared` with the browser's `DOM` types; [tsconfig.worker.json](../../tsconfig.worker.json) covers
   `worker` and `shared` with Cloudflare's types and **no DOM**. `shared/` is checked twice, so code that
   would only work in a browser (like `document.title`) can't sneak into code the server also runs. Note that
   `tests/` is in neither list: vitest strips types without checking them.

2. **Unit tests.** [vitest.config.ts](../../vitest.config.ts) runs `tests/**/*.test.ts` in plain Node
   ("no Cloudflare plugin needed"). `npx vitest run` runs 10 files, 96 tests, in about 3 seconds. Most target
   `shared/`, because pure functions are the cheapest thing to test well:
   [tests/shared.test.ts](../../tests/shared.test.ts) pins the XP curve, the game-day rule ("treats the hours
   before day_start_hour as yesterday"), pricing, voucher rules and repeats.

3. **Randomness, tested two ways.** [tests/petchat.test.ts](../../tests/petchat.test.ts) first feeds `randInt`
   exact numbers to test the edge of its rejection sampling, then switches to property-style loops:

   ```ts
   it("TOTO is 6 different numbers from 1 to 49, smallest first", () => {
     const seen = new Set<number>();
     for (let i = 0; i < 1000; i++) {
       const xs = toto();
       expect(xs).toHaveLength(6);
       expect(new Set(xs).size).toBe(6);
       expect(xs.every((n) => Number.isInteger(n) && n >= 1 && n <= 49)).toBe(true);
       expect([...xs].sort((a, b) => a - b)).toEqual(xs);
       xs.forEach((n) => seen.add(n));
     }
     expect(seen.size).toBe(49); // every number can come up
   });
   ```

4. **A contract test that reads the source.** [tests/i18n.test.ts](../../tests/i18n.test.ts) walks `src/` and
   `shared/`, strips comments, finds every `t(`, `tp(`, `tx(` and `N(` call, and asserts the Chinese
   dictionary "covers every text the app translates", "keeps the same {slots} as the English" and "has no
   stale screen entries". Nobody has to remember the rule; forgetting fails the build.
   [tests/themes.test.ts](../../tests/themes.test.ts) does the same for colour contrast: accessibility as a test.

5. **The end-to-end API suite.** [tests/api-regression.mjs](../../tests/api-regression.mjs) is a plain Node
   script, no framework: an `ok(cond, msg)` helper prints `PASS`/`FAIL`, a `client()` per user keeps its own
   cookie, and 429 answers are waited out (the app allows 120 changes a minute per character). It runs top to
   bottom through sections (accounts, invites and isolation, the game, Big 3, reminders, pictures, save points,
   notebook, 2FA, security regressions, v1 import) and exits with code 1 if anything failed. It needs a
   **fresh** database because its first checks claim the owner account, which only works when no user exists.
   It reads the setup password from `AP_DEV_PASSWORD`. The id-reuse bug from lesson 08 has its regression check:

   ```js
   const reused = (await post("/data/quests", { type: "todo", title: "Brand new to-do", priority: "later" })).data.data.id;
   s = await state();
   ok(!s.log.some((l) => l.quest_id === reused) && s.stats.quests_done === doneWith,
      `a new quest never inherits a deleted quest's completions (id ${reused}${reused === oldQ ? ", reused" : ""})`);
   ```

6. **Visual sweep.** [.claude/tools/ui-sweep.cjs](../../.claude/tools/ui-sweep.cjs) drives Microsoft Edge with
   Playwright over every page, at phone (390 px) and desktop (1280 px) widths, day and night, in English and
   Chinese. It reports leftover English, unfilled `{slots}`, sideways overflow and console errors, and saves
   screenshots for a human to look at. It lives under `.claude/` because the AI agent runs it before each
   hand-over, but it's an ordinary Node script (see its header for setup).

7. **What's missing, on purpose.** No CI server (everything runs locally; `npm run deploy` starts with
   `npm run check`, so a failing unit test blocks a deploy), no React component tests, no coverage numbers,
   and the e2e suite runs by hand. For one owner and a few invited users that's a sound trade: the riskiest
   logic is pure and unit-tested, the API is covered end to end, and the UI is checked visually. The cost is
   that it depends on discipline. [Lesson 14](14-build-deploy-operate.md)'s lab adds the missing CI.

8. **Tests as guardrails for an AI agent.** [CLAUDE.md](../../CLAUDE.md) tells the agent to run typecheck,
   unit tests, build, the e2e suite and the visual sweep before handing over, and the owner only says "merge
   and ship" after that. An agent can't argue with a red test, and rules encoded as tests (translations,
   contrast) don't depend on the agent remembering them. With CI and a protected branch, "can't merge what
   fails" becomes literal. More in [lesson 15](../06-agentic-engineering/15-agentic-ai-engineering.md).

## Lab: test first, then the whole suite (~60 min)

**Goal:** write a failing test for a small pure function, make it pass, then run the e2e suite on scratch
data and read it. Stretch: break the id-reuse fix and watch a test catch it.

**Part 1: test-first `runningBalance` (20 min).** The function: given ledger entries (`ap`, `voided`) in
order, return the balance after each entry, skipping voided ones. It's lesson 08's window function, in
TypeScript.

1. `git switch main`, then `git switch -c learn/testing`.
2. Write `tests/balance.test.ts` **first**, importing `runningBalance` from `../shared/balance`. At least: an
   empty list gives `[]`; `+10, -4, +25` gives `[10, 6, 31]`; a voided `99` in the middle keeps its place but
   adds nothing; the last value equals the plain sum of non-voided `ap`.
3. Run `npx vitest run balance`. Red: the module doesn't exist. Read the error.
4. Create `shared/balance.ts` with the type and a stub that returns `[]`. Run again: now red **for the right
   reason** (assertion failures, with "expected [] to deeply equal [10, 6, 31]").
5. Implement it. Green. Then run `npx vitest run` (everything) and `npm run typecheck`.

**Part 2: the e2e suite on a fresh scratch database (25 min, mostly waiting).**

1. With no dev server running: delete `.wrangler/e2e-state`, then
   `npx wrangler d1 migrations apply ap-life-quest-db --local --persist-to .wrangler/e2e-state`.
2. Terminal 1: `$env:APLQ_STATE=".wrangler/e2e-state"; npm run dev`.
3. Terminal 2: `$env:APLQ_STATE=".wrangler/e2e-state"; $out = npm run test:api; $out | Select-Object -Last 3`.
   If "owner claims the castle" fails, your local setup password isn't the suite's default: also set
   `$env:AP_DEV_PASSWORD` to it in terminal 2 and start again from step 1.
4. Read it: `($out | Select-String '^PASS').Count`, `$out | Select-String '^FAIL'`, and
   `$out | Select-String 'inherits'`. Check `$LASTEXITCODE` right after the run (0 = all passed).

**Stretch: mutation by hand (15 min).** Stop the server. In `worker/crud.ts`, comment out the first line of
`RETIRE_QUEST` (the `quest_log` update). Run `npx vitest run`: still green. Fresh scratch database again
(Part 2, step 1), restart the server, rerun the suite.

**You're done when** your four unit tests pass alongside the existing ones, typecheck is clean, the e2e run
ends with `ALL PASSED`, and you can say which layer caught the stretch mutation and why the unit tests didn't.

<details><summary>Solution</summary>

`tests/balance.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { runningBalance } from "../shared/balance";

describe("runningBalance", () => {
  it("is empty when there are no entries", () => {
    expect(runningBalance([])).toEqual([]);
  });
  it("adds earnings and spending up in order", () => {
    expect(runningBalance([{ ap: 10, voided: 0 }, { ap: -4, voided: 0 }, { ap: 25, voided: 0 }])).toEqual([10, 6, 31]);
  });
  it("skips voided entries but keeps their place", () => {
    expect(runningBalance([{ ap: 10, voided: 0 }, { ap: 99, voided: 1 }, { ap: 5, voided: 0 }])).toEqual([10, 10, 15]);
  });
  it("ends at the same total as the app's SUM over non-voided rows", () => {
    const rows = [{ ap: 3, voided: 0 }, { ap: -1, voided: 1 }, { ap: 7, voided: 0 }];
    const sum = rows.filter((r) => !r.voided).reduce((n, r) => n + r.ap, 0);
    expect(runningBalance(rows).at(-1)).toBe(sum);
  });
});
```

`shared/balance.ts`:

```ts
export interface LedgerEntry {
  ap: number;
  voided: number;
}

/** The AP balance after each ledger entry, in order. Voided entries add nothing. */
export function runningBalance(entries: LedgerEntry[]): number[] {
  let total = 0;
  return entries.map((e) => (total += e.voided ? 0 : e.ap));
}
```

Why the stub step matters: a test that has never failed might not be testing anything. Seeing it fail on an
assertion proves it can. The i18n contract test still passes: `shared/balance.ts` has no screen text.

Stretch: `npx vitest run` stays green (96 tests), but the e2e run ends `6 FAILED` (checked live). The root
failure is *"a new quest never inherits a deleted quest's completions (id N, reused)"*: the new to-do takes the
deleted habit's id and the old completion still points at it. The other five are knock-on failures in the
"promises" checks (*"a to-do can be promised for today"* and four after it): that to-do already counts as
done, so it can't be promised. Reading a test report means finding the *first* failure and asking which later
ones follow from it. Unit tests can't see this bug: it lives in SQL running against a real database, which
only the e2e layer exercises. A cheaper guard would be an integration test that runs `RETIRE_QUEST` on an in-memory SQLite.
</details>

**Clean up:** stop the server. `git restore .` (undoes the stretch edit), then delete your two new files,
which git doesn't track yet: `Remove-Item tests/balance.test.ts, shared/balance.ts`. `git status` should be
clean. Then `git switch main` and `git branch -D learn/testing`. The scratch database can stay.

## Transfer it: beyond this app

- **pytest, same pyramid.** Pure transforms get unit tests; a small fixture dataset exercises the whole
  pipeline end to end; `mypy`/`pyright` play the `tsc` role. Pass RNGs, clocks and clients in as arguments
  instead of patching globals.
- **Data contracts.** `i18n.test.ts` is a contract test on code; Great Expectations, pandera, dbt tests and
  Soda do the same for data (column types, null rates, ranges, uniqueness, referential integrity), run as a
  gate before data is published.
- **Golden datasets and regression tests for models.** Freeze a small labelled set; every model or feature
  change must keep its metrics within tolerance, exactly like the e2e suite guards known behaviour.
- **Evals are tests for LLM output.** Exact-match checks, property checks ("valid JSON", "never reveals the
  user's weight"), and model-graded rubrics, run in CI on every prompt or model change. Property-style tests
  like TOTO's are the natural shape for non-deterministic outputs. [Lesson 16](../06-agentic-engineering/16-capstone-llm-pet-reply.md)
  builds one.
- **Hypothesis** brings real property-based testing (with input shrinking) to Python; **Playwright** has a
  Python API, so the visual-sweep idea works for Streamlit or Gradio demos too.
- **Agents need fast, trustworthy gates.** A flaky or slow suite gets skipped by humans and gamed by agents.
  Keep the unit layer under a few seconds and make failures readable.

## Check your understanding

1. Why does `shared/` appear in both tsconfig files?
   <details><summary>Answer</summary>Both the browser UI and the Worker import it. Checking it under the DOM-less worker
   config proves it doesn't use browser-only APIs; checking it under the UI config proves it fits the UI.</details>
2. What makes `randInt` easy to test, and what's the Python equivalent?
   <details><summary>Answer</summary>The random source is a parameter with a default, so a test passes a fake sequence. In
   Python: accept a `random.Random` or `np.random.Generator` argument instead of calling the module-level RNG.</details>
3. Why must the e2e suite start from a fresh database?
   <details><summary>Answer</summary>It begins by claiming the owner account, which only works when no users exist, and later
   checks assume a known starting state (for example the v1 import being available once).</details>
4. Which layer would catch: a missing Chinese translation; a wrong XP curve; a broken login cookie; a button
   overflowing on a phone?
   <details><summary>Answer</summary>The i18n contract test; a unit test; the e2e API suite; the visual sweep.</details>
5. Name one risk of having no CI, and one reason it was acceptable here.
   <details><summary>Answer</summary>Risk: a change pushed without running the checks goes unnoticed. Acceptable: one
   maintainer, and `npm run deploy` itself runs typecheck and unit tests before anything ships.</details>

## Go deeper

- [Vitest: Getting started](https://vitest.dev/guide/) and [the `expect` API](https://vitest.dev/api/expect).
- [Vitest: Mocking](https://vitest.dev/guide/mocking): when passing dependencies in isn't enough.
- [Playwright docs](https://playwright.dev/docs/intro): browser automation for e2e and visual checks.
- [TypeScript: tsconfig reference](https://www.typescriptlang.org/tsconfig/): what `include`, `lib` and `types` do.
- [Martin Fowler: The Practical Test Pyramid](https://martinfowler.com/articles/practical-test-pyramid.html): layers, with examples.
- [Martin Fowler: Contract Test](https://martinfowler.com/bliki/ContractTest.html): the idea behind the i18n test.
- [pytest docs](https://docs.pytest.org/en/stable/): the Python side of everything here.
- [Hypothesis docs](https://hypothesis.readthedocs.io/): property-based testing for Python.
- [Google SRE book: Testing for Reliability](https://sre.google/sre-book/testing-reliability/): testing as a reliability practice.

Next: [14 · Build, deploy and operate](14-build-deploy-operate.md).

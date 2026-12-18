# 15 · Software engineering with AI agents (and building them)

> **Time:** ~3 h · **Before this:** [03 Git](../01-foundations/03-git-and-github.md), [13 Testing strategy](../05-devops/13-testing-strategy.md), [14 Build, deploy & operate](../05-devops/14-build-deploy-operate.md)
> **You'll be able to:** run an AI coding agent like a lead engineer runs a strong junior team; set up the context, guardrails and verification that make agent output trustworthy; and explain the core design choices when *you* build agentic systems.

## Why this matters

AP Life Quest went from v1.0.0 to v2.11.0 (13 releases) in about two months, written almost entirely by an AI coding agent (Claude Code) working with one human owner. That is today's normal, not a stunt. What separates good results from a mess isn't the model; it's the **engineering system around it**: clear specifications, written context, small reviewable changes, tests that act as gates, least-privilege permissions and a human deciding what ships.

These are the same skills that make a senior engineer or tech lead effective with human teams. As an AI engineer you'll also be on the other side: *building* agents for others. The two views reinforce each other, so this lesson covers both.

---

## Concepts

### 1. The engineer's job shifts from typing to specifying and verifying

```
            before                              with agents
  ┌───────────────────────┐          ┌──────────────────────────────┐
  │ think → type → debug  │          │ specify → delegate → VERIFY   │
  │ (most time: typing)   │          │ (most time: spec + review)    │
  └───────────────────────┘          └──────────────────────────────┘
```

Generation is cheap; **trust is expensive**. An agent's claim ("tests pass", "this is safe") is not evidence. The test output, the diff and the running app are evidence. Organise your workflow so evidence is produced automatically.

### 2. Context engineering

A model only knows what's in its context window. Good results need the *right* context: not everything, not nothing.

| Layer | In this repo | Your version in other projects |
|---|---|---|
| Standing project context | [CLAUDE.md](../../CLAUDE.md): stack, rules, workflow, gotchas, history | A short, true CLAUDE.md / AGENTS.md / CONTRIBUTING in every repo |
| Topic docs, loaded on demand | [README.md](../../README.md) §12 and §17, [src/i18n/README.md](../../src/i18n/README.md) | Architecture notes, data dictionaries, runbooks |
| The task itself | "v2.11: Chinese for Singapore + pet chat with 6 questions" + clarifying answers | A ticket with goal, constraints, acceptance criteria |
| Feedback from the world | Typecheck errors, test failures, screenshots | CI results, logs, eval scores |

Rules of thumb: keep standing context **short and accurate** (it's loaded every session, and wrong context is worse than none); link to details instead of pasting them; update it when you ship (CLAUDE.md says so in its first lines). Further reading: [Effective context engineering for AI agents](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents), and how Claude Code loads it: [memory and CLAUDE.md](https://code.claude.com/docs/en/memory).

### 3. Specify outcomes and constraints, then let the agent ask

Strong prompts look like strong tickets:

```
Goal:         What the user can do afterwards (not which files to edit).
Constraints:  Must not break X; no new dependencies; English stays the default; privacy rules.
Acceptance:   Tests that must pass; what the screen must show; performance/cost limits.
Out of scope: What NOT to do.
```

For v2.11, the agent asked three questions before building (starter items in Chinese? chat panel or popup? which kind of quotes?). Clarifying questions are a feature: answer them, or tell the agent to pick sensible defaults and list them.

### 4. Small batches and a human gate

This repo's loop (lesson 03, CLAUDE.md "How we work"):

```
feature branch → agent builds + runs all checks → pushes branch → human tries it
      → "merge and ship" → merge --no-ff + tag → deploy → verify live → push
```

- One feature per branch keeps diffs reviewable and rollbacks trivial (`git revert` of one merge).
- The human gate sits exactly where actions become **hard to reverse or outward-facing** (deploying to the live site). Everything before it is cheap to redo.
- DORA research links small batches and fast feedback to both speed *and* stability ([dora.dev](https://dora.dev)). Agents make small batches cheaper, so use them more, not less.

### 5. Tests are the guardrails that let you delegate

You can only delegate what you can check. In this repo:

| Check | What it catches | Example from this project |
|---|---|---|
| `npm run typecheck` | Wrong types, missing fields, renamed functions | Every agent change runs through it first |
| Unit tests (vitest) | Logic errors in pure code | `tests/petchat.test.ts` proves 4D/TOTO picks are in range and unbiased |
| **Contract test** `tests/i18n.test.ts` | Any screen text without a Chinese translation, mismatched `{slots}` | Let **7 agents translate ~2,000 strings in parallel**: none could finish until the test passed |
| e2e API suite (≈230 checks) | Broken behaviour across the whole API | Runs on a fresh scratch database every time |
| Visual sweep ([.claude/tools/ui-sweep.cjs](../../.claude/tools/ui-sweep.cjs)) | Overflow, leftover English, console errors | Found Chinese headings rendering too small, which no unit test could see |

The i18n test is the key idea: **turn a fuzzy requirement into a mechanical check, and parallel work becomes safe.** It's the same move as an eval for an LLM feature (lesson 16).

### 6. Integration review: parallel work fails at the seams

Every translation agent passed its own checks, yet integration review still found real bugs:

- Translating shop *categories* broke category-scoped vouchers (the code compared the translated text to the stored English).
- A sentence pattern translated the pet's **name** ("Mochi") along with the sentence.
- Generic sentence patterns matched before specific ones.

None of these were in any single agent's files; they were in the *interaction*. Lesson for any parallel work, human or AI: plan an integration pass by someone who sees the whole system, and turn each finding into a test (all three now have one in `tests/i18n.test.ts`).

### 7. Least privilege and safe defaults

| Guardrail | In this project |
|---|---|
| Secrets out of reach | `.dev.vars` git-ignored; Claude's auto mode refused to write Cloudflare secrets (`npm run push-keys`), so the owner runs that step |
| Disposable environments | All e2e and UI tests run on `.wrangler/e2e-state`, never the owner's data. That rule exists because an early test run *did* write test rows into the owner's local database once. The fix was a rule plus a cleanup, not blame |
| Confirm before irreversible actions | Deploys happen only after the human says "merge and ship" |
| Practice branches | Every lab in this course |

Read the [Claude Code security docs](https://code.claude.com/docs/en/security) for how permission modes and sandboxing work. The principle transfers to any agent: give the minimum access that does the job, and make the dangerous actions explicit.

### 8. Parallelism has a price

Subagents (independent agents working on parts of a task) are powerful for independent, well-specified work with a mechanical check: translations, writing these lessons, broad code searches. But they spend tokens in bursts; in v2.11 five parallel agents hit the owner's usage limit mid-run and had to be resumed. Use them when the speed-up is worth it, give each a complete brief (they don't see your conversation), and keep one integrator. Docs: [subagents](https://code.claude.com/docs/en/sub-agents).

### 9. Security for agents: untrusted content is an attack surface

An agent that reads web pages, issues, emails or files can be steered by text hidden in them (**prompt injection**). Defences: treat retrieved content as data, not instructions; keep tools least-privilege; require confirmation for outward-facing actions; review dependency changes (supply-chain risk); never paste secrets into prompts. The standard checklist: [OWASP Top 10 for LLM Applications](https://genai.owasp.org/llm-top-10/).

### 10. When you build agents (your AI-engineering side)

| Decision | Default advice |
|---|---|
| Single call vs workflow vs agent | Start with the simplest that passes your eval. A single structured call (lesson 16) beats an agent for most product features ([Building effective agents](https://www.anthropic.com/research/building-effective-agents)) |
| Tools | Few, well-described, with strict schemas; read-only before write; confirmations for side effects |
| Integrations | [Model Context Protocol (MCP)](https://modelcontextprotocol.io) is the common way to plug tools and data into agents |
| Harness | Don't rebuild a coding agent's loop from scratch; SDKs exist (e.g. the [Claude Agent SDK](https://code.claude.com/docs/en/agent-sdk/overview)) |
| Quality | Evals per capability, run on every prompt/model/tool change; trace every run |
| Cost & latency | Measure per *completed task*, not per call; caching and model/effort choice are the big levers |
| Governance | Risk assessment, data minimisation, human oversight ([NIST AI RMF](https://www.nist.gov/itl/ai-risk-management-framework); in Singapore, [AI Verify Foundation](https://aiverifyfoundation.sg) resources) |

---

## Tour: where this lives in AP Life Quest

1. **[CLAUDE.md](../../CLAUDE.md)**: read it as a *specification for collaborators*. Notice what it does: points to docs instead of repeating them, lists hard rules as rules, records decisions (so new sessions stay consistent) and gotchas (so mistakes aren't repeated). Notice what it leaves out: anything private (it's committed to GitHub).
2. **[tests/i18n.test.ts](../../tests/i18n.test.ts)**: a contract test. It scans the source for every `t("…")` text and fails if a translation is missing or its `{slots}` differ. Read the test names; each one encodes a lesson learned.
3. **[.claude/tools/ui-sweep.cjs](../../.claude/tools/ui-sweep.cjs)**: an automated "look at every screen" check, written by the agent to verify its own work. Its header says where it may run (only the scratch server).
4. **The git history**: `git log --oneline --graph -30`. Each feature is one branch, one merge, one tag. That's what makes "undo a release" a one-liner.
5. **[src/i18n/README.md](../../src/i18n/README.md)**: rules plus a glossary, written so that seven independent agents would make the *same* word choices (万字 for 4D, 多多 for TOTO). Shared vocabulary is context engineering for teams.

---

## Lab A: run a small feature through an agent, professionally (~60–90 min)

**Goal:** practise the full loop (spec → delegate → verify → review → decide) on something small.

1. Pick a small task from another lab, e.g. the extra pet-chat question in [lesson 10](../04-frontend/10-react-fundamentals.md) or the test-first function in [lesson 13](../05-devops/13-testing-strategy.md). Do that lab yourself **first**, without AI, so you know what good looks like.
2. Reset your own attempt (`git restore .` and delete any new files it created; see the README's lab rule 1
   about starting clean), then `git switch -c learn/agent-pairing`.
3. Write a spec in the format from Concept 3 (goal, constraints, acceptance, out of scope). Include: "write the test first", "run `npm run typecheck` and `npx vitest run`", "don't touch files outside X".
4. Give the spec to an AI coding agent (e.g. Claude Code in this folder). Answer its questions. Don't approve any command you don't understand.
5. Review the diff with the checklist below **before** reading the agent's summary. Then run the checks yourself.
6. Write a 5-line retro: what the agent did well, what you had to correct, what you'd put in the spec or CLAUDE.md next time.

**You're done when:** your checks pass on your own machine, you can explain every changed line, and your retro has at least one concrete improvement to the spec.

<details><summary>Review checklist for AI-written code (reuse it anywhere)</summary>

- [ ] **Does it do what the spec says, and only that?** No drive-by refactors, no unrelated files.
- [ ] **Tests are meaningful:** they fail when the code is wrong (try breaking the code once); they don't just re-state the implementation.
- [ ] **No new dependencies** unless justified; check the package is the real one (typosquatting).
- [ ] **Inputs validated at boundaries;** errors handled; no secrets, keys or personal data in code, logs or tests.
- [ ] **Matches conventions:** naming, file placement, i18n entries, README/Guide updates where user-facing.
- [ ] **Hard-to-reverse actions** (migrations, deletes, deploys) are explicit and gated.
- [ ] **Size:** could this be split into smaller, separately reviewable changes?
- [ ] **You can explain every line.** If not, ask the agent to explain, then verify the explanation against the docs.

</details>

**Clean up:** `git status` to see what the agent touched; `git restore .` and delete any new files it created;
then `git switch main` and `git branch -D learn/agent-pairing`. (If the agent made commits on the branch, the
`-D` removes those too.)

## Lab B: write the context file for one of your own projects (~30 min)

Take a real repo of yours (a data pipeline, a model-training project). Write a CLAUDE.md of at most ~60 lines with: what it is, how to run and test it, hard rules (data that must never leave, environments never to touch), conventions, where the docs live, current status. Then start a fresh agent session and ask it three questions about the project. Every wrong answer points to a missing or unclear line.

---

## Transfer it: beyond this app

- **Same practices, any agent:** CLAUDE.md-style context files, specs with acceptance criteria, tests as gates, least privilege and human gates apply to every coding agent and IDE assistant, and to human teams.
- **Data science repos:** the "contract test" idea becomes data contracts and schema checks on pipelines; the visual sweep becomes automated plots or report diffs; the scratch database becomes a sampled or synthetic dataset. Never point an agent at production data.
- **Notebooks → production:** agents are excellent at turning a working notebook into a tested module with a CLI and CI. Your notebook's outputs become the regression tests.
- **Building agents for others:** start with workflows, add autonomy only where evals prove it helps, and design for observability, cost caps and human oversight from day one.
- **Career:** the durable skills are the ones this course teaches (HTTP and APIs, data modelling, testing, security, deployment, system design) plus judgement about where AI helps. Specific tools and models will change every few months; those fundamentals won't.

## Check your understanding

1. Why does a contract test like `tests/i18n.test.ts` make *parallel* agent work safe?
2. All seven translation agents passed their checks, yet bugs appeared. Where were they, and what's the general lesson?
3. Where should the human approval step sit in an agent workflow, and why there?
4. What belongs in a committed CLAUDE.md, and what must stay out?
5. A teammate proposes an autonomous agent for a feature a single structured LLM call could handle. What do you ask for before agreeing?

<details><summary>Answers</summary>

1. It turns "everything is translated correctly" into a mechanical pass/fail that every agent must meet independently, so no one needs to trust any agent's claim; the gate is the same for all.
2. In the interactions between pieces (shared code paths like voucher category comparison and sentence-pattern matching), not inside any one agent's files. Plan an integration review by someone who sees the whole system, and convert each finding into a test.
3. Where actions become hard to reverse or visible to others (deploys, data migrations on real data, messages, payments). Everything before that point is cheap to redo, so automate it.
4. In: how to build/test/run, rules, conventions, decisions, gotchas, where docs are. Out: secrets, personal data, live addresses for private systems, and anything that goes stale fast without an owner.
5. An eval showing the simple design fails on cases the agent passes, plus cost and latency per completed task, failure modes, and how actions are controlled and observed.

</details>

## Go deeper

- [Claude Code best practices](https://www.anthropic.com/engineering/claude-code-best-practices): how experienced users structure work with a coding agent.
- [Effective context engineering for AI agents](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents): what to put in context, and what to leave out.
- [Building effective agents](https://www.anthropic.com/research/building-effective-agents): workflows vs agents, and when each is worth it.
- Claude Code docs: [overview](https://code.claude.com/docs/en/overview), [memory / CLAUDE.md](https://code.claude.com/docs/en/memory), [subagents](https://code.claude.com/docs/en/sub-agents), [hooks](https://code.claude.com/docs/en/hooks) (automatic checks on agent actions), [security](https://code.claude.com/docs/en/security).
- [Model Context Protocol](https://modelcontextprotocol.io): the open standard for connecting agents to tools and data.
- [OWASP Top 10 for LLM Applications](https://genai.owasp.org/llm-top-10/): the risk list every LLM/agent builder should know.
- [Exploring Generative AI (Martin Fowler's site)](https://martinfowler.com/articles/exploring-gen-ai.html): practitioners' notes on working with coding assistants.
- [DORA](https://dora.dev): research on what makes software delivery fast and stable.
- [NIST AI Risk Management Framework](https://www.nist.gov/itl/ai-risk-management-framework) and [AI Verify Foundation](https://aiverifyfoundation.sg): AI governance frameworks (US and Singapore).

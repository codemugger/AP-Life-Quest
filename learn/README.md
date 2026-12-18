# Learn to build software like AP Life Quest

A hands-on course that uses this app's real code to teach modern software engineering: the web, TypeScript,
backend architecture, databases, frontend, testing, DevOps, security and engineering with AI agents.

**Written for:** a data scientist / AI engineer who knows Python, some SQL (SQLite, a bit of PostgreSQL)
and a little Git, but hasn't built web apps. No JavaScript experience is assumed.

**The promise:** every lesson ends with **"Transfer it: beyond this app"**, mapping what you learned to
Python services, data platforms, ML systems and LLM products. The app is the classroom; the skills are for
your career.

---

## How each lesson works

```
Why this matters → Concepts → Tour (real files in this repo) → Lab → Transfer it → Check yourself → Go deeper
```

- **Tour:** links like [worker/index.ts](../worker/index.ts) open the real code. Read it beside the lesson.
- **Lab:** a goal, steps, "You're done when…", a hidden solution, and a clean-up step. Try before peeking.
- **Go deeper:** official docs and well-known references only. See [resources.md](resources.md) for the full
  shelf and how to judge a source.
- Stuck on a word? [glossary.md](glossary.md). Coming from Python? Keep
  [cheatsheets/python-to-typescript.md](cheatsheets/python-to-typescript.md) and
  [cheatsheets/git.md](cheatsheets/git.md) open.

## The app on one page (numbers = lessons)

```
  Phone / laptop browser
  ┌──────────────────────────────────────────────────────────┐
  │ React UI  (src/)                         [10] [11] [12]  │
  │  pages, components, store.tsx, i18n, styles.css          │
  │ Service worker (public/sw.js): offline + push    [11]    │
  └───────────────┬──────────────────────────────────────────┘
                  │ HTTPS · JSON · cookies          [01] [07]
                  ▼
  Cloudflare Worker  (worker/index.ts, Hono)       [04] [05]
  │  security headers, CSRF check, sessions, accounts  [07]
  │                                                          
  ├──► D1 database: users, invites, sessions, registry  [08] [09]
  │
  └──► one Durable Object per character  (worker/character.ts)   [06]
         └─ its own SQLite: quests, logs, notes, body...  [08] [09]
         └─ game routes (worker/game/api.ts) + engine (worker/game.ts)

  shared/ : pure TypeScript used by BOTH sides (rules, dates, maths)  [02] [04]
  tests/  : unit tests + end-to-end API suite + i18n contract     [13]
  Build → migrate → deploy → verify → roll back                  [14]
  How it was built with an AI coding agent                        [15]
  Your capstone: add an LLM feature, properly                     [16]
```

## Lessons

| # | Lesson | Time | You'll be able to… | Why it matters beyond this app |
|---|---|---|---|---|
| **1 · Foundations** | | | | |
| 00 | [Setup and orientation](01-foundations/00-setup-and-orientation.md) | ~2 h | Run the app on a scratch database; trace any screen text to its code | Getting any unfamiliar repo running safely, fast |
| 01 | [The web and HTTP](01-foundations/01-web-and-http.md) | ~2–3 h | Read requests, responses, status codes, cookies and headers in DevTools | Every model API, every LLM provider, every microservice speaks HTTP |
| 02 | [TypeScript for Python developers](01-foundations/02-typescript-for-python-devs.md) | ~3 h | Read and write the TypeScript in this repo | Typed Python (mypy, Pydantic) and the language of most AI app frontends and SDKs |
| 03 | [Git and GitHub](01-foundations/03-git-and-github.md) | ~2–3 h | Branch, commit, diff, merge, tag and recover from mistakes | The safety net for all code, notebooks and agent-written changes |
| **2 · Architecture & backend** | | | | |
| 04 | [Architecture overview](02-architecture-backend/04-architecture-overview.md) | ~2 h | Explain how the pieces fit, and why they were chosen | System-design interviews; designing ML platforms and LLM services |
| 05 | [API routes with Hono](02-architecture-backend/05-api-routes-with-hono.md) | ~3 h | Add a validated JSON endpoint | Same shape as FastAPI/Flask model-serving endpoints |
| 06 | [Durable Objects and state](02-architecture-backend/06-durable-objects-and-state.md) | ~2–3 h | Explain where state lives and how per-user isolation works | Sharding, multi-tenancy, actors, stateful agents |
| 07 | [Auth and security](02-architecture-backend/07-auth-and-security.md) | ~3 h | Trace login, sessions, CSRF and headers; spot common holes | Protecting data and model endpoints; OWASP literacy |
| **3 · Databases** | | | | |
| 08 | [SQLite and data modelling](03-databases/08-sqlite-and-data-modelling.md) | ~3 h | Read the schema, write queries, model a new table | Feature stores, analytics tables, app databases |
| 09 | [Migrations, backups and data safety](03-databases/09-migrations-backups-data-safety.md) | ~2–3 h | Write an additive migration; back up and restore | Safe schema evolution in Postgres, warehouses and dbt |
| **4 · Frontend** | | | | |
| 10 | [React fundamentals](04-frontend/10-react-fundamentals.md) | ~3 h | Build a component with state and props | Internal tools, demos and dashboards for your models |
| 11 | [State, data flow and PWA](04-frontend/11-state-data-flow-and-pwa.md) | ~3 h | Follow data from server to screen; understand caching and offline | Client/server state, caching and streaming UIs for LLM apps |
| 12 | [Styling, i18n and accessibility](04-frontend/12-styling-i18n-accessibility.md) | ~3 h | Theme with CSS variables, add a translation, check contrast | Products that work for every user and language |
| **5 · DevOps** | | | | |
| 13 | [Testing strategy](05-devops/13-testing-strategy.md) | ~3 h | Write unit tests first; run the e2e suite on scratch data | Tests for pipelines and models; the bridge to LLM evals |
| 14 | [Build, deploy and operate](05-devops/14-build-deploy-operate.md) | ~3 h | Explain the release pipeline, verify a deploy, roll back | CI/CD and MLOps: shipping models and services safely |
| **6 · Agentic engineering** | | | | |
| 15 | [Software engineering with AI agents](06-agentic-engineering/15-agentic-ai-engineering.md) | ~3 h | Run an AI coding agent with context, guardrails and review | The defining skill shift of this era, for you and your teams |
| 16 | [Capstone: an LLM-powered pet reply](06-agentic-engineering/16-capstone-llm-pet-reply.md) | ~6–8 h | Design, prototype, evaluate, build and harden an LLM feature | The full AI-engineering loop: data minimisation, evals, cost, safety |

About **50 hours** in total. One lesson per sitting works well.

## Suggested paths

| If you want… | Do |
|---|---|
| **The full course** (recommended) | 00 → 16 in order. |
| **AI-engineering fast track** | 00, 01, 02, 05, 07, 13, 15, 16. Then go back for the rest. |
| **The data side first** | 00, 01, 08, 09, 06, 13, 14, then the rest. |
| **Lead and review AI-written code** | 00, 03, 04, 13, 14, 15. |

## Progress

Tick these off in your own copy (or on a practice branch):

- [ ] 00 Setup · [ ] 01 HTTP · [ ] 02 TypeScript · [ ] 03 Git
- [ ] 04 Architecture · [ ] 05 Hono APIs · [ ] 06 Durable Objects · [ ] 07 Security
- [ ] 08 SQLite & modelling · [ ] 09 Migrations & backups
- [ ] 10 React · [ ] 11 State & PWA · [ ] 12 Styling, i18n & a11y
- [ ] 13 Testing · [ ] 14 Deploy & operate
- [ ] 15 AI agents · [ ] 16 Capstone

## Lab safety rules (read once, follow always)

1. **Practice on a branch, starting clean.** Run `git status` first. If it lists changes you want to keep,
   commit them, or park them with `git stash push -m "mine"` (and `git stash pop` after the lab). Then
   `git switch -c learn/<topic>`. Because you started clean, the clean-up `git restore .` only throws away lab
   edits. Delete any new files the lab created, then `git switch main` and `git branch -D learn/<topic>`.
   Never commit lab work to `main`.
2. **Scratch data only.** Every lab runs the dev server with `$env:APLQ_STATE=".wrangler/e2e-state"`.
   `.wrangler/state` is the owner's own local data: don't point labs or tests at it.
3. **Never touch production from a lab.** No `npm run deploy`, `npm run push-keys`, `wrangler secret …`,
   or `--remote` database commands. The live app is real and private.
4. **Private files stay private.** Don't copy, paste, share or commit `.dev.vars`, `backups/`, `*.xlsx` or
   any `.env` (the capstone adds one line to `.dev.vars`; that's the only lab that edits it). Never paste
   secrets or personal data into an AI chat.
5. **PowerShell is the default shell** in the commands. Set `$env:` variables in the same terminal you run
   the command in.

## Learning with an AI tutor

You can open Claude Code (or any assistant) in this folder and ask it about the code. Use it like a patient
senior colleague, not a ghostwriter:

- **Explain, don't solve:** "Explain what `requireUser` in worker/index.ts does, line by line. Don't change
  any files."
- **Quiz me:** "Ask me five questions about lesson 06, one at a time, and tell me what I got wrong."
- **Check my lab:** "Here's my diff for lesson 05's lab. Review it like a senior engineer would. Don't fix
  it; tell me what to change."
- **Verify claims:** ask for the official doc link, then open it. Models can be confidently wrong; the docs
  and your own tests are the referee.
- **Do the lab yourself first.** Lesson 15 shows how to delegate well, and that only works once you know what
  good looks like.

## After the course: projects that build your portfolio

1. **Model-serving API:** a FastAPI (Python) or Hono (TypeScript) service in front of one of your models,
   with input validation, auth, tests, a container and a CI pipeline. Lessons 05, 07, 13, 14.
2. **An internal LLM tool with evals:** a small RAG or extraction app on public data, with an eval set,
   cost tracking and prompt-injection tests. Lessons 15 and 16.
3. **A data product with a real schema:** a tracker or dashboard on SQLite or Postgres with migrations,
   backups and a small React front end. Lessons 08–12.
4. **Contribute an agent-assisted change to an open-source project:** a CLAUDE.md-style context file for
   yourself, a spec, tests first, a small PR. Lesson 15.

Keep work data and other people's personal data out of all of these. Use public or synthetic datasets.

## Keeping this course accurate

Lessons point at real files. When the app changes (a new version ships), check the lessons that mention the
changed files; `git grep "worker/game.ts" learn/` finds them. If a lab no longer works, fix the lab in the
same branch as the code change.

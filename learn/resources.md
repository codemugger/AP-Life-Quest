# Resources: a curated shelf

Every lesson's **Go deeper** section links the docs for that lesson. This page is the whole shelf in one place,
plus books and courses worth your time. Links were checked when the course was written (December 2026).

## How to judge a source

| Prefer | Be careful with |
|---|---|
| **Official docs** of the tool, at the version you use (this repo: React 19, Vite 8, TypeScript 7, wrangler 4) | Blog posts and videos older than the tool's current major version |
| **Standards bodies**: MDN, IETF RFCs, W3C, OWASP, NIST | Content farms that rephrase the docs, often wrongly |
| **Primary research and well-known books** by practitioners | "Top 10 tricks" posts with no sources |
| **The source code and its tests** (in this repo, and on GitHub for libraries) | Answers that don't say which version they apply to |
| **AI answers you've verified** against the docs or a test | AI answers you haven't (models are confidently wrong about APIs that changed recently) |

Three checks before trusting anything: *Who wrote it? When, and for which version? Can I verify it in a test or
the official docs?*

---

## By topic

### The web, HTTP and browsers
- [MDN: An overview of HTTP](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Overview), the best free reference for the web platform.
- [MDN: HTTP status codes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status) and [cookies](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies).
- [RFC 9110: HTTP Semantics](https://www.rfc-editor.org/rfc/rfc9110), the actual standard, for when you need the final word.

### Languages and tooling
- [TypeScript handbook](https://www.typescriptlang.org/docs/handbook/intro.html), the official guide; read "The Basics" and "Everyday Types" first.
- [MDN JavaScript guide](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide), for the language underneath TypeScript.
- [Node.js: Learn](https://nodejs.org/en/learn/getting-started/introduction-to-nodejs) and [npm docs](https://docs.npmjs.com/cli/v11/configuring-npm/package-json).
- [Vite guide](https://vite.dev/guide/), the build tool and dev server.

### Git and collaboration
- [Pro Git](https://git-scm.com/book/en/v2), free, by Git's maintainers. Chapters 1–3 cover 90% of daily use.
- [GitHub Docs](https://docs.github.com/en), especially pull requests and [GitHub Actions](https://docs.github.com/en/actions) for CI.
- [Semantic Versioning](https://semver.org/), what `v2.11.0` means.

### Backend and architecture
- [Hono docs](https://hono.dev/docs/), the web framework in `worker/`.
- [Cloudflare Workers](https://developers.cloudflare.com/workers/), [Durable Objects](https://developers.cloudflare.com/durable-objects/) and [D1](https://developers.cloudflare.com/d1/) docs.
- [The Twelve-Factor App](https://12factor.net/), short principles for deployable services. Still the baseline.
- [FastAPI tutorial](https://fastapi.tiangolo.com/tutorial/), the Python twin of what you learn in lesson 05.

### Databases
- [SQLite documentation](https://www.sqlite.org/docs.html), especially "SQL As Understood By SQLite" and "Query Planning".
- [Python `sqlite3`](https://docs.python.org/3/library/sqlite3.html), for poking at SQLite files from Python.
- [PostgreSQL tutorial](https://www.postgresql.org/docs/current/tutorial.html), from the official manual; the next step after SQLite.

### Frontend
- [react.dev/learn](https://react.dev/learn), the official React course, interactive. Do "Describing the UI" and "Adding Interactivity".
- [web.dev: Learn PWA](https://web.dev/learn/pwa), service workers, manifests and offline.
- [MDN: Accessibility](https://developer.mozilla.org/en-US/docs/Web/Accessibility) and [WCAG 2.2 at a glance](https://www.w3.org/WAI/standards-guidelines/wcag/glance/).

### Testing
- [Vitest guide](https://vitest.dev/guide/), the unit-test runner here; feels like pytest.
- [Playwright docs](https://playwright.dev/docs/intro), browser automation for end-to-end and visual checks.
- [pytest docs](https://docs.pytest.org/), the same ideas in Python.

### Security
- [OWASP Top 10](https://owasp.org/www-project-top-ten/), the most common web-app risks.
- [OWASP Cheat Sheet Series](https://cheatsheetseries.owasp.org/), practical fixes (sessions, CSRF, passwords, headers).
- [OWASP Top 10 for LLM Applications](https://genai.owasp.org/llm-top-10/), the same for LLM and agent systems.

### DevOps, delivery and reliability
- [DORA](https://dora.dev), research on what makes software delivery fast *and* stable.
- [Google SRE book](https://sre.google/sre-book/table-of-contents/), free online. Read "Embracing Risk", "Service Level Objectives" and "Postmortem Culture".
- [Cloudflare: Workers secrets](https://developers.cloudflare.com/workers/configuration/secrets/), for how secrets reach running code.

### AI engineering and agents
- [Claude Developer Platform docs](https://platform.claude.com/docs/en/about-claude/models/overview): models, [pricing](https://platform.claude.com/docs/en/about-claude/pricing), [structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs), [prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching), [prompt engineering](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/overview), [building evals](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests).
- SDKs: [Python](https://github.com/anthropics/anthropic-sdk-python) and [TypeScript](https://github.com/anthropics/anthropic-sdk-typescript).
- [Building effective agents](https://www.anthropic.com/research/building-effective-agents), when to use workflows versus agents.
- [Effective context engineering for AI agents](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents) and [Claude Code best practices](https://www.anthropic.com/engineering/claude-code-best-practices).
- [Claude Code docs](https://code.claude.com/docs/en/overview), [Agent SDK](https://code.claude.com/docs/en/agent-sdk/overview) and [Model Context Protocol](https://modelcontextprotocol.io).
- [Exploring Generative AI](https://martinfowler.com/articles/exploring-gen-ai.html), practitioners' notes on coding with AI.

### ML systems in production (your home turf, seen as engineering)
- [Rules of Machine Learning](https://developers.google.com/machine-learning/guides/rules-of-ml), Google's 43 practical rules. Rule #1: don't be afraid to launch without ML.
- [Hidden Technical Debt in Machine Learning Systems](https://papers.nips.cc/paper/2015/hash/86df7dcfd896fcaf2674f757a2463eba-Abstract.html) (NeurIPS 2015), why the model is the small box in the diagram.
- [Made With ML](https://madewithml.com), an MLOps course: testing, CI/CD and serving for ML.

### Governance and privacy (Singapore and international)
- [PDPC Singapore](https://www.pdpc.gov.sg), the PDPA and its guides; data minimisation in practice.
- [AI Verify Foundation](https://aiverifyfoundation.sg), Singapore's AI testing and governance resources.
- [NIST AI Risk Management Framework](https://www.nist.gov/itl/ai-risk-management-framework).

---

## Books

| Book | Why |
|---|---|
| **Designing Data-Intensive Applications**, Martin Kleppmann ([dataintensive.net](https://dataintensive.net)) | The best single book on databases, replication, partitioning and streams. Essential for senior data and AI engineers. |
| **AI Engineering** and **Designing Machine Learning Systems**, Chip Huyen ([huyenchip.com/books](https://huyenchip.com/books/)) | Building products on foundation models (evals, RAG, agents, cost); production ML end to end. |
| **Site Reliability Engineering**, Google ([free online](https://sre.google/sre-book/table-of-contents/)) | How to run services you can trust: SLOs, error budgets, incident response. |
| **Pro Git**, Chacon and Straub ([free online](https://git-scm.com/book/en/v2)) | Git, properly. |

## Courses (free or free to audit)

| Course | Good for |
|---|---|
| [The Missing Semester of Your CS Education](https://missing.csail.mit.edu/) (MIT) | Shell, Git, editors, debugging: the tools nobody teaches |
| [CS50's Web Programming](https://cs50.harvard.edu/web/) (Harvard) | A structured tour of web apps, in Python (Django) and JavaScript |
| [react.dev/learn](https://react.dev/learn) | React, from the team that builds it |
| [DeepLearning.AI short courses](https://www.deeplearning.ai/short-courses/) | One-to-two-hour courses on LLM apps, agents, evals and RAG |
| [Made With ML](https://madewithml.com) | MLOps: taking a model from notebook to tested, deployed service |

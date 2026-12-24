# 14 · Build, deploy and operate

> **Time:** ~3 h · **Before this:** [13 · Testing strategy](13-testing-strategy.md),
> [09 · Migrations, backups and data safety](../03-databases/09-migrations-backups-data-safety.md),
> [03 · Git and GitHub](../01-foundations/03-git-and-github.md) ·
> **You'll be able to:** explain what a build produces and why it's split into chunks; walk through the
> release pipeline and say why migrations run before code; describe config, bindings, secrets, versions,
> rollback and logs on Cloudflare; write a CI workflow that runs the checks on every push.

## Why this matters

A model in a notebook and a model in production differ by everything in this lesson: a reproducible build,
a repeatable release, configuration kept out of code, secrets kept out of git, a way back when something
breaks, and logs that tell you it broke. The tools change between Cloudflare, AWS, GCP and Azure; the
pipeline shape and the questions you ask of it don't.

## Concepts

### A build turns source into something a platform can run

Browsers don't run TypeScript or 160 separate modules efficiently. **Vite** compiles TypeScript/JSX to
JavaScript, **bundles** modules into a few files, **minifies** them, and gives each file a content **hash** in
its name (`index-4IWcQgYc.js`) so browsers can cache it forever: a new build means a new name. **Code
splitting** cuts the bundle at every dynamic `import()`: those parts become separate **lazy chunks**,
downloaded only when needed. Python analogy: `python -m build` producing a wheel, except the "install" is a
browser fetching files over the network, so size matters.

### The release pipeline

```
 laptop                                                 Cloudflare
 ──────                                                 ──────────
 npm run check ─► vite build ─► d1 migrations apply ───► (account DB now has the new schema)
 (types + unit     dist/          --remote                       │
  tests)                                                         ▼
                                 wrangler deploy ──────────► new Worker version, 100% of traffic
                                                                 │ first request to each character:
                                                                 ▼ the Durable Object migrates itself
 verify live (smoke test) ─► git tag vX.Y.Z ─► git push main + tag
```

**Why migrate before deploying code:** the new code may need the new column; the old code, still serving
while the deploy rolls out, ignores it because changes are additive ([lesson 09](../03-databases/09-migrations-backups-data-safety.md)).
The other order would run new code on an old schema: errors. And if a step fails, the chain stops before
anything ships.

### Configuration, bindings and secrets

- **Config** (what to run and with what): in [wrangler.jsonc](../../wrangler.jsonc), committed to git.
- **Bindings** are how a Worker reaches resources: `env.DB` (D1) and `env.CHAR` (the Durable Object
  namespace) are injected by the platform. No connection strings, no credentials in code. The closest
  analogues are an IAM role on AWS or a workload identity on GCP.
- **Secrets** are injected the same way but stored encrypted: `wrangler secret put` in the cloud,
  `.dev.vars` on your laptop (git-ignored). Never in `wrangler.jsonc`, never in git. That's
  [12-factor](https://12factor.net/config) "config in the environment".

### Versions, rollback, tags and semantic versioning

Every `wrangler deploy` creates an immutable **version**. A **rollback** points traffic at an older one in
seconds, but *"Resources connected to your Worker will not be changed during a rollback"*: data stays as it is,
which is why schema changes must be additive. A **git tag** (`v2.11.0`) marks which commit became which
release. **SemVer** (`MAJOR.MINOR.PATCH`): breaking change, new feature, bug fix.

### Observability and DORA, briefly

Logs answer "what happened", metrics "how much/how often", traces "where did the time go". Here, Workers Logs
and `wrangler tail` cover logs; that's enough for a small app.

**DORA** research measures delivery performance with five metrics: **deployment frequency**, **change lead
time** (commit to production), **change fail rate**, **failed deployment recovery time** and **deployment
rework rate**. High performers ship small changes often and recover fast. This app shipped 13 releases in about
two months, with a one-minute rollback path: small batches plus a cheap way back is the whole idea.

## Tour: where this lives in AP Life Quest

1. **The scripts.** In [package.json](../../package.json):

   ```json
   "check":  "npm run typecheck && npm run test",
   "deploy": "npm run check && vite build && wrangler d1 migrations apply ap-life-quest-db --remote && wrangler deploy",
   "versions": "wrangler deployments list",
   "rollback": "wrangler rollback",
   ```

   `&&` means "only if the previous step succeeded" (like `set -e` in a shell script). That one line is the
   whole CD pipeline. Note `engines` says Node `>=20`, but today's toolchain needs more (wrangler 4 asks for
   Node 22+, vitest 5 for 22.12+); use the Node you develop with, currently 24.

2. **The build config.** [vite.config.ts](../../vite.config.ts) loads React and the Cloudflare plugin, and
   bakes the version and build time in (`__APP_VERSION__`, `__BUILD_TIME__`) so the app can show what's
   running. `APLQ_STATE` switches local data folders (how labs use the scratch database).

3. **Lazy chunks in the code.** [src/App.tsx](../../src/App.tsx) loads most pages with
   `lazyPage(() => import("./pages/Body"))`; [src/pages/Notes.tsx](../../src/pages/Notes.tsx) lazy-loads the rich-text
   `NoteEditor` (TipTap, the largest chunk); `loadLang` in [src/i18n.tsx](../../src/i18n.tsx) does
   `await import("./i18n/zh")`, so the Chinese dictionaries are downloaded only by people who choose Chinese.

4. **Two outputs.** `vite build` writes `dist/client/` (HTML, CSS, JS chunks, fonts: served directly by
   Cloudflare's asset layer) and `dist/ap_life_quest/` (the Worker bundle `index.js` plus a generated
   `wrangler.json`). The `assets` block in `wrangler.jsonc` says "serve files directly; only `/api/*` runs
   the Worker" (`run_worker_first`), and unknown paths fall back to `index.html` (a single-page app).
   Gotcha from [CLAUDE.md](../../CLAUDE.md): after a build, `.wrangler/deploy/config.json` redirects wrangler
   to the built config, so a stale `dist/` can carry stale settings; rebuild before deploying. Also: the
   build copies `.dev.vars` into `dist/ap_life_quest/` for local previews. `dist/` is git-ignored; never zip
   or share it.

5. **Local is (almost) production.** `@cloudflare/vite-plugin` runs the Worker inside **workerd**, the same
   open-source runtime Cloudflare runs, through Miniflare, with D1 and each Durable Object as local SQLite
   files. That's 12-factor **dev/prod parity**: the "works on my machine" gap is small. What differs: real
   network, real limits, real secrets, and data.

6. **Config and bindings.** `wrangler.jsonc` declares the `DB` binding (with `migrations_dir`), the `CHAR`
   Durable Object binding to class `CharacterDO`, a one-time Durable Object class migration
   (`"new_sqlite_classes": ["CharacterDO"]`, which makes it SQLite-backed), a `compatibility_date` (pins
   runtime behaviour, like pinning a library version), and `"observability": { "enabled": true }`.

7. **Secrets.** `setSecret` in [scripts/lib.mjs](../../scripts/lib.mjs) writes `.dev.vars` with `--local`,
   or pipes the value into `wrangler secret put` for the live app. The Worker reads them as
   `env.ADMIN_PASSWORD_HASH` and `env.VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY`; the code checks they exist and
   degrades gracefully (`vapid()` in `worker/character.ts` returns `null`, so reminders just switch off).

8. **The ship ritual** (CLAUDE.md, "How we work"): merge the feature branch with `--no-ff`, tag
   `vX.Y.Z`, `npx wrangler whoami` (refreshes the login token), `npm run deploy`, then **verify live**: the
   home page answers 200, the entry script's hashed name matches the one in `dist/`, and an API call without a
   login gets 401 (proves the auth wall is up). Only then push `main` and the tag. The version is bumped in
   four places (`package.json`, two spots in `package-lock.json`, `VERSION` in `worker/game/api.ts`).

9. **Logs.** With observability on, `console.log`/`console.error` from the Worker and Durable Objects are kept
   as **Workers Logs** (searchable in the dashboard, at most 7 days). The code logs where it matters, e.g.
   `console.error("push schedule failed", e)` in `character.ts`. For a live stream: `npx wrangler tail`.

10. **Limits as an operating constraint.** README §14: 100,000 requests a day, 5 GB storage, D1 5 M rows read
    and 100 k written per day on the free plan, plus at most 50 D1 queries per request. The app adds its own:
    120 changes a minute and a storage budget per character. Indexes and batching (lesson 08) are partly cost
    controls.

11. **A small incident playbook.**

    | Symptom | Likely cause | Do |
    |---|---|---|
    | `npm run deploy` fails at the migrate step with a D1/API error (it happened as error 7403) | expired or stale login token, or a transient API hiccup | `npx wrangler whoami`, then rerun `npm run deploy`. Safe: applied migrations are skipped |
    | Fails at `npm run check` | a type error or failing test | fix it; nothing was shipped |
    | Live site broken after a deploy | a code bug | `npm run rollback` now, investigate after |
    | Live data wrong | a bad import or reset | character: Settings → Save points → Load; account DB: D1 Time Travel |
    | Deploy targets an odd database | stale `dist/` config | `npm run build` again, then deploy |

12. **CI/CD: there isn't any.** Deploys run from the owner's laptop, after local checks. That's fine for one
    maintainer, but nothing stops a push that skipped the checks. The lab adds the first piece.

## Lab 1: look inside a build (~20 min)

**Goal:** build the app and find the lazy chunks. Nothing here deploys anything.

1. `npm run build`. Read the two tables it prints (Worker bundle first, then the client).
2. List the biggest client chunks:

   ```powershell
   Get-ChildItem dist/client/assets/*.js | Sort-Object Length -Descending |
     Select-Object -First 6 Name, @{ n = "KB"; e = { [math]::Round($_.Length / 1KB, 1) } }
   ```

3. Find the Chinese dictionary chunk (`zh-….js`) and the note editor (`NoteEditor-….js`). Open
   [src/i18n.tsx](../../src/i18n.tsx) and find the `import(` that created the first.
4. Peek at the generated Worker config without printing ids:
   `Get-Content -Raw dist/ap_life_quest/wrangler.json | ConvertFrom-Json | Select-Object name, main, assets`.
5. Optional, in the browser: serve the build on the scratch database
   (`$env:APLQ_STATE=".wrangler/e2e-state"; npx vite preview`, then the URL it prints), open DevTools →
   Network → JS, switch a character's language to Chinese in Settings, and watch `zh-….js` arrive. (In
   `npm run dev`, Vite serves modules unbundled, so you'd see source files instead of chunks.)

**You're done when** you can name the largest chunk, say roughly how many KB an English-only user never
downloads, and explain why the file names change on every build that changes their content.

<details><summary>Solution</summary>

At v2.11.0 the largest are roughly (Vite's kB; PowerShell's KB are 1,024 bytes, so ~2% smaller): `NoteEditor`
≈ 500 kB (156 kB gzipped), the main `index` ≈ 386 kB, `zh` ≈ 119 kB (51 kB gzipped), then `ui`, `Guide` and
`Settings`. An English-only user who never opens a note skips about 620 kB (≈ 200 kB over the wire). Names carry a hash of the content, so changed code gets a
new URL and can be cached "forever" without serving stale code. Your numbers will drift as the app grows.
</details>

**Clean up:** nothing to do; `dist/` is git-ignored and rebuilt every time.

## Lab 2: a CI workflow (~30 min)

**Goal:** write a GitHub Actions workflow that runs `npm ci` and `npm run check` on every push and pull
request. On a practice branch only: **don't push it.**

1. `git switch main`, then `git switch -c learn/ci`.
2. Create `.github/workflows/check.yml` (YAML: indentation is syntax). It should:
   - trigger on `push` to `main` and on every `pull_request`;
   - give the job read-only repository permissions;
   - run on `ubuntu-latest`, with a timeout;
   - check out the code, install Node 24 with npm caching, then `npm ci` and `npm run check`.
3. Look up the current major versions of `actions/checkout` and `actions/setup-node` on their GitHub pages
   (at the time of writing, both are `v7`).
4. Optionally add `npm run build` as a last step: it proves the bundle builds without needing any secrets.

**You're done when** the file exists and you can explain every line, including what would happen if it were
pushed.

<details><summary>Solution</summary>

```yaml
name: check

on:
  push:
    branches: [main]
  pull_request:

permissions:
  contents: read

jobs:
  check:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v7
        with:
          persist-credentials: false
      - uses: actions/setup-node@v7
        with:
          node-version: 24
          cache: npm
      - run: npm ci
      - run: npm run check
      - run: npm run build
```

- `npm ci` installs **exactly** what `package-lock.json` says (like `pip install -r` a fully pinned lock
  file, and it refuses if the lock and `package.json` disagree). Never `npm install` in CI.
- `permissions: contents: read` and `persist-credentials: false` follow least privilege: this job can read the
  code and nothing more.
- **If you pushed it:** GitHub would see `.github/workflows/check.yml`, start a fresh Linux runner on each push
  to `main` and on each pull request, and show a green tick or red cross next to the commit. Public
  repositories run free; private ones draw on a monthly included allowance. It **can't deploy**: there are no
  Cloudflare secrets in it. To make "can't merge what fails" literal, a branch protection rule would require
  this check before merging a pull request.
- **Continuous delivery** would add a deploy job with a Cloudflare API token stored as a GitHub secret
  (Cloudflare documents this). Here the owner deliberately ships by hand after testing on the phone.
- One portability catch: the e2e suite isn't in CI; it needs a running dev server. That's a good next step
  (start the server in the background in the job, then run `npm run test:api`).
</details>

**Clean up:** `Remove-Item -Recurse .github` (it's untracked), `git switch main`, `git branch -D learn/ci`.

## Transfer it: beyond this app

- **Containers.** On AWS/GCP/Azure the build artifact is usually a **Docker image** instead of a bundle: same
  idea (immutable, versioned, built once, promoted through environments). Tag images with the git SHA or
  SemVer, never just `latest`.
- **Infrastructure as code.** `wrangler.jsonc` declares bindings; **Terraform/OpenTofu**, Pulumi or
  CloudFormation declare whole environments (databases, queues, IAM, Kubernetes clusters) in git, reviewed
  like code. Kubernetes manifests and Helm charts are the same idea for container platforms.
- **Safer rollouts.** Cloudflare's gradual deployments, Kubernetes rolling updates, **canary** releases
  (1% → 10% → 100% while watching error rates) and **blue-green** (switch traffic between two full stacks)
  all shrink the blast radius of a bad change. Rollback only stays instant if data changes are backward
  compatible.
- **Model deployment (MLOps).** Register a model version (MLflow), build a serving image, deploy it as a canary
  or shadow, watch accuracy and latency, roll back by repointing an alias. Training-serving skew is the
  ML version of "works locally, breaks in prod"; parity matters as much as it does here.
- **LLMOps.** Treat prompts, model names and tool schemas as versioned release artifacts: log which prompt
  version and model produced each answer, run evals in CI before a prompt change ships, and watch cost per
  request and token usage as an operational metric next to errors and latency.
- **Secrets everywhere:** AWS Secrets Manager, GCP Secret Manager, Azure Key Vault, GitHub Actions secrets.
  Same rules: injected at runtime, never in git, least privilege, rotate when exposed.

## Check your understanding

1. Why does `npm run deploy` apply database migrations before `wrangler deploy`?
   <details><summary>Answer</summary>New code may depend on the new schema; old code keeps working on it because changes are
   additive. The reverse order would briefly run new code on an old schema.</details>
2. A rollback restores last week's code. What does it not restore, and why does that shape how migrations are
   written?
   <details><summary>Answer</summary>Data and bindings (the databases). Old code will meet the newest schema, so schema changes
   must be additive and backward compatible.</details>
3. What's the difference between `.dev.vars` and `wrangler secret put`?
   <details><summary>Answer</summary>`.dev.vars` is a git-ignored file read only by local development; `wrangler secret put`
   stores an encrypted secret on Cloudflare for the deployed Worker. Both appear as `env.NAME` in code.</details>
4. Why is the Chinese dictionary its own chunk, and what would happen if it were in the main bundle?
   <details><summary>Answer</summary>Most sessions are English; splitting saves them ~119 KB of JavaScript to download and
   parse. In the main bundle every user would pay for it on every cold start.</details>
5. Deploy fails at "migrations apply" with an API error. Is it safe to just run `npm run deploy` again?
   <details><summary>Answer</summary>Yes, after `npx wrangler whoami`: nothing was deployed yet, and wrangler skips migrations
   already recorded in `d1_migrations`.</details>

## Go deeper

- [Vite: Building for production](https://vite.dev/guide/build): bundling, chunks, hashing.
- [Cloudflare Vite plugin](https://developers.cloudflare.com/workers/vite-plugin/): local workerd, builds, preview.
- [Wrangler configuration](https://developers.cloudflare.com/workers/wrangler/configuration/): every key in `wrangler.jsonc`.
- [Workers secrets](https://developers.cloudflare.com/workers/configuration/secrets/): `.dev.vars` vs `wrangler secret put`.
- [Workers rollbacks](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/) and
  [gradual deployments](https://developers.cloudflare.com/workers/versions-and-deployments/gradual-deployments/).
- [Workers Logs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/): what `observability` turns on.
- [Workers limits](https://developers.cloudflare.com/workers/platform/limits/): the numbers behind README §14.
- [GitHub Actions: workflow syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax)
  and [actions/setup-node](https://github.com/actions/setup-node).
- [Cloudflare: GitHub Actions for Workers](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/): the CD step, when you want it.
- [Semantic Versioning](https://semver.org/), [The Twelve-Factor App](https://12factor.net/) and
  [DORA metrics](https://dora.dev/guides/dora-metrics/).

Next: [15 · Software engineering with AI agents](../06-agentic-engineering/15-agentic-ai-engineering.md).

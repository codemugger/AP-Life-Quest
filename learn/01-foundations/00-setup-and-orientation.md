# 00 · Setup and orientation

> **Time:** ~2 h · **Before this:** [learn/README.md](../README.md) (the roadmap) · **You'll be able to:**
> run AP Life Quest locally on a throwaway database; find your way around the repo; trace anything you see
> on screen back to the code that draws it; follow one feature from button to database.

## Why this matters

On any new codebase (a colleague's model service, an open-source agent framework, a repo an AI agent just
wrote for you), the first skill is the same: **get it running safely, then map it**. Before you change a
line you want to know where the UI lives, where the server lives, which code both share, and which files
hold secrets you must never touch. This lesson builds that map for AP Life Quest, and the habits carry over
to every repo you open after it.

## Concepts

### The three toolchains you'll meet

| Tool | What it is | Python analogy |
|---|---|---|
| **Node.js** | A JavaScript runtime outside the browser. Runs the build tools, tests and scripts. | The `python` interpreter |
| **npm** | Node's package manager. Reads `package.json`, installs into `node_modules/`, runs named scripts. | `pip` + a `Makefile` (or `uv run`) |
| **npx** | Runs a tool installed in `node_modules/.bin` (e.g. `npx vitest`). | `python -m pytest` inside a venv |

`node_modules/` is this project's private package folder, like a venv's `site-packages`. It's git-ignored
and rebuilt from `package-lock.json` (the exact versions), the way `pip install -r requirements.lock`
rebuilds a venv. More on this in [02 · TypeScript for Python devs](02-typescript-for-python-devs.md).

### What `npm run dev` actually starts

```
Browser (http://localhost:5173)
   |  GET /            -> Vite serves index.html + the React app (TypeScript compiled on the fly)
   |  GET /api/...     -> the Cloudflare Vite plugin hands it to the Worker
   v
Vite dev server (Node) ---- runs the Worker in "workerd", Cloudflare's runtime, on your PC
                                |
                                +-- D1 (accounts database)      } SQLite files under the folder
                                +-- Durable Objects (characters)} named by APLQ_STATE, or .wrangler/state
```

One command gives you the UI, the API and the databases, all local. Nothing touches the live site.

### Two local databases: yours and the scratch one

`vite.config.ts` reads an environment variable, `APLQ_STATE`. If it's set, all local data goes to that
folder instead of `.wrangler/state`. The repo owner's own local test data lives in `.wrangler/state`;
**every lab in this course uses `.wrangler/e2e-state` instead**, which you can delete and recreate at
will. In Python terms it's the difference between your real `app.db` and a `tmp_path` fixture.

## Tour: where this lives in AP Life Quest

### 1. The repo map

Run `ls` (or look at VS Code's Explorer). Top level, grouped by role:

| Path | Role |
|---|---|
| [src/](../../src/) | The **UI**: React components (`components/`, `pages/`), app state ([src/store.tsx](../../src/store.tsx)), the fetch wrapper ([src/api.ts](../../src/api.ts)), translations (`i18n/`), CSS. Runs in the browser. |
| [worker/](../../worker/) | The **server**: a Cloudflare Worker. [worker/index.ts](../../worker/index.ts) handles accounts and forwards game calls; [worker/character.ts](../../worker/character.ts) is the per-character database; [worker/game/api.ts](../../worker/game/api.ts) holds the game routes. |
| [shared/](../../shared/) | **Pure TypeScript used by both sides**: rules, dates, BMI/EMA maths, levels, pet pixel grids, themes, the i18n engine. No browser or server APIs allowed. |
| [migrations/](../../migrations/) | SQL migrations for the accounts database (D1). Character databases migrate themselves from [worker/schema/](../../worker/schema/). |
| [tests/](../../tests/) | `*.test.ts` unit tests (vitest) and `api-regression.mjs`, the end-to-end API suite. |
| [scripts/](../../scripts/) | Node scripts behind `npm run setup`, `set-password`, `backup`, `push-keys` and friends. |
| [public/](../../public/) | Files served as-is: icons, `manifest.webmanifest`, `sw.js` (the service worker), `_headers` (security headers for static files). |
| `index.html`, `vite.config.ts`, `vitest.config.ts`, `tsconfig*.json`, `wrangler.jsonc`, `package*.json` | Config: the one HTML page, build, tests, type-checking, Cloudflare deployment, dependencies. |
| `README.md`, `CLAUDE.md`, [src/i18n/README.md](../../src/i18n/README.md) | Docs: the user manual + architecture, the AI assistant's briefing, translation rules. |
| `node_modules/`, `dist/`, `.wrangler/`, `.worktrees/` | Generated or local-only (git-ignored): packages, build output, local databases, extra checkouts. |
| `.dev.vars`, `backups/`, `*.xlsx` | **Private** (git-ignored): local secrets, database dumps, the owner's spreadsheets. Don't open, copy or share them. |

The detailed file-by-file map is README §17 "Project structure"; open `README.md` in VS Code and use the
Outline view instead of reading it top to bottom.

### 2. How one feature spans the folders: 💬 Chat with your pet

Pick a feature and follow it end to end. This is the single most useful exercise on a new codebase.

```
Camp screen: "💬 Chat" button     src/components/Hud.tsx        (search for: chat-btn)
  -> opens the chat panel         src/components/PetChat.tsx    (function PetChat)
     -> asks for answers          src/petchat.ts                (bodyStats, urgentTodos, fourD, toto)
        -> uses shared maths      shared/health.ts (ema, bmi) · shared/emaplan.ts (bandOf)
     -> reads the game state      src/store.tsx                 (useGame; it calls api(g("state")))
        -> GET /api/c/<id>/state  worker/index.ts               (app.all("/api/c/:cid/*") forwards it)
           -> the character's DB  worker/character.ts           (CharacterDO.fetch -> gameApp)
              -> builds the state worker/game/api.ts -> worker/state.ts (buildState)
Chinese text for the panel        src/i18n/zh/camp.ts, src/i18n/zh/pet.ts
Tests                             tests/petchat.test.ts
```

Notice what *doesn't* happen: the chat never calls the server for its own answers. It reads the game
state the app already holds and computes the replies in the browser, so it works offline and costs no
database reads. That's a design choice you'll see again: **push pure computation to `shared/` or the
client, keep the server for things that must be trusted** (auth, scoring, storage).

### 3. The trick: the English text is the key

The app is bilingual, and its translation system (see [src/i18n/README.md](../../src/i18n/README.md))
writes the English straight into the code: `t("💬 Chat")`, `t("CLAIM YOUR CASTLE")`. So **any English
text you see on screen can be pasted into VS Code search and leads you to the component that draws it.**

Three wrinkles:

- **Slots.** `t("{n}/{max} characters", { n, max })` shows as "0/10 characters". Search for the fixed part
  (`characters"`), or turn on regex and search `\{n\}/\{max\}`.
- **CSS changes the case.** Panel headings are upper-cased by CSS (`.panel-title h2` in
  [src/styles.css](../../src/styles.css)), so "SPECIES" on screen is `t("Species")` in code. VS Code search
  ignores case unless you turn on *Match Case* (`Alt+C`).
- **Data isn't UI.** Starter quest titles come from [worker/seed.ts](../../worker/seed.ts) (templates), and
  error messages come from the Worker (`throw new HttpError(...)`). A hit in `worker/` means "the server
  wrote this".

In Chinese mode, search the Chinese: it lands in a dictionary file such as `src/i18n/zh/app.ts` next to its
English key; search that key next.

### 4. VS Code, minimally

You don't need extensions for this repo. TypeScript support is built in.

| Shortcut | What |
|---|---|
| `Ctrl+P` | Open a file by name |
| `Ctrl+Shift+F` | Search the whole repo (respects `.gitignore`, so `node_modules` is skipped). Use *files to include* like `src/**` to narrow it. |
| `F12` / `Shift+F12` | Go to definition / find all references (works across `src/`, `worker/`, `shared/`) |
| `Ctrl+Shift+O` | Jump to a function in the current file |
| `Ctrl+Shift+V` | Markdown preview (use it to read this course) |
| `` Ctrl+` `` | Integrated terminal (PowerShell). The `+` button opens a second one. |

Optional: the official *Vitest* extension shows tests in a sidebar. Skip formatters: the repo has no
formatter config, so one would reformat whole files and bury your real change in noise.

## Lab: run it on the scratch database and trace three things (~45 min)

**Goal:** the app running locally on a throwaway database, an owner account claimed, a character created,
and three on-screen things traced to their source files.

**Safety first.** You'll only *read* code in this lab, so no branch is needed. Never run `npm run deploy`
or `npm run push-keys`, and keep the scratch database separate from `.wrangler/state`.

1. **Check the tools.** In a VS Code terminal (PowerShell):

   ```powershell
   git status          # expect: On branch main; note any files listed as modified
   node -v             # needs v20 or newer (package.json "engines")
   npm -v
   ```

   If PowerShell says *running scripts is disabled on this system* when you run `npm`, allow local scripts
   for your user once: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.

2. **Install dependencies** (stop any running dev server first; Windows locks files in use):

   ```powershell
   npm ci
   ```

   `npm ci` installs exactly what `package-lock.json` says and never edits it: the reproducible choice.
   The README says `npm install`, which also works but may rewrite the lock file. If `git status` then
   shows `package-lock.json` modified, `git restore package-lock.json`.

3. **Create a fresh scratch database** (server stopped):

   ```powershell
   Remove-Item -Recurse -Force .wrangler/e2e-state -ErrorAction SilentlyContinue
   npx wrangler d1 migrations apply ap-life-quest-db --local --persist-to .wrangler/e2e-state
   ```

   Answer `y` if it asks to confirm. This applies `migrations/0001…0003` to a new local SQLite file. No
   Cloudflare login is needed for `--local`.

4. **Terminal 1: start the app on the scratch data.**

   ```powershell
   $env:APLQ_STATE=".wrangler/e2e-state"; npm run dev
   ```

   `$env:NAME = ...` sets the variable for *this terminal window* until you close it (unlike bash's
   one-shot `NAME=x cmd`). Open the URL Vite prints (normally <http://localhost:5173>). If the port is
   taken, another dev server is running; Vite will offer the next port, so read the URL it prints.

5. **Claim the owner.** The scratch database has no users, so you'll see **CLAIM YOUR CASTLE**. The
   *Setup password* is the local one set with `npm run set-password -- --local`. `.dev.vars` stores only
   its **hash** (`ADMIN_PASSWORD_HASH`), so you can't read it back there. The end-to-end suite logs in
   with the same password: look at the `PASSWORD` constant at the top of
   [tests/api-regression.mjs](../../tests/api-regression.mjs). Pick a made-up username (`learner`) and a
   password of 10+ characters. Ten wrong setup passwords lock you out for 15 minutes; on scratch, just
   recreate the database (step 3).

6. **Create a character.** Choose **New character**, give it a name and a pet name, design the pet, pick
   the *Healthy-life starter* template. You land on **Camp**.

7. **Trace three things** with `Ctrl+Shift+F`. For each, write down the file, the function or component,
   and the line of code that produces the text:
   1. the **💬 Chat** button on Camp;
   2. the **0/10 characters** counter you saw on the character list (it may say 1/10 now);
   3. the **Trophies** item in the navigation (hint: it's a module-level label, so it isn't wrapped in
      `t()`).
   Then click 💬 Chat, follow the panel into [src/petchat.ts](../../src/petchat.ts), and press `F12` on
   `ema` to jump into `shared/`.

**You're done when** you have three file paths and code lines written down, and you can say in one
sentence why the pet chat needs no extra server request.

<details><summary>Solution</summary>

1. **💬 Chat**: [src/components/Hud.tsx](../../src/components/Hud.tsx), the `<button className="btn xs chat-btn">`
   containing `{t("💬 Chat")}`. Its `onClick` toggles `chat`, and `{chat && <PetChat ... />}` renders
   [src/components/PetChat.tsx](../../src/components/PetChat.tsx). The Chinese is in `src/i18n/zh/camp.ts`.
2. **0/10 characters**: [src/pages/Characters.tsx](../../src/pages/Characters.tsx):
   `t("{n}/{max} characters", { n: account.characters.length, max: account.user.max_characters })`.
   The 10 comes from the server: the owner row is created with `max_characters` 10 in the
   `/api/auth/setup` handler in [worker/index.ts](../../worker/index.ts).
3. **Trophies**: [src/App.tsx](../../src/App.tsx), the `GAME_NAV` list:
   `{ id: "trophies", label: N("Trophies"), ico: "🏆" }`. `N()` only marks the label for the translation
   checker; it's translated where it's drawn with `t(n.label)`.

Why no extra request: `PetChat` computes every answer from `useGame().state`, the game state the app
already loaded via `GET /api/c/<id>/state`, using pure functions in `src/petchat.ts` and `shared/`.
</details>

**Clean up:** `Ctrl+C` in terminal 1 to stop the server, then close that terminal (or
`Remove-Item Env:APLQ_STATE`) so a later `npm run dev` doesn't silently use the scratch data. Keep
`.wrangler/e2e-state` for the next lessons, or delete it; it's disposable.

## Transfer it: beyond this app

- **"Run it on scratch data" is universal.** Django's test database, pytest's `tmp_path`, a Docker Compose
  Postgres with a throwaway volume, a dev Snowflake schema: same idea. One environment variable that
  redirects *all* state is the cheapest version, and twelve-factor apps make every such setting an env
  var.
- **Lock files are reproducibility.** `npm ci` ↔ `pip install -r requirements.txt` with pinned hashes,
  `uv sync --frozen`, `poetry install --no-root`, `conda-lock`. For model training, pin the data snapshot
  and random seeds too.
- **Trace a feature end to end before changing it.** In an ML system that's request → feature pipeline →
  model → post-processing → logging. The same diagram you drew for pet chat is what you'd draw for a RAG
  pipeline (query → retriever → prompt → LLM → answer).
- **Pure core, thin I/O shell.** `shared/` holds pure functions both sides trust. In DS work that's
  keeping feature engineering in importable, tested functions rather than in notebook cells, so the same
  code serves training and inference (no training/serving skew).
- **"Searchable text" is a design property.** Keeping literal strings in code (rather than opaque
  message ids) makes a codebase navigable by humans *and* by AI coding agents, which find code with the
  same grep you just used.

## Check your understanding

1. You see "Loading your save…" on screen. How do you find where it's drawn, and what would a hit in
   `worker/` instead of `src/` tell you?
2. Why does every lab run the dev server with `APLQ_STATE` set, and what goes wrong if you forget?
3. What's the difference between `npm ci` and `npm install`, in pip terms?
4. Which folder may not use `document` or `localStorage`, and why?

<details><summary>Answers</summary>

1. Search the exact English. It's `function Splash({ text = t("Loading your save…") })` in
   `src/App.tsx`. A hit in `worker/` would mean the server wrote the text (an error message or history
   line) and the UI only translates it with `trServer`.
2. It sends all local data to `.wrangler/e2e-state`, a disposable database. Without it the dev server
   uses `.wrangler/state`, the owner's own local data, which a lab (or the e2e suite) would pollute.
3. `npm ci` = install exactly the lock file, fail if `package.json` disagrees, never modify it (like
   installing from a fully pinned lock). `npm install` = resolve versions from `package.json` ranges and
   update the lock if needed (like `pip install -U` then re-freezing).
4. `shared/`. It's compiled for both the browser and the Worker; the Worker has no DOM, so
   `tsconfig.worker.json` rejects browser globals. You'll see this happen in lesson 02's lab.
</details>

## Go deeper

- [Node.js: Introduction](https://nodejs.org/en/learn/getting-started/introduction-to-nodejs) — what Node is, from the source.
- [npm: package.json](https://docs.npmjs.com/cli/v11/configuring-npm/package-json) — every field you'll see in this repo's `package.json`.
- [npm ci](https://docs.npmjs.com/cli/v11/commands/npm-ci) — the reproducible install, and how it differs from `npm install`.
- [Vite: Getting started](https://vite.dev/guide/) — what the dev server does for you.
- [Cloudflare Vite plugin](https://developers.cloudflare.com/workers/vite-plugin/) — how Vite runs the Worker locally in workerd.
- [VS Code: Basic editing and search](https://code.visualstudio.com/docs/editing/codebasics) — multi-cursor, search across files and more.
- [The Twelve-Factor App: Config](https://12factor.net/config) — why settings such as `APLQ_STATE` belong in the environment.
- [PowerShell: about_Environment_Variables](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_environment_variables) — how `$env:` works and how long it lasts.

Next: [01 · Web and HTTP](01-web-and-http.md).

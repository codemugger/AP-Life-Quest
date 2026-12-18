# Glossary

Short definitions in plain words, with a Python or data analogy where one helps. The number in brackets is
the lesson that covers the term in depth.

| Term | Meaning |
|---|---|
| **Accessibility (a11y)** | Making an app usable by everyone, including people using screen readers, keyboards or zoom. "a11y" = a + 11 letters + y. [12] |
| **Additive migration** | A schema change that only *adds* (tables, columns with defaults), never drops or renames, so older code still works and rollback stays safe. [09] |
| **API** | A defined way for programs to talk to each other. Here, usually HTTP endpoints that take and return JSON. [01] [05] |
| **async / await** | Syntax for code that waits on slow things (network, disk) without blocking. Same idea as Python's `asyncio`. [02] |
| **Binding** | A Cloudflare resource (database, Durable Object, secret) handed to Worker code as a variable on `env`. Like dependency injection. [04] [06] |
| **Build** | Turning source code into the files that actually run: TypeScript compiled to JavaScript, bundled and minified into `dist/`. [14] |
| **Bundle** | One or a few JavaScript files that combine many source modules, so the browser downloads less. [14] |
| **Cache** | A saved copy of something expensive to fetch or compute. Fast, but can be stale. [11] |
| **CDN / edge** | Servers spread around the world that serve content close to users. Cloudflare Workers run "at the edge". [04] |
| **CI/CD** | Continuous integration (run checks on every change) and continuous delivery/deployment (ship small changes often and safely). [14] |
| **Component** | A reusable piece of UI in React: a function that takes props and returns what to show. [10] |
| **Context engineering** | Choosing what an AI model sees (instructions, files, docs, tool results) so it does the task well. [15] |
| **Contract test** | A test that checks an agreement between parts, e.g. "every screen text has a translation with the same `{slots}`". [13] [15] |
| **Cookie** | A small value the browser stores and sends back automatically with each request to the same site. Used here for the login session. [01] [07] |
| **CORS** | Browser rules that control which other websites may call your API from JavaScript. [01] |
| **CRUD** | Create, read, update, delete: the four basic data operations. [05] [08] |
| **CSRF** | Cross-site request forgery: another site tricking your browser into sending a request with your cookies. Blocked here by an origin check plus a custom header. [07] |
| **CSS variables (custom properties)** | Named values like `--bg` that styles reuse; swapping them changes the whole theme. [12] |
| **D1** | Cloudflare's managed SQLite database. Holds accounts, invites, sessions and the character registry. [08] |
| **Dependency** | A package your code uses (listed in `package.json`, like `requirements.txt`). [00] |
| **Deploy** | Putting a new version live. Here: `npm run deploy` (check, build, migrate, upload). [14] |
| **DOM** | The browser's in-memory tree of the page. React updates it for you. [10] |
| **Durable Object (DO)** | A Cloudflare object with a stable identity, its own storage and one-at-a-time execution. Here, one per character, each with its own SQLite database. Close to the "actor" pattern. [06] |
| **e2e (end-to-end) test** | A test that drives the whole system the way a user would (here, through the real HTTP API). [13] |
| **Endpoint / route** | One URL plus method the server handles, e.g. `POST /api/quests`. [05] |
| **Environment variable** | A setting passed to a program from outside its code (`$env:APLQ_STATE` in PowerShell, `os.environ` in Python). [00] |
| **Eval** | A repeatable test set for an AI feature, scored by code or a rubric, run on every prompt or model change. The LLM version of a test suite. [16] |
| **Hash (password)** | A one-way scramble of a password, stored instead of the password itself, so a database leak doesn't reveal passwords. [07] |
| **Hash routing** | Using the part of the URL after `#` (`#/quests`) to choose the screen, so the server always serves the same page. [11] |
| **Headers (HTTP)** | Key-value metadata on requests and responses: content type, cookies, security policies. [01] |
| **Hono** | A small TypeScript web framework for Workers, similar in spirit to Flask or FastAPI. [05] |
| **Hook (React)** | A function starting with `use` (`useState`, `useEffect`) that gives a component state or side effects. [10] |
| **Hook (agent)** | A command that runs automatically on an AI agent's actions, e.g. run tests after every edit. [15] |
| **HTTP method** | The verb of a request: `GET` reads, `POST` creates or acts, `PUT`/`PATCH` update, `DELETE` removes. [01] |
| **i18n / l10n** | Internationalisation (making an app translatable) and localisation (the actual translations and local wording). [12] |
| **Idempotent** | Safe to repeat: doing it twice has the same effect as once. `GET` and `PUT` should be; `POST` often isn't. [05] |
| **JSON** | The text format APIs use to exchange data. Maps directly to Python dicts and lists. [01] |
| **JSX / TSX** | HTML-like syntax inside JavaScript/TypeScript that React turns into UI. [10] |
| **Lock file** | `package-lock.json`: exact versions of every dependency, for reproducible installs (`npm ci`). [00] |
| **MCP (Model Context Protocol)** | An open standard for connecting AI agents to tools and data sources. [15] |
| **Middleware** | Code that runs around every request (auth checks, headers, logging) before or after the route handler. [01] [05] |
| **Migration** | A versioned script that changes a database schema, applied in order and recorded so it runs once. [09] |
| **Minify** | Shrinking code by removing spaces and shortening names, to load faster. [14] |
| **Monorepo (light)** | One repository holding several parts (UI, server, shared code) that change together. [04] |
| **npm / npx** | Node's package manager (like pip) and its tool runner (like `python -m`). [00] |
| **Origin** | Scheme + host + port, e.g. `http://localhost:5173`. The browser's unit of trust. [01] [07] |
| **ORM** | Object-relational mapper (like SQLAlchemy). This app doesn't use one; it writes SQL directly. [08] |
| **Prompt injection** | Text in data an AI reads (web page, email, user input) that tries to override its instructions. [15] [16] |
| **Props** | The inputs passed to a React component, like function arguments. [10] |
| **PWA** | Progressive Web App: a website that can be installed to the home screen, work offline and receive push notifications. [11] |
| **Rate limit** | A cap on how many requests are allowed per time window, e.g. 120 writes a minute per character. [06] [07] |
| **Regression** | Something that used to work and broke after a change. Regression tests catch these. [13] |
| **REST** | A common style for HTTP APIs: resources at URLs, standard methods, stateless requests. [05] |
| **Rollback** | Returning to the previous working version after a bad release. `npm run rollback` here. [14] |
| **Schema** | The structure of data: tables, columns, types and constraints (or the shape of a JSON object). [08] |
| **Secret** | A value that grants access (API key, password hash, signing key). Never in code or git; stored in Cloudflare secrets or `.dev.vars`. [07] [14] |
| **Security headers** | Response headers that tell browsers to apply protections (CSP, HSTS, frame blocking). [07] |
| **Service worker** | A script the browser runs in the background for a site: caching for offline use and receiving push messages. [11] |
| **Session** | The server's record that you're logged in, linked to a cookie in your browser. [07] |
| **SPA** | Single-page app: one HTML page whose JavaScript swaps screens without full reloads. [11] |
| **SQLite** | A database stored in a single file, embedded in the program. Used by D1 and by each Durable Object. [08] |
| **State (UI)** | Data that, when it changes, should change what's on screen. [10] [11] |
| **Status code** | The number on an HTTP response: 2xx success, 4xx client mistake (401 not logged in, 403 forbidden, 429 too many), 5xx server fault. [01] |
| **Structured output** | Asking an LLM to answer in a fixed JSON schema, so code can use the answer safely. [16] |
| **Tag (git)** | A permanent name for a commit, e.g. `v2.11.0`, marking a release. [03] [14] |
| **Token (LLM)** | The unit LLMs read and write (roughly ¾ of an English word). Pricing and limits are per token. [16] |
| **Type checking** | Checking code for type mistakes before running it (`npm run typecheck`, like mypy). [02] |
| **Unit test** | A small, fast test of one function or module in isolation. [13] |
| **Vite** | The dev server and build tool for the UI (and, via a plugin, the local Worker). [00] [14] |
| **vitest** | The unit-test runner, similar to pytest. [13] |
| **Web Push** | A standard for sending notifications to a browser or installed PWA, even when the app is closed. [11] |
| **Worker (Cloudflare)** | Your server code, run by Cloudflare on demand close to users, with no server to manage. [04] |
| **wrangler** | Cloudflare's command-line tool: run locally, migrate databases, manage secrets, deploy. [14] |
| **XSS** | Cross-site scripting: getting a site to run an attacker's script. React escapes text by default, which blocks most of it. [07] |

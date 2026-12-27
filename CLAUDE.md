# AP Life Quest: working context for Claude

A personal, gamified life-tracker PWA (cozy pixel RPG + a pet called Mochi) that replaced the owner's old
Excel reward system. Owner: Anson (Singapore). Invite-only: the owner plus people they invite; each
person has private characters. Used mainly on an iPhone (home-screen PWA) and a Windows laptop.

**Waiting for "merge and ship": v3.0.1** (15 more songs, music that recovers by itself) on `fix/soundtrack-always-plays`.
**Current version: v3.0.0** (Mochi's world: ten looks and levelling features, plus the soundtrack and Log times planned as v2.12.0), shipped 2026-12-25.
Update this line, "Release history" and "Open items" every time you ship.

## Read these instead of re-exploring

- `README.md` is the user manual and the architecture doc. §1–5 features, §9 updating + DB rules,
  §12 **where code goes for new things**, §13 security model, §16 commands, §17 **project structure (file map)**.
  Jump to the section you need instead of reading it all.
- `src/i18n/README.md`: translation rules and the Singapore Chinese glossary. Read it before adding any screen text.
- Top of `tests/api-regression.mjs`: how the end-to-end suite runs.

## Stack

- **Server:** Cloudflare Workers + Hono.
  - Accounts live in D1: users, invites, sessions, the character registry and the Highway. Migrations are in `migrations/`.
  - Each character is its own SQLite Durable Object (`CharacterDO` in `worker/character.ts`). It migrates itself from `worker/schema/000N_*.sql`, listed in its `SCHEMA` array.
- **UI:** React 19, Vite 8, TypeScript 7 and hash routing (`#/quests`, …). It's a PWA (`public/sw.js`).
- **Shared code:** `shared/` holds pure TS used by both the Worker and the UI (rules, dates, health/BMI, EMA, levels, pet grids, themes, fonts, i18n engine).
- **Tooling:** vitest (`tests/*.test.ts`) and wrangler 4. Free Cloudflare plan only: ≈50 D1 queries per request, 5M rows read per day.
- **Key entry points:**
  - `worker/index.ts`: accounts, admin and the proxy to characters.
  - `worker/game/api.ts`: game routes. The `VERSION` const lives here.
  - `worker/game.ts`: the engine.
  - `worker/crud.ts`: whitelisted edits.
  - `worker/seed.ts`: templates.
  - `src/main.tsx` → `LangRoot` → `App.tsx`.
  - `src/store.tsx`: game state; it exposes the *translated* view.
  - `src/api.ts`: fetch, cache and `ApiError`.
- **New setting:** add it to the type and defaults in `shared/rules.ts`, the validation in `worker/game/api.ts` (PUT settings), and `parseSettings` in `worker/game.ts`.

## Commands

`npm run dev` (http://localhost:5173) · `npm run typecheck` · `npx vitest run` (135 unit tests) · `npm run build` ·
`npm run test:api` (297 e2e checks, see below) · `npm run deploy` (check → build → D1 migrate → deploy) ·
`npm run versions` / `npm run rollback`. Full list: README §16.

## Hard rules (never break)

- **Access:** the app stays private to the owner and invited people. Keep the invite-only model, and don't weaken auth, CSRF or the security headers.
- **Never commit or make public:** the songs (`Soundtrack/`, copied to `public/api/music/`). They're other people's music: git-ignored, and served only after the login check.
- **Never commit:** `.dev.vars`, `*.xlsx` (the owner's legacy spreadsheets in the repo root), `backups/`, `.env` or any personal health records (weights, BMI). Secrets live only in Cloudflare secrets or `.dev.vars`.
- **Privacy:** never send the owner's email or personal details to outside services. No work data in the app or the repo.
- **Database changes are additive only:** add tables or columns with defaults; never drop or rename (keeps code rollback safe).
  - Character schema files must not INSERT into `settings` unconditionally: migrations run before seeding, and a non-empty settings table means "already created". Guard with `WHERE EXISTS (SELECT 1 FROM settings)`.
- **The pet's design stays largely the same and very cute.**
  - Camp decorations sit in the sky or background, or clearly in the foreground. Never put props that seem to float on the grass near the pet, tent or signpost.
- **Fonts:** Classic (Jersey 10) stays the default.
- **Translations:** every screen text needs its Chinese translation (`tests/i18n.test.ts` fails otherwise). The server always writes English.
- **Themes:** every look must keep passing the contrast checks in `tests/themes.test.ts`.
- No AI calorie features unless asked. Calories are one daily total, logged with one tap.

## How we work (Anson's workflow)

1. One feature per branch from `main` (`feature/…`, `fix/…`). Bump the version in **four** places: `package.json`, `package-lock.json` (root `version`, two spots near the top) and `VERSION` in `worker/game/api.ts`.
2. User-facing changes also update the README (features + structure) and **both** Guide versions: `src/pages/Guide.tsx` (English) and `src/pages/GuideZh.tsx` (Chinese chapters).
   `learn/` is Anson's coding course built on this repo: if a change touches a file a lesson tours or a lab edits
   (`git grep "<path>" learn/`), update that lesson in the same branch.
3. Before handing over, run:
   - typecheck, `npx vitest run` and `npm run build`;
   - the e2e suite on the scratch DB;
   - a visual sweep in English **and** Chinese, phone 390px and desktop 1280px, day and night;
   - then commit on the branch, push the branch, report, and **wait**.
4. Anson tests, then says **"merge and ship"**. Only then:
   ```
   git checkout main && git pull --ff-only origin main
   git merge --no-ff -m "Merge <branch>: <summary> (vX.Y.Z)" -m "Co-Authored-By: …" <branch> && git tag -a vX.Y.Z -m "vX.Y.Z: <summary>"
   npx wrangler whoami        # refreshes the token; skipping it caused transient D1 error 7403 twice
   npm run deploy             # a transient D1/API error at the migrate step: just retry
   # verify live: home 200, the entry asset matches dist/, /api/c/x/state without login → 401,
   # and without login every song answers 401: /api/music/title.mp3, and /%61pi/music/title.mp3 after its redirect
   git push origin main && git push origin vX.Y.Z
   ```
   If Anson has unsaved edits or a dev server running, do the merge and tag in a temporary `git worktree` on `main`, then `git checkout main` in the project folder: same code, so nothing of theirs is touched.
   Never use `git merge -F -` with a heredoc: it fails, and a chained tag then lands on the old main.
   Commit messages end with the Co-Authored-By trailer from the session's attribution instructions.
5. Anson likes questions with clear options and a "(Recommended)" pick. For graphics, **show visual
   options first** (a proposal page worked well). Permission to ship without asking was one-off (v2.5, v2.9);
   the default is to wait for "merge and ship".

## Product decisions so far (stay consistent)

- **Game:**
  - AP (currency), XP/levels, HP and streaks, with medium penalties: missed dailies cost HP, and at 0 HP the pet faints (lose AP + streak, revive via quests).
  - The Calorie Court with waiver tickets (×3 tax), a real-life rewards Shop, vouchers with JSON rules (README §12), random crits and chests.
  - The old Excel balance was not carried over. The owner's original shop items and 15 vouchers are seeded by the owner-only template.
- **Characters:** templates are Healthy-life starter, Anson's original (owner-only), Blank and Copy. Social features come later, if ever.
- **To-dos and promises:**
  - To-dos use an Eisenhower priority. A "Do first" to-do saved with no date gets today's date (`crud.ts`).
  - **Big 3 / Today's Top N:** promise ≤N to-dos a day; kept = +50% AP & XP, broken = −5 HP.
  - **Grace hours** = the NEXT day's clock hour the day closes at (0 = midnight, 4 = 4 am).
  - **"Logging for Today / Yesterday" and the Quick log's day box stay exactly as in v2.11.0** (Anson insisted). While yesterday is open, the app stays on the day being logged after midnight; it never jumps to the new day by itself.
    Anson's live rules are day start 0 and grace 4, so both days are open from midnight to 4 am. The toggle only shows while both are open: a localhost character with other rules (start 4, grace 7) shows it from 4 to 7 am only. Check the rules before calling it a bug.
- **Body:**
  - BMI uses Singapore (Asian) cut-offs.
  - Weight trend bands: week <0.3 kg steady, 0.3–0.7 minor, ≥0.7 sharp. Month: <0.5 steady, 0.5–2 minor, ≥2 sharp. Keep the wording short.
  - 30-day calorie EMA bands: defaults are in `shared/emaplan.ts`, and the user can edit them (2–10 bands).
- **Reminders:** real Web Push (morning brief, evening check, note reminders), replacing the earlier "in-app only" choice. Declined for now: focus timer, postponing costs, Camp quick-log EMA preview, chart colour bands.
- **Notebook:**
  - Keep-style board plus OneNote-style binder tabs, journal XP and a writing streak.
  - Tables, sketch pad and voice memos. No Keep import, no locked notes.
- **Looks:**
  - Seasonal themes (Original/Spring/Summer/Autumn/Winter/Lunar New Year + Auto), each light and dark. Dark mode can follow a schedule.
  - Original palettes plus your own colour.
  - The Camp sky follows the clock in the player's timezone (night, dawn, day, dusk), or light and dark mode if they choose so.
  - Camp shows a Singapore skyline behind the campsite, with 5 scenes, Singapore festive touches and gentle pet idle moments.
- **Fonts:**
  - Choices: Classic (Jersey 10, default), Pixel Smooth, Rounded, Hyperlegible, Phone's own and Handwritten. Titles can be pixel or "same as text".
  - Rejected as hard to read: Pixelify Sans, DotGothic16, VT323, Handjet, Lexend.
- **Pets:** hand-drawn evolutions, picked from Shiba, Penguin, Cat, Bear and Red panda (plus blob, bunny and dino).
- **Growing with you (v3.0, all ten ideas picked by Anson):**
  - Homes: tent, attap hut (7), kampung house (18), Peranakan shophouse (30), Supertree house (45), always where the tent stood. Camp extras from level 28 to 60.
  - The garden and postcards only count what got done, **never calories or weight**.
  - Life skills count XP since the first day. New Game+ keeps skills, garden, postcards, homes and outfits.
  - Festive hats and outfits (Christmas, CNY, National Day) are open to everyone in season; 20 quests in one festival week keeps them. Chests never drop them.
  - Welcome back: after 2+ days with nothing done, the next 3 quests pay +50% XP. The missed days still cost the usual.
  - Pengu the shopkeeper never suggests waiver tickets, alcohol or items tied to a tracker.
- **Music (v2.12):**
  - `122. Shop BGM` plays only in the Shop, and nothing else plays there. Every other section starts a random song (a shuffled bag, so no quick repeats). ☰ More keeps the current one.
  - On by default at 40%, muted in Settings, separate from sound effects. On an iPhone it follows the silent switch.
- **Log (v2.12):** date and time on every line, in the player's timezone (Singapore). Old entries have times too (`ledger.ts` is UTC).
- **Language (v2.11):** English or Simplified Chinese written for Singapore readers (万字 = 4D, 多多 = TOTO, 宵夜, 上载, 电邮, 应用 = app). Starter items show in Chinese on screen but are saved in English. The user's own notes and names are never translated.
- **Pet chat (v2.11):**
  - 💬 Chat sits beside 🎀 Wardrobe on the Camp stage. The pet answers: body stats (weight, BMI, calories today, 30-day EMA), week/month trends, today's urgent to-dos, a quote of the day, and a random 4D or TOTO quick pick.
  - Picks use crypto randomness with rejection sampling and add a "play responsibly" line.
  - Quotes come from 47 classic sayings in `src/quotes.ts`, rotated so each shows once every 47 days.

## i18n in one screen (details: `src/i18n/README.md`)

- **The English text is the key.**
  - `t("Text {slot}", vars)` handles plain text, `tp(n, one, many)` plurals, and `tx()` rich text with React parts.
  - `N()` marks module-level labels, which are translated where shown.
  - `st()` translates starter content.
  - `trServer()` translates sentences the server wrote: exact matches, then `{slot}` patterns sorted by fixed-text length. Pet and player names stay raw.
- **Dictionaries:** `src/i18n/zh/{core,shared,app,camp,pet,notes,body,shop,guide,starter,server}.ts`. They're a lazy chunk, loaded only when Chinese is chosen.
- **The language setting** is the character setting `lang` (`en` | `zh`), cached in localStorage `aplq-lang`.
  - `LangRoot` remounts the app when it changes.
  - `localizeState()` translates the GameState view once. It deliberately leaves shop `category` and `unit` raw, because vouchers compare them.
- **The Worker never loads a dictionary.** The only exception is the small EN/ZH table in `worker/push.ts`, which is chosen by `lang`.
- **Chinese fonts:** the pixel fonts have no Chinese.
  - `src/fonts.css` adds the phone's own Chinese font to the "Quest" family.
  - It also adds a bold, scaled "Quest CJK Title" face that every title stack in `shared/fonts.ts` lists.

## Non-obvious code facts

- Quest ids are `INTEGER PRIMARY KEY`, so they get reused. Deleting a quest forever moves its log/promise/ledger refs to a negative id (`RETIRE_QUEST` in crud).
- Deleting a shop item or voucher works the same way (`RETIRE_ITEM`): history moves to a negative id, so a new item never inherits it.
- **Levels bring things in one place:** `shared/trail.ts` builds the trail from `HOMES`, `EXTRAS`, `COSMETICS`, `STAGES` and `TITLES`. Add to those lists, never to the trail. New Game+ copies what was reached into the `hats` setting (`backup.ts`), so `reached()` and `isUnlocked()` need both `hats` and the level.
- **Garden grades** are saved when a day closes; days without a row (before v3, or today) are worked out in `worker/world.ts`. `quest_log.area` remembers the skill a completion trained.
- `useServer(path)` in `src/store.tsx` loads a tab's own data (garden, skills, postcards) and refreshes it when the game changes.
- **Dark mode CSS** needs both `:root[data-theme="night"]` and `@media (prefers-color-scheme: dark) { :root:not([data-theme="day"]) … }`: Auto sets no attribute.
- `ledger.ts` is UTC text without a zone: show it with `storedWhen` or `storedDate` (`shared/dates.ts`), never `new Date(ts)`.
- **Pages** load with `lazyPage` and sit in a `Boundary` (`src/components/Boundary.tsx`). The server answers a missing build file with `index.html` and status 200, so `sw.js` must never cache HTML under a file name.
- **Forms:** `Field` is a `<label>`: a tap anywhere in it presses its first button. Use `<Field group>` around chips and button groups. Buttons that save go through `useSolo` (`ui.tsx`), so a double tap saves once.
- **Music** (`src/music.ts`): iPhones ignore `<audio>.volume`, so it plays through a Web Audio gain. Anything that records or plays audio must call `holdMusic()`.
  The next song is fetched ahead, and `onTap`, `check` and `tryLater` restart whatever stopped. After any change there, run `.claude/tools/music-check.cjs` (see its header): it breaks things on purpose and visits every section. On the Vite dev server an encoded address (`/%61pi/music/…`) skips the login check; the production build answers 401.
- D1 returns BLOB columns as number arrays: convert with `Uint8Array.from` (see `worker/highway.ts`).
- The Miniflare dev proxy on Windows breaks the next request if a POST body is left unread. The middleware drains bodies; keep that.
- After any `vite build`, `.wrangler/deploy/config.json` redirects wrangler to the built config. Stale builds can carry an old database id.
- Tiptap under React StrictMode re-creates the editor, so components using `useEditorState` are keyed per editor instance (NoteEditor.tsx).
- Highway logos: Google s2 gives a generic G for Gmail/Calendar. gstatic faviconV2 with the full URL works; DuckDuckGo ip3 works best for Outlook.
- Durable Object SQLite caps compound SELECTs, so avoid big `UNION ALL` queries.
- API responses wrap results: in tests, use `.data.data.id`.
- Per-character limit: 120 writes a minute. The e2e harness retries on 429.
- All local requests share the IP "local", so keep deliberate wrong-password checks under the per-IP limit of 10.
- The service worker registers only in production builds. To test it: `npm run build`, then `vite preview` with `APLQ_STATE` set.

## This PC (Windows) and tooling gotchas

- **Shells:** PowerShell 5.1 is primary, and Git Bash is also available. There is **no `gh` CLI**.
- **Background vite server:** while one runs from PowerShell, do NOT run any Bash command, and do NOT `Set-Location` outside the project. Either kills it (exit code 9). Run outside scripts by full path.
  - Stopping the task can leave node/workerd alive and holding `.wrangler/state`. Check port 5173, and stop those processes by PID (only the ones you started).
  - If Anson's own dev server holds 5173, don't kill it: use a git worktree on port 5174 and set `AP_URL` for the tests.
- **e2e tests:** ALWAYS use the scratch DB, never `.wrangler/state` (the owner's local data). Without it, the suite's v1-import writes test rows into the owner's DB. Set the variable **in the same PowerShell call** as each command:
  ```
  # fresh scratch DB (server stopped):  remove .wrangler/e2e-state, then
  npx wrangler d1 migrations apply ap-life-quest-db --local --persist-to .wrangler/e2e-state
  $env:APLQ_STATE=".wrangler/e2e-state"; npm run dev -- --port 5173 --strictPort      # background
  $env:APLQ_STATE=".wrangler/e2e-state"; npm run test:api
  ```
  The suite needs a fresh DB each run, claims the owner (`anson` / `owner-password-123`, dev only) and ends with 2FA off.
- **Visual sweep:** `.claude/tools/ui-sweep.cjs` (see its header) needs playwright-core installed in a scratch folder plus Microsoft Edge (`channel: "msedge"`). Run it after `test:api` on the same scratch server. It reports leftover English, unfilled `{slots}`, sideways overflow and console errors, and saves screenshots.
  - `last_character` is per account: two browser scripts on one server switch each other's character. Run EN and ZH one after the other, or on two servers with their own databases.
- A server or test process that stops with code 9 and no error was killed from outside (parallel shells), not by the app: start it again and re-run.
- **Run Playwright from PowerShell.** Edge failed to launch from Bash once and took the dev server down with it.
- **Web Push test:** `launchPersistentContext(dir, { channel: "msedge" })` + `grantPermissions(["notifications"])`, then check `registration.getNotifications()`. Normal contexts are incognito and have no Push API.
- **Playwright and ProseMirror:** Playwright types faster than ProseMirror syncs its selection, so add small waits.
- **File encoding:** never edit files through PowerShell `Get-Content`/`Set-Content` (Windows-1252 garbles emoji; utf8 adds a BOM). Use the Edit/Write tools.
- **Bash heredocs** can drop backslashes, so write scripts that contain regexes with the Write tool.
- **Excel exports:** check them with `py` + openpyxl (user site-packages, so not `py -I`).
- **`--local` scripts** (`set-password`, `push-keys`) write `.dev.vars` in the folder you run them from. Never pipe them into something that stops early (`Select-Object -First`): that emptied the file once. `dist/ap_life_quest/.dev.vars` holds the last build's copy.
- **Push keys:** `npm run push-keys` writes Cloudflare secrets. Claude's auto mode blocks that, so the owner must run it.

## Release history

| Version | Date | What |
|---|---|---|
| v1.0.0 | 2026-10-20 | First deploy: single-player game |
| v2.0 | 2026-10-20 | Accounts, invites, characters (Durable Objects), templates |
| v2.1.0 | 2026-10-21 | Notebook & journal (TipTap) |
| v2.2.0 | 2026-10-22 | To-do priorities (Eisenhower) |
| v2.3.0 | 2026-10-28 | Repeats/schedules, Excel/CSV export, Guide, service worker cache |
| v2.4.0 | 2026-10-30 | 🛣️ Highway launcher |
| v2.5.0 | 2026-11-05 | Big 3 promises, Web Push reminders, evolving pets, history import |
| v2.6.0 | 2026-11-09 | Top-N promise slots, grace hours as clock time, Highway drag, Body Trends |
| v2.7.0 | 2026-11-18 | Seasonal looks + palettes |
| v2.8.0 / v2.8.1 | 2026-11-20 / 23 | Dark schedule, Singapore skyline scenes, pet idle; Camp polish |
| v2.9.0 | 2026-11-25 | Choosable app fonts |
| v2.10.0 | 2026-12-14 | 30-day EMA planner + custom EMA bands |
| v2.11.0 | 2026-12-17 | Simplified Chinese (Singapore) + pet chat |
| v2.12.0 | never shipped alone | Soundtrack, times in the Log, bug-fix round (part of v3.0.0) |
| v3.0.0 | 2026-12-25 | Mochi's world: homes, trail, garden, skills, postcards, festive outfits, clock skies, evolution scene, shopkeeper, welcome back |
| v3.0.1 | not shipped yet | 15 more songs (29), music that recovers from slow downloads, calls and broken files |

## Open items

- Music on a real iPhone hasn't been tested by Claude (no device).
- Homes and outfits reached in a season that ended before v3 aren't kept (New Game+ only started saving them in v3). `seasons.summary.level` has what a one-time fix would need.
- Should music start switched on for invited people? Asked, not answered: it stays on at 40%.

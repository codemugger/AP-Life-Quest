# 12 · Styling, i18n and accessibility

> **Time:** ~3 h · **Before this:** [10 React fundamentals](10-react-fundamentals.md) · **Next:** [13 Testing strategy](../05-devops/13-testing-strategy.md)
> **You'll be able to:** read the CSS in `src/` (selectors, box model, flex, grid, variables, media queries) · explain how design tokens become a theme, and compute a WCAG contrast ratio · add translatable text the way this app requires · spot common accessibility gaps in a screen.

## Why this matters

A dashboard nobody can read is a dashboard nobody uses. Colour, type and layout decide whether a model's
output is understood; translation decides who can use it at all; accessibility is a legal requirement in
many public-sector and enterprise settings, and it overlaps heavily with "works on a phone in sunlight".
This app treats all three as **testable rules**, which is the habit worth taking with you.

## Concepts

### CSS in ten minutes

A stylesheet is a list of rules: *selector* `{ property: value; }`.

```css
.btn.primary { --b: var(--pink); --bi: #2d2142; }      /* elements with both classes */
:root[data-theme="night"] { --ink: #f6f0ff; }           /* <html data-theme="night"> */
.sidenav button:hover { background: var(--panel-2); }   /* a button inside .sidenav, while hovered */
.btn:focus-visible { outline: 3px dashed var(--violet); }  /* focused by keyboard */
```

- **Cascade:** when rules clash, the more specific selector wins, then the later one.
- **Box model:** every element is a box: content, then `padding`, then `border`, then `margin` outside.

  ```
  ┌──────────── margin ────────────┐
  │ ┌────────── border ──────────┐ │
  │ │ ┌──────── padding ───────┐ │ │
  │ │ │        content         │ │ │
  ```

  This app draws its chunky pixel borders with stacked `box-shadow`s instead of `border`, so they don't
  change the box's size.
- **Layout:** `display: flex` lays children in one row or column (`.pc-chips` wraps chips onto new rows);
  `display: grid` lays them in two dimensions (`.cards` uses
  `grid-template-columns: repeat(auto-fill, minmax(150px, 1fr))`: "as many 150 px+ columns as fit").
- **Custom properties (CSS variables):** `--pink: #ff8fc1` declared on `:root` (the `<html>` element),
  used as `var(--pink)`, inherited by everything inside, and changeable at runtime from JavaScript.
- **Media queries:** `@media (min-width: 860px) { … }` applies only on wide screens.
  `prefers-color-scheme` and `prefers-reduced-motion` read the user's OS settings.

### Design tokens

A token is a *named design decision*: `--panel` (card background), `--ink` (text), `--pink` (button
colour), `--violet` (links, level badge). Components use only tokens, so a theme is just a different set
of token values. Name tokens by **role**, not hue: in the Matcha palette `--pink` is green, which works but
shows why `--accent` would be a better name than `--pink`.

### Contrast, the maths (WCAG 2.x)

```
1. each sRGB channel c = value/255;  linear = c/12.92            if c <= 0.04045
                                          ((c + 0.055)/1.055)^2.4   otherwise
2. relative luminance  L = 0.2126 R + 0.7152 G + 0.0722 B        (0 = black, 1 = white)
3. contrast ratio      (L_lighter + 0.05) / (L_darker + 0.05)    (1:1 … 21:1)
```

Targets: **4.5:1** for normal text (level AA), **3:1** for large text and UI parts, **7:1** for AAA text.
The code uses `0.03928`, from older WCAG; for 8-bit colours both thresholds give identical results.

### Internationalisation (i18n)

- Keep every visible string out of the logic and look it up by key. Here **the English text is the key**
  (as in GNU gettext); many apps use ids like `chat.weekend.title` instead.
- Whole sentences with named slots (`"{n} days late"`), never glued fragments: word order differs by language.
- Plurals, dates and numbers are language rules: use the platform's `Intl` APIs, not string tricks.
- Load each language only when chosen, and mark it on the page (`<html lang="zh-Hans-SG">`) so screen
  readers and fonts pick the right voice and glyphs.

### Accessibility (a11y) basics

Use real elements (`<button>` gets keyboard and focus for free; a clickable `<div>` gets neither). Give
icon-only controls an **accessible name** (`aria-label`). Expose state (`aria-pressed`, `aria-expanded`,
`aria-current`). Announce changes with `aria-live`. Keep focus visible, respect reduced motion, never use
colour as the only signal, and remember the first rule of ARIA: no ARIA is better than wrong ARIA.

## Tour: where this lives in AP Life Quest

1. **Tokens and dark mode: the top of [src/styles.css](../../src/styles.css).** `:root` declares
   about 50 tokens. Dark mode is three-way (follow the phone / always day / always night) with one attribute:

   ```css
   @media (prefers-color-scheme: dark) {
     :root:not([data-theme="day"]) { --bg: #17142b; --ink: #f6f0ff; /* … */ }
   }
   :root[data-theme="night"] { --bg: #17142b; --ink: #f6f0ff; /* … */ }
   ```

   No attribute: follow the OS. `data-theme="day"` opts out of the media query; `"night"` forces dark.
   Buttons use local variables per variant (`.btn.primary { --b: var(--pink); --bi: #2d2142; }`), so one
   `.btn` rule draws every colour of button.

2. **Phone vs laptop.** `App.tsx` renders both navs; CSS chooses (`.sidenav { display: none; }`, then
   inside `@media (min-width: 860px)` the tab bar hides and the side nav appears). `.hide-sm` hides labels
   under 520 px, `100dvh` handles phone browser bars, and `env(safe-area-inset-bottom)` keeps the tab bar
   clear of the iPhone home indicator.

3. **Themes as data: [shared/themes.ts](../../shared/themes.ts).** `THEMES` (names marked with `N()`),
   `THEME_TOKENS` (light and dark token sets per season) and `PALETTES` for the Original look:

   ```ts
   {
     id: "kopi", name: N("Kopi"), emoji: "☕",
     light: { "--bg": "#f6eee4", /* …12 tokens… */ "--xp-track": "#ecdccd" },
     dark:  { "--bg": "#1b1512", /* …the same 12 keys… */ "--xp-track": "#3e2c22" },
   },
   ```

   - `customPalette` turns *any* colour into a readable palette: `tune()` walks the lightness in HSL until
     a contrast check passes. A tiny constrained search, the same as tuning a threshold until a metric holds.
   - `textOn` picks white or dark text for a background, whichever has more contrast.
   - `themeTokens` merges the chosen set and adds a pixel wallpaper drawn as an inline SVG data URL.
   - Because it lives in `shared/`, the Worker validates the setting with `isPalette` (in
     `worker/game/api.ts`), the tests check every palette, and the UI applies it: one source of truth.

4. **Applying the look: `useLook` in [src/look.ts](../../src/look.ts).** An effect writes the tokens onto
   `<html>`, after first removing every `THEMED_TOKENS` key so nothing leaks from the previous theme:

   ```ts
   for (const k of THEMED_TOKENS) root.style.removeProperty(k);
   for (const [k, v] of Object.entries(tokens)) root.style.setProperty(k, v);
   root.dataset.look = id;
   ```

   It also sets `data-theme` (the dark-mode switch above), the phone status-bar colour
   (`<meta name="theme-color">`), and cleans up on unmount. `useDark` subscribes to the OS setting with
   `matchMedia(...).addEventListener("change", …)`.

5. **Contrast as a test: [tests/themes.test.ts](../../tests/themes.test.ts).** `problems()` lists the checks:

   | Check | Minimum | WCAG link |
   |---|---|---|
   | main text on `--bg`, `--panel`, `--panel-2`, `--pink-l`, `--violet-l` | 7 | AAA text |
   | secondary text on panel | 4.5 | AA text |
   | muted text on panel | 3 | AA large text |
   | button text on `--pink` | 4.5 | AA text |
   | level badge text on `--violet` | 4 | house rule |
   | links (`--violet`) on panel | 4 light / 3 dark | house rule |
   | XP bar on its track | 1.8 | house rule, below WCAG's 3:1 for UI parts |

   The loop covers every season, every `PALETTES` entry and eleven sample custom colours, in light and
   dark. A second test demands that each palette's `light` and `dark` have the same keys. Add a palette
   and it's checked automatically; that's the lab.

6. **Fonts: [src/fonts.css](../../src/fonts.css) and [shared/fonts.ts](../../shared/fonts.ts).** Each
   `@font-face` maps a family name to a self-hosted file with `font-display: swap` (show text at once, swap
   the font in when loaded) and `size-adjust` so every choice stands about as tall as Classic. The pixel
   fonts have no Chinese, so a second `"Quest"` face with `src: local("PingFang SC Regular"), local("Microsoft
   YaHei UI"), …` and a `unicode-range` covering CJK characters adds the device's own Chinese font to the same
   family, for Chinese characters only. `fontVars` sets `--font`/`--font-px` on `<html>`; Classic sets nothing.

7. **Pixel art: [shared/petgrid.ts](../../shared/petgrid.ts) and `Sprite` in [src/sprites.tsx](../../src/sprites.tsx).**
   Pets are grids of letters, each letter a palette slot (`o` outline, `b` body…): a 2-D array of category
   codes plus a colour map, like `imshow` with a `ListedColormap`. A form is drawn as its left half and
   mirrored. `Sprite` merges runs of the same letter into SVG `<rect>`s; CSS `.px-art` sets
   `shape-rendering: crispEdges` and `image-rendering: pixelated` so pixels stay sharp. A named sprite gets
   `role="img"` and an `aria-label`; a decorative one is `aria-hidden`.

8. **The i18n engine.** [shared/i18n.ts](../../shared/i18n.ts) is tiny and safe for the Worker too:

   ```ts
   export function t(en: string, vars?: Vars): string {
     const s = current === "en" ? en : (dicts[current]?.[en] ?? en);
     return fill(s, vars);
   }
   ```

   Missing translations fall back to English. `tp(n, one, many)` picks a plural, `N()` only marks a
   module-level label, and `locale()` gives `en-SG`/`zh-SG` for dates. [src/i18n.tsx](../../src/i18n.tsx)
   adds the app side: `loadLang` (lazy-imports the Chinese chunk and sets `<html lang>`), `tx` (slots that
   hold React elements, e.g. a bold number), `st` (starter content like "Morning weigh-in"), `trServer`
   (English sentences the server wrote, matched exactly or by `{slot}` patterns, most specific first),
   `localizeState` (translates the game state once, leaving fields code compares, like shop `category`,
   untouched) and `LangRoot`. The rules and the Singapore glossary: [src/i18n/README.md](../../src/i18n/README.md).
   [tests/i18n.test.ts](../../tests/i18n.test.ts) is a mini static analyser: it strips comments, finds every
   `t(`/`tp(`/`tx(`/`N(` call, reads the string literals, and asserts each has Chinese with the same
   `{slots}`, nothing is stale, and no text has two different translations.

9. **Accessibility in practice.**
   - `PetChat`: the panel is a `role="region"` with an `aria-label`; the log is `aria-live="polite"`, so
     screen readers read new answers; the typing dots have a label ("Mochi is thinking…").
   - The 💬 Chat button in `PetStage` (`src/components/Hud.tsx`) has `aria-expanded` and `aria-controls`.
   - `QuestRow`: icon buttons get `aria-label={t("Complete {title}", …)}` and `aria-pressed={done}`.
   - Navs use `aria-current="page"`; `LanguagePicker` is a `radiogroup` whose options carry their own
     `lang`, so a screen reader says 简体中文 in a Chinese voice.
   - `:focus-visible` outlines; a global `prefers-reduced-motion` rule near the end of `styles.css` shortens
     all animations and transitions.
   - Meaning never relies on colour alone: chips say "⚠️ 2 days late", not just red.
   - **Gaps worth knowing:** `Modal` in `src/components/ui.tsx` has `role="dialog"`, `aria-modal` and
     Escape-to-close, but doesn't move focus into the dialog, keep it there, or name itself
     (`aria-labelledby`). The native `<dialog>` element with `showModal()` gives most of that for free.
     And the XP bar's 1.8:1 is a deliberate, cosy-looking compromise below WCAG's 3:1 for UI parts.

## Lab: add a palette and let the tests judge it (~40 min)

**Goal:** add an Original palette called **Peranakan** (jade and soft pink), watch the contrast tests
reject a bad first attempt, fix it, translate its name, and see it in the app.

**Safety:** practice branch only; scratch server from [lesson 00](../01-foundations/00-setup-and-orientation.md)
for the browser step.

1. `git switch main`, then `git switch -c learn/palette`.
2. In [shared/themes.ts](../../shared/themes.ts), copy the `kopi` entry to the end of `PALETTES` and
   change it to `id: "peranakan"`, `name: N("Peranakan")`, `emoji: "🪷"`. For the first attempt, use the
   **light** values from the solution below but with `"--pink": "#c2577f"` and `"--violet": "#4fc4b8"`.
3. `npx vitest run tests/themes.test.ts`. Expect:

   ```
   "original:peranakan/light: button text on --pink 3.53 < 4.5",
   "original:peranakan/light: links (--violet) on panel 2.10 < 4",
   ```

4. Check the first number yourself in Python (`py`), so the formula stops being magic:

   ```python
   def lin(c): c /= 255; return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
   def lum(h): r, g, b = (int(h[i:i + 2], 16) for i in (1, 3, 5)); return 0.2126*lin(r) + 0.7152*lin(g) + 0.0722*lin(b)
   def contrast(a, b): x, y = sorted((lum(a), lum(b)), reverse=True); return (x + 0.05) / (y + 0.05)
   print(round(contrast("#2d2142", "#c2577f"), 2))   # 3.53: dark text on a too-dark button
   ```

5. Fix the two colours (`--pink` `#f4a6c0`, `--violet` `#11706b`) and re-run: green.
6. Delete one key, say `"--grid"`, from the **dark** set only, and re-run: the "same colours in light and
   dark" test fails. Put it back.
7. `npx vitest run tests/i18n.test.ts` fails with `shared/themes.ts: Peranakan`. Palette names live in the
   **shared** group (rule 10 in [src/i18n/README.md](../../src/i18n/README.md)): add `Peranakan: "娘惹",`
   after `Kopi` at the end of [src/i18n/zh/shared.ts](../../src/i18n/zh/shared.ts).
8. `npm run typecheck` and `npx vitest run`: all green.
9. Browser (scratch server): Settings → Look & sound → *Season & festival theme* **Original** → the
   **🪷 Peranakan** tile. Toggle light and dark. In DevTools → Elements, click `<html>` and see the
   `--bg`, `--pink`… values in its `style`. Pick a text element, open the colour picker on its `color`:
   DevTools shows the contrast ratio there too.

**You're done when** the palette shows in both modes and languages, and every test passes.

<details><summary>Solution</summary>

`shared/themes.ts`, appended to `PALETTES`:

```ts
  {
    id: "peranakan",
    name: N("Peranakan"),
    emoji: "🪷",
    light: {
      "--bg": "#eef7f5", "--bg-dot": "#cfe7e2", "--panel": "#fbfffe", "--panel-2": "#e8f5f2", "--grid": "#d3e8e4",
      "--pink": "#f4a6c0", "--pink-d": "#d9688f", "--pink-l": "#fbdbe6", "--violet": "#11706b", "--violet-l": "#d2ece8",
      "--xp": "#16847d", "--xp-track": "#d2ece8",
    },
    dark: {
      "--bg": "#0f1d1c", "--bg-dot": "#1d3533", "--panel": "#162927", "--panel-2": "#1d3331", "--grid": "#2a4644",
      "--pink": "#f4a6c0", "--pink-d": "#d9688f", "--pink-l": "#4a2436", "--violet": "#4fc4b8", "--violet-l": "#1f3e3b",
      "--xp": "#4fc4b8", "--xp-track": "#1f3e3b",
    },
  },
```

`src/i18n/zh/shared.ts`: `Peranakan: "娘惹",`

Why the fixed values pass: dark ink on `#f4a6c0` is 7.86:1; `#11706b` on the light panel is 5.86:1, and
`textOn` picks white for the level badge on it (5.91:1). Nothing else is needed: the Worker accepts
`"peranakan"` because `isPalette` reads the same `PALETTES` list. A real release would also list the name
in `src/pages/Guide.tsx` and the README (both name the palettes in prose); `GuideZh.tsx` builds its list
from `PALETTES` automatically.
</details>

**Clean up:** `git restore .`, `git switch main`, `git branch -D learn/palette`. If you chose the palette
on the scratch character, that's fine: scratch data is disposable.

## Transfer it: beyond this app

- **Design tokens everywhere.** Tailwind v4's `@theme` defines tokens as CSS variables; Material and Fluent
  publish token sets; Streamlit's `[theme]` in `config.toml`, Plotly templates and matplotlib style sheets
  are the same idea for data apps and charts. Name tokens by role, and theming becomes a data change.
- **Contrast checks as tests for charts.** The 10-line `contrast()` works on chart palettes too: assert that
  labels are readable on every series colour, in light and dark. Pair colour with a second cue (shape,
  label, pattern), as WCAG's "use of colour" rule asks.
- **Localising AI products.** Keep UI strings, prompts and model output separate. Use English-as-key or ids
  plus a contract test, and let an LLM draft translations with a glossary (the table in
  `src/i18n/README.md` is a ready-made prompt) followed by a native speaker's review. Decide whether the
  model answers in the user's language or the client translates fixed server text (this app's `trServer`).
- **Accessible chat and streaming UIs.** Put the message log in a polite live region, but announce a
  streamed reply once it finishes, not token by token. Disabled buttons need a visible reason, and a
  "Stop generating" button needs a label.
- **Multilingual dashboards.** `unicode-range` fallbacks, `lang` attributes and `Intl.NumberFormat` /
  `DateTimeFormat` are what make the same Plotly or React dashboard correct in English, Chinese or Malay.

## Check your understanding

1. Why does the Matcha palette's `--pink` hold a green, and what does that teach about naming tokens?
2. White text (`#ffffff`) on the base `--violet` (`#7c5cff`) measures 4.35:1. Which WCAG text levels does
   it pass?
3. Why must `t()` never be called at the top level of a module?
4. A Chinese user sees "Season 3" in English in their history. Which function should translate it, and why
   not `t()`?
5. Why does `PetChat`'s log use `aria-live="polite"` rather than `"assertive"`?

<details><summary>Answers</summary>

1. Themes recolour *roles*: `--pink` means "button and highlight colour", and Matcha's buttons are green.
   Name tokens by role (`--accent`, `--surface`), not by the colour they started as.
2. AA for large text and UI parts (3:1), but not AA for normal text (4.5:1). That's why `textOn` and the
   `--on-violet` token exist.
3. Module code runs once, when the file is first imported, before the Chinese dictionary is loaded, so the
   label would be frozen in English. Mark it with `N()` and translate it where it's drawn.
4. `trServer`: the text was written by the server in English with a changing part, so it's matched against
   `{slot}` patterns from the `server` dictionary ("Season {n}"). `t()` only knows exact screen texts.
5. Polite waits until the screen reader finishes what it's saying; assertive interrupts. A chat answer is
   welcome but not urgent.
</details>

## Go deeper

- [MDN: CSS styling basics](https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Styling_basics): the from-zero course; do the box model and selectors parts.
- [MDN: Flexbox](https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/CSS_layout/Flexbox) and [Grids](https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/CSS_layout/Grids): the two layout systems used throughout `styles.css`.
- [MDN: Using CSS custom properties](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Cascading_variables/Using_custom_properties) and [Using media queries](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Media_queries/Using).
- [MDN: `unicode-range`](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@font-face/unicode-range) and [`size-adjust`](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@font-face/size-adjust): the font tricks in `fonts.css`.
- [WCAG 2.2: Contrast (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) and the [relative luminance definition](https://www.w3.org/TR/WCAG22/#dfn-relative-luminance): the source of the formula.
- [WAI-ARIA APG: Read me first](https://www.w3.org/WAI/ARIA/apg/practices/read-me-first/) and the [modal dialog pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/): what a fully accessible `Modal` would do.
- [MDN: `<dialog>`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog): the native element that handles focus for you.
- [web.dev: Learn Accessibility](https://web.dev/learn/accessibility) and [Learn CSS](https://web.dev/learn/css): structured, free courses.
- [W3C: Localization vs internationalization](https://www.w3.org/International/questions/qa-i18n) and [MDN: `Intl`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl).
- [Design Tokens Community Group](https://www.designtokens.org/) and [Tailwind theme variables](https://tailwindcss.com/docs/theme): tokens as a cross-tool standard.

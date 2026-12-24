// UI sweep for AP Life Quest: every page on phone (390px) and desktop (1280px), day and night, plus every
// pet-chat question and every wardrobe tab on Camp. Reports leftover English words (for zh), unfilled {slots}, sideways overflow and
// console errors; saves screenshots, leftovers-<lang>.txt and chat-<lang>.txt into <outdir>.
//
// ONLY run it against the scratch e2e server (APLQ_STATE=.wrangler/e2e-state), after `npm run test:api`:
// it logs in as the test owner, makes a "Sweep <lang>" character, seeds fake data and changes its theme.
//
// Setup once, outside the repo (e.g. the session scratchpad):  npm i --prefix <dir> playwright-core
// Run from the project folder in PowerShell (no Set-Location while the dev server runs):
//   $env:NODE_PATH="<dir>/node_modules"; node .claude/tools/ui-sweep.cjs <outdir> zh
//   $env:NODE_PATH="<dir>/node_modules"; node .claude/tools/ui-sweep.cjs <outdir> en
// Needs Microsoft Edge (channel "msedge"). New pages: add to ROUTES. English that stays on purpose: add to OK.
const { chromium } = require("playwright-core");
const fs = require("fs");
const OUT = process.argv[2];
const LANG = process.argv[3] || "zh";
const B = process.argv[4] || "http://localhost:5173";
const H = { "x-requested-with": "aplq" };
fs.mkdirSync(OUT, { recursive: true });

const ROUTES = ["", "quests", "quests/todo", "notes", "body", "shop", "journey", "journey/trail", "journey/garden", "journey/skills", "journey/postcards", "trophies", "log", "settings", "guide", "characters", "account", "admin"];
// words that stay English on purpose
const OK = new Set(
  ("AP XP HP BMI EMA DMA 3DMA kcal kg cm mmHg Lv TOTO AP LIFE QUEST Mochi Anson CSD WLP HRA SGH NUS JB MSIA Webull ClassPass PWA iPhone Android Excel CSV JSON " +
    "Pengu Google Face Touch ID Web Push OFL Jersey Nunito Atkinson Hyperlegible Patrick Hand Press Start Classic Pixel Smooth Rounded Handwritten MT KB JR KX BRO Xenonites " +
    "Gmail Outlook Calendar YouTube WhatsApp Telegram Instagram Facebook Spotify Netflix GitHub Notion Drive Docs Sheets Maps Claude ChatGPT Wikipedia Reddit Shopee Lazada Grab Gojek " +
    "Mewbit Neko Tora Nekomata Aa Bb Cc AM PM OK SG Singapore Edge Chrome Safari Firefox Windows macOS iOS PNG JPG WebP GIF MP3 xlsx csv json zip").split(" "),
);

(async () => {
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  const findings = [];
  const leftovers = {}; // route → Set of strings
  const api = await browser.newContext();
  const call = async (method, path, data) => {
    const r = await api.request[method](B + "/api/" + path, { data, headers: H });
    const body = await r.json().catch(() => null);
    if (!r.ok()) throw new Error(path + " " + r.status() + " " + JSON.stringify(body));
    return body;
  };
  const me = await call("get", "auth/me").catch(() => ({}));
  if (me.needs_setup) await call("post", "auth/setup", { setup_password: "mochi-dev-password", username: "anson", display_name: "Anson", password: "owner-password-123" });
  else await call("post", "auth/login", { username: "anson", password: "owner-password-123" });
  const acct = await call("get", "account");
  let c = acct.characters.find((x) => x.name === "Sweep " + LANG);
  if (!c) c = await call("post", "characters", { name: "Sweep " + LANG, pet_name: "Mochi", template: "anson", looks: { species: "cat", color: "pink", eyes: "big" } });
  const id = c.id;
  await call("post", `characters/${id}/select`, {});
  const g = (p) => `c/${id}/${p}`;
  await call("put", g("settings"), { lang: LANG });
  const st = await call("get", g("state"));
  const today = st.today;
  const day = (n) => new Date(Date.parse(today + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
  if (!st.values.length) {
    const cal = [];
    const wt = [];
    for (let i = 60; i >= 1; i--) {
      cal.push({ date: day(-i), value: 1850 + ((i * 53) % 900) });
      if (i % 2) wt.push({ date: day(-i), value: 74 - i * 0.03 + ((i * 7) % 5) / 10 });
    }
    cal.push({ date: today, value: 620 });
    wt.push({ date: today, value: 72.4 });
    await call("post", g("metrics/calories/import"), { rows: cal, overwrite: true });
    await call("post", g("metrics/weight/import"), { rows: wt, overwrite: true });
    for (const [title, due, priority] of [
      ["Renew passport", day(-2), "do"],
      ["Pay the bills", today, "schedule"],
      ["Book dentist", null, "do"],
      ["Plan holiday", day(5), "later"],
    ])
      await call("post", g("data/quests"), { type: "todo", title, emoji: "📌", due_date: due, priority, difficulty: "easy", area: "life" });
    // a grown pet, a home, trained skills and a tile in the garden
    await call("post", g("ledger/adjust"), { xp: 9000, description: "sweep" });
    for (const q of st.quests.filter((x) => x.type === "habit").slice(0, 6)) await call("post", g(`quests/${q.id}/complete`), {});
  }
  const cookies = await api.cookies();

  const textScan = () => {
    const out = [];
    const skip = (el) => el.closest("[contenteditable], .ProseMirror, textarea, script, style, .pc-q, .pc-orig, .pc-quote, .song-title, .sr-only, svg");
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walk.nextNode())) {
      const el = n.parentElement;
      if (!el || skip(el)) continue;
      const s = n.textContent.trim();
      if (!s) continue;
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden") continue;
      out.push(s);
    }
    for (const el of document.querySelectorAll("[aria-label], [title], [placeholder], img[alt]")) {
      if (skip(el)) continue;
      for (const a of ["aria-label", "title", "placeholder", "alt"]) {
        const v = el.getAttribute(a);
        if (v && v.trim()) out.push(`@${a}: ${v.trim()}`);
      }
    }
    return out;
  };
  const englishIn = (s) => {
    if (/\{\w+\}/.test(s)) return "SLOT";
    const words = (s.replace(/^@[\w-]+: /, "").match(/[A-Za-z][A-Za-z'’-]{2,}/g) || []).filter((w) => !OK.has(w) && !OK.has(w.replace(/['’-].*$/, "")));
    return words.length ? words.join(" ") : null;
  };

  const viewports = [
    [390, 844, "phone"],
    [1280, 900, "desktop"],
  ];
  const visit = async ([vw, vh, label], theme) => {
    const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: label === "phone" ? 2 : 1, locale: LANG === "zh" ? "zh-SG" : "en-SG" });
    await ctx.addCookies(cookies);
    const page = await ctx.newPage();
    let tag = `${label}/${theme}`;
    page.on("pageerror", (err) => findings.push(`${tag}: pageerror ${err.message}`));
    page.on("console", (m) => m.type() === "error" && !/403|Failed to load resource/.test(m.text()) && findings.push(`${tag}: console ${m.text().slice(0, 200)}`));
    for (const r of ROUTES) {
      tag = `${label}/${theme}/${r || "camp"}`;
      await page.goto(`${B}/#/${r}`);
      if (r === "") await page.reload();
      await page.waitForTimeout(r === "" ? 1500 : 900);
      for (let i = 0; i < 6; i++) {
        const btn = page.locator(".celebrate button, .modal button:has-text('Not today'), .modal button:has-text('今天不了')").first();
        if (await btn.count()) await btn.click().catch(() => {});
        else break;
        await page.waitForTimeout(150);
      }
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (over > 1) findings.push(`${tag}: sideways overflow ${over}px`);
      // list rows only get their layout directly inside a .list (the Log once wrapped them and fell apart)
      const loose = await page.evaluate(() => [...document.querySelectorAll(".li")].filter((x) => getComputedStyle(x).display !== "flex").length);
      if (loose) findings.push(`${tag}: ${loose} list rows without their row layout`);
      if (theme === "day") {
        const texts = await page.evaluate(textScan);
        for (const s of texts) {
          const e = englishIn(s);
          if (!e) continue;
          (leftovers[r || "camp"] ??= new Set()).add(e === "SLOT" ? `SLOT ${s.slice(0, 140)}` : s.slice(0, 140));
        }
      }
      await page.screenshot({ path: `${OUT}/${label}-${theme}-${(r || "camp").replace("/", "-")}.png`, fullPage: label === "phone" });
      // the pet chat on Camp
      if (r === "") {
        await page.locator(".chat-btn").click();
        await page.waitForTimeout(300);
        const n = await page.locator(".pc-chips button").count();
        for (let i = 0; i < n; i++) {
          await page.locator(".pc-chips button").nth(i).click();
          await page.waitForTimeout(700);
        }
        await page.locator(".pet-chat").screenshot({ path: `${OUT}/${label}-${theme}-chat.png` });
        const chat = await page.locator(".pet-chat").innerText();
        if (theme === "day" && label === "phone") fs.writeFileSync(`${OUT}/chat-${LANG}.txt`, chat);
        if (theme === "day") {
          const texts = await page.evaluate(textScan);
          for (const s of texts) {
            const e = englishIn(s);
            if (e) (leftovers["chat"] ??= new Set()).add(e === "SLOT" ? `SLOT ${s.slice(0, 140)}` : s.slice(0, 140));
          }
        }
        const over2 = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        if (over2 > 1) findings.push(`${tag}: chat sideways overflow ${over2}px`);
        // the wardrobe, tab by tab
        await page.keyboard.press("Escape");
        await page.reload();
        await page.waitForTimeout(900);
        const skip = page.locator(".modal button:has-text('Not today'), .modal button:has-text('今天不了')").first();
        if (await skip.count()) await skip.click().catch(() => {});
        await page.locator(".wardrobe-btn").click();
        const tabs = await page.locator(".modal .tabs button").count();
        for (let i = 0; i < tabs; i++) {
          await page.locator(".modal .tabs button").nth(i).click();
          await page.waitForTimeout(250);
          await page.screenshot({ path: `${OUT}/${label}-${theme}-wardrobe-${i}.png` });
          if (theme !== "day") continue;
          for (const s of await page.evaluate(textScan)) {
            const e = englishIn(s);
            if (e) (leftovers["wardrobe"] ??= new Set()).add(e === "SLOT" ? `SLOT ${s.slice(0, 140)}` : s.slice(0, 140));
          }
        }
        if (!tabs) findings.push(`${tag}: the wardrobe has no tabs`);
      }
    }
    await ctx.close();
  };
  // phone and desktop side by side; day and night one after the other (the theme belongs to the character)
  for (const theme of ["day", "night"]) {
    await call("put", g("settings"), { theme });
    await Promise.all(viewports.map((v) => visit(v, theme)));
  }
  fs.writeFileSync(`${OUT}/leftovers-${LANG}.txt`, Object.entries(leftovers).map(([r, set]) => `## ${r}\n${[...set].join("\n")}`).join("\n\n"));
  console.log(findings.length ? findings.join("\n") : "no findings");
  console.log("leftover groups:", Object.fromEntries(Object.entries(leftovers).map(([r, s]) => [r, s.size])));
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

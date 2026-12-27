// Real-browser check of the soundtrack, with things going wrong on purpose (needs Soundtrack/ on this PC).
// PW=<folder with playwright-core> node .claude/tools/music-check.cjs <base>   (a scratch database, see CLAUDE.md)
const path = require("path");
const OUT = process.env.PW || __dirname;
const { chromium } = require(path.join(OUT, "node_modules", "playwright-core"));
const B = process.argv[2] || "http://localhost:5173";
const H = { "x-requested-with": "aplq" };
let bad = 0;
const ok = (c, m) => (console.log((c ? "PASS  " : "FAIL  ") + m), c || bad++);
(async () => {
  const browser = await chromium.launch({ channel: "msedge", headless: true, args: ["--autoplay-policy=document-user-activation-required"] });
  const anon = await browser.newContext();
  for (const p of ["/api/music/shop-bgm", "/api/music/shop-bgm.mp3", "/api/music/title.mp3", "/%61pi/music/title.mp3", "/api//music/title.mp3", "/api%2Fmusic%2Ftitle.mp3", "/API/music/title.mp3", "/./api/music/title.mp3"]) {
    const r = await anon.request.get(B + p);
    ok(!(r.headers()["content-type"] || "").startsWith("audio"), `not logged in: ${p} gives no song (${r.status()} ${r.headers()["content-type"]})`);
  }
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const call = async (m, p, data) => {
    const r = await ctx.request[m](B + "/api/" + p, { data, headers: H });
    if (!r.ok()) throw new Error(p + " " + r.status() + " " + (await r.text()).slice(0, 200));
    return r.json();
  };
  const me = await call("get", "auth/me");
  if (me.needs_setup) await call("post", "auth/setup", { setup_password: "mochi-dev-password", username: "anson", display_name: "Anson", password: "owner-password-123" });
  else await call("post", "auth/login", { username: "anson", password: "owner-password-123" });
  let c = (await call("get", "account")).characters.find((x) => x.name === "Music");
  if (!c) c = await call("post", "characters", { name: "Music", pet_name: "Mochi", template: "starter", looks: { species: "cat", color: "pink", eyes: "big" } });
  await call("post", `characters/${c.id}/select`, {});
  await call("put", `c/${c.id}/settings`, { music: true, music_volume: 40 });
  const song = await ctx.request.get(B + "/api/music/shop-bgm");
  ok(song.status() === 200 && song.headers()["content-type"] === "audio/mpeg" && (await song.body()).length > 1_000_000, "logged in: the song is delivered");
  ok((await ctx.request.get(B + "/api/music/nope")).status() === 404, "unknown song: 404");
  ok((await ctx.request.put(`${B}/api/c/${c.id}/settings`, { data: { music_volume: 101 }, headers: H })).status() === 400, "volume above 100 is refused");

  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)));
  await page.addInitScript(() => {
    window.__els = [];
    const A = window.Audio;
    window.Audio = function (...a) { const e = new A(...a); window.__els.push(e); return e; };
    const cg = AudioContext.prototype.createMediaElementSource;
    AudioContext.prototype.createMediaElementSource = function (e) { const n = cg.call(this, e); const conn = n.connect.bind(n); n.connect = (g) => ((window.__gain = g), conn(g)); return n; };
  });
  const st = () => page.evaluate(() => { const e = window.__els[0]; return { n: window.__els.length, playing: !!e && !e.paused && e.duration > 5, t: e?.currentTime ?? 0, loop: !!e?.loop, gain: window.__gain?.gain.value ?? null, title: navigator.mediaSession.metadata?.title ?? null, ctx: window.__gain?.context.state ?? null }; });
  const go = async (h, wait = 1600) => { await page.evaluate((x) => (location.hash = x), h); await page.waitForTimeout(wait); return st(); };
  const until = async (f, ms = 8000) => { const t0 = Date.now(); let s; do { s = await st(); if (f(s)) return s; await page.waitForTimeout(120); } while (Date.now() - t0 < ms); return s; };

  page.setDefaultTimeout(5000);
  await page.goto(B + "/#/");
  await page.waitForTimeout(2500);
  let s = await st();
  ok(!s.playing, "silent before the first tap");
  const popup = page.locator(".overlay button", { hasText: "Not today" });
  if (await popup.count()) await popup.click();
  else await page.locator(".pet-wrap").first().click();
  s = await until((x) => x.playing && x.title);
  ok(s.playing && s.title && s.title !== "Shop BGM", `first tap starts a song (${s.title})`);
  const tapAt = Date.now();
  s = await until((x) => x.t > 0.5 && x.gain > 0.15, 10000);
  ok(s.t > 0.5 && s.ctx === "running", `it moves along (${s.t.toFixed(1)}s, ${s.ctx}, after ${((Date.now() - tapAt) / 1000).toFixed(1)}s)`);
  ok(Math.abs(s.gain - 0.16) < 0.02, `volume 40% is applied (${s.gain?.toFixed(3)})`);
  const heard = [s.title];
  for (const h of ["#/quests", "#/notes", "#/body", "#/journey", "#/log", "#/trophies"]) {
    await go(h, 600);
    s = await until((x) => x.playing && x.title && x.title !== heard.at(-1));
    ok(s.playing && s.title !== heard.at(-1) && s.title !== "Shop BGM", `${h}: a new random song (${s.title})`);
    heard.push(s.title);
  }
  ok(new Set(heard).size === heard.length, "no song came twice");
  await go("#/shop", 300);
  s = await until((x) => x.playing && x.title === "Shop BGM");
  ok(s.title === "Shop BGM" && s.loop, "Shop plays the Shop BGM, looping");
  const t0 = s.t;
  s = await go("#/shop/bag", 1500);
  ok(s.title === "Shop BGM" && s.t > t0, "inside the Shop it keeps playing without a restart");
  s = await go("#/more", 300);
  s = await until((x) => x.playing && x.title && x.title !== "Shop BGM");
  ok(s.title !== "Shop BGM" && !s.loop, `leaving the Shop: another song (${s.title})`);
  const more = s.title;
  await go("#/quests", 60); await go("#/body", 60); await go("#/notes", 60); await go("#/shop", 60); await go("#/more", 60);
  await page.waitForTimeout(2500);
  s = await st();
  ok(s.playing && s.title === more, `racing through sections and back to More keeps one song (${s.title})`);
  await go("#/settings", 300);
  s = await until((x) => x.playing && x.title && x.title !== more);
  ok(await page.locator(".song-title").innerText() === s.title, "Settings shows the song's name");
  await page.locator(".music-box button").click();
  const nx = await until((x) => x.playing && x.title && x.title !== s.title);
  ok(nx.title !== s.title && nx.title !== "Shop BGM", `Next song works (${nx.title})`);
  await page.locator(".music-box .range").fill("80");
  await page.waitForTimeout(900);
  s = await st();
  ok(Math.abs(s.gain - 0.64) < 0.05, `the slider changes the volume (${s.gain.toFixed(2)})`);
  ok((await call("get", `c/${c.id}/state`)).settings.music_volume === 80, "and is saved");
  await page.locator(".music-box").screenshot({ path: OUT + "/music-box.png" });
  const box = page.locator("label.check", { hasText: "Background music" }).locator("input");
  await box.click();
  await page.waitForTimeout(900);
  s = await st();
  ok(!s.playing && (await call("get", `c/${c.id}/state`)).settings.music === false, "mute stops it and is saved");
  s = await go("#/shop", 1500);
  ok(!s.playing, "muted stays silent, also in the Shop");
  await page.reload();
  await page.waitForTimeout(1500);
  await page.locator(".hud .pet-mini").click();
  await page.waitForTimeout(1500);
  s = await st();
  ok(!s.playing, "muted survives a reload");
  await go("#/settings");
  await box.click();
  s = await until((x) => x.playing && x.title);
  ok(s.playing, "unmute starts again");
  // offline: songs heard before still play
  await ctx.setOffline(true);
  await go("#/quests", 300);
  const before = s.title;
  s = await until((x) => x.playing && x.title && x.title !== before, 5000);
  ok(s.playing, `offline: a song kept on the device plays (${s.title})`);
  await ctx.setOffline(false);
  // background tab
  await page.evaluate(() => { Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true }); document.dispatchEvent(new Event("visibilitychange")); });
  await page.waitForTimeout(200);
  ok(!(await st()).playing, "in the background it stops");
  await page.evaluate(() => { delete document.visibilityState; document.dispatchEvent(new Event("visibilitychange")); });
  s = await until((x) => x.playing);
  ok(s.playing, "and carries on when you come back");
  // ---- things that used to end in silence ----
  const vis = (h) => page.evaluate((hid) => { if (hid) Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true }); else delete document.visibilityState; document.dispatchEvent(new Event("visibilitychange")); }, h);
  // heard and moving along for half a second (a tap can also change the song, so a fade may come first)
  const moving = async (ms = 9000) => {
    const good = (x) => x.playing && x.ctx === "running" && x.gain > 0.05;
    for (const end = Date.now() + ms; Date.now() < end; ) {
      const a = await until(good, end - Date.now());
      await page.waitForTimeout(500);
      const b = await st();
      if (good(a) && good(b) && a.title === b.title && b.t > a.t) return true;
    }
    return false;
  };
  await page.evaluate(() => window.__gain.context.suspend());
  ok(await moving(), "the audio engine was put to sleep: it wakes by itself");
  await page.evaluate(() => window.__els[0].pause());
  ok(await moving(), "something paused the player: it carries on");
  await page.evaluate(() => { window.__realResume = AudioContext.prototype.resume; AudioContext.prototype.resume = () => Promise.reject(new Error("needs a tap")); return window.__gain.context.suspend(); });
  await page.waitForTimeout(3500);
  ok((await st()).ctx === "suspended", "(a phone that insists on a tap)");
  await page.evaluate(() => { AudioContext.prototype.resume = window.__realResume; });
  await page.locator(".hud .pet-mini").click();
  ok(await moving(1200), "one tap brings the sound straight back");
  // out of the Shop and in again, while the other song is still coming
  await go("#/shop", 300);
  await until((x) => x.playing && x.title === "Shop BGM");
  const clear = (keep) => page.evaluate(async (k) => { const c = await caches.open("aplq-music-v1"); for (const r of await c.keys()) if (!k.some((id) => r.url.endsWith("/" + id))) await c.delete(r); }, keep);
  let delay = 2500, mode = "slow", asked = 0;
  await page.route(/\/api\/music\//, async (r) => { asked++; if (mode === "fail") return r.fulfill({ status: 500, body: "no" }); if (mode === "slow") await new Promise((k) => setTimeout(k, delay)); if (mode === "junk") return r.fulfill({ status: 200, contentType: "audio/mpeg", body: "this is not music" }); await r.continue().catch(() => {}); });
  await clear(["shop-bgm"]);
  await go("#/quests", 600); await go("#/shop", 600);
  await page.waitForTimeout(4500);
  s = await st();
  ok(s.playing && s.title === "Shop BGM" && s.loop && s.gain > 0.05, `out of the Shop and straight back: still ${s.title}`);
  // slow download, nothing but one kept song
  await go("#/trophies", 600);
  await page.evaluate(async () => { const c = await caches.open("aplq-music-v1"); const r = await c.match("/api/music/shop-bgm"); await c.put("/api/music/ariant", r); });
  delay = 9000;
  await page.reload(); await page.waitForTimeout(1200); await page.locator(".hud .pet-mini").click();
  s = await until((x) => x.playing && x.title, 5000);
  ok(s.playing && s.title && s.title !== "Shop BGM", `slow internet: a kept song covers it (${s.title})`);
  // a quick look into the Shop on a slow line: no random song is heard in there, and no long silence after
  await page.evaluate(async () => { const c = await caches.open("aplq-music-v1"); await c.delete("/api/music/shop-bgm"); });
  await page.reload(); await page.waitForTimeout(1200); await page.locator(".hud .pet-mini").click();
  await until((x) => x.playing && x.title && x.gain > 0.05);
  await page.evaluate(async () => { const c = await caches.open("aplq-music-v1"); const r = await c.match("/api/music/ariant"); if (r) await c.put("/api/music/deep-sea", r); });
  await go("#/shop", 1500);
  s = await st();
  ok(s.title === "Shop BGM" || s.gain < 0.02, `Shop song still downloading: nothing else is heard (${s.gain.toFixed(3)})`);
  await go("#/log", 300);
  s = await until((x) => x.playing && x.gain > 0.05 && x.title !== "Shop BGM", 4500);
  ok(s.gain > 0.05 && s.title !== "Shop BGM", `and out again: music within seconds (${s.title})`);
  // hopping about on a slow connection asks for few songs, not one for each section
  await clear([]); asked = 0;
  for (const h of ["#/quests", "#/notes", "#/body", "#/log", "#/journey", "#/trophies"]) await go(h, 500);
  ok(asked <= 3, `hopping through 6 sections started ${asked} download(s)`);
  // the server fails, then recovers: no tap, no section change
  mode = "fail"; await page.waitForTimeout(7000); await clear([]);
  await page.reload(); await page.waitForTimeout(1200); await page.locator(".hud .pet-mini").click(); await page.waitForTimeout(1500);
  ok(!(await st()).title, "(the server gives no songs at all)");
  mode = "ok";
  s = await until((x) => x.playing && x.title, 12000);
  ok(s.playing && !!s.title, `it tries again by itself (${s.title})`);
  // a damaged song on the device
  await page.waitForTimeout(1500);
  await page.evaluate(async () => { const c = await caches.open("aplq-music-v1"); for (const r of await c.keys()) if (!r.url.endsWith("shop-bgm")) await c.put(r, new Response("junk", { headers: { "content-type": "audio/mpeg" } })); });
  await go("#/quests", 1500); await go("#/body", 1500);
  ok(await moving(3000), `a damaged copy is replaced (${(await st()).title})`);
  // music doesn't wait for the server's answer about the game
  await page.route(/\/api\/c\//, (r) => r.abort());
  await page.reload(); await page.waitForTimeout(1200); await page.locator(".hud .pet-mini").click();
  ok(await moving(), "the game's data can't be reached: music still plays");
  await page.unroute(/\/api\/c\//);
  // every section, one after the other
  mode = "ok"; await page.waitForTimeout(800);
  await go("#/log", 1500); // (the tap on the pet opened Camp)
  for (const h of ["", "quests", "notes", "body", "shop", "journey", "trophies", "log", "settings", "guide", "characters", "account", "admin", "shop", "log"]) {
    const was = (await st()).title;
    await go("#/" + h, 450);
    s = await until((x) => x.playing && x.title && x.title !== was && x.gain > 0.05 && (x.title === "Shop BGM") === (h === "shop"));
    ok(s.playing && s.title !== was && (s.title === "Shop BGM") === (h === "shop") && s.gain > 0.05, `/${h || "camp"}: ${s.title}`);
  }
  await page.goto(B + "/#/account"); await page.reload(); await page.waitForTimeout(1200); await page.locator("body").click({ position: { x: 5, y: 400 } });
  ok(await moving(), "opened straight on the account page: music plays");
  // every file in the soundtrack can be played
  const all = require(path.join(__dirname, "..", "..", "package.json")) && [...require("fs").readFileSync(path.join(__dirname, "..", "..", "shared", "music.ts"), "utf8").matchAll(/\{ id: "([a-z0-9-]+)", title/g)].map((m) => m[1]).concat("shop-bgm");
  const lens = await page.evaluate((ids) => Promise.all(ids.map(async (id) => { const u = URL.createObjectURL(await (await fetch("/api/music/" + id)).blob()); const a = document.createElement("audio"); a.src = u; return new Promise((k) => { a.onloadedmetadata = () => k([id, a.duration]); a.onerror = () => k([id, 0]); }); })), all);
  ok(all.length === 29 && lens.every(([, d]) => d > 20), `all ${all.length} songs open (${lens.filter(([, d]) => !(d > 20)).map((x) => x[0]).join() || "none broken"})`);
  const real = errors.filter((e) => !/ERR_INTERNET_DISCONNECTED|Failed to load|Failed to fetch|WebSocket|\[vite\]/i.test(e));
  ok(!real.length, "no page errors " + real.join(" | "));
  await browser.close();
  console.log(bad ? `${bad} FAILED` : "ALL GOOD");
  process.exit(bad ? 1 : 0);
})().catch((e) => (console.error(e), process.exit(1)));

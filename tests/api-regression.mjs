// End-to-end API checks against a FRESH local dev server (v2: accounts + characters).
//   1. rm -rf .wrangler/state && npm run db:migrate:local && npm run dev
//   2. in another terminal: npm run test:api
// Or keep your own local data and use a scratch database instead (set APLQ_STATE for both):
//   wrangler d1 migrations apply ap-life-quest-db --local --persist-to .wrangler/e2e-state
//   APLQ_STATE=.wrangler/e2e-state npm run dev   ·   APLQ_STATE=.wrangler/e2e-state npm run test:api
// Uses the local setup password from AP_DEV_PASSWORD (default: mochi-dev-password).
import { execSync } from "node:child_process";
import { createHmac } from "node:crypto";

/** Real 6-digit TOTP code for a base32 secret (to test 2FA end to end). */
function totp(secret, step = Math.floor(Date.now() / 30000)) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const ch of secret) bits += alphabet.indexOf(ch).toString(2).padStart(5, "0");
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const msg = Buffer.alloc(8);
  msg.writeUInt32BE(Math.floor(step / 2 ** 32), 0);
  msg.writeUInt32BE(step >>> 0, 4);
  const h = createHmac("sha1", key).update(msg).digest();
  const o = h[h.length - 1] & 0xf;
  return String((((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]) % 1_000_000).padStart(6, "0");
}

const PASSWORD = process.env.AP_DEV_PASSWORD ?? "mochi-dev-password";
const BASE = process.env.AP_URL ?? "http://localhost:5173";
const B = `${BASE}/api`;
let failures = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? "PASS" : "FAIL"}  ${msg}`);
  if (!cond) failures++;
};

/** A cookie jar per user. */
function client() {
  let cookie = "";
  async function call(method, path, body, { raw, headers = {} } = {}, tries = 3) {
    let r;
    try {
      r = await fetch(B + path, {
        method,
        headers: { "x-requested-with": "aplq", ...(raw ? {} : { "content-type": "application/json" }), ...(cookie ? { cookie } : {}), ...headers },
        body: method === "GET" ? undefined : raw ?? JSON.stringify(body ?? {}),
      });
    } catch (e) {
      if (tries > 1) return call(method, path, body, { raw, headers }, tries - 1); // stale keep-alive socket
      throw e;
    }
    // the suite makes more changes a minute than the per-character limit allows: wait it out
    if (r.status === 429 && tries > -20) {
      await r.arrayBuffer();
      await new Promise((ok) => setTimeout(ok, 5000));
      return call(method, path, body, { raw, headers }, Math.min(tries, 1) - 1);
    }
    const sc = r.headers.get("set-cookie");
    if (sc && sc.includes("aplq_session=")) cookie = sc.includes("Max-Age=0") ? "" : sc.split(";")[0];
    const type = r.headers.get("content-type") ?? "";
    const data = type.includes("json") ? await r.json().catch(() => null) : new Uint8Array(await r.arrayBuffer());
    return { status: r.status, data, type, etag: r.headers.get("etag") };
  }
  return {
    post: (p, b, o) => call("POST", p, b, o),
    put: (p, b) => call("PUT", p, b),
    del: (p, b) => call("DELETE", p, b),
    get: (p, o) => call("GET", p, undefined, o),
  };
}

const PNG = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));

const owner = client();
const member = client();

// ================= accounts =================
ok((await owner.post("/account/logout-all")).status === 401, "account routes need a session");
let me = (await owner.get("/auth/me")).data;
ok(me.needs_setup === true, "fresh install asks for owner setup");
ok((await owner.post("/auth/setup", { setup_password: "wrong", username: "anson", display_name: "Anson", password: "a-long-password-1" })).status === 401, "setup rejects a wrong setup password");
const setup = await owner.post("/auth/setup", { setup_password: PASSWORD, username: "anson", display_name: "Anson", password: "owner-password-123" });
ok(setup.status === 200, "owner claims the castle");
ok((await member.post("/auth/setup", { setup_password: PASSWORD, username: "evil", display_name: "x", password: "another-password-1" })).status === 409, "setup works only once");
me = (await owner.get("/auth/me")).data;
ok(me.authed && me.user.role === "owner", "owner is logged in");
ok((await member.post("/auth/login", { username: "anson", password: "nope" })).status === 401, "wrong password rejected");

// owner character
const c1 = await owner.post("/characters", { name: "Anson", pet_name: "Mochi", template: "anson", looks: { species: "bunny", color: "#7ec8a0", eyes: "big" } });
ok(c1.status === 200 && c1.data.id, "owner creates a character from 'Anson's original'");
const A = c1.data.id;
let acct = (await owner.get("/account")).data;
ok(acct.characters.length === 1 && acct.characters[0].summary?.species === "bunny", "account lists the character with its look");
ok(acct.templates.some((t) => t.id === "anson"), "owner sees the owner-only template");

// ================= invites & isolation =================
const inv = await owner.post("/admin/invites", { note: "test friend", days: 7 });
ok(inv.status === 200 && /^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(inv.data.code), "owner creates an invite code");
ok((await member.get(`/auth/invite/${inv.data.code}`)).data.valid === true, "invite code is valid");
const join = await member.post("/auth/join", { code: inv.data.code, username: "friend", display_name: "Friend", password: "friend-password-1" });
ok(join.status === 200, "friend joins with the invite");
ok((await client().post("/auth/join", { code: inv.data.code, username: "friend2", display_name: "F2", password: "friend-password-2" })).status === 400, "an invite works only once");
ok((await member.post("/characters", { name: "Friend", template: "anson" })).status === 400, "members can't use the owner-only template");
const m1 = await member.post("/characters", { name: "Friend", pet_name: "Pip", template: "starter" });
ok(m1.status === 200, "friend creates a character (starter)");
const M = m1.data.id;
ok((await member.get(`/c/${A}/state`)).status === 404, "friend can't read the owner's character");
ok((await owner.get(`/c/${M}/state`)).status === 404, "owner can't read the friend's character either");
ok((await member.get("/admin/overview")).status === 403, "friend can't open admin");
const ms = (await member.get(`/c/${M}/state`)).data;
ok(ms.quests.some((q) => q.title.includes("water")) && !ms.shop.some((i) => i.name.includes("Calorie Waiver")), "starter template has generic content");

// ================= game regression (inside the owner's character) =================
const g = (p) => `/c/${A}${p}`;
const post = (p, b) => owner.post(g(p), b);
const state = async () => (await owner.get(g("/state"))).data;
const quest = (s, t) => s.quests.find((q) => q.title.startsWith(t));
const item = (s, n) => s.shop.find((i) => i.name.startsWith(n));
await post("/process");
let s = await state();
ok(!!s.player && s.settings.pet_species === "bunny", "character state loads with its look");

const move = quest(s, "Move for 30");
const [x1, x2] = await Promise.all([post(`/quests/${move.id}/complete`), post(`/quests/${move.id}/complete`)]);
ok([x1.status, x2.status].sort().join() === "200,409", `parallel daily ticks → one 200 + one 409 (${x1.status},${x2.status})`);

await post(`/quests/${move.id}/undo`, {});
s = await state();
await post("/ledger/adjust", { xp: 85 - s.player.xp, description: "test: near level 2" });
s = await state();
const chestsBefore = s.chests.length;
await post(`/quests/${move.id}/complete`);
await post(`/quests/${move.id}/undo`, {});
await post(`/quests/${move.id}/complete`);
s = await state();
ok(s.player.level === 2 && s.chests.length === chestsBefore + 1, `level-up chest only once (${chestsBefore} → ${s.chests.length})`);

const ch = s.chests[0];
const [o1, o2] = await Promise.all([post(`/chests/${ch.id}/open`), post(`/chests/${ch.id}/open`)]);
ok([o1.status, o2.status].sort().join() === "200,409", `parallel chest opens → one 200 + one 409 (${o1.status},${o2.status})`);

await post("/ledger/adjust", { ap: 600, description: "test money" });
s = await state();
const massage = item(s, "Massage");
await post("/shop/buy", { item_id: massage.id, use_now: true });
s = await state();
let spend = s.ledger.find((l) => l.kind === "spend" && !l.voided && l.description.includes("Massage"));
ok((await post(`/ledger/${spend.id}/void`)).status === 200 && ((await state()).inventory[massage.id] ?? 0) === 0, "refunding a used-right-away purchase keeps the bag at 0");

await post("/ledger/adjust", { hp: -98, description: "test: nearly dead" });
s = await state();
const tea = quest(s, "Sugary drink");
await post(`/quests/${tea.id}/complete`);
ok((await state()).player.fainted === 1, "bad habit at low HP faints");
await post(`/quests/${tea.id}/undo`, { date: s.today });
s = await state();
ok(s.player.fainted === 0 && s.player.hp > 0, "undoing it un-faints");

// rewind two days via export → import, then close them from "two devices" at once
const exp = (await owner.get(g("/export"))).data;
const closed = s.closed;
const back = new Date(Date.parse(closed + "T00:00:00Z") - 2 * 86400000).toISOString().slice(0, 10);
exp.tables.player[0].last_processed = back;
exp.tables.day_closures = [];
ok((await post("/import", exp)).status === 200, "backup import works");
const [p1, p2] = await Promise.all([post("/process"), post("/process")]);
const reports = [...p1.data.fx, ...p2.data.fx].filter((f) => f.t === "report").map((f) => f.date);
ok(reports.length === 2 && new Set(reports).size === 2, `each closed day scored once (${reports.join(", ")})`);

await post("/metrics/calories/log", { value: 3500 });
s = await state();
ok(s.obligations.length === 1, "3500 kcal opens a calorie-court case");
await post("/shop/buy", { item_id: item(s, "3000").id, use_now: true });
ok((await state()).obligations.length === 0, "buying + using the ticket settles it");

// ================= to-do priorities (Eisenhower) =================
s = await state();
const dayOf = (n) => new Date(Date.parse(s.closed + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
const todo = async (title, priority, due, extra = {}) =>
  (await post("/data/quests", { type: "todo", title, emoji: "📌", priority, due_date: due, created_at: dayOf(-3), ap: 15, xp: 20, ...extra })).data.data.id;
await todo("Urgent report", "do", dayOf(-1), { hp_penalty: 10 });
await todo("Reply to email", "delegate", dayOf(-1), { hp_penalty: 3 });
await todo("Book dentist", "schedule", dayOf(0), { hp_penalty: 6 });
await todo("Unsorted chore", null, dayOf(-1), { hp_penalty: 5 });
await todo("Someday idea", "later", dayOf(-1), { hp_penalty: 0 });
ok((await post("/data/quests", { type: "todo", title: "x", priority: "panic" })).status === 400, "unknown priority rejected");
// a daily on a schedule: every 2 days from yesterday → due on dayOf(-1), off on dayOf(0)
await post("/data/quests", { type: "daily", title: "Every-other-day stretch", emoji: "🧘", hp_penalty: 7, created_at: dayOf(-3), repeat_rule: { t: "days", n: 2, from: dayOf(-1) } });
ok((await post("/data/quests", { type: "daily", title: "x", repeat_rule: { t: "weeks", n: 2, days: "0000000", from: dayOf(0) } })).status === 400, "a schedule with no weekdays is rejected");
const exp3 = (await owner.get(g("/export"))).data;
exp3.tables.player[0].last_processed = dayOf(-2);
exp3.tables.day_closures = exp3.tables.day_closures.filter((r) => r.date <= dayOf(-2));
await post("/import", exp3);
const proc = [];
for (let i = 0; i < 5; i++) {
  const r = await post("/process");
  proc.push(...r.data.fx);
  if (!r.data.remaining) break;
}
s = await state();
const dl = s.ledger.filter((l) => l.source === "deadline" && !l.voided);
const missedDay1 = dl.find((l) => l.date === dayOf(-1) && l.description.startsWith("Missed deadlines"));
ok(!!missedDay1 && missedDay1.description.includes("Urgent report") && missedDay1.description.includes("Reply to email") && !missedDay1.description.includes("Unsorted") && !missedDay1.description.includes("Someday"), "missed deadlines hit only prioritised to-dos (not unsorted/someday)");
ok(missedDay1 && missedDay1.ap === -15, `🔥 Do-now also forfeits its AP (${missedDay1?.ap})`);
const drain = dl.find((l) => l.date === dayOf(0) && l.description.startsWith("Still overdue"));
ok(!!drain && drain.description.includes("Urgent report") && !drain.description.includes("Reply to email"), "🔥 keeps draining HP the next day; ⚡ quick tasks don't");
ok(dl.some((l) => l.date === dayOf(0) && l.description.includes("Book dentist")), "📅 scheduled to-do is penalised on its own deadline day");
ok(proc.some((f) => f.t === "report" && f.late?.some((x) => x.includes("Urgent report"))), "the overnight report lists late to-dos");
const urgent = s.quests.find((q) => q.title === "Urgent report");
await post(`/quests/${urgent.id}/complete`, {});
s = await state();
ok(s.ledger.some((l) => l.description.includes("Urgent report — late, half pay")), "finishing late pays half");
const early = await todo("Plan next sprint", "schedule", dayOf(5));
await post(`/quests/${early}/complete`, {});
s = await state();
ok(s.ledger.some((l) => l.description.includes("Plan next sprint — early bird!")), "📅 finished early gets the early-bird bonus");
const now2 = (await post("/data/quests", { type: "todo", title: "Do it now", priority: "do" })).data.data.id;
ok((await state()).quests.find((q) => q.id === now2).due_date === s.today, "🔥 Do-now without a date is due today");
const missedDaily = (date) => s.ledger.some((l) => l.source === "day" && l.date === date && l.description.includes("Every-other-day stretch"));
ok(missedDaily(dayOf(-1)) && !missedDaily(dayOf(0)), "a scheduled daily only counts on its own days");

// repeating to-dos: finishing one lines up the next; undoing takes it back
const monthly = (await post("/data/quests", { type: "todo", title: "Pay parents", emoji: "💸", priority: "do", hp_penalty: 10, repeat_rule: { t: "monthday", n: 1, day: 26, from: s.today } })).data.data.id;
s = await state();
const firstDue = s.quests.find((q) => q.id === monthly).due_date;
ok(firstDue >= s.today && firstDue.endsWith("-26"), `a repeating to-do is due on its next date (${firstDue})`);
const doneM = await post(`/quests/${monthly}/complete`, {});
s = await state();
const nextM = s.quests.find((q) => q.repeat_of === monthly);
ok(!!nextM && nextM.due_date > firstDue && nextM.priority === "do" && nextM.hp_penalty === 10 && doneM.data.fx.some((f) => f.t === "toast" && f.msg.includes("Next one")), `finishing it creates the next one (${nextM?.due_date})`);
await post(`/quests/${monthly}/undo`, {});
s = await state();
ok(!s.quests.some((q) => q.repeat_of === monthly), "undoing it removes the next one again");

// deleting archived quests forever keeps what they earned
const before3 = (await state()).stats.quests_done;
const oldQ = (await post("/data/quests", { type: "habit", title: "Old habit", emoji: "🧓", polarity: 1 })).data.data.id;
await post(`/quests/${oldQ}/complete`, {});
const doneWith = (await state()).stats.quests_done;
await owner.put(g(`/data/quests/${oldQ}`), { active: 0 });
ok((await post("/quests/delete-archived", {})).status === 400, "deleting all archived needs confirming");
ok((await post("/quests/delete-archived", { confirm: true })).status === 200, "archived quests can be deleted");
s = await state();
ok(!s.quests.some((q) => !q.active) && s.stats.quests_done === doneWith && doneWith === before3 + 1, `…and their completions still count (${before3} → ${doneWith} → ${s.stats.quests_done})`);
const reused = (await post("/data/quests", { type: "todo", title: "Brand new to-do", priority: "later" })).data.data.id;
s = await state();
ok(!s.log.some((l) => l.quest_id === reused) && s.stats.quests_done === doneWith, `a new quest never inherits a deleted quest's completions (id ${reused}${reused === oldQ ? ", reused" : ""})`);
await owner.del(g(`/data/quests/${reused}`));

// ================= v2.5: log any day, Quick log, history import =================
s = await state();
const tomorrow = new Date(Date.parse(s.today + "T00:00:00Z") + 86400000).toISOString().slice(0, 10);
const longAgo = dayOf(-30);
const wGoal = (await post("/data/goals", { title: "Lighter", emoji: "⚖️", mode: "metric", metric_key: "weight", target_value: 50 })).data.data.id;
await post("/metrics/weight/log", { value: 69 });
const xpBefore = (await state()).player.xp;
ok((await post("/metrics/weight/log", { date: longAgo, value: 70.2 })).status === 200, "a tracker can be logged for a day long ago");
s = await state();
ok(s.values.some((v) => v.metric_key === "weight" && v.date === longAgo && v.value === 70.2) && s.player.xp === xpBefore, "…as history only (no quest ticks or XP)");
ok(s.goals.find((x) => x.id === wGoal).start_value === 69, `a weight goal keeps its starting weight when older days are added (${s.goals.find((x) => x.id === wGoal).start_value})`);
ok((await post("/metrics/weight/log", { date: tomorrow, value: 60 })).status === 400, "…but not for tomorrow");
ok((await post("/metrics/weight/log", { date: "2026-02-30", value: 60 })).status === 400, "…or a date that doesn't exist");
await post("/metrics/calories/log", { date: dayOf(-20), value: 3500 });
ok((await state()).obligations.length === 0, "calories logged weeks late don't open a court case (history only)");
let r = await post("/metrics/weight/import", {
  rows: [
    { date: "2016-10-31", value: 58 },
    { date: "2016-11-07", value: 57.5 },
    { date: "2016-11-07", value: 57 },
    { date: longAgo, value: 99 },
    { date: "2016-02-30", value: 1 },
    { date: tomorrow, value: 1 },
    { date: "2016-11-13", value: "x" },
  ],
});
ok(r.status === 200 && r.data.data.added === 2 && r.data.data.skipped === 1 && r.data.data.from === "2016-10-31", `history import adds new days, keeps logged ones, drops bad rows (${JSON.stringify(r.data.data)})`);
let hist = (await owner.get(g("/history/weight"))).data;
ok(hist[0].date === "2016-10-31" && hist.find((h) => h.date === "2016-11-07").value === 57 && hist.find((h) => h.date === longAgo).value === 70.2, "imported days are in the history (a repeated date keeps its last value)");
r = await post("/metrics/weight/import", { rows: [{ date: longAgo, value: 71 }], overwrite: true });
ok(r.data.data.replaced === 1 && (await owner.get(g("/history/weight"))).data.find((h) => h.date === longAgo).value === 71, "…and can replace days when asked");
s = await state();
ok(s.goals.find((x) => x.id === wGoal).start_value === 69 && s.player.xp === xpBefore, "importing changes no goals, AP or XP");
ok((await post("/metrics/weight/import", { rows: [] })).status === 400 && (await post("/metrics/nope/import", { rows: [{ date: longAgo, value: 1 }] })).status === 404, "empty imports and unknown trackers are rejected");
ok(s.metrics.filter((m) => m.quick_log > 0).length >= 2 && s.metrics.find((m) => m.key === "weight").quick_log === 1, "existing characters keep weight and calories in the Quick log");
ok((await owner.put(g("/quick-log"), { keys: ["calories", "weight", "nope"] })).status === 200, "the Quick log can be chosen");
s = await state();
const ql = s.metrics.filter((m) => m.quick_log > 0).sort((a, b) => a.quick_log - b.quick_log).map((m) => m.key);
ok(ql.join() === "calories,weight", `…in your order (${ql.join()})`);
const msQl = (await member.get(`/c/${M}/state`)).data.metrics.filter((m) => m.quick_log > 0).map((m) => m.key);
ok(["weight", "calories", "water", "focus"].every((k) => msQl.includes(k)), `new characters start with a sensible Quick log (${msQl.join()})`);

// ================= v2.5: Big 3 promises =================
const pa = await todo("Promise A", "schedule", dayOf(9));
const pb = await todo("Promise B", "schedule", dayOf(9));
const pc = await todo("Promise C", "schedule", dayOf(9));
const pd = await todo("Promise D", "schedule", dayOf(9));
ok((await post(`/promises/${pa}`)).status === 200, "a to-do can be promised for today");
ok((await post(`/promises/${pa}`)).status === 409, "…once");
await post(`/promises/${pb}`);
await post(`/promises/${pc}`);
ok((await post(`/promises/${pd}`)).status === 400, "no more than 3 promises a day");
ok((await owner.del(g(`/promises/${pc}`))).status === 200, "a fresh promise can be taken back");
ok((await post(`/promises/${move.id}`)).status === 404, "only to-dos can be promised");
s = await state();
ok(s.promises.filter((p) => p.date === s.today).map((p) => p.quest_id).sort().join() === [pa, pb].sort().join(), "today's promises are in the state");
await post(`/quests/${pa}/complete`, {});
s = await state();
const keptL = s.ledger.find((l) => l.description.includes("Promise A") && !l.voided);
ok(!!keptL && keptL.description.includes("promise kept") && keptL.xp === 30, `a kept promise pays +50% (${keptL?.xp} XP for a 20 XP to-do)`);
// close two days with promises in them (grace hours 16 = a day closes at 4 pm SGT = 08:00Z the next day):
// day -1: D done that day, E done the next morning within grace → all kept;
// day 0: A kept, B never done, F done after 4 pm the next day (too late) → two broken
const pe = await todo("Promise E", "schedule", dayOf(9));
const pf = await todo("Promise F", "schedule", dayOf(9));
const exp5 = (await owner.get(g("/export"))).data;
exp5.tables.player[0].last_processed = dayOf(-2);
exp5.tables.day_closures = exp5.tables.day_closures.filter((x) => x.date <= dayOf(-2));
exp5.tables.seasons[0].started_at = dayOf(-40);
const logA = exp5.tables.quest_log.find((l) => l.quest_id === pa);
logA.date = dayOf(0);
logA.created_at = `${dayOf(0)} 10:00:00`;
const sid = logA.season_id;
exp5.tables.quest_log.push(
  { quest_id: pd, date: dayOf(-1), qty: 1, auto: 0, season_id: sid, created_at: `${dayOf(-1)} 10:00:00` },
  { quest_id: pe, date: dayOf(0), qty: 1, auto: 0, season_id: sid, created_at: `${dayOf(0)} 03:00:00` }, // 11 am SGT, inside grace
  { quest_id: pf, date: dayOf(1), qty: 1, auto: 0, season_id: sid, created_at: `${dayOf(1)} 09:00:00` }, // 5 pm SGT, too late
);
exp5.tables.promises = [
  { date: dayOf(-1), quest_id: pd, title: "Promise D", emoji: "📌", made_at: 0, season_id: sid },
  { date: dayOf(-1), quest_id: pe, title: "Promise E", emoji: "📌", made_at: 0, season_id: sid },
  { date: dayOf(0), quest_id: pa, title: "Promise A", emoji: "📌", made_at: 0, season_id: sid },
  { date: dayOf(0), quest_id: pb, title: "Promise B", emoji: "📌", made_at: 0, season_id: sid },
  { date: dayOf(0), quest_id: pf, title: "Promise F", emoji: "📌", made_at: 0, season_id: sid },
];
ok((await post("/import", exp5)).status === 200, "backups carry promises");
const proc5 = [];
for (let i = 0; i < 5; i++) {
  const x = await post("/process");
  proc5.push(...x.data.fx);
  if (!x.data.remaining) break;
}
s = await state();
const rep5 = (d) => proc5.find((f) => f.t === "report" && f.date === d)?.promises;
ok(rep5(dayOf(-1))?.kept === 2 && rep5(dayOf(-1))?.broken.length === 0, `a promise ticked the next morning within the grace hours still counts (${JSON.stringify(rep5(dayOf(-1)))})`);
ok(rep5(dayOf(0))?.kept === 1 && [...(rep5(dayOf(0))?.broken ?? [])].sort().join() === "📌 Promise B,📌 Promise F", `…but not after the day closed (${JSON.stringify(rep5(dayOf(0)))})`);
const broke = s.ledger.find((l) => l.source === "promise" && l.date === dayOf(0) && !l.voided);
ok(!!broke && broke.description.includes("Promise B") && broke.description.includes("Promise F") && !broke.description.includes("Promise A"), "broken promises cost HP when the day closes");
// grace hours read like a clock: an old backup's 12 (counted from the 4 am day start) becomes 16 (4 pm)
ok(s.settings.grace_hours === 16, `new characters keep yesterday open until 4 pm (grace ${s.settings.grace_hours})`);
const exp6 = (await owner.get(g("/export"))).data;
exp6.tables.settings = exp6.tables.settings.filter((r) => r.key !== "grace_clock").map((r) => (r.key === "grace_hours" ? { ...r, value: "12" } : r));
await post("/import", exp6);
ok((await state()).settings.grace_hours === 16, "an old backup's grace hours keep closing at the same time (12 → 16)");
await post("/import", (await owner.get(g("/export"))).data);
ok((await state()).settings.grace_hours === 16, "…and only move once");
await owner.put(g("/settings"), { grace_hours: 40 }); // keep yesterday open whatever the time now (even before the 4 am day start)
s = await state();
const yday = s.editable.find((d) => d < s.today);
if (yday) {
  // yesterday is still open: a to-do promised yesterday and finished today keeps the promise
  const pg = await todo("Promise G", "schedule", dayOf(9));
  const exp7 = (await owner.get(g("/export"))).data;
  exp7.tables.promises.push({ date: yday, quest_id: pg, title: "Promise G", emoji: "📌", made_at: 0, season_id: sid });
  await post("/import", exp7);
  await post(`/quests/${pg}/complete`, {});
  ok((await state()).ledger.some((l) => l.description.includes("Promise G") && l.description.includes("promise kept")), "yesterday's promise pays its bonus when finished in the grace hours");
} else ok(false, "with 40 grace hours, yesterday should still be open");
await owner.put(g("/settings"), { grace_hours: 16 });
ok(s.player.promise_streak === 0 && s.player.best_promise_streak === 1, `the promise streak grows on all-kept days and resets on a broken one (${s.player.promise_streak}/${s.player.best_promise_streak})`);
await post("/metrics/calories/log", { date: dayOf(-3), value: 3500 });
ok((await state()).obligations.some((o) => o.date === dayOf(-3)), "calories logged a few days late still go to the Calorie Court");
await post("/metrics/calories/log", { date: dayOf(-3), value: 1500 });
ok(!(await state()).obligations.some((o) => o.date === dayOf(-3)), "…and fixing the number closes the case");

// ================= v2.5: phone reminders =================
let ph = (await owner.get(g("/push"))).data;
ok(typeof ph.ready === "boolean" && Array.isArray(ph.devices) && ph.devices.length === 0, `reminder status loads (server keys ${ph.ready ? "set" : "not set"})`);
const uaKey = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
const p256dh = Buffer.from(await crypto.subtle.exportKey("raw", uaKey.publicKey)).toString("base64url");
const auth = Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString("base64url");
const addDev = (endpoint) => post("/push/devices", { endpoint, keys: { p256dh, auth }, label: "Test phone" });
// nothing scheduled while the fake device exists, so the suite never sends a real push
await owner.put(g("/settings"), { push_morning: "", push_evening: "", push_notes: false });
if (ph.ready) {
  ok((await addDev("https://evil.example/push")).status === 400 && (await addDev("http://web.push.apple.com/x")).status === 400, "reminders only go to real push services");
  ok((await addDev("https://web.push.apple.com/e2e-test-device")).status === 200, "a device can turn reminders on");
  ok((await addDev("https://web.push.apple.com/e2e-test-device")).status === 200 && (await owner.get(g("/push"))).data.devices.length === 1, "…once per device");
  ph = (await owner.get(g("/push"))).data;
  ok((await member.get(`/c/${M}/push`)).data.devices.length === 0, "devices belong to their own character");
  ok((await owner.del(g(`/push/devices/${ph.devices[0].id}`))).status === 200 && (await owner.get(g("/push"))).data.devices.length === 0, "…and can be removed");
  ok((await post("/push/test")).status === 400, "a test needs a device first");
} else ok((await addDev("https://web.push.apple.com/x")).status === 400, "without server keys, devices can't be added");
ok((await owner.put(g("/settings"), { push_morning: "25:00" })).status === 400 && (await owner.put(g("/settings"), { push_morning: "07:30", push_evening: "" })).status === 200, "reminder times are checked");
ok((await owner.put(g("/settings"), { promise_max: 9 })).status === 400 && (await owner.put(g("/settings"), { promise_max: 3 })).status === 200, "Big 3 rules have sane limits");

// more picture space for the owner; deleting finished battles
ok((await owner.get(g("/media"))).data.limit === 500 * 1024 * 1024, "the owner gets 500 MB for pictures and voice memos");
const sprintId = (await post("/data/sprints", { title: "Old raid", boss: "Slime", start_date: dayOf(-20), end_date: dayOf(-10) })).data.data.id;
ok((await owner.del(g(`/data/sprints/${sprintId}`))).status === 200 && !(await state()).sprints.some((x) => x.id === sprintId), "a sprint can be removed from the battle history");

// ================= looks =================
const put = (b) => owner.put(g("/settings"), b);
ok((await put({ pet_species: "dino", pet_eyes: "sparkle", pet_color: "#123456" })).status === 200, "species/eyes/custom colour save");
ok((await put({ pet_species: "dragon" })).status === 400, "unknown species rejected");
ok((await put({ pet_color: "red" })).status === 400, "bad colour rejected");
// seasonal looks (Settings → Look)
ok((await state()).settings.look === "original" && (await state()).settings.palette === "classic", "characters start with the original look");
for (const look of ["auto", "spring", "summer", "autumn", "winter", "cny", "original"]) ok((await put({ look })).status === 200, `the ${look} look can be chosen`);
ok((await put({ look: "halloween" })).status === 400, "unknown looks are rejected");
ok((await put({ palette: "kopi" })).status === 200 && (await put({ palette: "#5fb3a1" })).status === 200, "Original takes a palette or your own colour");
ok((await put({ palette: "red" })).status === 400 && (await put({ palette: "#fff" })).status === 400, "…but not just any text");
ok((await put({ theme: "purple" })).status === 400 && (await put({ theme: "auto" })).status === 200, "light/dark must be auto, day or night");
ok((await put({ theme: "schedule", dark_from: "20:00", dark_until: "07:00" })).status === 200, "light/dark can follow a schedule");
ok((await put({ dark_from: "8pm" })).status === 400 && (await put({ dark_until: "25:00" })).status === 400, "…with real clock times");
ok((await state()).settings.dark_from === "20:00" && (await put({ theme: "auto" })).status === 200, "…which are kept");
await put({ palette: "classic" });
// app fonts (Settings → Font)
ok((await state()).settings.font === "classic" && (await state()).settings.title_font === "pixel", "characters start with the Classic font and pixel titles");
for (const font of ["pixel", "rounded", "legible", "phone", "hand", "classic"]) ok((await put({ font })).status === 200, `the ${font} font can be chosen`);
ok((await put({ font: "comic-sans" })).status === 400 && (await put({ font: "" })).status === 400, "unknown fonts are rejected");
ok((await put({ title_font: "text" })).status === 200 && (await state()).settings.title_font === "text", "titles can use the text font");
ok((await put({ title_font: "fancy" })).status === 400 && (await put({ title_font: "pixel" })).status === 200, "…or stay pixel, nothing else");
ok((await put({ font: "rounded", title_font: "text" })).status === 200 && (await state()).settings.font === "rounded", "font and titles save together");
await put({ font: "classic", title_font: "pixel" });
// 30-day EMA bands (Body → 🔮 planner → 🎨 Bands)
const bandsNow = (await state()).settings.ema_bands;
ok(bandsNow.length === 6 && bandsNow[0].name === "Good" && bandsNow[1].from === 2000 && bandsNow[5].from === 5001, "characters start with the 6 30EMA bands");
const myBands = [
  { from: 0, name: " Lean ", emoji: "🥗", color: "#3FAE5A" },
  { from: 1800, name: "Okay", emoji: "🙂", color: "#f2c230" },
  { from: 2500, name: "Heavy", emoji: "🍔", color: "#e0453a" },
];
ok((await put({ ema_bands: myBands })).status === 200, "your own EMA bands save");
const savedBands = (await state()).settings.ema_bands;
ok(savedBands.length === 3 && savedBands[0].name === "Lean" && savedBands[0].color === "#3fae5a", "…tidied (names trimmed, colours lower-case)");
for (const [why, bad] of [
  ["not a list", "Good"],
  ["one band", [myBands[0]]],
  ["first band not from 0", [{ ...myBands[0], from: 100 }, myBands[1]]],
  ["out of order", [myBands[0], myBands[2], myBands[1]]],
  ["bad colour", [myBands[0], { ...myBands[1], color: "yellow" }]],
  ["empty name", [myBands[0], { ...myBands[1], name: "" }]],
  ["half a kcal", [myBands[0], { ...myBands[1], from: 1800.5 }]],
  ["11 bands", Array.from({ length: 11 }, (_, i) => ({ ...myBands[0], from: i * 100 }))],
])
  ok((await put({ ema_bands: bad })).status === 400, `EMA bands rejected: ${why}`);
ok((await state()).settings.ema_bands.length === 3, "…and a rejected save changes nothing");
await put({ ema_bands: bandsNow });
ok((await state()).settings.ema_bands[3].name === "Very Unhealthy", "the 6 bands can be put back");
// language (Settings → 🌐 Language · 语言)
ok((await state()).settings.lang === "en", "characters start in English");
ok((await put({ lang: "zh" })).status === 200 && (await state()).settings.lang === "zh", "Chinese can be chosen");
ok((await put({ lang: "fr" })).status === 400 && (await put({ lang: "" })).status === 400 && (await put({ lang: 1 })).status === 400, "unknown languages are rejected");
const zhState = await state();
ok(zhState.settings.lang === "zh" && zhState.quests.some((q) => q.title === "Morning weigh-in"), "…and the save itself stays English (starter items are translated on screen only)");
const zhErr = await put({ font: "comic-sans" });
ok(zhErr.status === 400 && /^[\x20-\x7e]+$/.test(zhErr.data.error ?? ""), "the server still writes English messages (the app translates them)");
ok((await put({ lang: "en" })).status === 200 && (await state()).settings.lang === "en", "…and back to English");
ok((await put({ hat: "beanie", face: "glasses", scene: "beach" })).status === 200, "free hat/face/scene work");
// (chests can drop locked items early, so pick ones this character hasn't won)
const owned = (await state()).settings.hats;
const lockedHat = ["crown", "wizard", "flower"].find((h) => !owned.includes(h));
const lockedScene = ["space", "sakura", "city"].find((h) => !owned.includes(h));
ok((await put({ hat: lockedHat })).status === 400, `level-locked hat rejected (${lockedHat})`);
ok((await put({ scene: lockedScene })).status === 400, `level-locked scene rejected (${lockedScene})`);

// ================= the Highway (account-wide favourite sites) =================
let hw = (await owner.get("/highway")).data;
ok(hw.length === 11 && hw[0].name === "ChatGPT" && hw.some((l) => l.url.startsWith("https://calendar.google.com/")), `the owner's Highway starts with the 11 sites (${hw.length})`);
ok((await owner.get("/highway")).data.length === 11, "the starter set is only added once");
ok((await member.get("/highway")).data.length === 0, "an invited member starts with an empty Highway");
ok((await owner.post("/highway", { name: "Evil", url: "javascript:alert(1)" })).status === 400, "javascript: addresses rejected");
const site = await owner.post("/highway", { name: "Example", url: "example.com", emoji: "🧪", icon_mode: "emoji" });
ok(site.status === 200 && (await owner.get("/highway")).data.find((l) => l.id === site.data.id)?.url === "https://example.com/", "a bare address becomes https://…");
ok((await owner.put(`/highway/${site.data.id}`, { name: "Example 2" })).status === 200, "a site can be renamed");
ok((await member.put(`/highway/${site.data.id}`, { name: "hijack" })).status === 404, "a member can't edit someone else's sites");
const icon = await owner.post(`/highway/${site.data.id}/icon`, null, { raw: PNG, headers: { "content-type": "image/png" } });
const iconGet = await owner.get(`/highway/${site.data.id}/icon?v=1`);
ok(icon.status === 200 && iconGet.status === 200 && iconGet.type === "image/png" && iconGet.data.length === PNG.length, "own picture as the icon");
ok((await member.get(`/highway/${site.data.id}/icon?v=1`)).status === 404, "a member can't see someone else's icons");
ok((await owner.post(`/highway/${site.data.id}/icon`, null, { raw: new TextEncoder().encode("<svg onload=alert(1)>".padEnd(40)), headers: { "content-type": "image/png" } })).status === 400, "fake icons rejected");
hw = (await owner.get("/highway")).data;
await owner.put("/highway/order", { ids: [site.data.id, ...hw.filter((l) => l.id !== site.data.id).map((l) => l.id)] });
ok((await owner.get("/highway")).data[0].id === site.data.id, "sites can be reordered");
ok((await owner.post("/highway/logos")).status === 200, "logo lookup runs (finds what it can)");
ok((await owner.del(`/highway/${site.data.id}`)).status === 200 && (await owner.get("/highway")).data.length === 11, "a site can be removed");

// ================= pictures =================
const up = await owner.post(g("/media"), null, { raw: PNG, headers: { "content-type": "image/png", "x-width": "1", "x-height": "1" } });
ok(up.status === 200 && up.data.id > 0, "picture upload works");
const pic = await owner.get(g(`/media/${up.data.id}`));
ok(pic.status === 200 && pic.type === "image/png" && pic.data.length === PNG.length, "picture downloads byte-for-byte");
ok((await owner.get(g(`/media/${up.data.id}`), { headers: { "if-none-match": pic.etag } })).status === 304, `a picture seen before isn't downloaded again (${pic.etag})`);
ok((await member.get(`/c/${A}/media/${up.data.id}`)).status === 404, "friend can't fetch the owner's pictures");
ok((await owner.post(g("/media"), null, { raw: new TextEncoder().encode("<html><script>alert(1)</script></html>".padEnd(40)), headers: { "content-type": "image/png" } })).status === 400, "fake 'picture' (HTML) rejected");
ok((await owner.post(g("/media"), null, { raw: new TextEncoder().encode("<svg onload=alert(1)></svg>".padEnd(40)), headers: { "content-type": "image/svg+xml" } })).status === 400, "SVG rejected");
const qn = await post("/data/quests", { type: "daily", title: "Yoga video", emoji: "🧘", images: [up.data.id], link: "https://www.youtube.com/watch?v=abc", notes: "**Gentle** flow\n- breathe\n- stretch" });
ok(qn.status === 200, "quest with picture, link and formatted notes saves");
ok((await post("/data/quests", { type: "daily", title: "x", link: "javascript:alert(1)" })).status === 400, "javascript: links rejected");
ok((await post("/data/quests", { type: "daily", title: "x", images: ["1;DROP"] })).status === 400, "bad picture lists rejected");
ok((await post("/data/events", { title: "Xi'an trip", date: "2027-01-01", images: [up.data.id], notes: "Terracotta warriors!" })).status === 200, "event with photos saves");
const stats = (await owner.get(g("/media"))).data;
ok(stats.count === 1 && stats.unused === 0, "picture stats know it's in use");
ok((await owner.get(g(`/media/${up.data.id}`)).then(() => owner.post(g("/media"), null, { raw: PNG, headers: { "content-type": "image/png" } }))).status === 200, "second upload ok");
const cached = await fetch(`${B}/c/${A}/media/${up.data.id}`, { headers: { "if-none-match": `"m${up.data.id}"`, cookie: "" } });
ok(cached.status === 401, "cached pictures still need a login");
const spoof = await member.post(`/c/${M}/media`, null, { raw: PNG, headers: { "content-type": "image/png", "x-aplq-owner": "1" } });
ok(spoof.status === 200 && (await member.get(`/c/${M}/media`)).data.limit === 50 * 1024 * 1024, "members can't spoof the owner's storage limit");

// ================= save points inside a character =================
const snap = (await post("/snapshots", { label: "regress" })).data.id;
const before = await state();
await post("/ledger/adjust", { ap: 999, description: "after snapshot" });
ok((await post(`/snapshots/${snap}/restore`)).status === 200 && (await state()).player.ap === before.player.ap, "save point restores the character");

// ================= notebook =================
const words = (n) => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: Array.from({ length: n }, (_, i) => `word${i}`).join(" ") }] }] });
const nbs = (await owner.get(g("/notes"))).data;
ok(nbs.notebooks.length === 2 && nbs.notebooks.some((b) => b.kind === "journal"), "every character starts with a Notes and a Journal binder");
const notesBook = nbs.notebooks.find((b) => b.kind === "notes");
const journalBook = nbs.notebooks.find((b) => b.kind === "journal");
const richDoc = {
  type: "doc",
  content: [
    { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "CET 20 Oct" }] },
    { type: "paragraph", content: [{ type: "text", text: "Gym 7pm", marks: [{ type: "bold" }, { type: "link", attrs: { href: "javascript:alert(1)" } }] }] },
    { type: "image", attrs: { media: up.data.id, size: "m", onerror: "alert(1)" } },
    { type: "script", content: [{ type: "text", text: "alert(1)" }] },
  ],
};
const n1 = await post("/notes", { notebook_id: notesBook.id, title: "CET", doc: richDoc, color: "mint", paper: "grid", font: "hand" });
ok(n1.status === 200 && n1.data.data.id > 0, "note with formatting and a picture saves");
const N = n1.data.data;
ok(!N.doc.includes("javascript") && !N.doc.includes("script") && !N.doc.includes("onerror") && N.doc.includes('"bold"'), "note content is sanitised (no scripts, handlers or javascript: links)");
ok(N.cover === up.data.id && N.font === "hand" && N.paper === "grid", "cover picture, font and paper are kept");
ok((await post("/notes", { title: "x", color: "hotpink" })).status === 400, "unknown note colour rejected");
const e1 = await owner.put(g(`/notes/${N.id}`), { title: "CET v2", rev: N.rev });
ok(e1.status === 200 && e1.data.data.rev === N.rev + 1, "editing bumps the note's revision");
ok((await owner.put(g(`/notes/${N.id}`), { title: "stale", rev: N.rev })).status === 409, "a stale edit from another device is caught (409)");
const lab = (await post("/note-labels", { name: "Work" })).data.data;
ok((await post("/note-labels", { name: "work" })).status === 400, "duplicate labels rejected (any case)");
s = await state();
await owner.put(g(`/notes/${N.id}`), { labels: [lab.id, 99999], pinned: 1, pin_today: 1, goal_id: s.goals[0].id });
s = await state();
ok(s.notes.some((n) => n.id === N.id && n.pin_today && n.preview && n.goal_id === s.goals[0].id), "Camp pins and goal links reach the game state");
let card = (await owner.get(g("/notes"))).data.notes.find((n) => n.id === N.id);
ok(JSON.parse(card.labels).join() === String(lab.id) && card.pinned === 1, "labels keep only real ids; pin saved");
ok((await owner.get(g("/notes/search?q=gym"))).data.some((h) => h.id === N.id), "search finds words inside notes");
ok((await owner.put(g(`/notes/${N.id}`), { goal_id: 987654 })).status === 400, "linking to a goal that doesn't exist is rejected");

// journal → quest, trophy, undo
const jq = s.quests.find((q) => q.metric_key === "journal");
ok(!!jq && s.metrics.some((m) => m.key === "journal"), "the journal tracker and quest exist");
const j1 = await post("/notes", { notebook_id: journalBook.id, doc: words(10) });
ok(j1.status === 200 && j1.data.data.journal_date === s.today, "journal entry is dated today");
s = await state();
const jv = () => s.values.find((v) => v.metric_key === "journal" && v.date === s.today)?.value ?? null;
const jdone = () => s.log.some((l) => l.quest_id === jq.id && l.date === s.today);
ok(jv() === 10 && !jdone(), "10 words are logged; the quest isn't done yet (needs 30)");
await owner.put(g(`/notes/${j1.data.data.id}`), { doc: words(20) });
s = await state();
ok(jv() === 20 && !jdone(), "autosaves update the word count quietly");
const j2 = await owner.put(g(`/notes/${j1.data.data.id}`), { doc: words(35) });
s = await state();
ok(j2.data.fx.some((f) => f.t === "xp") && jdone(), "crossing 30 words ticks the journal quest (+XP)");
ok(!!s.achievements.find((a) => a.key === "journal_first")?.unlocked_at, "“Dear Diary” trophy unlocks");
await post(`/notes/${j1.data.data.id}/trash`);
s = await state();
ok(jv() === null && !jdone(), "trashing the entry takes its words and the quest back");
await post(`/notes/${j1.data.data.id}/restore`);
s = await state();
ok(jv() === 35 && jdone(), "restoring it brings them back");
ok((await post("/notes", { notebook_id: journalBook.id, journal_date: "2099-01-01", doc: words(5) })).status === 400, "can't journal for a future day");

// reminders, binders, save points, backups
await owner.put(g(`/notes/${N.id}`), { remind_at: new Date(Date.now() - 60_000).toISOString(), remind_repeat: "daily" });
const rd = await post(`/notes/${N.id}/remind-done`);
ok(Date.parse(rd.data.data.remind_at) > Date.now(), "a repeating reminder moves to its next time when done");
const work = (await post("/notebooks", { name: "Work", emoji: "💼", color: "sky" })).data.data;
const n2 = (await post("/notes", { notebook_id: work.id, title: "minutes", doc: words(3) })).data.data;
ok((await owner.del(g(`/notebooks/${work.id}`))).status === 200 && (await owner.get(g(`/notes/${n2.id}`))).data.notebook_id === notesBook.id, "deleting a notebook moves its notes (nothing lost)");
const snap2 = (await post("/snapshots", { label: "notes" })).data.id;
const n3 = (await post("/notes", { title: "after the save point", doc: words(4) })).data.data;
await post(`/snapshots/${snap2}/restore`);
ok((await owner.get(g(`/notes/${n3.id}`))).status === 200, "loading a save point keeps today's notes by default");
await post(`/snapshots/${snap2}/restore`, { notes: true });
ok((await owner.get(g(`/notes/${n3.id}`))).status === 404, "…or rolls the notebook back too when asked");
const exp2 = (await owner.get(g("/export"))).data;
ok(exp2.tables.notes?.length > 0 && !("text" in exp2.tables.notes[0]), "backups include notes (without rebuildable columns)");
const target = exp2.tables.notes[0];
target.doc = JSON.stringify({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "evil", marks: [{ type: "link", attrs: { href: "javascript:x" } }] }] }] });
ok((await post("/import", exp2)).status === 200, "a backup with notes imports");
const back2 = (await owner.get(g(`/notes/${target.id}`))).data;
ok(!back2.doc.includes("javascript") && back2.words === 1 && !!back2.preview, "imported notes are sanitised and rebuilt");

// voice memos
const M4A = new Uint8Array(64);
M4A.set([0, 0, 0, 0x18], 0);
M4A.set(new TextEncoder().encode("ftypM4A "), 4);
const au = await owner.post(g("/media"), null, { raw: M4A, headers: { "content-type": "audio/x-m4a" } });
ok(au.status === 200 && au.data.id > 0, "voice memo upload works (m4a)");
const part = await owner.get(g(`/media/${au.data.id}`), { headers: { range: "bytes=4-11" } });
ok(part.status === 206 && part.data.length === 8 && part.type === "audio/mp4", "voice memos stream in ranges (iPhone players need this)");
ok((await owner.post(g("/media"), null, { raw: new TextEncoder().encode("<html>".padEnd(40)), headers: { "content-type": "audio/webm" } })).status === 400, "fake audio rejected");

// ================= v2.12: the bug-fix round (its own character) =================
const F = (await owner.post("/characters", { name: "Fixes", template: "starter" })).data.id;
const f = (p) => `/c/${F}${p}`;
const fpost = (p, b) => owner.post(f(p), b);
const fput = (p, b) => owner.put(f(p), b);
const fstate = async () => (await owner.get(f("/state"))).data;
const fmake = async (entity, b) => (await fpost(`/data/${entity}`, b)).data.data?.id;
const fexport = async () => (await owner.get(f("/export"))).data;
const later = (date, n) => new Date(Date.parse(date + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
await fpost("/process");
let fs = await fstate();
ok(fs.quests.every((q) => q.created_at === fs.today) && fs.season.started_at === fs.today, `a new character starts on its own game day (${fs.season.started_at})`);

// music and the Log's clock
ok((await client().get("/music/title")).status === 401, "songs need a login");
ok([200, 404].includes((await owner.get("/music/title")).status) && (await owner.get("/music/nope")).status === 404, "…and only the listed songs exist");
ok(fs.settings.music === true && fs.settings.music_volume === 40, "music is on at 40% to begin with");
ok((await fput("/settings", { music_volume: 101 })).status === 400 && (await fput("/settings", { music: false, music_volume: 15 })).status === 200, "music can be turned off, and its volume stays 0–100");
await fpost("/ledger/adjust", { ap: 2000, description: "test money" });
fs = await fstate();
ok(Math.abs(Date.parse(fs.ledger[0].ts.replace(" ", "T") + "Z") - Date.now()) < 60_000, `log entries carry the moment they were made (${fs.ledger[0].ts} UTC)`);

// a promise for today, ticked while logging for yesterday
await fput("/settings", { grace_hours: 40 });
fs = await fstate();
const fy = later(fs.today, -1);
ok(fs.editable.includes(fy), "with 40 grace hours yesterday is open");
const fp1 = await fmake("quests", { type: "todo", title: "Promise yesterday-tick", priority: "schedule", due_date: later(fs.today, 9), ap: 10, xp: 20 });
await fpost(`/promises/${fp1}`);
await fpost(`/quests/${fp1}/complete`, { date: fy });
fs = await fstate();
ok(fs.ledger.some((l) => l.description.includes("Promise yesterday-tick") && l.description.includes("promise kept")), "a promise ticked for yesterday still pays its bonus");
const fday = later(fs.closed, -1); // close that day again, with the promise in it and its tick on the day before
const fe = await fexport();
fe.tables.player[0].last_processed = later(fday, -1);
fe.tables.day_closures = fe.tables.day_closures.filter((x) => x.date < fday);
fe.tables.promises = [{ date: fday, quest_id: fp1, title: "Promise yesterday-tick", emoji: "🎯", made_at: 0, season_id: 1 }];
Object.assign(fe.tables.quest_log.find((l) => l.quest_id === fp1), { date: later(fday, -1), created_at: `${fday} 06:00:00` });
await fpost("/import", fe);
const frep = (await fpost("/process")).data.fx.find((x) => x.t === "report" && x.date === fday);
ok(frep?.promises?.kept === 1 && frep.promises.broken.length === 0, `…and isn't broken when the day closes (${JSON.stringify(frep?.promises)})`);

// fainting: only undoing what hurt you takes the faint back
fs = await fstate();
await fpost("/ledger/adjust", { ap: 5, description: "older entry" });
const older = (await fstate()).ledger[0].id;
await fpost("/ledger/adjust", { hp: -1000, description: "ouch" });
fs = await fstate();
const ouch = fs.ledger.find((l) => l.description === "ouch").id;
ok(fs.player.fainted === 1, "losing all HP faints");
const fd = fs.quests.find((q) => q.type === "daily" && q.active && !q.metric_key).id;
await fpost(`/quests/${fd}/complete`, {});
await fpost(`/ledger/${older}/void`);
fs = await fstate();
ok(fs.player.fainted === 1 && fs.player.revive_progress === 1, `voiding an unrelated older entry doesn't undo the faint (progress ${fs.player.revive_progress})`);
ok(fs.quests.find((q) => q.id === fd).streak === 1, "a daily carries its own streak");
await fpost(`/ledger/${fs.ledger.find((l) => l.kind === "earn").id}/void`);
ok((await fstate()).player.revive_progress === 0, "voiding a quest in the Log takes back its revive step");
await fpost(`/ledger/${ouch}/void`);
ok((await fstate()).player.fainted === 0, "undoing what knocked you out does");

// refunds
fs = await fstate();
const potion = await fmake("shop_items", { name: "Test potion", base_price: 10, effect: "heal:5" });
await fpost("/shop/buy", { item_id: potion, use_now: true });
const drunk = (await fstate()).ledger.find((l) => l.kind === "spend" && !l.voided).id;
ok((await fpost(`/ledger/${drunk}/void`)).status === 400, "a potion you already drank can't be refunded");
await fpost("/shop/buy", { item_id: potion });
const unopened = (await fstate()).ledger.find((l) => l.kind === "spend" && !l.voided).id;
ok((await fpost(`/ledger/${unopened}/void`)).status === 200, "…one still in the bag can");

// deleting a shop item or voucher: a new one with the same id starts clean
const vq = { name: "Once only", discount: 0.5, limit_type: "once", limit_count: 1 };
const v1 = await fmake("vouchers", vq);
const it1 = await fmake("shop_items", { name: "Old thing", base_price: 10 });
await fpost("/shop/buy", { item_id: it1, voucher_id: v1 });
ok((await fpost("/shop/buy", { item_id: it1, voucher_id: v1 })).status === 400, "a once-only voucher works once");
await owner.del(f(`/data/vouchers/${v1}`));
await owner.del(f(`/data/shop_items/${it1}`));
const v2 = await fmake("vouchers", vq);
const it2 = await fmake("shop_items", { name: "New thing", base_price: 10 });
fs = await fstate();
ok(!fs.inventory[it2] && fs.vouchers.find((v) => v.id === v2).used === 0, `a new item or voucher inherits nothing from a deleted one (ids ${it1}→${it2}, ${v1}→${v2})`);
ok(fs.purchases.some((p) => p.item_name === "Old thing"), "…and the old purchase stays in the history");

// goals and trackers
await fpost("/metrics/weight/import", { rows: [{ date: "2016-10-31", value: 58 }] });
await fpost("/metrics/weight/log", { value: 70 });
const fg = await fmake("goals", { title: "Back to 65", emoji: "⚖️", mode: "metric", metric_key: "weight", target_value: 65, ap: 500 });
let goal1 = (await fstate()).goals.find((x) => x.id === fg);
ok(goal1.status === "active" && goal1.start_value === 70, `a new goal starts from now, not from years ago (${goal1.status}, start ${goal1.start_value})`);
await fput(`/data/goals/${fg}`, { title: "Back to 64", target_value: 64 });
goal1 = (await fstate()).goals.find((x) => x.id === fg);
ok(goal1.start_value === 70 && goal1.target_value === 64, "…and editing it keeps its start");
ok((await fpost("/data/metrics", { key: "weight", name: "Weight again" })).status === 400, "two trackers can't share a key");
const fr = await fmake("quests", { type: "todo", title: "Drink up", metric_key: "water", metric_op: ">=", metric_value: 5, due_date: fs.today, repeat_rule: { t: "days", n: 1, from: fs.today } });
for (const value of [5, 1, 1]) await fpost("/metrics/water/log", { value, mode: "add" });
fs = await fstate();
const drinks = fs.quests.filter((q) => q.title === "Drink up");
ok(drinks.length === 2 && fs.log.filter((l) => drinks.some((q) => q.id === l.quest_id)).length === 1, `a repeating to-do with a tracker ticks once a day (${drinks.length} rounds, id ${fr} done)`);
const slim = await fmake("quests", { type: "todo", title: "Under 71", metric_key: "weight", metric_op: "<=", metric_value: 71 });
await fpost("/metrics/weight/log", { value: 70.5 });
await fpost("/metrics/weight/log", { date: fy, value: 75 });
ok((await fstate()).log.some((l) => l.quest_id === slim), "a number logged for another day doesn't untick it");
const hidden = await fmake("achievements", { name: "Did it", rule: { t: "manual" }, tier: "gold", ap: 1, xp: 1 });
const chestsWas = (await fstate()).chests.length;
await fpost(`/achievements/${hidden}/claim`);
fs = await fstate();
ok(fs.chests.length > chestsWas && fs.chests.some((x) => x.rarity === "rare" && x.source === "Achievement: Did it"), "a gold trophy claimed by hand brings its chest");
ok((await fpost("/achievements/99999/claim")).status === 404, "claiming a trophy that doesn't exist is a 404");

// a monthly reminder on the 31st stays at the end of the month, at the same time of day
const fn = (await fpost("/notes", { title: "Rent", remind_at: "2026-01-31T01:00:00.000Z", remind_repeat: "monthly" })).data.data;
const rang = new Date((await fpost(`/notes/${fn.id}/remind-done`)).data.data.remind_at);
const monthEnd = new Date(Date.UTC(rang.getUTCFullYear(), rang.getUTCMonth() + 1, 0)).getUTCDate();
ok(rang > new Date() && rang.getUTCDate() === monthEnd && rang.getUTCHours() === 1, `a monthly reminder for the 31st rings on the month's last day (${rang.toISOString()})`);

// free is free, even in the red
const freebie = await fmake("shop_items", { name: "Free hug", base_price: 0 });
await fpost("/ledger/adjust", { ap: -5000, description: "in the red" });
fs = await fstate();
ok(fs.player.ap < 0 && (await fpost("/shop/buy", { item_id: freebie })).status === 200, `a free item can be bought with ${fs.player.ap} AP`);

// a new season can promise again today; a factory reset keeps your language and sound
const fq = await fmake("quests", { type: "todo", title: "Promise me", priority: "schedule", due_date: later(fs.today, 9) });
await fpost(`/promises/${fq}`);
await fpost("/reset/season", { confirm: "NEW GAME", name: "S2" });
ok((await fstate()).promises.length === 0 && (await fpost(`/promises/${fq}`)).status === 200, "after New Game+ today's promises can be made again");
await fput("/settings", { lang: "zh" });
await fpost("/reset/factory", { confirm: "RESET EVERYTHING" });
fs = await fstate();
ok(fs.settings.lang === "zh" && fs.settings.music === false && fs.settings.music_volume === 15, "a factory reset keeps your language and music choice");
ok((await owner.del(`/characters/${F}`, { confirm: "Fixes" })).status === 200, "the test character is cleaned up");

// ================= v3: homes, sky, festive items, garden, skills, postcards, welcome back (its own character) =================
const V = (await owner.post("/characters", { name: "World", pet_name: "Mochi", template: "starter" })).data.id;
const w3 = (p) => `/c/${V}${p}`;
const wpost = (p, b) => owner.post(w3(p), b);
const wput = (b) => owner.put(w3("/settings"), b);
const wget = async (p) => (await owner.get(w3(p))).data;
await wpost("/process");
let ws = await wget("/state");
ok(ws.settings.home === "" && ws.settings.sky === "clock" && ws.settings.wear === null && ws.settings.extras_off.length === 0, "a new character has the newest home, a sky that follows the clock and no outfit");
ok((await wput({ home: "attap" })).status === 400 && (await wput({ home: "castle" })).status === 400 && (await wput({ home: "tent" })).status === 200, "a home needs its level");
ok((await wput({ wear: "scarf" })).status === 400 && (await wput({ wear: "crown" })).status === 400 && (await wput({ hat: "scarf" })).status === 400, "an outfit needs its level, and its own slot");
ok((await wput({ sky: "green" })).status === 400 && (await wput({ sky: "mode" })).status === 200 && (await wput({ sky: "clock" })).status === 200, "the sky follows the clock or the mode");
ok((await wput({ extras_off: ["ufo"] })).status === 400 && (await wput({ extras_off: "kite" })).status === 400 && (await wput({ extras_off: ["kite", "kite"] })).status === 200, "only real Camp extras can be hidden");
await wpost("/ledger/adjust", { xp: 100000, description: "test: high level" });
ok((await wput({ home: "supertree" })).status === 200 && (await wput({ wear: "wings", home: "" })).status === 200, "…and with the level they work");
const month = Number(ws.today.slice(5, 7));
const [offItem, offName] = month === 8 ? ["santa", "Christmas"] : ["ndcap", "National Day"];
const off = await wput({ hat: offItem });
ok(off.status === 400 && off.data.error.includes(offName), `festive items stay away out of season (${off.data.error})`);
ok(ws.festive === null || (ws.festive.need === 20 && ["xmas", "cny", "nday"].includes(ws.festive.id)), `the state says which festival is on (${ws.festive?.id ?? "none"})`);
if (ws.festive) {
  const mine = { xmas: ["santa", "xmasscarf"], cny: ["lion", "tang"], nday: ["ndcap", "ndtee"] }[ws.festive.id];
  ok((await wput({ hat: mine[0], wear: mine[1] })).status === 200, "in season you can wear them");
  const wh = (await wpost("/data/quests", { type: "habit", title: "Festive habit", emoji: "🎄", ap: 1, xp: 1 })).data.data.id;
  const need = ws.festive.need - (await wget("/state")).festive.done;
  let kept = null;
  for (let i = 0; i < need; i++) kept = (await wpost(`/quests/${wh}/complete`, {})).data.fx.find((x) => x.t === "kept") ?? kept;
  ws = await wget("/state");
  ok(kept?.items.join() === mine.join() && ws.festive.kept && mine.every((x) => ws.settings.hats.includes(x)), `20 quests in a festival week keep its hat and outfit (${kept?.items})`);
}

// a made-up fortnight: a good week with a Sunday to close, then days away
ws = await wget("/state");
const wd = (d) => (new Date(d + "T00:00:00Z").getUTCDay() + 6) % 7;
const sun = later(ws.closed, -((wd(ws.closed) + 1) % 7)); // the last closed Sunday
const mon = later(sun, -6);
const daily = (await wpost("/data/quests", { type: "daily", title: "Garden daily", emoji: "🌷", ap: 5, xp: 30, area: "mind", hp_penalty: 0 })).data.data.id;
const we2 = await wget("/export");
const wt = we2.tables;
ok(wt.garden !== undefined && wt.postcards !== undefined, "backups carry the garden and the postcards");
wt.quests = wt.quests.filter((q) => q.id === daily).map((q) => ({ ...q, created_at: later(mon, -30) }));
wt.seasons[0].started_at = later(mon, -30);
const base = { quest_id: daily, qty: 1, auto: 0, season_id: wt.seasons[0].id };
wt.quest_log = [0, 1, 2, 3, 4, 5].map((i) => ({ ...base, id: 5000 + i, ledger_id: 5000 + i, date: later(mon, i), created_at: `${later(mon, i)} 04:00:00` }));
wt.ledger = wt.ledger.filter((l) => l.source !== "quest");
wt.ledger.push(...wt.quest_log.map((l) => ({ id: l.id, ts: l.created_at, date: l.date, kind: "earn", ap: 5, xp: 30, hp: 0, source: "quest", ref_id: daily, description: "🌷 Garden daily", crit: 0, voided: 0, season_id: base.season_id })));
Object.assign(wt, { promises: [], garden: [], postcards: [], day_closures: [], rest_days: [] });
Object.assign(wt.player[0], { last_processed: later(sun, -1), idle_days: 0, welcome_left: 0 });
ok((await wpost("/import", we2)).status === 200, "a made-up fortnight imports");
const wfx = [];
for (let i = 0; i < 20; i++) {
  const r = (await wpost("/process")).data;
  wfx.push(...r.fx);
  if (!(r.remaining > 0)) break;
}
const sent = wfx.filter((x) => x.t === "postcard");
ok(sent.length === 1 && sent[0].card.week === mon && sent[0].card.light === "day" && !!sent[0].card.pet.species, `a good week sends one postcard (${sent[0]?.card.place})`);
const wa = await wget("/postcards");
ok(wa.cards.length === 1 && wa.cards[0].place === sent[0]?.card.place && wa.cards[0].pet.stage === 4 && wa.grades.length === 7 && wa.need === 5, "…it's in the album, with the pet as it looked");
const away = Math.round((Date.parse(ws.today) - Date.parse(sun)) / 86400000); // days with nothing done: that Sunday to yesterday, open or closed
const hello = wfx.filter((x) => x.t === "toast" && x.msg.startsWith("Welcome back!")).length;
ws = await wget("/state");
ok(away >= 2 ? hello === 1 && ws.player.welcome_left === 3 : hello === 0 && ws.player.welcome_left === 0, `days away bring the welcome-back bonus (${away} away, ${ws.player.welcome_left} quests)`);

// the bonus comes once per time away: one more idle day closing doesn't refill it…
const again1 = await wget("/export");
Object.assign(again1.tables.player[0], { idle_days: 2, welcome_left: 0, last_processed: later(ws.closed, -1) });
for (const k of ["garden", "day_closures"]) again1.tables[k] = again1.tables[k].filter((r) => r.date !== ws.closed);
await wpost("/import", again1);
const more = (await wpost("/process")).data.fx;
ok(more.some((x) => x.t === "report") && !more.some((x) => x.msg?.startsWith("Welcome back!")) && (await wget("/state")).player.welcome_left === 0, "another idle day closing doesn't hand out a second bonus");
// …and it's there on your return, while yesterday is still open
await wput({ grace_hours: 40 });
const openClosed = (await wget("/state")).closed;
const again2 = await wget("/export");
Object.assign(again2.tables.player[0], { idle_days: 1, welcome_left: 0, last_processed: openClosed });
await wpost("/import", again2);
const greets = [...(await wpost("/process")).data.fx, ...(await wpost("/process")).data.fx].filter((x) => x.msg?.startsWith("Welcome back!"));
ok(openClosed < later(ws.today, -1) && greets.length === 1 && (await wget("/state")).player.welcome_left === 3, "back while yesterday is still open: the bonus is there straight away, once");
await wput({ grace_hours: 16 });

// the garden: saved grades for closed days, worked-out ones for before
const wg = await wget("/garden");
const tile = (d) => wg.days.find((x) => x[0] === d);
ok(wg.year === Number(ws.today.slice(0, 4)) && wg.days.at(-1)[0] === ws.today, "the garden runs up to today");
if (tile(sun)) ok(tile(sun)[1] === 0 && tile(sun)[2] === 0, "a day with nothing done is bare soil");
const midweek = tile(later(mon, 2));
if (midweek) ok(midweek[1] === 2 && midweek[2] === 1, `days from before v3 come from the history (${midweek})`);
ok((await wget("/garden?year=1999")).year >= Number(later(mon, -30).slice(0, 4)) && (await wget("/garden?year=abc")).year === wg.year, "a year outside the garden shows the nearest one");

// welcome-back quests pay half again, undoing one gives it back, and it runs out
const we3 = await wget("/export");
we3.tables.player[0].welcome_left = 1;
await wpost("/import", we3);
await wpost("/process");
await wpost(`/quests/${daily}/complete`, {});
ws = await wget("/state");
const paid = ws.ledger.find((l) => l.source === "quest" && !l.voided);
ok(paid.xp === 45 && paid.description.includes("welcome back") && ws.player.welcome_left === 0, `a welcome-back quest pays 50% more XP (${paid.xp})`);
ok((await wget("/garden")).days.at(-1)[1] === 3, "today's tile blooms as soon as every daily is done");
await wpost(`/ledger/${paid.id}/void`);
ok((await wget("/state")).player.welcome_left === 1, "…undoing it gives the bonus back");
await wpost(`/quests/${daily}/complete`, {});
const wh2 = (await wpost("/data/quests", { type: "habit", title: "Second", emoji: "📚", ap: 1, xp: 30, area: "mind" })).data.data.id;
const after = await wpost(`/quests/${wh2}/complete`, {});
ok(after.data.fx.some((x) => x.t === "xp" && x.v === 30), "…and after the last one quests pay as usual");

// life skills: 6 × 30 + 45 + 30 = 255 XP in Mind, also after the quest is gone
const mind = async () => (await wget("/skills")).find((x) => x.area === "mind");
let wm = await mind();
ok(wm.xp === 255 && wm.level === 4 && wm.into === 75 && wm.needed === 100 && wm.quests === 8, `quests train their life area (Mind level ${wm.level}, ${wm.xp} XP)`);
ok((await wget("/skills")).length === 9, "every life area is there from the start");
const lvlUp = await wpost(`/quests/${wh2}/complete`, {});
ok(lvlUp.data.fx.some((x) => x.t === "skill" && x.area === "mind" && x.level === 5), "a skill going up a level is announced");
await owner.del(w3(`/data/quests/${wh2}`));
wm = await mind();
ok(wm.xp === 285, `a deleted quest still counts for its skill (${wm.xp} XP)`);
const moved = (await wpost("/data/quests", { type: "habit", title: "Moved", emoji: "🎸", ap: 1, xp: 25, area: "fun" })).data.data.id;
await wpost(`/quests/${moved}/complete`, {});
await owner.put(w3(`/data/quests/${moved}`), { area: "home" });
const skillXp = async (a) => (await wget("/skills")).find((x) => x.area === a).xp;
const wasHome = await skillXp("home");
await owner.del(w3(`/data/quests/${moved}`));
ok(wasHome === 25 && (await skillXp("home")) === 25 && (await skillXp("fun")) === 0, "…and stays with the skill it was moved to");

// round trips: a new backup, one from before v3, and New Game+
const we4 = await wget("/export");
ok((await wpost("/import", we4)).status === 200 && (await wget("/postcards")).cards.length === 1 && (await mind()).xp === 285, "a backup brings the album and the skills back");
const v2x = structuredClone(we4);
delete v2x.tables.garden;
delete v2x.tables.postcards;
for (const k of ["idle_days", "welcome_left"]) delete v2x.tables.player[0][k];
for (const l of v2x.tables.quest_log) (delete l.area, delete l.welcome);
ok((await wpost("/import", v2x)).status === 200 && (await wget("/state")).player.welcome_left === 0 && (await wget("/postcards")).cards.length === 0 && (await wget("/garden")).days.length > 7, "a backup from before v3 still imports");
await wpost("/import", we4);
await wput({ home: "kampung" });
await wpost("/reset/season", { confirm: "NEW GAME", name: "S2" });
ws = await wget("/state");
ok(ws.player.level === 1 && ws.settings.home === "kampung" && ws.settings.hats.includes("supertree") && (await wput({ home: "supertree" })).status === 200 && (await wput({ wear: "wings" })).status === 200, "New Game+ keeps your homes and outfits");
ok((await mind()).xp === 285 && (await wget("/postcards")).cards.length === 1, "…and your life skills and postcards");
ok((await owner.get(w3("/garden"))).status === 200 && (await member.get(w3("/garden"))).status === 404 && (await client().get(w3("/skills"))).status === 401, "nobody else can see them");
ok((await owner.del(`/characters/${V}`, { confirm: "World" })).status === 200, "the test character is cleaned up too");

// ================= copy, limits, delete =================
const c2 = await owner.post("/characters", { name: "Anson Test", copy_from: A });
ok(c2.status === 200, "copy setup from another character");
const s2 = (await owner.get(`/c/${c2.data.id}/state`)).data;
const src2 = await state();
const wanted = src2.quests.filter((q) => !(q.type === "todo" && src2.log.some((l) => l.quest_id === q.id)));
ok(s2.player.ap === 0 && s2.quests.length === wanted.length && wanted.length > 0, `copy has the same quests (finished to-dos stay behind) but fresh progress (${s2.quests.length})`);
ok([...s2.quests, ...s2.goals, ...s2.shop].every((q) => !q.images) && s2.quests.every((q) => q.created_at === s2.today), "…without pictures it can't show, and counted from today");
ok((await owner.del(`/characters/${c2.data.id}`, { confirm: "nope" })).status === 400, "delete needs the name typed");
ok((await owner.del(`/characters/${c2.data.id}`, { confirm: "anson test" })).status === 200, "delete works with the name");
ok((await owner.get(`/c/${c2.data.id}/state`)).status === 404, "deleted character is gone");
await Promise.all(["F2", "F3", "F4", "F5", "F6"].map((n) => member.post("/characters", { name: n, template: "blank" })));
ok((await member.get("/account")).data.characters.length === 3, "parallel creation can't exceed the 3-character limit");

// ================= admin powers =================
const ov = (await owner.get("/admin/overview")).data;
const friend = ov.users.find((u) => u.username === "friend");
await owner.put(`/admin/users/${friend.id}`, { disabled: true });
ok((await member.get("/account")).status === 401, "disabled user is locked out immediately");
await owner.put(`/admin/users/${friend.id}`, { disabled: false });
const reset = await owner.post(`/admin/users/${friend.id}/reset-password`);
const again = client();
ok((await again.post("/auth/login", { username: "friend", password: reset.data.temp })).status === 200, "temporary password works");

// ================= 2FA =================
const t = (await owner.post("/account/totp/start")).data;
ok(/^[A-Z2-7]{32}$/.test(t.secret) && t.uri.startsWith("otpauth://"), "2FA setup key issued");
ok((await owner.post("/account/totp/enable", { secret: t.secret, code: totp(t.secret) })).status === 401, "turning on 2FA needs your password");
ok((await owner.post("/account/totp/enable", { secret: t.secret, code: "000000", password: "owner-password-123" })).status === 400, "…and a correct code");
const now = Math.floor(Date.now() / 30000);
ok((await owner.post("/account/totp/enable", { secret: t.secret, code: totp(t.secret, now - 1), password: "owner-password-123" })).status === 200, "2FA turns on");
const dev = client(); // a brand-new device
ok((await dev.post("/auth/login", { username: "anson", password: "owner-password-123" })).data?.need_code === true, "login now asks for the code");
const code = totp(t.secret, now);
ok((await dev.post("/auth/login", { username: "anson", password: "owner-password-123", code })).status === 200, "login with the code works");
ok((await client().post("/auth/login", { username: "anson", password: "owner-password-123", code })).status === 401, "the same code can't be used twice");
ok((await owner.post("/account/totp/disable", { password: "owner-password-123" })).status === 200, "2FA turns off with the password");

// ================= security regressions =================
// (1) a member can't get the owner-only template via a doctored backup + factory reset
const mexp = (await again.get(`/c/${M}/export`)).data;
mexp.tables.settings = mexp.tables.settings.filter((r) => r.key !== "template").concat([{ key: "template", value: JSON.stringify("anson") }]);
mexp.tables.quests.push({ id: 9999, type: "daily", title: "evil link", emoji: "x", link: "javascript:alert(1)", images: "[1,\"x\"]", days: "1111111" });
ok((await again.post(`/c/${M}/import`, mexp)).status === 200, "member imports a doctored backup");
let mstate = (await again.get(`/c/${M}/state`)).data;
const evil = mstate.quests.find((q) => q.title === "evil link");
ok(mstate.settings.template === "starter" && evil && evil.link === null && evil.images === null, "import keeps the template and strips bad links/pictures");
const kept = (await again.post(`/c/${M}/notes`, { title: "my diary", doc: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "hello" }] }] } })).data.data;
await again.post(`/c/${M}/reset/factory`, { confirm: "RESET EVERYTHING" });
mstate = (await again.get(`/c/${M}/state`)).data;
ok(!mstate.shop.some((i) => i.name.includes("Calorie Waiver")) && mstate.settings.template === "starter", "factory reset can't produce the owner's template");
const mnotes = (await again.get(`/c/${M}/notes`)).data;
ok(mnotes.notes.some((n) => n.id === kept.id) && mnotes.notebooks.length === 2, "factory reset keeps the notebook (no duplicate binders)");
await again.post(`/c/${M}/reset/factory`, { confirm: "RESET EVERYTHING", notes: true });
ok((await again.get(`/c/${M}/notes`)).data.notes.length === 0, "…unless you ask to delete it too");
// (2) save-point cap
let last = 0;
for (let i = 0; i < 13; i++) last = (await again.post(`/c/${M}/snapshots`, { label: `s${i}` })).status;
ok(last === 400, "manual save points are capped at 12");

// ================= v1 import =================
const persist = process.env.APLQ_STATE ? ` --persist-to "${process.env.APLQ_STATE}"` : "";
const sql = (q) => execSync(`npx wrangler d1 execute ap-life-quest-db --local${persist} --command "${q}"`, { stdio: "pipe" });
sql(
  "INSERT INTO settings (key, value) VALUES ('current_season','1'),('player_name','\\\"Legacy Anson\\\"'),('seeded_at','\\\"x\\\"'); INSERT INTO seasons (id, name, started_at) VALUES (1,'Season 1','2026-10-01'); INSERT INTO player (id, hp) VALUES (1, 77); INSERT INTO ledger (date, kind, ap, xp, source, description, season_id) VALUES ('2026-10-02','earn',123,50,'quest','v1 quest',1);",
);
acct = (await owner.get("/account")).data;
ok(acct.legacy === true, "v1 save is detected");
const li = await owner.post("/legacy/import");
ok(li.status === 200, "v1 save imports into a character");
const ls = (await owner.get(`/c/${li.data.id}/state`)).data;
ok(ls.player.ap === 123 && ls.player.hp === 77 && ls.settings.player_name === "Legacy Anson", `imported progress is intact (AP ${ls.player.ap}, HP ${ls.player.hp})`);
ok((await owner.get("/account")).data.legacy === false, "v1 import is one-time");

console.log(failures ? `\n${failures} FAILED` : "\nALL PASSED");
process.exit(failures ? 1 : 0);

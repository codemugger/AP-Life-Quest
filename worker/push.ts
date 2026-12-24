// Phone reminders: what to send and when. Each character's Durable Object runs these from an
// alarm set for the next reminder, so nothing polls. Every reminder is recorded in push_sent,
// so it goes out once even if the alarm fires twice.
import { addDays, clockLabel, closesAt, dateInTz, isClockTime, zonedTime } from "../shared/dates";
import { questDue } from "../shared/schedule";
import { all, bad, first, notFound, rows, stmt } from "./db";
import type { Ctx } from "./game";
import { pushEndpointOk, sendPush, type Vapid } from "./webpush";

export const MAX_DEVICES = 10;
/** A morning or evening reminder that's this late (alarm delayed, phone just added) is skipped. */
const LATE_OK = 3 * 3600_000;
const NOTE_LATE_OK = 6 * 3600_000;

export interface Reminder {
  kind: "morning" | "evening" | "note" | "test";
  ref: string;
  title: string;
  body: string;
  url: string;
  ttl: number;
}

export interface Device {
  id: number;
  endpoint: string;
  p256dh: string;
  auth: string;
  label: string | null;
  created_at: string;
  last_ok: string | null;
  fails: number;
}

export const devices = (db: D1Database) => all<Device>(db, "SELECT * FROM push_devices ORDER BY id");

export async function addDevice(db: D1Database, b: Record<string, any>) {
  const endpoint = String(b.endpoint ?? "");
  const p256dh = String(b.keys?.p256dh ?? "");
  const auth = String(b.keys?.auth ?? "");
  if (!pushEndpointOk(endpoint)) throw bad("That doesn't look like a phone or browser push address");
  if (!/^[A-Za-z0-9_-]{80,100}$/.test(p256dh) || !/^[A-Za-z0-9_-]{16,32}$/.test(auth)) throw bad("Bad push keys");
  const label = String(b.label ?? "").trim().slice(0, 40) || null;
  const known = await first(db, "SELECT 1 AS x FROM push_devices WHERE endpoint = ?", endpoint);
  if (!known && ((await first<{ c: number }>(db, "SELECT COUNT(*) AS c FROM push_devices"))?.c ?? 0) >= MAX_DEVICES)
    throw bad(`Up to ${MAX_DEVICES} devices; remove an old one first`);
  await stmt(
    db,
    `INSERT INTO push_devices (endpoint, p256dh, auth, label) VALUES (?,?,?,?)
     ON CONFLICT(endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth, label = COALESCE(excluded.label, label), fails = 0`,
    endpoint,
    p256dh,
    auth,
    label,
  ).run();
}

export async function removeDevice(db: D1Database, id: number) {
  const r = await stmt(db, "DELETE FROM push_devices WHERE id = ?", id).run();
  if (!r.meta.changes) throw notFound("Device not found");
}

interface QuestBit {
  id: number;
  type: string;
  title: string;
  days: string;
  repeat_rule: string | null;
  due_date: string | null;
  priority: string | null;
  created_at: string;
}

/** Today's open to-dos, dailies and promises (what a reminder talks about). */
async function today(ctx: Ctx) {
  const d = ctx.today;
  const [qR, lR, pR, rR] = await ctx.db.batch([
    ctx.db.prepare("SELECT id, type, title, days, repeat_rule, due_date, priority, created_at FROM quests WHERE active = 1 AND type IN ('daily', 'todo')"),
    stmt(ctx.db, "SELECT l.quest_id, l.date FROM quest_log l JOIN quests q ON q.id = l.quest_id WHERE l.date = ? OR q.type = 'todo'", d),
    // promises whose day is still open (today's, and yesterday's during the grace hours)
    stmt(ctx.db, "SELECT quest_id, title, date FROM promises WHERE date > ? AND season_id = ?", ctx.closed, ctx.season),
    stmt(ctx.db, "SELECT 1 AS x FROM rest_days WHERE date = ?", d),
  ]);
  const qs = rows<QuestBit>(qR);
  const logs = rows<{ quest_id: number; date: string }>(lR);
  const doneToday = new Set(logs.filter((l) => l.date === d).map((l) => l.quest_id));
  const doneEver = new Set(logs.map((l) => l.quest_id));
  const todos = qs.filter((q) => q.type === "todo" && !doneEver.has(q.id));
  const proms = rows<{ quest_id: number; title: string; date: string }>(pR);
  const kept = (p: { quest_id: number }) => doneEver.has(p.quest_id);
  const rest = rR.results.length > 0; // a rest day has no penalties, so nothing is "left" to do
  return {
    rest,
    dailiesLeft: rest ? 0 : qs.filter((q) => q.type === "daily" && q.created_at <= d && questDue(q, d) && !doneToday.has(q.id)).length,
    open: todos.length,
    dueToday: todos.filter((q) => q.due_date === d).map((q) => q.title),
    late: todos.filter((q) => q.due_date && q.due_date < d && q.priority && q.priority !== "later").map((q) => q.title),
    promised: proms.filter((p) => p.date === d),
    promisesLeft: proms.filter((p) => p.date === d && !kept(p)).map((p) => p.title),
    yesterdayLeft: proms.filter((p) => p.date < d && !kept(p)).map((p) => p.title),
  };
}

const list = (names: string[], sep: string, max = 3) => (names.length > max ? `${names.slice(0, max).join(sep)} +${names.length - max}` : names.join(sep));
const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;

/** "下午4点", "上午7:30": the clock words the app uses in Chinese (src/i18n/zh/shared.ts). */
function zhClock(ms: number, tz: string) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit", hourCycle: "h12" }).formatToParts(new Date(ms));
  const get = (k: string) => parts.find((p) => p.type === k)?.value ?? "";
  const h = get("hour");
  const m = get("minute");
  const half = get("dayPeriod").toLowerCase() === "pm" ? "下午" : "上午";
  if (m !== "00") return `${half}${h}:${m}`;
  return h === "12" ? (half === "下午" ? "中午12点" : "凌晨12点") : `${half}${h}点`;
}

/**
 * What reminders say, in the character's language (the Worker has no dictionaries, so the Chinese
 * lives here). Quest, promise and note titles are the player's own words and stay as written.
 */
const EN = {
  clock: clockLabel,
  names: (xs: string[]) => list(xs, ", "),
  goodMorning: (name: string) => `☀️ Good morning, ${name}`,
  yesterdayList: (until: string, names: string) => `⏳ Yesterday's promises, until ${until}: ${names}`,
  yesterdayCount: (n: number, until: string) => `⏳ ${many(n, "promise")} from yesterday, until ${until}`,
  pickTop: (n: number) => `🎯 Pick today's top ${n} and lock in`,
  promisedList: (names: string) => `🎯 Promised: ${names}`,
  promisedCount: (n: number) => `🎯 ${many(n, "promise")} today`,
  dueList: (names: string) => `⏰ Due today: ${names}`,
  dueCount: (n: number) => `⏰ ${many(n, "to-do")} due today`,
  lateList: (names: string) => `🔥 Late: ${names}`,
  lateCount: (n: number) => `🔥 ${many(n, "late to-do")}`,
  dailiesToDo: (n: number) => `⚔️ ${many(n, "daily", "dailies")} to do`,
  leftList: (names: string) => `🎯 Promises left: ${names}`,
  leftCount: (n: number) => `🎯 ${many(n, "promise")} left`,
  eachHp: (hp: number) => ` (−${hp} HP each if missed)`,
  dailiesLeft: (n: number) => `⚔️ ${many(n, "daily", "dailies")} left`,
  stillTime: "🌙 Still time today",
  noteReminder: "Note reminder",
  tapNote: "Tap to open the note",
};

const ZH: typeof EN = {
  clock: zhClock,
  names: (xs) => list(xs, "、"),
  goodMorning: (name) => `☀️ 早安，${name}`,
  yesterdayList: (until, names) => `⏳ 昨天的承诺（${until}前完成）：${names}`,
  yesterdayCount: (n, until) => `⏳ 昨天还有${n}个承诺，${until}前完成`,
  pickTop: (n) => `🎯 选好并锁定今日前${n}件事`,
  promisedList: (names) => `🎯 已承诺：${names}`,
  promisedCount: (n) => `🎯 今天承诺了${n}件事`,
  dueList: (names) => `⏰ 今天到期：${names}`,
  dueCount: (n) => `⏰ ${n}个待办今天到期`,
  lateList: (names) => `🔥 逾期：${names}`,
  lateCount: (n) => `🔥 ${n}个待办已逾期`,
  dailiesToDo: (n) => `⚔️ 还有${n}个每日任务要做`,
  leftList: (names) => `🎯 还没兑现的承诺：${names}`,
  leftCount: (n) => `🎯 还有${n}个承诺没兑现`,
  eachHp: (hp) => `（没兑现的每个 −${hp} HP）`,
  dailiesLeft: (n) => `⚔️ 还剩${n}个每日任务`,
  stillTime: "🌙 今天还来得及",
  noteReminder: "笔记提醒",
  tapNote: "点一下打开笔记",
};

const words = (ctx: Ctx) => (ctx.s.lang === "zh" ? ZH : EN);

/** When yesterday finally closes, e.g. "4 pm" (下午4点). */
const closeTime = (ctx: Ctx) =>
  words(ctx).clock(closesAt(addDays(ctx.today, -1), ctx.s.timezone, ctx.s.day_start_hour, ctx.s.grace_hours), ctx.s.timezone);

async function morning(ctx: Ctx): Promise<Omit<Reminder, "kind" | "ref"> | null> {
  const t = await today(ctx);
  const w = words(ctx);
  const show = ctx.s.push_details;
  const lines: string[] = [];
  if (t.yesterdayLeft.length)
    lines.push(show ? w.yesterdayList(closeTime(ctx), w.names(t.yesterdayLeft)) : w.yesterdayCount(t.yesterdayLeft.length, closeTime(ctx)));
  if (!t.promised.length && t.open) lines.push(w.pickTop(ctx.s.promise_max));
  else if (t.promisesLeft.length) lines.push(show ? w.promisedList(w.names(t.promisesLeft)) : w.promisedCount(t.promisesLeft.length));
  if (t.dueToday.length) lines.push(show ? w.dueList(w.names(t.dueToday)) : w.dueCount(t.dueToday.length));
  if (t.late.length) lines.push(show ? w.lateList(w.names(t.late)) : w.lateCount(t.late.length));
  if (t.dailiesLeft) lines.push(w.dailiesToDo(t.dailiesLeft));
  if (!lines.length) return null;
  return { title: w.goodMorning(ctx.s.player_name), body: lines.join("\n"), url: "/#/", ttl: 4 * 3600 };
}

async function evening(ctx: Ctx): Promise<Omit<Reminder, "kind" | "ref"> | null> {
  const t = await today(ctx);
  const w = words(ctx);
  const show = ctx.s.push_details;
  const lines: string[] = [];
  if (t.promisesLeft.length)
    lines.push(
      (show ? w.leftList(w.names(t.promisesLeft)) : w.leftCount(t.promisesLeft.length)) + (ctx.s.promise_hp && !t.rest ? w.eachHp(ctx.s.promise_hp) : ""),
    );
  if (t.dueToday.length) lines.push(show ? w.dueList(w.names(t.dueToday)) : w.dueCount(t.dueToday.length));
  if (t.dailiesLeft) lines.push(w.dailiesLeft(t.dailiesLeft));
  if (!lines.length) return null;
  return { title: w.stillTime, body: lines.join("\n"), url: "/#/", ttl: 3 * 3600 };
}

/** Morning and evening slots near `now`: today's and tomorrow's, as instants. */
function slots(ctx: Ctx) {
  const tz = ctx.s.timezone;
  const day = dateInTz(ctx.now, tz);
  const out: { kind: "morning" | "evening"; ref: string; at: number }[] = [];
  for (const [kind, hhmm] of [
    ["morning", ctx.s.push_morning],
    ["evening", ctx.s.push_evening],
  ] as const) {
    if (!isClockTime(hhmm)) continue;
    for (const d of [addDays(day, -1), day, addDays(day, 1)]) out.push({ kind, ref: d, at: zonedTime(d, hhmm, tz) });
  }
  return out;
}

const sent = async (ctx: Ctx, kind: string, ref: string) => !!(await first(ctx.db, "SELECT 1 AS x FROM push_sent WHERE kind = ? AND ref = ?", kind, ref));

/** Reminders that should go out right now (and haven't yet). */
export async function dueReminders(ctx: Ctx): Promise<Reminder[]> {
  const now = ctx.now.getTime();
  const out: Reminder[] = [];
  for (const s of slots(ctx)) {
    if (s.at > now || now - s.at > LATE_OK || (await sent(ctx, s.kind, s.ref))) continue;
    const m = s.kind === "morning" ? await morning(ctx) : await evening(ctx);
    // nothing to say still counts as done, so it isn't re-checked all evening
    out.push(m ? { kind: s.kind, ref: s.ref, ...m } : { kind: s.kind, ref: s.ref, title: "", body: "", url: "", ttl: 0 });
  }
  if (ctx.s.push_notes) {
    const notes = await all<{ id: number; title: string; remind_at: string }>(
      ctx.db,
      "SELECT id, title, remind_at FROM notes WHERE remind_at IS NOT NULL AND trashed_at IS NULL AND remind_at <= ? AND remind_at > ? ORDER BY remind_at LIMIT 10",
      new Date(now).toISOString(),
      new Date(now - NOTE_LATE_OK).toISOString(),
    );
    for (const n of notes) {
      const ref = `${n.id}@${n.remind_at}`;
      if (await sent(ctx, "note", ref)) continue;
      out.push({
        kind: "note",
        ref,
        title: `⏰ ${ctx.s.push_details && n.title ? n.title : words(ctx).noteReminder}`,
        body: words(ctx).tapNote,
        url: `/#/notes/${n.id}`,
        ttl: 3 * 3600,
      });
    }
  }
  return out;
}

/** When the next reminder is due (now if one is waiting), or null if there's nothing to schedule. */
export async function nextReminderAt(ctx: Ctx): Promise<number | null> {
  const now = ctx.now.getTime();
  if ((await dueReminders(ctx)).length) return now;
  const times = slots(ctx)
    .map((s) => s.at)
    .filter((t) => t > now);
  if (ctx.s.push_notes) {
    const n = await first<{ t: string | null }>(ctx.db, "SELECT MIN(remind_at) AS t FROM notes WHERE remind_at > ? AND trashed_at IS NULL", new Date(now).toISOString());
    if (n?.t) times.push(Date.parse(n.t));
  }
  return times.length ? Math.min(...times) : null;
}

/** Sends reminders to every device; forgets devices the push service says are gone. */
export async function deliver(ctx: Ctx, v: Vapid, list: Reminder[], char: string | null) {
  const devs = await devices(ctx.db);
  let ok = 0;
  let failed = 0;
  for (const r of list) {
    // claim it first, so an overlapping alarm can't send it twice
    if (r.kind !== "test") {
      const claim = await stmt(ctx.db, "INSERT OR IGNORE INTO push_sent (kind, ref) VALUES (?, ?)", r.kind, r.ref).run();
      if (!claim.meta.changes || !r.title) continue;
    }
    // the test reminder is written in English (worker/game/api.ts); in Chinese it's swapped here
    const { title, body } =
      r.kind === "test" && ctx.s.lang === "zh" ? { title: "🔔 AP Life Quest 测试通知", body: `${ctx.s.pet_name}向你问好！这台设备可以收到提醒了。` } : r;
    const message = { title, body, url: r.url, tag: r.kind === "note" ? `note-${r.ref.split("@")[0]}` : r.kind, char };
    for (const d of devs) {
      const res = await sendPush(d, message, v, { ttl: r.ttl, topic: r.kind === "note" ? undefined : r.kind });
      if (res.result === "ok") {
        ok++;
        await stmt(ctx.db, "UPDATE push_devices SET last_ok = datetime('now'), fails = 0 WHERE id = ?", d.id).run();
      } else {
        failed++;
        if (res.result === "gone" || d.fails >= 9) await stmt(ctx.db, "DELETE FROM push_devices WHERE id = ?", d.id).run();
        else await stmt(ctx.db, "UPDATE push_devices SET fails = fails + 1 WHERE id = ?", d.id).run();
      }
    }
  }
  // keep a couple of months of history
  await stmt(ctx.db, "DELETE FROM push_sent WHERE sent_at < datetime('now', '-60 days')").run();
  return { ok, failed, devices: devs.length };
}

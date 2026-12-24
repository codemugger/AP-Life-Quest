// Date helpers. All game dates are plain "YYYY-MM-DD" strings in the player's timezone.
import { locale, N, t } from "./i18n";

const pad = (n: number) => String(n).padStart(2, "0");

/** Calendar date of an instant in a timezone. */
export function dateInTz(instant: Date, tz: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);
  const get = (k: string) => parts.find((p) => p.type === k)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** Hour (0-23) of an instant in a timezone. */
export function hourInTz(instant: Date, tz: string): number {
  const h = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", hourCycle: "h23" }).format(instant);
  return Number(h) % 24;
}

/** Milliseconds a timezone is ahead of UTC at an instant. */
function tzOffset(ms: number, tz: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(ms));
  const get = (k: string) => Number(parts.find((p) => p.type === k)?.value ?? 0);
  return Date.UTC(get("year"), get("month") - 1, get("day"), get("hour") % 24, get("minute"), get("second")) - Math.floor(ms / 1000) * 1000;
}

/** The instant a wall-clock time ("HH:MM") happens on a date in a timezone, e.g. 08:00 in Singapore. */
export function zonedTime(date: string, hhmm: string, tz: string): number {
  const [y, m, d] = date.split("-").map(Number);
  const [h, mi] = hhmm.split(":").map(Number);
  const wall = Date.UTC(y, m - 1, d, h, mi);
  // two passes, so a daylight-saving change between the guess and the answer is handled
  return wall - tzOffset(wall - tzOffset(wall, tz), tz);
}

export const isClockTime = (s: unknown): s is string => typeof s === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

/** The "game day": before `dayStartHour` (e.g. 4am) it still counts as the previous day. */
export function gameDate(now: Date, tz: string, dayStartHour: number): string {
  return dateInTz(new Date(now.getTime() - dayStartHour * 3600_000), tz);
}

/**
 * Grace hours read like a clock: day D stays open until that hour the next day (16 = 4 pm,
 * 12 = noon), but never closes before the game day itself ends at `dayStartHour` (so 0 = closes
 * as soon as the day ends).
 */
const closeOffset = (dayStartHour: number, graceHours: number) => Math.max(dayStartHour, graceHours) * 3600_000;

/** Latest date that is "closed" (penalties applied, no more quest ticking). */
export function closedThrough(now: Date, tz: string, dayStartHour: number, graceHours: number): string {
  return addDays(dateInTz(new Date(now.getTime() - closeOffset(dayStartHour, graceHours)), tz), -1);
}

/** An instant as a short clock time in a timezone: "4 pm", "12:30 am" / "下午4点", "上午12:30". */
export function clockLabel(ms: number, tz: string): string {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit", hourCycle: "h12" }).formatToParts(new Date(ms));
  const get = (k: string) => parts.find((p) => p.type === k)?.value ?? "";
  const h = get("hour");
  const m = get("minute");
  const pm = get("dayPeriod").toLowerCase() === "pm";
  if (m === "00") return h === "12" ? t(pm ? "12 pm" : "12 am") : t(pm ? "{h} pm" : "{h} am", { h });
  return t(pm ? "{h}:{m} pm" : "{h}:{m} am", { h, m });
}

/** A stored moment ("2026-12-24 17:06:12", SQLite's datetime('now'), which is UTC) in ms. */
export const storedMs = (ts: string) => Date.parse(/[Zz]$|[+-]\d{2}:?\d{2}$/.test(ts) ? ts : ts.replace(" ", "T") + (ts.length > 10 ? "Z" : "T00:00:00Z"));

/** The calendar date of a stored moment where the player lives (never cut the UTC text: before 8 am in Singapore it's still yesterday there). */
export const storedDate = (ts: string, tz: string) => dateInTz(new Date(storedMs(ts)), tz);

/** A stored moment as date and time where the player lives: "25 Dec 2026, 1:06 am" / "2026年12月25日 上午1:06". */
export function storedWhen(ts: string, tz: string): string {
  const ms = storedMs(ts);
  if (!Number.isFinite(ms)) return "";
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit", hourCycle: "h12" }).formatToParts(new Date(ms));
  const get = (k: string) => parts.find((p) => p.type === k)?.value ?? "";
  const pm = get("dayPeriod").toLowerCase() === "pm";
  const time = t(pm ? "{h}:{m} pm" : "{h}:{m} am", { h: get("hour"), m: get("minute") });
  return t("{date}, {time}", { date: prettyDate(dateInTz(new Date(ms), tz)), time });
}

/** The moment day D closes (ms). */
export function closesAt(date: string, tz: string, dayStartHour: number, graceHours: number): number {
  return zonedTime(addDays(date, 1), "00:00", tz) + closeOffset(dayStartHour, graceHours);
}

export function addDays(date: string, n: number): string {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** "3-27", "03/27" → "03-27" (month, then day). Null = that's not a day of the year. */
export function monthDay(text: string): string | null {
  const m = /^\s*(\d{1,2})\s*[-/.\s]\s*(\d{1,2})\s*$/.exec(text);
  if (!m) return null;
  const v = `${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`;
  return isDate(`2024-${v}`) ? v : null; // (a leap year, so 02-29 is fine)
}

/** A real calendar date written YYYY-MM-DD (so not 2016-02-30). */
export const isDate = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && addDays(s, 0) === s;

const REPEAT_DAYS: Record<string, number> = { daily: 1, weekly: 7, monthly: 31 };

/**
 * When a repeating reminder rings next (after `now`), at the same clock time where the player lives.
 * A monthly one set for the 31st rings on the last day of shorter months. Null = it doesn't repeat.
 */
export function nextReminder(at: number, repeat: string, now: number, tz: string): number | null {
  const step = REPEAT_DAYS[repeat];
  if (!step || !Number.isFinite(at)) return null;
  const date = dateInTz(new Date(at), tz);
  const hhmm = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(at));
  const [y, m, d] = date.split("-").map(Number);
  const on = (i: number) => {
    if (repeat !== "monthly") return addDays(date, i * step);
    const last = new Date(Date.UTC(y, m + i, 0)).getUTCDate();
    return new Date(Date.UTC(y, m - 1 + i, Math.min(d, last))).toISOString().slice(0, 10);
  };
  // skip straight to just before now, then walk (a reminder may have been waiting for years)
  let i = Math.max(0, Math.floor((now - at) / (step * 86_400_000)) - 1);
  let next = i ? zonedTime(on(i), hhmm, tz) : at;
  while (next <= now) next = zonedTime(on(++i), hhmm, tz);
  return next;
}

/** 0 = Monday … 6 = Sunday */
export function weekday(date: string): number {
  return (new Date(date + "T00:00:00Z").getUTCDay() + 6) % 7;
}

export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86_400_000);
}

export function weekStart(date: string): string {
  return addDays(date, -weekday(date));
}

export function monthStart(date: string): string {
  return date.slice(0, 8) + "01";
}

/** Is a daily quest with a "1111100" Mon..Sun mask due on this date? */
export function isDue(days: string, date: string): boolean {
  return (days || "1111111")[weekday(date)] === "1";
}

export const WEEKDAY_SHORT = [N("Mon"), N("Tue"), N("Wed"), N("Thu"), N("Fri"), N("Sat"), N("Sun")];

/** Short weekday in the app's language: "Mon" / "周一" (0 = Monday). */
export const weekdayShort = (i: number) => t(WEEKDAY_SHORT[i]);

/** A plain date written in the app's language with Intl options, e.g. { weekday: "short", day: "numeric" }. */
export function dateText(date: string, opts: Intl.DateTimeFormatOptions): string {
  return new Date(date + "T00:00:00Z").toLocaleDateString(locale(), { ...opts, timeZone: "UTC" });
}

/** "17 Dec 2026" / "2026年12月17日" */
export function prettyDate(date: string): string {
  return dateText(date, { day: "numeric", month: "short", year: "numeric" });
}

/** "Thu, 17 Dec" / "12月17日周四" */
export const shortDay = (date: string) => dateText(date, { weekday: "short", day: "numeric", month: "short" });

/** "Thu 17" / "17日周四" */
export const dayOfWeek = (date: string) => dateText(date, { weekday: "short", day: "numeric" });

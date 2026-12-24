// Repeat schedules beyond "these weekdays": every N days, every N weeks on some weekdays,
// monthly on a day (e.g. the 26th), monthly on the Nth weekday (e.g. 2nd Sunday), yearly.
// Dailies use them as "due on these days"; to-dos use them to create their next occurrence.
// The words (descriptions, problems) come out in the app's language; the Worker's stay English.
import { addDays, daysBetween, isDue, weekday, weekdayShort, weekStart } from "./dates";
import { getLang, N, t } from "./i18n";

export type Repeat =
  | { t: "days"; n: number; from: string }
  | { t: "weeks"; n: number; days: string; from: string } // days = Mon..Sun mask like "0000001"
  | { t: "monthday"; n: number; day: number; from: string } // day 1-31, or -1 = last day of the month
  | { t: "monthweek"; n: number; week: number; weekday: number; from: string } // week 1-4 or -1 = last; weekday 0 = Mon
  | { t: "yearly"; month: number; day: number; from: string };

export const REPEAT_TYPES = ["days", "weeks", "monthday", "monthweek", "yearly"] as const;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const dim = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate(); // m is 1-12
const ymd = (date: string) => date.split("-").map(Number) as [number, number, number];
const monthsBetween = (a: string, b: string) => {
  const [ay, am] = ymd(a);
  const [by, bm] = ymd(b);
  return (by - ay) * 12 + (bm - am);
};

export function parseRepeat(raw: unknown): Repeat | null {
  if (!raw) return null;
  try {
    const r = typeof raw === "string" ? JSON.parse(raw) : raw;
    return r && typeof r === "object" && !repeatProblem(r) ? (r as Repeat) : null;
  } catch {
    return null;
  }
}

/** Why a schedule is malformed (null if fine). */
export function repeatProblem(raw: unknown): string | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return t("must be an object");
  const r = raw as Record<string, unknown>;
  const int = (v: unknown, lo: number, hi: number) => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;
  if (!REPEAT_TYPES.includes(r.t as never)) return t('unknown repeat type "{type}"', { type: String(r.t) });
  if (typeof r.from !== "string" || !DATE.test(r.from)) return t("needs a start date");
  switch (r.t) {
    case "days":
      return int(r.n, 1, 365) ? null : t("every 1–365 days");
    case "weeks":
      if (!int(r.n, 1, 52)) return t("every 1–52 weeks");
      return typeof r.days === "string" && /^[01]{7}$/.test(r.days) && r.days.includes("1") ? null : t("pick at least one weekday");
    case "monthday":
      if (!int(r.n, 1, 12)) return t("every 1–12 months");
      return int(r.day, 1, 31) || r.day === -1 ? null : t("day must be 1–31 or last");
    case "monthweek":
      if (!int(r.n, 1, 12)) return t("every 1–12 months");
      if (!(int(r.week, 1, 4) || r.week === -1)) return t("week must be 1st–4th or last");
      return int(r.weekday, 0, 6) ? null : t("pick a weekday");
    case "yearly":
      return int(r.month, 1, 12) && int(r.day, 1, 31) ? null : t("pick a month and day");
  }
  return null;
}

/** Does the schedule fall on this date? */
export function occursOn(r: Repeat, date: string): boolean {
  if (date < r.from) return false;
  const [y, m, d] = ymd(date);
  switch (r.t) {
    case "days":
      return daysBetween(r.from, date) % r.n === 0;
    case "weeks":
      return r.days[weekday(date)] === "1" && (daysBetween(weekStart(r.from), weekStart(date)) / 7) % r.n === 0;
    case "monthday": {
      if (monthsBetween(r.from, date) % r.n !== 0) return false;
      const last = dim(y, m);
      return r.day === -1 ? d === last : d === Math.min(r.day, last); // the 31st → last day in short months
    }
    case "monthweek": {
      if (monthsBetween(r.from, date) % r.n !== 0 || weekday(date) !== r.weekday) return false;
      return r.week === -1 ? d + 7 > dim(y, m) : Math.ceil(d / 7) === r.week;
    }
    case "yearly":
      return m === r.month && d === Math.min(r.day, dim(y, m));
  }
}

/** First date strictly after `after` on which the schedule falls (null if none within ~4 years). */
export function nextOccurrence(r: Repeat, after: string): string | null {
  let d = addDays(after < r.from ? addDays(r.from, -1) : after, 1);
  for (let i = 0; i < 1500; i++, d = addDays(d, 1)) if (occursOn(r, d)) return d;
  return null;
}

/** Due on a date? Dailies with a schedule follow it; others use their weekday mask. */
export const questDue = (q: { days: string; repeat_rule?: string | null }, date: string) => {
  const r = q.repeat_rule ? parseRepeat(q.repeat_rule) : null;
  return r ? occursOn(r, date) : isDue(q.days, date);
};

/**
 * A daily's own streak: due days in a row that got done, counting back from today. Days it isn't due and rest
 * days neither add nor break it, and a day that's still open (today, or yesterday in its grace hours) isn't missed yet.
 */
export function dailyStreak(q: { days: string; repeat_rule?: string | null }, done: Set<string>, rest: Set<string>, today: string, closed: string): number {
  const r = q.repeat_rule ? parseRepeat(q.repeat_rule) : null;
  let n = 0;
  for (let i = 0, d = today; i <= STREAK_DAYS; i++, d = addDays(d, -1)) {
    if (done.has(d)) n++;
    else if (d <= closed && !rest.has(d) && (r ? occursOn(r, d) : isDue(q.days, d))) break;
  }
  return n;
}
/** How far back a daily's streak is counted. */
export const STREAK_DAYS = 366;

/** Week of the month: "2nd" (Sunday) / "第2个"; index 0 is unused. */
const ORD = ["", N("1st"), N("2nd"), N("3rd"), N("4th")];
/** Day of the month: "26th" / "26日". */
const DAY_ORD = { st: N("{n}st"), nd: N("{n}nd"), rd: N("{n}rd"), th: N("{n}th") };
const dayNth = (d: number) => {
  if (d === -1) return t("last day");
  const suffix = d % 10 === 1 && d !== 11 ? "st" : d % 10 === 2 && d !== 12 ? "nd" : d % 10 === 3 && d !== 13 ? "rd" : "th";
  return t(DAY_ORD[suffix], { n: d });
};
const MONTHS = [N("Jan"), N("Feb"), N("Mar"), N("Apr"), N("May"), N("Jun"), N("Jul"), N("Aug"), N("Sep"), N("Oct"), N("Nov"), N("Dec")];
/** "Mon, Wed" / "周一、周三" */
const dayList = (mask: string) =>
  [0, 1, 2, 3, 4, 5, 6]
    .filter((i) => mask[i] === "1")
    .map((i) => weekdayShort(i))
    .join(getLang() === "zh" ? "、" : ", ");

/** "Every 2 weeks on Sun", "Monthly on the 26th", "Every month on the 2nd Sun"… in the app's language. */
export function describeRepeat(r: Repeat): string {
  switch (r.t) {
    case "days":
      return r.n === 1 ? t("Every day") : t("Every {n} days", { n: r.n });
    case "weeks": {
      const days = dayList(r.days);
      if (r.n === 1) return t("Every week on {days}", { days });
      return r.n === 2 ? t("Every other week on {days}", { days }) : t("Every {n} weeks on {days}", { n: r.n, days });
    }
    case "monthday": {
      const day = dayNth(r.day);
      return r.n === 1 ? t("Monthly on the {day}", { day }) : t("Every {n} months on the {day}", { n: r.n, day });
    }
    case "monthweek": {
      const vars = { n: r.n, week: t(r.week === -1 ? "last" : ORD[r.week]), weekday: weekdayShort(r.weekday) };
      return r.n === 1 ? t("Monthly on the {week} {weekday}", vars) : t("Every {n} months on the {week} {weekday}", vars);
    }
    case "yearly":
      return t("Yearly on {day} {month}", { day: r.day, month: t(MONTHS[r.month - 1]) });
  }
}

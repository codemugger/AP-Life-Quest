// 30-day calorie EMA: your own bands (Good … Emergency) and the "what if" planner on the Body page.
// The EMA steps once per logged day: EMA = α × day's total + (1 − α) × previous EMA, α = 2 / (period + 1).
import { ema } from "./health";
import { t } from "./i18n";

export interface EmaBand {
  /** First whole kcal of this band (the first band starts at 0). */
  from: number;
  name: string;
  emoji: string;
  /** #rrggbb */
  color: string;
}

/** Anson's 30EMA guidelines (air-quality style colours). */
export const DEFAULT_EMA_BANDS: EmaBand[] = [
  { from: 0, name: "Good", emoji: "🟢", color: "#3fae5a" },
  { from: 2000, name: "Moderate", emoji: "🟡", color: "#f2c230" },
  { from: 2301, name: "Unhealthy", emoji: "🟠", color: "#f08a24" },
  { from: 3001, name: "Very Unhealthy", emoji: "🔴", color: "#e0453a" },
  { from: 4001, name: "Hazardous", emoji: "🟣", color: "#8e44ad" },
  { from: 5001, name: "Emergency", emoji: "🟤", color: "#7e1f2c" },
];

export const MAX_BANDS = 10;
const HEX = /^#[0-9a-f]{6}$/i;

/** Why a list of bands can't be saved, or null when it's fine. */
export function bandsProblem(x: unknown): string | null {
  if (!Array.isArray(x) || x.length < 2) return t("Have at least 2 bands");
  if (x.length > MAX_BANDS) return t("At most {n} bands", { n: MAX_BANDS });
  for (let i = 0; i < x.length; i++) {
    const b = x[i] as Partial<EmaBand> | null;
    if (!b || typeof b !== "object") return t("Each band needs a name, a start and a colour");
    if (typeof b.name !== "string" || !b.name.trim() || b.name.length > 24) return t("Each band needs a name (up to 24 letters)");
    if (typeof b.emoji !== "string" || [...b.emoji].length > 8) return t("Use one emoji per band");
    if (typeof b.color !== "string" || !HEX.test(b.color)) return t("Colours look like #3fae5a");
    if (!Number.isInteger(b.from) || (b.from as number) < 0 || (b.from as number) > 20000) return t("Starts are whole kcal from 0 to 20,000");
    if (i === 0 && b.from !== 0) return t("The first band starts at 0");
    if (i > 0 && (b.from as number) <= (x[i - 1] as EmaBand).from) return t("Each band must start higher than the one before");
  }
  return null;
}

/** Tidy a valid list: trimmed names, lower-case colours, only the known fields. */
export function cleanBands(x: EmaBand[]): EmaBand[] {
  return x.map((b) => ({ from: b.from, name: b.name.trim(), emoji: b.emoji.trim(), color: b.color.toLowerCase() }));
}

/** The bands to use: saved ones if valid, else the defaults. */
export function bandsOf(x: unknown): EmaBand[] {
  return bandsProblem(x) ? DEFAULT_EMA_BANDS : (x as EmaBand[]);
}

/** Last kcal in band i (null for the open-ended top band). */
export function bandUpto(bands: EmaBand[], i: number): number | null {
  return i + 1 < bands.length ? bands[i + 1].from - 1 : null;
}

/** The band an EMA falls in, judged on the whole-kcal number you see (2300.4 shows as 2,300). */
export function bandOf(value: number, bands: EmaBand[]) {
  const v = Math.round(value);
  let i = 0;
  while (i + 1 < bands.length && v >= bands[i + 1].from) i++;
  return { band: bands[i], index: i, upto: bandUpto(bands, i) };
}

/** "below 2,000", "2,000–2,300", "5,001 and up"; with a unit: "5,001 kcal and up". */
export function bandRange(bands: EmaBand[], i: number, fmt: (n: number) => string = String, unit = "") {
  const upto = bandUpto(bands, i);
  const u = unit ? ` ${unit}` : "";
  if (i === 0 && upto !== null) return t("below {n}", { n: fmt(upto + 1) + u });
  if (upto === null) return t("{n} and up", { n: fmt(bands[i].from) + u });
  return `${fmt(bands[i].from)}–${fmt(upto)}${u}`;
}

export const alphaOf = (period: number) => 2 / (period + 1);

/** One more logged day: the EMA after a day's total (the first ever day is the EMA itself). */
export const stepEma = (prev: number | null, total: number, period: number) => (prev === null ? total : alphaOf(period) * total + (1 - alphaOf(period)) * prev);

/**
 * Today's what-if. `prior` = the day totals logged before today (oldest first); `current` = today's
 * logged total (null if nothing yet); `extra` = kcal you're thinking of adding.
 */
export function whatIfToday({ prior, current, extra, period = 30 }: { prior: number[]; current: number | null; extra: number; period?: number }) {
  const prev = prior.length ? ema(prior, period).at(-1)! : null;
  const base = current ?? 0;
  const total = Math.max(0, base + extra);
  return {
    prev,
    /** the EMA as it stands (today at what's logged so far; yesterday's EMA if nothing yet) */
    now: current === null ? prev : stepEma(prev, base, period),
    total,
    after: stepEma(prev, total, period),
  };
}

/**
 * The most kcal today's total can reach while the EMA (as shown, whole kcal) stays at or under `upto`.
 * null when even 0 kcal can't (or no limit applies).
 */
export function maxTotalWithin(prev: number | null, upto: number, period = 30): number | null {
  if (prev === null) return upto;
  const a = alphaOf(period);
  // round(a·t + (1−a)·prev) ≤ upto  ⇔  a·t + (1−a)·prev < upto + 0.5
  let t = Math.floor((upto + 0.5 - (1 - a) * prev) / a);
  while (t >= 0 && Math.round(stepEma(prev, t, period)) > upto) t--; // floating-point edge
  return t >= 0 ? t : null;
}

/** The EMA at the end of each of the next `days` days, eating `perDay` kcal each day (logged every day). */
export function projectEma(start: number | null, perDay: number, days: number, period = 30): number[] {
  const out: number[] = [];
  let e = start;
  for (let i = 0; i < days; i++) {
    e = stepEma(e, perDay, period);
    out.push(e);
  }
  return out;
}

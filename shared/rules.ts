// Game rules (defaults are editable in Settings → Game rules) and voucher rule checks.
import { addDays, monthStart, weekStart } from "./dates";
import { DEFAULT_EMA_BANDS, type EmaBand } from "./emaplan";
import { N, type Lang } from "./i18n";
import { ema } from "./health";

export interface Settings {
  player_name: string;
  pet_name: string;
  pet_color: string; // preset name or "#rrggbb"
  pet_species: string;
  pet_eyes: string;
  hat: string | null;
  face: string | null;
  wear: string | null; // outfit: scarf, cape, backpack, wings, festive ones
  scene: string;
  home: string; // the home in Camp (shared/homes.ts); "" = always the newest one you've reached
  extras_off: string[]; // Camp extras you've switched off
  sky: "clock" | "mode"; // Camp sky: the real time of day, or matching light and dark mode
  hats: string[]; // cosmetics unlocked early (chests) or kept for good; free and level ones are implicit
  height_m: number;
  birthday: string | null; // "MM-DD"
  timezone: string;
  day_start_hour: number; // before this hour it is still "yesterday"
  grace_hours: number; // yesterday stays open until this hour today (16 = 4 pm; 0 = closes when the day ends)
  max_hp: number;
  crit_chance: number;
  crit_mult: number;
  streak_threshold: number; // share of due dailies needed to keep the streak alive
  streak_bonus_per_day: number;
  streak_bonus_cap: number;
  complete_heal: number;
  perfect_day_heal: number;
  perfect_day_chest_chance: number;
  faint_ap_pct: number;
  faint_min_ap: number;
  revive_quests: number;
  revive_hp: number;
  fainted_earn_mult: number;
  promise_max: number; // Big 3: to-dos you can promise to finish in a day
  promise_bonus: number; // extra share of AP and XP for keeping a promise (0.5 = +50%)
  promise_hp: number; // HP lost per broken promise when the day closes
  push_morning: string; // phone reminders: morning brief at "HH:MM" ("" = off)
  push_evening: string; // evening check at "HH:MM" ("" = off)
  push_notes: boolean; // note reminders on the phone
  push_details: boolean; // show to-do and note names in notifications
  sound: boolean;
  music: boolean; // background music (shared/music.ts)
  music_volume: number; // 0–100
  theme: "auto" | "day" | "night" | "schedule";
  dark_from: string; // theme "schedule": dark from this time…
  dark_until: string; // …until this time (light from then on)
  look: string; // seasonal look: "original", "auto" (follows the calendar) or a theme id (shared/themes.ts)
  palette: string; // Original's colours: a palette id or "#rrggbb"
  font: string; // app font (shared/fonts.ts); "classic" is the original pixel font
  title_font: string; // titles and labels: "pixel" (Press Start 2P) or "text" (the app font)
  ema_bands: EmaBand[]; // 30-day calorie EMA bands (Good … Emergency), shared/emaplan.ts
  lang: Lang; // "en" or "zh" (Simplified Chinese, Singapore usage), shared/i18n.ts
  current_season: number;
  template: string;
  /** grace_hours is a clock hour (since v2.6; older saves counted from the day start) */
  grace_clock: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  player_name: "Anson",
  pet_name: "Mochi",
  pet_color: "pink",
  pet_species: "cat",
  pet_eyes: "dot",
  hat: null,
  face: null,
  wear: null,
  scene: "meadow",
  home: "",
  extras_off: [],
  sky: "clock",
  hats: [],
  height_m: 1.62,
  birthday: null,
  timezone: "Asia/Singapore",
  day_start_hour: 4,
  grace_hours: 16,
  max_hp: 100,
  crit_chance: 0.1,
  crit_mult: 2,
  streak_threshold: 0.8,
  streak_bonus_per_day: 0.02,
  streak_bonus_cap: 0.5,
  complete_heal: 2,
  perfect_day_heal: 10,
  perfect_day_chest_chance: 0.35,
  faint_ap_pct: 0.1,
  faint_min_ap: 20,
  revive_quests: 3,
  revive_hp: 50,
  fainted_earn_mult: 0.5,
  promise_max: 3,
  promise_bonus: 0.5,
  promise_hp: 5,
  push_morning: "08:00",
  push_evening: "20:00",
  push_notes: true,
  push_details: true,
  sound: true,
  music: true,
  music_volume: 40,
  theme: "auto",
  dark_from: "20:00",
  dark_until: "07:00",
  look: "original",
  palette: "classic",
  font: "classic",
  title_font: "pixel",
  ema_bands: DEFAULT_EMA_BANDS,
  lang: "en",
  current_season: 1,
  template: "starter",
  grace_clock: true,
};

/** Keys the user may edit through the API (everything except internal bookkeeping). */
export const EDITABLE_SETTINGS = Object.keys(DEFAULT_SETTINGS).filter((k) => k !== "current_season" && k !== "template" && k !== "hats" && k !== "grace_clock");

export const DIFFICULTY: Record<string, { ap: number; xp: number; hp: number; label: string }> = {
  trivial: { ap: 3, xp: 5, hp: 2, label: N("Trivial") },
  easy: { ap: 5, xp: 10, hp: 3, label: N("Easy") },
  medium: { ap: 10, xp: 20, hp: 5, label: N("Medium") },
  hard: { ap: 20, xp: 35, hp: 8, label: N("Hard") },
  epic: { ap: 40, xp: 60, hp: 12, label: N("Epic") },
};

export function streakMultiplier(s: Settings, streak: number) {
  return 1 + Math.min(streak * s.streak_bonus_per_day, s.streak_bonus_cap);
}

// ---------------------------------------------------------------------------
// Voucher rules — optional JSON on a voucher that the app checks before letting you use it.
// ---------------------------------------------------------------------------
export type VoucherRule =
  | { t: "metric_week_sum"; metric: string; min: number }
  | { t: "metric_total"; metric: string; min: number }
  | { t: "metric_recent"; metric: string; max?: number; min?: number }
  | { t: "metric_latest"; metric: string; max?: number; min?: number }
  | { t: "metric_ema"; metric: string; period: number; max?: number; min?: number }
  | { t: "month_earned"; min: number }
  | { t: "birthday" }
  | { t: "all"; rules: VoucherRule[] };

export interface RuleInputs {
  today: string;
  values: { metric_key: string; date: string; value: number }[];
  totals: Record<string, number>;
  monthEarned: number;
  birthday: string | null;
}

export interface RuleResult {
  ok: boolean;
  text: string;
}

const fmt = (n: number) => (Math.round(n * 10) / 10).toLocaleString("en-SG");

function within(v: number, r: { min?: number; max?: number }) {
  return (r.min === undefined || v >= r.min) && (r.max === undefined || v <= r.max);
}

function bound(r: { min?: number; max?: number }) {
  if (r.max !== undefined && r.min !== undefined) return `${fmt(r.min)}–${fmt(r.max)}`;
  return r.max !== undefined ? `≤ ${fmt(r.max)}` : `≥ ${fmt(r.min ?? 0)}`;
}

const RULE_TYPES = ["metric_week_sum", "metric_total", "metric_recent", "metric_latest", "metric_ema", "month_earned", "birthday", "all"];

/** Why a voucher rule is malformed (null if fine). */
export function ruleProblem(r: unknown, depth = 0): string | null {
  if (!r || typeof r !== "object" || Array.isArray(r)) return "must be an object like {\"t\":\"month_earned\",\"min\":600}";
  const o = r as Record<string, unknown>;
  if (!RULE_TYPES.includes(String(o.t))) return `unknown type "${o.t}" (use one of ${RULE_TYPES.join(", ")})`;
  if (o.t === "all") {
    if (depth > 3 || !Array.isArray(o.rules) || !o.rules.length) return '"all" needs a non-empty "rules" list';
    for (const x of o.rules) {
      const why = ruleProblem(x, depth + 1);
      if (why) return why;
    }
    return null;
  }
  if (String(o.t).startsWith("metric") && (typeof o.metric !== "string" || !o.metric)) return `"${o.t}" needs "metric"`;
  if (o.t === "metric_ema" && !(Number(o.period) > 0)) return '"metric_ema" needs a positive "period"';
  if (o.t !== "birthday" && o.min === undefined && o.max === undefined) return `"${o.t}" needs "min" or "max"`;
  for (const k of ["min", "max"]) if (o[k] !== undefined && !Number.isFinite(Number(o[k]))) return `"${k}" must be a number`;
  return null;
}

export function checkRule(rule: VoucherRule | null | undefined, inp: RuleInputs): RuleResult {
  try {
    return evalRule(rule, inp);
  } catch {
    return { ok: false, text: "this voucher's rule is broken: edit it" };
  }
}

function evalRule(rule: VoucherRule | null | undefined, inp: RuleInputs): RuleResult {
  if (!rule) return { ok: true, text: "" };
  const series = (m: string) =>
    inp.values.filter((v) => v.metric_key === m).sort((a, b) => (a.date < b.date ? -1 : 1));
  switch (rule.t) {
    case "metric_week_sum": {
      const ws = weekStart(inp.today);
      const sum = series(rule.metric)
        .filter((v) => v.date >= ws && v.date <= inp.today)
        .reduce((a, v) => a + v.value, 0);
      return { ok: sum >= rule.min, text: `${rule.metric} this week ${fmt(sum)}/${fmt(rule.min)}` };
    }
    case "metric_total": {
      const sum = inp.totals[rule.metric] ?? 0;
      return { ok: sum >= rule.min, text: `${rule.metric} total ${fmt(sum)}/${fmt(rule.min)}` };
    }
    case "metric_recent": {
      const from = addDays(inp.today, -1);
      const recent = series(rule.metric).filter((v) => v.date >= from && v.date <= inp.today);
      const last = recent[recent.length - 1];
      if (!last) return { ok: false, text: `log ${rule.metric} today/yesterday first` };
      return { ok: within(last.value, rule), text: `${rule.metric} ${fmt(last.value)} (need ${bound(rule)})` };
    }
    case "metric_latest": {
      const s = series(rule.metric);
      const last = s[s.length - 1];
      if (!last) return { ok: false, text: `no ${rule.metric} logged yet` };
      return { ok: within(last.value, rule), text: `${rule.metric} ${fmt(last.value)} (need ${bound(rule)})` };
    }
    case "metric_ema": {
      const s = series(rule.metric).map((v) => v.value);
      if (!s.length) return { ok: false, text: `no ${rule.metric} logged yet` };
      const e = ema(s, rule.period).at(-1)!;
      return { ok: within(e, rule), text: `${rule.metric} ${rule.period}EMA ${fmt(e)} (need ${bound(rule)})` };
    }
    case "month_earned": {
      return {
        ok: inp.monthEarned >= rule.min,
        text: `AP earned this month ${fmt(inp.monthEarned)}/${fmt(rule.min)}`,
      };
    }
    case "birthday": {
      const ok = !!inp.birthday && inp.today.slice(5) === inp.birthday;
      return { ok, text: inp.birthday ? `birthday ${inp.birthday}` : "set your birthday in Settings" };
    }
    case "all": {
      const parts = rule.rules.map((r) => evalRule(r, inp));
      return { ok: parts.every((p) => p.ok), text: parts.map((p) => (p.ok ? "✓ " : "✗ ") + p.text).join(" · ") };
    }
    default:
      return { ok: true, text: "" };
  }
}

export function parseRule(raw: unknown): VoucherRule | null {
  if (!raw) return null;
  if (typeof raw === "object") return raw as VoucherRule;
  try {
    return JSON.parse(String(raw)) as VoucherRule;
  } catch {
    return null;
  }
}

/** Start date of the period a voucher limit counts over. */
export function limitPeriodStart(limitType: string, today: string): string | null {
  if (limitType === "per_week") return weekStart(today);
  if (limitType === "per_month") return monthStart(today);
  if (limitType === "once") return "0000-00-00";
  return null;
}

// What the pet answers in Camp → 💬 Chat, as plain data (the panel draws it): body stats, urgent
// to-dos, and purely random 4D / TOTO quick picks.
import { bandOf, bandsOf } from "../shared/emaplan";
import { bmi, bmiBand, ema } from "../shared/health";
import type { GameState, Quest } from "../shared/types";
import { latest, series, sortTodos, valueOn } from "./util";

// ---- random picks (crypto, no modulo bias) ----
const cryptoU32 = () => crypto.getRandomValues(new Uint32Array(1))[0];

/** A fair whole number from 0 to n − 1. */
export function randInt(n: number, rnd: () => number = cryptoU32): number {
  const limit = Math.floor(0x1_0000_0000 / n) * n;
  let x = rnd();
  while (x >= limit) x = rnd();
  return x % n;
}

/** 4D quick pick: "0000" … "9999". */
export const fourD = (rnd?: () => number) => String(randInt(10_000, rnd)).padStart(4, "0");

/** TOTO quick pick: 6 different numbers from 1 to 49, smallest first. */
export function toto(rnd?: () => number): number[] {
  const pool = Array.from({ length: 49 }, (_, i) => i + 1);
  // partial Fisher–Yates: the first 6 are a fair draw
  for (let i = 0; i < 6; i++) {
    const j = i + randInt(pool.length - i, rnd);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 6).sort((a, b) => a - b);
}

// ---- body stats (the same numbers as the Body page tiles) ----
export function bodyStats(s: GameState, logDate: string) {
  const w = latest(s, "weight");
  const b = w ? bmi(w.value, s.settings.height_m) : null;
  const cals = series(s, "calories");
  const e = ema(
    cals.map((c) => c.value),
    30,
  ).at(-1);
  const calM = s.metrics.find((m) => m.key === "calories");
  return {
    weight: w ? { value: w.value, date: w.date } : null,
    bmi: b ? { value: b, band: bmiBand(b) } : null,
    calories: { value: valueOn(s, "calories", logDate), target: calM?.target ?? null },
    ema: e === undefined ? null : { value: e, band: bandOf(e, bandsOf(s.settings.ema_bands)).band },
  };
}

// ---- urgent to-dos ----
export interface Urgent {
  quest: Quest;
  /** days past the due date (0 = due today), null without a due date */
  late: number | null;
  promised: boolean;
}

/**
 * What needs doing today: open to-dos that are overdue, due today or marked 🔥 Do now, plus anything
 * promised for today (Top N). Most pressing first.
 */
export function urgentTodos(s: GameState): Urgent[] {
  const done = new Set(s.log.map((l) => l.quest_id));
  const promised = new Set(s.promises.filter((p) => p.date === s.today).map((p) => p.quest_id));
  const open = s.quests.filter((q) => q.type === "todo" && q.active && !done.has(q.id));
  const urgent = open.filter((q) => promised.has(q.id) || q.priority === "do" || (q.due_date !== null && q.due_date <= s.today));
  return sortTodos(urgent).map((q) => ({
    quest: q,
    late: q.due_date && q.due_date <= s.today ? Math.round((Date.parse(s.today) - Date.parse(q.due_date)) / 86_400_000) : null,
    promised: promised.has(q.id),
  }));
}

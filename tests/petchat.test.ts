// Camp → 💬 Chat: fair 4D / TOTO quick picks, the quote of the day, urgent to-dos and body stats.
import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "../shared/rules";
import type { GameState, Quest } from "../shared/types";
import { bodyStats, fourD, randInt, toto, urgentTodos } from "../src/petchat";
import { QUOTE_STRIDE, QUOTES, quoteOf } from "../src/quotes";
import { addDays } from "../shared/dates";

const seq = (...xs: number[]) => {
  let i = 0;
  return () => xs[i++ % xs.length];
};

describe("quick picks", () => {
  it("randInt stays in range and rejects the biased tail", () => {
    // 2^32 is not a multiple of 10,000: values at or above the limit are drawn again
    const limit = Math.floor(0x1_0000_0000 / 10_000) * 10_000;
    expect(randInt(10_000, seq(limit, limit + 5, 123))).toBe(123);
    expect(randInt(10_000, seq(limit - 1))).toBe((limit - 1) % 10_000);
    for (let i = 0; i < 500; i++) {
      const n = randInt(7);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(7);
    }
  });

  it("4D is always four digits, 0000–9999", () => {
    expect(fourD(seq(7))).toBe("0007");
    expect(fourD(seq(9999))).toBe("9999");
    for (let i = 0; i < 500; i++) expect(fourD()).toMatch(/^\d{4}$/);
  });

  it("TOTO is 6 different numbers from 1 to 49, smallest first", () => {
    const seen = new Set<number>();
    for (let i = 0; i < 1000; i++) {
      const xs = toto();
      expect(xs).toHaveLength(6);
      expect(new Set(xs).size).toBe(6);
      expect(xs.every((n) => Number.isInteger(n) && n >= 1 && n <= 49)).toBe(true);
      expect([...xs].sort((a, b) => a - b)).toEqual(xs);
      xs.forEach((n) => seen.add(n));
    }
    expect(seen.size).toBe(49); // every number can come up
  });
});

describe("quote of the day", () => {
  it("is the same all day and goes through every quote before repeating", () => {
    expect(quoteOf("2026-12-17")).toBe(quoteOf("2026-12-17"));
    const round = new Set(Array.from({ length: QUOTES.length }, (_, i) => quoteOf(addDays("2026-12-17", i))));
    expect(round.size).toBe(QUOTES.length);
    expect(quoteOf("2026-12-18")).not.toBe(quoteOf("2026-12-17"));
  });

  it("has complete, bilingual entries without repeats", () => {
    const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
    expect(gcd(QUOTE_STRIDE, QUOTES.length)).toBe(1);
    expect(new Set(QUOTES.map((q) => q.en)).size).toBe(QUOTES.length);
    expect(new Set(QUOTES.map((q) => q.zh)).size).toBe(QUOTES.length);
    for (const q of QUOTES) {
      expect(q.zh).toMatch(/[一-鿿]/);
      expect(q.by.zh).toMatch(/[一-鿿]/);
      expect(q.en).toMatch(/^[\x20-\x7e’—]+$/);
      expect(q.by.en).toMatch(/^[\x20-\x7e’]+$/);
    }
  });
});

const TODAY = "2026-12-17";
const quest = (id: number, over: Partial<Quest>): Quest =>
  ({ id, type: "todo", title: `Q${id}`, emoji: "📌", active: 1, due_date: null, priority: null, sort: id, ...over }) as Quest;

function game(over: Partial<GameState>): GameState {
  return {
    today: TODAY,
    settings: { ...DEFAULT_SETTINGS, height_m: 1.7 },
    quests: [],
    log: [],
    promises: [],
    values: [],
    metrics: [{ key: "calories", target: 1800 }],
    ...over,
  } as unknown as GameState;
}

describe("urgent to-dos", () => {
  it("lists overdue, due today, Do now and promised to-dos that are still open", () => {
    const s = game({
      quests: [
        quest(1, { due_date: addDays(TODAY, -2), priority: "schedule" }), // overdue
        quest(2, { due_date: TODAY }), // due today
        quest(3, { priority: "do" }), // urgent by priority
        quest(4, { due_date: addDays(TODAY, 3) }), // later: not urgent
        quest(5, {}), // promised for today
        quest(6, { due_date: TODAY }), // done already
        quest(7, { due_date: TODAY, active: 0 }), // archived
        quest(8, { type: "daily", due_date: TODAY }), // not a to-do
      ],
      log: [{ quest_id: 6, date: TODAY }] as GameState["log"],
      promises: [{ date: TODAY, quest_id: 5, title: "Q5", emoji: null, made_at: 0 }],
    });
    const u = urgentTodos(s);
    expect(u.map((x) => x.quest.id).sort()).toEqual([1, 2, 3, 5]);
    expect(u.find((x) => x.quest.id === 1)!.late).toBe(2);
    expect(u.find((x) => x.quest.id === 2)!.late).toBe(0);
    expect(u.find((x) => x.quest.id === 3)!.late).toBeNull();
    expect(u.find((x) => x.quest.id === 5)!.promised).toBe(true);
    // Do now first (same order as the Camp to-do list)
    expect(u[0].quest.id).toBe(3);
  });

  it("is empty when nothing is pressing", () => {
    expect(urgentTodos(game({ quests: [quest(1, { due_date: addDays(TODAY, 1) })] }))).toEqual([]);
  });
});

describe("body stats", () => {
  it("matches the Body tiles: latest weight, BMI, calories for the day, 30-day EMA and its band", () => {
    const s = game({
      values: [
        { metric_key: "weight", date: addDays(TODAY, -1), value: 72.25 },
        { metric_key: "calories", date: addDays(TODAY, -1), value: 2000 },
        { metric_key: "calories", date: TODAY, value: 620 },
      ] as GameState["values"],
    });
    const b = bodyStats(s, TODAY);
    expect(b.weight).toEqual({ value: 72.25, date: addDays(TODAY, -1) });
    expect(b.bmi!.value).toBeCloseTo(72.25 / (1.7 * 1.7), 6);
    expect(b.bmi!.band.label).toBe("Overweight · moderate risk");
    expect(b.calories).toEqual({ value: 620, target: 1800 });
    // EMA: 2000, then 2000 + (620 − 2000) × 2/31
    expect(b.ema!.value).toBeCloseTo(2000 + (620 - 2000) * (2 / 31), 6);
    expect(b.ema!.band.name).toBe("Good");
  });

  it("is empty before anything is logged", () => {
    const b = bodyStats(game({}), TODAY);
    expect(b.weight).toBeNull();
    expect(b.bmi).toBeNull();
    expect(b.calories.value).toBeNull();
    expect(b.ema).toBeNull();
  });
});

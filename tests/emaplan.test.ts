import { describe, expect, it } from "vitest";
import {
  alphaOf,
  bandOf,
  bandRange,
  bandsOf,
  bandsProblem,
  cleanBands,
  DEFAULT_EMA_BANDS,
  maxTotalWithin,
  projectEma,
  whatIfToday,
} from "../shared/emaplan";
import { ema } from "../shared/health";
import { DEFAULT_SETTINGS } from "../shared/rules";
import { bodyTrends } from "../src/insights";

const B = DEFAULT_EMA_BANDS;
const name = (v: number) => bandOf(v, B).band.name;

describe("30EMA bands", () => {
  it("are Anson's guidelines by default", () => {
    expect(DEFAULT_SETTINGS.ema_bands).toEqual(B);
    expect(B.map((b) => b.name)).toEqual(["Good", "Moderate", "Unhealthy", "Very Unhealthy", "Hazardous", "Emergency"]);
    expect(bandsProblem(B)).toBeNull();
  });

  it("sort an EMA into the right band at every edge", () => {
    expect(name(0)).toBe("Good");
    expect(name(1999)).toBe("Good");
    expect(name(2000)).toBe("Moderate");
    expect(name(2300)).toBe("Moderate");
    expect(name(2301)).toBe("Unhealthy");
    expect(name(3000)).toBe("Unhealthy");
    expect(name(3001)).toBe("Very Unhealthy");
    expect(name(4000)).toBe("Very Unhealthy");
    expect(name(4001)).toBe("Hazardous");
    expect(name(5000)).toBe("Hazardous");
    expect(name(5001)).toBe("Emergency");
    expect(name(12000)).toBe("Emergency");
  });

  it("judge the whole-kcal number you see", () => {
    expect(name(1999.4)).toBe("Good"); // shows 1,999
    expect(name(1999.5)).toBe("Moderate"); // shows 2,000
    expect(name(2300.4)).toBe("Moderate");
    expect(name(2300.6)).toBe("Unhealthy");
  });

  it("describe their ranges", () => {
    expect(bandRange(B, 0)).toBe("below 2000");
    expect(bandRange(B, 1)).toBe("2000–2300");
    expect(bandRange(B, 5)).toBe("5001 and up");
  });

  it("reject lists that can't be used", () => {
    expect(bandsProblem([])).toMatch(/at least 2/);
    expect(bandsProblem(B.slice(0, 1))).toMatch(/at least 2/);
    expect(bandsProblem(Array.from({ length: 11 }, (_, i) => ({ ...B[0], from: i * 100 })))).toMatch(/At most 10/);
    expect(bandsProblem([{ ...B[0], from: 100 }, B[1]])).toMatch(/first band starts at 0/);
    expect(bandsProblem([B[0], { ...B[1], from: 0 }])).toMatch(/start higher/);
    expect(bandsProblem([B[0], { ...B[1], from: 1500.5 }])).toMatch(/whole kcal/);
    expect(bandsProblem([B[0], { ...B[1], name: "  " }])).toMatch(/name/);
    expect(bandsProblem([B[0], { ...B[1], color: "yellow" }])).toMatch(/Colours/);
    expect(bandsProblem("Good")).toBeTruthy();
    expect(bandsOf("junk")).toBe(B);
    expect(cleanBands([{ from: 0, name: " Fine ", emoji: " 😀 ", color: "#ABCDEF" }, B[1]])[0]).toEqual({ from: 0, name: "Fine", emoji: "😀", color: "#abcdef" });
  });

  it("work with custom bands (3 bands)", () => {
    const three = [
      { from: 0, name: "Lean", emoji: "🥗", color: "#3fae5a" },
      { from: 1800, name: "Okay", emoji: "🙂", color: "#f2c230" },
      { from: 2500, name: "Heavy", emoji: "🍔", color: "#e0453a" },
    ];
    expect(bandsProblem(three)).toBeNull();
    expect(bandOf(1799, three).band.name).toBe("Lean");
    expect(bandOf(2499, three).band.name).toBe("Okay");
    expect(bandOf(2500, three).upto).toBeNull();
  });
});

describe("what if I eat more today", () => {
  // 40 earlier days around 1,950 kcal, and 620 kcal logged so far today
  const prior = Array.from({ length: 40 }, (_, i) => 1800 + ((i * 37) % 300));
  const a = alphaOf(30);

  it("matches recomputing the EMA with today's new total", () => {
    const x = whatIfToday({ prior, current: 620, extra: 2000 });
    expect(x.total).toBe(2620);
    expect(x.after).toBeCloseTo(ema([...prior, 2620], 30).at(-1)!, 9);
    expect(x.now).toBeCloseTo(ema([...prior, 620], 30).at(-1)!, 9);
    // every extra kcal today moves the EMA by 2/31 kcal: +2,000 → about +129
    expect(x.after - x.now!).toBeCloseTo(2000 * a, 9);
    expect(Math.round(2000 * a)).toBe(129);
  });

  it("works before anything is logged today, and on the very first day", () => {
    const x = whatIfToday({ prior, current: null, extra: 500 });
    expect(x.now).toBeCloseTo(ema(prior, 30).at(-1)!, 9); // still yesterday's EMA
    expect(x.after).toBeCloseTo(ema([...prior, 500], 30).at(-1)!, 9);
    const first = whatIfToday({ prior: [], current: null, extra: 1200 });
    expect(first.now).toBeNull();
    expect(first.after).toBe(1200);
  });

  it("finds the most you can eat and stay in a band, to the kcal", () => {
    const prev = ema(prior, 30).at(-1)!;
    for (const upto of [1999, 2300, 3000]) {
      const t = maxTotalWithin(prev, upto)!;
      expect(Math.round(a * t + (1 - a) * prev)).toBeLessThanOrEqual(upto);
      expect(Math.round(a * (t + 1) + (1 - a) * prev)).toBeGreaterThan(upto);
    }
    expect(maxTotalWithin(null, 1999)).toBe(1999); // the first day is the EMA itself
    expect(maxTotalWithin(2500, 1999)).toBeNull(); // even 0 kcal can't get from 2,500 to Good in a day
  });

  it("projects the next days like logging them would", () => {
    const start = ema([...prior, 2620], 30).at(-1)!;
    const p = projectEma(start, 1800, 7);
    expect(p).toHaveLength(7);
    expect(p[6]).toBeCloseTo(ema([...prior, 2620, ...Array(7).fill(1800)], 30).at(-1)!, 9);
    // a steady intake pulls the EMA toward it
    expect(Math.abs(p[6] - 1800)).toBeLessThan(Math.abs(start - 1800));
    expect(projectEma(null, 1500, 2)).toEqual([1500, 1500]);
  });
});

describe("Body trends names the band", () => {
  const today = "2026-12-14";
  const day = (n: number) => new Date(Date.parse(today + "T00:00:00Z") - n * 86400000).toISOString().slice(0, 10);
  const calories = Array.from({ length: 30 }, (_, i) => ({ date: day(29 - i), value: 1960 }));

  it("with the gap to the next band and the budget", () => {
    const { lines } = bodyTrends({ calories, weights: [], budget: 1800, today });
    const l = lines.find((x) => x.text.startsWith("30-day EMA"))!;
    expect(l.text).toBe("30-day EMA 1,960 kcal: 🟢 Good, 40 kcal below 🟡 Moderate; 160 kcal over your 1,800 kcal budget.");
    expect(l.tone).toBe("good");
  });

  it("with your own bands", () => {
    const bands = [
      { from: 0, name: "Lean", emoji: "🥗", color: "#3fae5a" },
      { from: 1900, name: "Heavy", emoji: "🍔", color: "#e0453a" },
    ];
    const { lines } = bodyTrends({ calories, weights: [], budget: null, today, bands });
    const l = lines.find((x) => x.text.startsWith("30-day EMA"))!;
    expect(l.text).toBe("30-day EMA 1,960 kcal: 🍔 Heavy.");
    expect(l.tone).toBe("warn");
  });
});

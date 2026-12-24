// v3: homes, the trail, skies, festivals, the garden, life skills and postcards.
import { describe, expect, it } from "vitest";
import { addDays } from "../shared/dates";
import { FESTIVALS, festivalOn, festiveWeek } from "../shared/festive";
import { earnsPostcard, goodDays, gradeDay, GRADES, type DayFacts } from "../shared/garden";
import { EXTRAS, extrasFor, homeFor, HOMES, isExtra, isHome, newestHome } from "../shared/homes";
import { COSMETICS, festiveItems, isUnlocked, levelInfo, STAGES, TITLES } from "../shared/levels";
import { LIGHTS, nextPostcard, placeOf, PLACES } from "../shared/postcards";
import { areaOf, AREAS, skillInfo, skillStep } from "../shared/skills";
import { phaseAt, phaseFor, skyColors, type Phase } from "../shared/sky";
import { THEMES } from "../shared/themes";
import { levelItems, nextStops, TRAIL, TRAIL_END, xpAt } from "../shared/trail";
import { PET_AT } from "../src/components/PostcardArt";

describe("homes and Camp extras", () => {
  it("moves the newest home in by itself, and keeps an older one you picked", () => {
    expect(HOMES.map((h) => h.level)).toEqual([1, 7, 18, 30, 45]);
    expect([1, 6, 7, 17, 18, 29, 30, 44, 45, 99].map((l) => homeFor("", [], l))).toEqual([
      "tent", "tent", "attap", "attap", "kampung", "kampung", "shophouse", "shophouse", "supertree", "supertree",
    ]);
    expect(homeFor("tent", [], 50)).toBe("tent");
    expect(homeFor(undefined, [], 50)).toBe("supertree");
  });

  it("never shows a home you haven't reached, except one kept from an earlier season", () => {
    expect(homeFor("supertree", [], 10)).toBe("attap");
    expect(homeFor("castle", [], 10)).toBe("attap");
    expect(homeFor("supertree", ["supertree"], 1)).toBe("supertree");
    expect(newestHome(["shophouse"], 1).id).toBe("shophouse");
  });

  it("adds extras by level, and hides the ones you switched off", () => {
    expect(extrasFor([], [], 27)).toEqual([]);
    expect(extrasFor([], [], 42)).toEqual(["kite", "fireflies", "merlion"]);
    expect(extrasFor(["kite"], [], 42)).toEqual(["fireflies", "merlion"]);
    expect(extrasFor(undefined, ["aurora"], 1)).toEqual(["aurora"]);
    expect(EXTRAS.every((e) => isExtra(e.id) && !isHome(e.id))).toBe(true);
  });
});

describe("the trail", () => {
  it("brings something new at least every 3 levels, all the way to the end", () => {
    const levels = [1, ...TRAIL.map((s) => s.level).filter((l) => l <= TRAIL_END)];
    for (let i = 1; i < levels.length; i++) expect(levels[i] - levels[i - 1], `after level ${levels[i - 1]}`).toBeLessThanOrEqual(3);
    expect(levels.at(-1)).toBe(TRAIL_END);
  });

  it("lists every level reward the game has, once", () => {
    const all = TRAIL.flatMap((s) => s.rewards.map((r) => `${r.kind}:${r.id}`));
    expect(new Set(all).size).toBe(all.length);
    const want = STAGES.length - 1 + (HOMES.length - 1) + EXTRAS.length + TITLES.filter(([l]) => l > 1).length + COSMETICS.filter((c) => typeof c.unlock === "number" && c.unlock > 0).length;
    expect(all).toHaveLength(want);
    expect(new Set([...HOMES, ...EXTRAS, ...COSMETICS].map((x) => x.id)).size).toBe(HOMES.length + EXTRAS.length + COSMETICS.length);
  });

  it("counts XP the way levels do", () => {
    for (const l of [1, 2, 9, 30, 60]) {
      expect(levelInfo(xpAt(l)).level).toBe(l);
      if (l > 1) expect(levelInfo(xpAt(l) - 1).level).toBe(l - 1);
    }
  });

  it("finds the next stops and what you keep in New Game+", () => {
    expect(nextStops(1).map((s) => s.level)).toEqual([3, 5, 7]);
    expect(nextStops(200)).toEqual([]);
    expect(levelItems(7)).toEqual(["headband", "attap"]);
    expect(levelItems(60)).toEqual(expect.arrayContaining(["supertree", "aurora", "wings", "space"]));
  });
});

describe("Camp sky", () => {
  const at = (h: number, m = 0) => phaseAt(h * 60 + m);
  it("follows Singapore's day", () => {
    expect([at(0), at(6, 24), at(6, 25), at(7, 39), at(7, 40), at(12), at(18, 14), at(18, 15), at(19, 34), at(19, 35), at(23, 59)]).toEqual([
      "night", "night", "dawn", "dawn", "day", "day", "day", "dusk", "dusk", "night", "night",
    ]);
    // 10:50 pm UTC is 6:50 am in Singapore
    expect(phaseFor({ timezone: "Asia/Singapore" }, new Date("2026-12-24T22:50:00Z"), true)).toBe("dawn");
    expect(phaseFor({ timezone: "Asia/Singapore", sky: "mode" }, new Date("2026-12-24T22:50:00Z"), true)).toBe("night");
    expect(phaseFor({ timezone: "Asia/Singapore", sky: "mode" }, new Date("2026-12-24T22:50:00Z"), false)).toBe("day");
  });

  it("gives every look its own colours at every hour", () => {
    const hex = /^#[0-9a-f]{6}$/i;
    for (const phase of ["night", "dawn", "day", "dusk"] as Phase[]) {
      const seen = THEMES.map((th) => {
        const c = skyColors(th.id, phase);
        expect([...c.sky, c.ground, c.edge].every((x) => hex.test(x)), `${th.id} ${phase} ${JSON.stringify(c)}`).toBe(true);
        return c.sky.join();
      });
      expect(new Set(seen).size, phase).toBe(THEMES.length);
    }
  });
});

describe("festivals", () => {
  it("knows its seasons", () => {
    expect(festivalOn("2026-11-30")).toBeNull();
    expect(festivalOn("2026-12-01")?.id).toBe("xmas");
    expect(festivalOn("2026-12-31")?.id).toBe("xmas");
    expect(festivalOn("2027-01-01")).toBeNull();
    expect(festivalOn("2026-08-09")?.id).toBe("nday");
    expect(festivalOn("2026-08-17")).toBeNull();
    // Lunar New Year 2027 is 6 February
    expect(festivalOn("2027-01-26")).toBeNull();
    expect(festivalOn("2027-01-27")).toEqual({ id: "cny", from: "2027-01-27", to: "2027-02-20" });
    expect(festivalOn("2027-02-20")?.id).toBe("cny");
    expect(festivalOn("2027-02-21")).toBeNull();
  });

  it("counts a week inside the festival only", () => {
    expect(festiveWeek("2026-12-25")).toEqual({ id: "xmas", from: "2026-12-21", to: "2026-12-27" });
    expect(festiveWeek("2026-12-31")).toEqual({ id: "xmas", from: "2026-12-28", to: "2026-12-31" });
    expect(festiveWeek("2026-12-02")).toEqual({ id: "xmas", from: "2026-12-01", to: "2026-12-06" });
    expect(festiveWeek("2026-07-01")).toBeNull();
  });

  it("lends a hat and an outfit in season, and gives them back unless you kept them", () => {
    for (const f of FESTIVALS) {
      const items = festiveItems(f.id);
      expect(items.map((c) => c.slot).sort()).toEqual(["hat", "wear"]);
      for (const c of items) {
        expect(isUnlocked(c.id, [], 99, f.id)).toBe(true);
        expect(isUnlocked(c.id, [], 99)).toBe(false);
        expect(isUnlocked(c.id, [c.id], 1)).toBe(true);
      }
    }
  });
});

describe("year garden", () => {
  const day = (p: Partial<DayFacts>): DayFacts => ({ rest: false, any: 3, due: 4, done: 4, promised: 0, kept: 0, ...p });
  it("grades a day by what got done", () => {
    expect(gradeDay(day({ any: 0, done: 0 }))).toBe(0);
    expect(gradeDay(day({ any: 1, done: 1 }))).toBe(1);
    expect(gradeDay(day({ any: 2, done: 2 }))).toBe(2);
    expect(gradeDay(day({}))).toBe(3);
    expect(gradeDay(day({ promised: 2, kept: 1 }))).toBe(3);
    expect(gradeDay(day({ promised: 2, kept: 2 }))).toBe(4);
    expect(gradeDay(day({ rest: true, any: 0, done: 0 }))).toBe(5);
    expect(gradeDay(day({ due: 0, done: 0 }))).toBe(2);
    expect(gradeDay(day({ due: 0, done: 0, promised: 1, kept: 1 }))).toBe(3);
    expect(GRADES.map((g) => g.grade)).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it("sends a postcard for five good days, but not for a week of resting", () => {
    expect(goodDays([3, 2, 1, 0, 5, null, undefined])).toBe(3);
    expect(earnsPostcard([3, 3, 2, 2, 4, 0, 0])).toBe(true);
    expect(earnsPostcard([3, 3, 2, 2, 1, 1, 0])).toBe(false);
    expect(earnsPostcard([5, 5, 3, 2, 4, 0, 0])).toBe(true);
    expect(earnsPostcard([5, 5, 5, 5, 5, 3, 3])).toBe(false);
  });
});

describe("life skills", () => {
  it("levels up in steps of 40, 60, 80…", () => {
    expect(skillInfo(0)).toEqual({ level: 1, into: 0, needed: 40 });
    expect(skillInfo(39).level).toBe(1);
    expect(skillInfo(40)).toEqual({ level: 2, into: 0, needed: 60 });
    expect(skillInfo(100)).toEqual({ level: 3, into: 0, needed: 80 });
    expect(skillInfo(-5).level).toBe(1);
    expect(skillInfo(1e9)).toMatchObject({ level: 99, needed: skillStep(99) });
  });

  it("puts an unknown area under Life", () => {
    expect(areaOf("mind").id).toBe("mind");
    for (const x of ["health", "", null, undefined]) expect(areaOf(x).id).toBe("life");
    expect(new Set(AREAS.map((a) => a.id)).size).toBe(AREAS.length);
  });
});

describe("postcards", () => {
  it("sends all 54 different cards before any comes twice", () => {
    const have: { place: string; light: string }[] = [];
    for (let i = 0; i < PLACES.length * LIGHTS.length; i++) have.push(nextPostcard(have, (i * 0.37) % 1));
    expect(new Set(have.map((c) => `${c.place}-${c.light}`)).size).toBe(PLACES.length * LIGHTS.length);
    expect(have.slice(0, PLACES.length).every((c) => c.light === "day")).toBe(true);
    expect(nextPostcard(have, 0.999)).toMatchObject({ light: "day" });
    expect(nextPostcard([], 1).place).toBe(PLACES.at(-1)!.id);
  });

  it("has a spot for the pet at every place", () => {
    expect(Object.keys(PET_AT).sort()).toEqual(PLACES.map((p) => p.id).sort());
    expect(placeOf("ubin")?.name).toBe("Pulau Ubin");
    expect(addDays("2026-12-21", 6)).toBe("2026-12-27");
  });
});

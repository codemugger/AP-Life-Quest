// Every text the app translates has a Chinese entry, entries keep their {slots}, and no entry is stale.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { fill, joinList, registerDict, setLang, t, tp } from "../shared/i18n";
import * as zh from "../src/i18n/zh";

const ROOT = join(__dirname, "..");
const GROUPS = ["app", "body", "camp", "core", "guide", "notes", "pet", "shared", "shop"];

function files(dir: string, out: string[] = []): string[] {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) {
      if (f !== "i18n" && f !== "fonts" && f !== "node_modules") files(p, out);
    } else if (/\.(ts|tsx)$/.test(f) && !f.endsWith(".d.ts")) out.push(p);
  }
  return out;
}

/** Reads a JS string literal starting at s[i] (a quote); returns its value and the index after it. */
function readString(s: string, i: number): [string, number] {
  const q = s[i];
  let v = "";
  for (let j = i + 1; j < s.length; j++) {
    const c = s[j];
    if (c === "\\") {
      const n = s[++j];
      v += n === "n" ? "\n" : n === "t" ? "\t" : n === "u" ? String.fromCharCode(parseInt(s.slice(j + 1, j + 5), 16)) : n;
      if (n === "u") j += 4;
      continue;
    }
    if (c === q) return [v, j + 1];
    v += c;
  }
  throw new Error("unterminated string");
}

/** The source text of the argument starting at i, up to the top-level "," or ")". */
function argEnd(s: string, i: number): number {
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    const c = s[j];
    if (c === '"' || c === "'") {
      j = readString(s, j)[1] - 1;
      continue;
    }
    if (c === "`") {
      j = s.indexOf("`", j + 1);
      continue;
    }
    if ("([{".includes(c)) depth++;
    else if (")]}".includes(c)) {
      if (depth === 0) return j;
      depth--;
    } else if (c === "," && depth === 0) return j;
  }
  return s.length;
}

/** String literals in an argument (a plain literal, or both sides of a ternary). */
function literals(arg: string): string[] {
  const out: string[] = [];
  for (let j = 0; j < arg.length; j++) {
    if (arg[j] === '"' || arg[j] === "'") {
      const [v, k] = readString(arg, j);
      out.push(v);
      j = k - 1;
    }
  }
  return out;
}

/** Blanks out // and /* comments (keeping line breaks), skipping over strings and template literals. */
function stripComments(s: string): string {
  let out = "";
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '"' || c === "'" || c === "`") {
      let j = i + 1;
      while (j < s.length && s[j] !== c && !(c !== "`" && s[j] === "\n")) j += s[j] === "\\" ? 2 : 1;
      out += s.slice(i, j + 1);
      i = j;
    } else if (c === "/" && s[i + 1] === "/") {
      const j = s.indexOf("\n", i);
      i = (j < 0 ? s.length : j) - 1;
    } else if (c === "/" && s[i + 1] === "*") {
      const j = s.indexOf("*/", i + 2);
      const end = j < 0 ? s.length : j + 2;
      out += s.slice(i, end).replace(/[^\n]/g, " ");
      i = end - 1;
    } else out += c;
  }
  return out;
}

const used = new Map<string, string>(); // key → first file using it
const problems: string[] = [];
for (const f of [...files(join(ROOT, "src")), ...files(join(ROOT, "shared"))]) {
  const rel = relative(ROOT, f).replace(/\\/g, "/");
  if (rel === "shared/i18n.ts" || rel === "src/i18n.tsx") continue; // the engine itself (its comments show examples)
  // comments may show examples: blank them out (but not a "/*" or "//" inside a string, like "image/*")
  const src = stripComments(readFileSync(f, "utf8"));
  const re = /(?<![\w.$])(tp|tx|t|N)\(\s*/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    let i = m.index + m[0].length;
    const args: string[] = [];
    for (let a = 0; a < (m[1] === "tp" ? 3 : 1); a++) {
      const end = argEnd(src, i);
      args.push(src.slice(i, end));
      if (src[end] !== ",") break;
      i = end + 1;
      while (/\s/.test(src[i])) i++;
    }
    const keyArgs = m[1] === "tp" ? args.slice(1) : args.slice(0, 1);
    for (const a of keyArgs) {
      if (/^\s*`/.test(a)) problems.push(`${rel}: ${m[1]}() with a template literal: ${a.slice(0, 60)}`);
      for (const k of literals(a)) if (!used.has(k)) used.set(k, rel);
    }
    if (m[1] === "tp" && keyArgs.length < 2) problems.push(`${rel}: tp() needs two literal texts`);
  }
}

const slots = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((x) => x[1]).sort().join(",");

describe("Chinese dictionary", () => {
  it("has no template-literal keys", () => {
    expect(problems).toEqual([]);
  });

  it("covers every text the app translates", () => {
    const missing = [...used].filter(([k]) => k.trim() && zh.ui[k] === undefined).map(([k, f]) => `${f}: ${k}`);
    expect(missing).toEqual([]);
  });

  it("keeps the same {slots} as the English", () => {
    const bad = Object.entries({ ...zh.ui, ...zh.server, ...zh.starter })
      .filter(([en, cn]) => slots(en) !== slots(cn))
      .map(([en, cn]) => `${en} → ${cn}`);
    expect(bad).toEqual([]);
  });

  it("has no stale screen entries", () => {
    const stale = Object.keys(zh.ui).filter((k) => !used.has(k));
    expect(stale).toEqual([]);
  });

  it("gives one translation per English text across groups", async () => {
    const seen = new Map<string, [string, string]>();
    const clash: string[] = [];
    for (const g of GROUPS) {
      const d = (await import(`../src/i18n/zh/${g}.ts`)).default as Record<string, string>;
      for (const [k, v] of Object.entries(d)) {
        const prev = seen.get(k);
        if (prev && prev[1] !== v) clash.push(`${k}: ${prev[0]} "${prev[1]}" vs ${g} "${v}"`);
        else seen.set(k, [g, v]);
      }
    }
    expect(clash).toEqual([]);
  });

  it("has no empty or untranslated-looking entries", () => {
    const bad = Object.entries({ ...zh.ui, ...zh.server, ...zh.starter }).filter(([, v]) => !v.trim());
    expect(bad).toEqual([]);
  });
});

describe("t()", () => {
  afterEach(() => setLang("en"));

  it("returns English, fills slots and falls back", () => {
    expect(t("{n} and up", { n: "5,001" })).toBe("5,001 and up");
    registerDict("zh", { "{n} and up": "{n} 及以上" });
    setLang("zh");
    expect(t("{n} and up", { n: "5,001" })).toBe("5,001 及以上");
    expect(t("not in the dictionary")).toBe("not in the dictionary");
    expect(fill("{a}{b}", { a: 1 })).toBe("1{b}");
  });

  it("picks one or many", () => {
    expect(tp(1, "{n} day", "{n} days")).toBe("1 day");
    expect(tp(3, "{n} day", "{n} days")).toBe("3 days");
  });

  it("joins lists in each language", () => {
    expect(joinList(["a", "b", "c"])).toBe("a, b and c");
    setLang("zh");
    expect(joinList(["甲", "乙", "丙"])).toBe("甲、乙和丙");
  });
});

describe("server sentences and starter content in Chinese", async () => {
  const { loadLang, trServer, st, localizeState } = await import("../src/i18n");
  afterEach(() => setLang("en"));

  it("translates history lines, names inside them, and leaves the pet's name alone", async () => {
    await loadLang("zh");
    expect(trServer("Missed dailies: Morning weigh-in, Log today's calories")).toBe("错过每日任务：早上称体重、记录今天的卡路里");
    expect(trServer("Still overdue: Pay my bills (2d late)")).toBe("仍然逾期：Pay my bills（逾期2天）");
    expect(trServer("Mochi fainted! Lost 12 AP and the streak")).toBe("Mochi晕倒了！失去 12 AP 和连续天数");
    expect(trServer("Season 2")).toBe("第2赛季");
    expect(trServer("At most 10 bands")).toBe("最多10个等级");
    expect(trServer("🏆 nothing we know")).toBe("🏆 nothing we know");
    expect(trServer("Something new from the server")).toBe("Something new from the server");
    expect(st("Morning weigh-in")).toBe("早上称体重");
    expect(st("My own quest")).toBe("My own quest");
  });

  it("translates starter content in the state but keeps what code compares", async () => {
    await loadLang("zh");
    const s = {
      player: { title: "Novice" },
      season: { name: "Season 1" },
      seasons: [],
      quests: [{ title: "Morning weigh-in", notes: null }],
      metrics: [{ name: "Weight", unit: "kg" }],
      shop: [{ name: "Massage Ticket", category: "Wellness", notes: null, unit: "hour" }],
      vouchers: [],
      achievements: [],
      goals: [],
      purchases: [],
      promises: [],
      ledger: [{ description: "Missed dailies: Morning weigh-in" }],
    } as never;
    const v = localizeState(s) as unknown as Record<string, any>;
    expect(v.quests[0].title).toBe("早上称体重");
    expect(v.shop[0].name).toBe("按摩券");
    expect(v.shop[0].category).toBe("Wellness");
    expect(v.shop[0].unit).toBe("hour");
    expect(v.season.name).toBe("第1赛季");
    expect(v.ledger[0].description).toBe("错过每日任务：早上称体重");
    setLang("en");
    expect(localizeState(s)).toBe(s);
  });
});

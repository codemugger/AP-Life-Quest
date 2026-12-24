// XP curve, titles and pet evolution — shared by the Worker and the UI.
// Names are marked with N() and shown with t(name) (the Worker keeps them in English).
import type { FestivalId } from "./festive";
import { N, t } from "./i18n";

/** XP needed to go from `level` to `level + 1`. Lv1→2 = 100, then +50 per level. */
export const xpToNext = (level: number) => 100 + (level - 1) * 50;

export function levelInfo(totalXp: number) {
  let level = 1;
  let into = Math.max(0, Math.floor(totalXp));
  while (into >= xpToNext(level) && level < 999) {
    into -= xpToNext(level);
    level++;
  }
  return { level, into, needed: xpToNext(level) };
}

export const TITLES: [number, string][] = [
  [1, N("Sprout")],
  [3, N("Wanderer")],
  [5, N("Apprentice")],
  [8, N("Adventurer")],
  [12, N("Knight")],
  [16, N("Ranger")],
  [20, N("Champion")],
  [25, N("Hero")],
  [30, N("Guardian")],
  [40, N("Legend")],
  [50, N("Mythic")],
  [75, N("Ascended")],
  [100, N("Eternal")],
];

export function titleFor(level: number) {
  let title = TITLES[0][1];
  for (const [lv, name] of TITLES) if (level >= lv) title = name;
  return title;
}

/** Pet evolution stage: 0 egg, 1 baby, 2 kid, 3 adult, 4 legend. */
export const STAGES = [
  { level: 1, name: N("Egg") },
  { level: 3, name: N("Baby") },
  { level: 10, name: N("Kid") },
  { level: 20, name: N("Adult") },
  { level: 35, name: N("Legend") },
];

export function petStage(level: number) {
  let s = 0;
  STAGES.forEach((st, i) => {
    if (level >= st.level) s = i;
  });
  return s;
}

// ---------------------------------------------------------------------------
// Cosmetics: hats, face accessories, outfits and camp scenes.
// unlock: 0 = free, a number = reached at that level, "chest" = only from loot chests, or a festival:
// only in season, and yours for good after a busy week (shared/festive.ts).
// (Chests can also drop level-locked ones early, but never festive ones.)
// ---------------------------------------------------------------------------
export type Slot = "hat" | "face" | "wear" | "scene";
export interface Cosmetic {
  id: string;
  slot: Slot;
  name: string;
  unlock: number | "chest" | FestivalId;
}

export const COSMETICS: Cosmetic[] = [
  { id: "beanie", slot: "hat", name: N("Cozy Beanie"), unlock: 0 },
  { id: "headband", slot: "hat", name: N("Sport Headband"), unlock: 5 },
  { id: "party", slot: "hat", name: N("Party Hat"), unlock: 10 },
  { id: "flower", slot: "hat", name: N("Flower Clip"), unlock: 15 },
  { id: "wizard", slot: "hat", name: N("Wizard Hat"), unlock: 25 },
  { id: "crown", slot: "hat", name: N("Royal Crown"), unlock: 40 },
  { id: "bow", slot: "hat", name: N("Big Bow"), unlock: "chest" },
  { id: "cap", slot: "hat", name: N("Coach Cap"), unlock: "chest" },
  { id: "santa", slot: "hat", name: N("Santa Hat"), unlock: "xmas" },
  { id: "lion", slot: "hat", name: N("Lion Dance Hat"), unlock: "cny" },
  { id: "ndcap", slot: "hat", name: N("Red & White Cap"), unlock: "nday" },
  { id: "glasses", slot: "face", name: N("Round Glasses"), unlock: 0 },
  { id: "sunnies", slot: "face", name: N("Cool Shades"), unlock: "chest" },
  { id: "scarf", slot: "wear", name: N("Red Scarf"), unlock: 14 },
  { id: "cape", slot: "wear", name: N("Hero's Cape"), unlock: 22 },
  { id: "backpack", slot: "wear", name: N("Tiny Backpack"), unlock: 38 },
  { id: "starcape", slot: "wear", name: N("Starry Cape"), unlock: 48 },
  { id: "wings", slot: "wear", name: N("Little Wings"), unlock: 55 },
  { id: "xmasscarf", slot: "wear", name: N("Candy Cane Scarf"), unlock: "xmas" },
  { id: "tang", slot: "wear", name: N("New Year Jacket"), unlock: "cny" },
  { id: "ndtee", slot: "wear", name: N("National Day Tee"), unlock: "nday" },
  { id: "meadow", slot: "scene", name: N("Meadow Camp"), unlock: 0 },
  { id: "beach", slot: "scene", name: N("Sunny Beach"), unlock: 0 },
  { id: "city", slot: "scene", name: N("City Lights"), unlock: 8 },
  { id: "sakura", slot: "scene", name: N("Sakura Park"), unlock: 12 },
  { id: "space", slot: "scene", name: N("Moon Base"), unlock: 20 },
];

/** Kept for older code paths: the hat slot only. */
export const HATS = COSMETICS.filter((c) => c.slot === "hat");

/** Cosmetics that become available exactly at a level (for the level-up announcement). */
export const LEVEL_HATS: Record<number, string> = Object.fromEntries(
  COSMETICS.filter((c) => typeof c.unlock === "number" && c.unlock > 0).map((c) => [c.unlock as number, c.id]),
);

/** `festival`: the one that's on today (festivalOn), so its items can be worn while it lasts. */
export function isUnlocked(id: string, owned: string[], level: number, festival: FestivalId | null = null) {
  const c = COSMETICS.find((x) => x.id === id);
  if (!c) return false;
  return c.unlock === 0 || owned.includes(id) || (typeof c.unlock === "number" ? level >= c.unlock : c.unlock === festival);
}

/** The hat and outfit of a festival. */
export const festiveItems = (id: FestivalId) => COSMETICS.filter((c) => c.unlock === id);
export const isFestive = (c: Cosmetic): c is Cosmetic & { unlock: FestivalId } => typeof c.unlock === "string" && c.unlock !== "chest";

/** Pets: each evolves through 5 forms (egg + 4, see STAGES), Pokémon-style, and has a natural colour. */
export const SPECIES = [
  { id: "cat", name: N("Neko"), color: "ash", forms: [N("Neko egg"), N("Mewbit"), N("Neko"), N("Tora"), N("Nekomata")] },
  { id: "shiba", name: N("Shiba"), color: "shiba", forms: [N("Shiba egg"), N("Pupshi"), N("Shibako"), N("Shiba"), N("Okami")] },
  { id: "bear", name: N("Kuma"), color: "cocoa", forms: [N("Kuma egg"), N("Kumabun"), N("Kumako"), N("Kuma"), N("Kumaou")] },
  { id: "penguin", name: N("Pengu"), color: "navy", forms: [N("Pengu egg"), N("Pipchick"), N("Pengu"), N("Penguard"), N("Emperion")] },
  { id: "redpanda", name: N("Red panda"), color: "rust", forms: [N("Panda egg"), N("Pandling"), N("Ressa"), N("Akapan"), N("Homura")] },
  { id: "blob", name: N("Mochi blob"), color: "cloud", forms: [N("Mochi egg"), N("Mochidrop"), N("Mochi"), N("Daifuku"), N("Kagami")] },
  { id: "bunny", name: N("Usagi"), color: "cloud", forms: [N("Usagi egg"), N("Bunbun"), N("Usagi"), N("Usamaru"), N("Lunasagi")] },
  { id: "dino", name: N("Dino"), color: "mint", forms: [N("Dino egg"), N("Dinobit"), N("Rexi"), N("Rexaur"), N("Dracorex")] },
] as const;

/** The name of a species' form at an evolution stage in the app's language, e.g. "Tora" / "虎斑". */
export function formName(species: string, stage: number) {
  const sp = SPECIES.find((s) => s.id === species) ?? SPECIES[0];
  return t(sp.forms[Math.max(0, Math.min(4, stage))]);
}

/** The stage a pet evolves into on reaching `level` (null if it doesn't evolve then). */
export function evolvesAt(level: number) {
  const i = STAGES.findIndex((st) => st.level === level);
  return i > 0 ? i : null;
}

export const EYES = [
  { id: "dot", name: N("Classic") },
  { id: "big", name: N("Big & shiny") },
  { id: "sparkle", name: N("Sparkly") },
] as const;

export const RARITIES = ["common", "rare", "epic", "legendary"] as const;
export type Rarity = (typeof RARITIES)[number];

/** Rarity names to show: t(RARITY_NAMES[rarity]). */
export const RARITY_NAMES: Record<Rarity, string> = { common: N("Common"), rare: N("Rare"), epic: N("Epic"), legendary: N("Legendary") };

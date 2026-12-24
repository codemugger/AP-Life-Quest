// The trail: every reward that levels bring, in one list. It's built from the lists the game itself
// uses (titles, pet forms, looks, homes, Camp extras), so it can't disagree with them.
import { EXTRAS, HOMES } from "./homes";
import { N } from "./i18n";
import { COSMETICS, STAGES, TITLES, xpToNext } from "./levels";

export type RewardKind = "evolve" | "home" | "wear" | "scene" | "extra" | "title";
export interface Reward {
  kind: RewardKind;
  id: string;
  name: string;
}
export interface Stop {
  level: number;
  rewards: Reward[];
}

const EVOLVE = ["", N("Your egg hatches"), N("Your pet evolves"), N("Your pet evolves"), N("Your pet's final form")];

function build(): Stop[] {
  const by = new Map<number, Reward[]>();
  const add = (level: number, r: Reward) => (by.has(level) ? by.get(level)!.push(r) : by.set(level, [r]));
  STAGES.forEach((s, i) => i && add(s.level, { kind: "evolve", id: String(i), name: EVOLVE[i] }));
  for (const h of HOMES) if (h.level > 1) add(h.level, { kind: "home", id: h.id, name: h.name });
  for (const c of COSMETICS)
    if (typeof c.unlock === "number" && c.unlock > 0) add(c.unlock, { kind: c.slot === "scene" ? "scene" : "wear", id: c.id, name: c.name });
  for (const e of EXTRAS) add(e.level, { kind: "extra", id: e.id, name: e.name });
  for (const [level, name] of TITLES) if (level > 1) add(level, { kind: "title", id: name, name });
  return [...by].map(([level, rewards]) => ({ level, rewards })).sort((a, b) => a.level - b.level);
}

/** Every level that brings something new, in order. */
export const TRAIL: Stop[] = build();
/** The map is drawn up to here (two more titles wait further on). */
export const TRAIL_END = 60;

/** Total XP a level starts at. */
export function xpAt(level: number) {
  let xp = 0;
  for (let l = 1; l < level; l++) xp += xpToNext(l);
  return xp;
}

/** Everything to wear, live in or see at Camp that a level has brought so far. */
export const levelItems = (level: number) =>
  TRAIL.filter((s) => s.level <= level).flatMap((s) => s.rewards.filter((r) => r.kind !== "evolve" && r.kind !== "title").map((r) => r.id));

/** The next few stops after a level. */
export const nextStops = (level: number, n = 3) => TRAIL.filter((s) => s.level > level).slice(0, n);

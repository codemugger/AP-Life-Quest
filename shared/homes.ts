// The home beside your pet, and the extras that join the Camp as you level up. Both follow your level.
// (Drawings: src/components/HomeArt.tsx and CampExtras.tsx.) Names are marked with N(), shown with t().
import { N } from "./i18n";

export interface Unlock {
  id: string;
  level: number;
  name: string;
}

/** Each one stands exactly where the tent stood. */
export const HOMES: Unlock[] = [
  { id: "tent", level: 1, name: N("Tent") },
  { id: "attap", level: 7, name: N("Attap hut") },
  { id: "kampung", level: 18, name: N("Kampung house") },
  { id: "shophouse", level: 30, name: N("Peranakan shophouse") },
  { id: "supertree", level: 45, name: N("Supertree house") },
];

/** Things that appear in the Camp scene once you reach their level (each can be switched off). */
export const EXTRAS: Unlock[] = [
  { id: "kite", level: 28, name: N("Kite over Camp") },
  { id: "fireflies", level: 33, name: N("Fireflies at night") },
  { id: "merlion", level: 42, name: N("Merlion across the bay") },
  { id: "signpost", level: 50, name: N("Golden signpost") },
  { id: "balloon", level: 52, name: N("Hot-air balloon") },
  { id: "bumboat", level: 58, name: N("Bumboat on the bay") },
  { id: "aurora", level: 60, name: N("Aurora sky") },
];

export const isHome = (id: unknown) => HOMES.some((h) => h.id === id);
export const isExtra = (id: unknown) => EXTRAS.some((e) => e.id === id);

/** Reached at your level, or kept from an earlier season (New Game+ writes those into `owned`). */
export const reached = (u: Unlock, owned: string[], level: number) => level >= u.level || owned.includes(u.id);

export const newestHome = (owned: string[], level: number) => HOMES.filter((h) => reached(h, owned, level)).at(-1) ?? HOMES[0];

/** The home to draw: the one you picked ("" = always the newest), if you have it. */
export function homeFor(choice: string | undefined, owned: string[], level: number): string {
  const h = HOMES.find((x) => x.id === choice);
  return h && reached(h, owned, level) ? h.id : newestHome(owned, level).id;
}

/** The extras to draw: every one you've reached, minus those you switched off. */
export const extrasFor = (off: string[] | undefined, owned: string[], level: number) =>
  EXTRAS.filter((e) => reached(e, owned, level) && !off?.includes(e.id)).map((e) => e.id);

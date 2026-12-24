// Festivals whose hats and outfits only appear in season. Finish enough quests in one week of the
// festival and they're yours for good; otherwise they go back in the box until next year.
import { addDays, weekStart } from "./dates";
import { N } from "./i18n";
import { CNY_DATES } from "./themes";

export type FestivalId = "xmas" | "cny" | "nday";

export const FESTIVALS: { id: FestivalId; name: string; emoji: string; when: string }[] = [
  { id: "xmas", name: N("Christmas"), emoji: "🎄", when: N("in December") },
  { id: "cny", name: N("Lunar New Year"), emoji: "🧧", when: N("around Lunar New Year") },
  { id: "nday", name: N("National Day"), emoji: "🎆", when: N("1–16 August") },
];

/** Quests in one week (Monday to Sunday) that keep the festival's items. */
export const KEEP_QUESTS = 20;

/** First and last day of the festival a date falls in, or null. */
export function festivalOn(date: string): { id: FestivalId; from: string; to: string } | null {
  const y = date.slice(0, 4);
  const md = date.slice(5);
  if (md >= "12-01") return { id: "xmas", from: `${y}-12-01`, to: `${y}-12-31` };
  if (md >= "08-01" && md <= "08-16") return { id: "nday", from: `${y}-08-01`, to: `${y}-08-16` };
  // the same window as the Lunar New Year look: 10 days before until Chap Goh Mei
  const cny = CNY_DATES.find((d) => date >= addDays(d, -10) && date <= addDays(d, 14));
  return cny ? { id: "cny", from: addDays(cny, -10), to: addDays(cny, 14) } : null;
}

/** The days whose quests count towards keeping this week's festival items. */
export function festiveWeek(date: string): { id: FestivalId; from: string; to: string } | null {
  const f = festivalOn(date);
  if (!f) return null;
  const ws = weekStart(date);
  const end = addDays(ws, 6);
  return { id: f.id, from: ws > f.from ? ws : f.from, to: end < f.to ? end : f.to };
}

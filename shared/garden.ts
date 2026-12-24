// The year garden: one tile for every day played. It only looks at what got done, never at calories
// or weight. Worked out once when a day closes; earlier days come from the history.
import { N } from "./i18n";

/** 0 bare soil · 1 sprout · 2 leaves · 3 flower · 4 golden flower · 5 pond (rest day) */
export type Grade = 0 | 1 | 2 | 3 | 4 | 5;

export const GRADES: { grade: Grade; name: string }[] = [
  { grade: 0, name: N("Nothing done") },
  { grade: 1, name: N("A start") },
  { grade: 2, name: N("Half or more") },
  { grade: 3, name: N("Every daily") },
  { grade: 4, name: N("Every daily and promise") },
  { grade: 5, name: N("Rest day") },
];

export interface DayFacts {
  rest: boolean;
  /** quests finished that day, of any kind (bad habits don't count) */
  any: number;
  /** dailies due, and how many of them were done */
  due: number;
  done: number;
  promised: number;
  kept: number;
}

export function gradeDay(f: DayFacts): Grade {
  if (f.rest) return 5;
  if (f.any <= 0) return 0;
  const allKept = f.promised > 0 && f.kept >= f.promised;
  // a day with no dailies due: what you did counts, and keeping every promise makes it bloom
  if (f.due <= 0) return allKept ? 3 : 2;
  if (f.done >= f.due) return allKept ? 4 : 3;
  return f.done * 2 >= f.due ? 2 : 1;
}

/** Good days a week needs for a postcard. Rest days count, but at least `MIN_ACTIVE` must be real ones. */
export const POSTCARD_DAYS = 5;
const MIN_ACTIVE = 3;

/** Days in a week that count as good: half or more of the dailies, or a rest day. */
export const goodDays = (grades: (number | null | undefined)[]) => grades.filter((g) => g !== null && g !== undefined && g >= 2).length;

export const earnsPostcard = (grades: (number | null | undefined)[]) =>
  goodDays(grades) >= POSTCARD_DAYS && grades.filter((g) => g !== null && g !== undefined && g >= 2 && g <= 4).length >= MIN_ACTIVE;

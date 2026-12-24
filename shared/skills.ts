// Life skills: every area of life has its own level, from the XP its quests have paid since the very
// first day (New Game+ doesn't touch them).
import { N } from "./i18n";

/** A quest's life area: `label` in the quest editor, `skill` as the name of its level. */
export const AREAS: { id: string; label: string; emoji: string; skill: string; color: string }[] = [
  { id: "body", label: N("💪 Body & health"), emoji: "💪", skill: N("Body"), color: "#ff8fc1" },
  { id: "mind", label: N("📚 Mind & learning"), emoji: "📚", skill: N("Mind"), color: "#7c5cff" },
  { id: "career", label: N("💼 Career & coaching"), emoji: "💼", skill: N("Career"), color: "#2aa88e" },
  { id: "family", label: N("👪 Family"), emoji: "👪", skill: N("Family"), color: "#ffb703" },
  { id: "social", label: N("🫶 Friends & social"), emoji: "🫶", skill: N("Friends"), color: "#ff6b9a" },
  { id: "money", label: N("💰 Money"), emoji: "💰", skill: N("Money"), color: "#d9a400" },
  { id: "home", label: N("🏠 Home"), emoji: "🏠", skill: N("Home"), color: "#5ab8ff" },
  { id: "fun", label: N("🎮 Fun"), emoji: "🎮", skill: N("Fun"), color: "#ff8a3d" },
  { id: "life", label: N("🌱 Life"), emoji: "🌱", skill: N("Life"), color: "#4fae5a" },
];

/** The skill a quest trains (an area the app doesn't know counts as Life). */
export const areaOf = (id: string | null | undefined) => AREAS.find((a) => a.id === id) ?? AREAS[AREAS.length - 1];

/** XP from one skill level to the next: 40, then 20 more each time. */
export const skillStep = (level: number) => 40 + (level - 1) * 20;

export function skillInfo(xp: number) {
  let level = 1;
  let into = Math.max(0, Math.floor(xp));
  while (into >= skillStep(level) && level < 99) {
    into -= skillStep(level);
    level++;
  }
  return { level, into, needed: skillStep(level) };
}

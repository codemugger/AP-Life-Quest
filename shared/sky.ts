// The Camp sky follows the real clock where you live: night, dawn, day, dusk. Each look mixes its own
// colours into the sunrise and sunset, so every season has its own version.
import type { ThemeId } from "./themes";
import { mixHex, minutesIn, skyTokens } from "./themes";

export type Phase = "night" | "dawn" | "day" | "dusk";

/** Minutes past midnight each phase starts (Singapore's sun rises and sets close to 7 all year). */
const STARTS: [number, Phase][] = [
  [0, "night"],
  [6 * 60 + 25, "dawn"],
  [7 * 60 + 40, "day"],
  [18 * 60 + 15, "dusk"],
  [19 * 60 + 35, "night"],
];

export function phaseAt(minutes: number): Phase {
  let p: Phase = "night";
  for (const [from, name] of STARTS) if (minutes >= from) p = name;
  return p;
}

export const SKY_CHOICES = ["clock", "mode"] as const;

/** The phase to draw: the real clock, or (sky: "mode") day and night to match light and dark mode. */
export const phaseFor = (s: { sky?: string; timezone: string }, now: Date, dark: boolean): Phase =>
  s.sky === "mode" ? (dark ? "night" : "day") : phaseAt(minutesIn(now, s.timezone));

export interface SkyColors {
  /** four bands, top to bottom */
  sky: [string, string, string, string];
  ground: string;
  edge: string;
  /** a wash over the whole scene, so houses and trees catch the light too */
  wash: string | null;
  washOpacity: number;
}

/** The sky and grass for a look at a phase of the day. */
export function skyColors(look: ThemeId, phase: Phase): SkyColors {
  const c = skyTokens(look);
  const bands = (top: string, mid: string, bottom: string): SkyColors["sky"] => [top, mixHex(top, mid, 0.6), mixHex(mid, bottom, 0.45), bottom];
  switch (phase) {
    case "night":
      return { sky: bands(c.nightTop, mixHex(c.nightTop, c.nightBottom, 0.5), c.nightBottom), ground: c.nightGround, edge: c.nightGroundD, wash: null, washOpacity: 0 };
    case "dawn":
      return {
        sky: bands(mixHex(c.top, "#b79be0", 0.5), mixHex(c.bottom, "#ffb3b0", 0.6), mixHex(c.bottom, "#ffd98f", 0.7)),
        ground: mixHex(c.ground, "#e8b8a0", 0.18),
        edge: mixHex(c.groundD, "#c98f9a", 0.2),
        wash: "#ffb08a",
        washOpacity: 0.1,
      };
    case "dusk":
      return {
        sky: bands(mixHex(c.nightTop, "#7a4fa8", 0.6), mixHex(c.accent, "#e0607f", 0.6), mixHex(c.bottom, "#ffa64d", 0.75)),
        ground: mixHex(c.ground, c.nightGround, 0.45),
        edge: mixHex(c.groundD, c.nightGroundD, 0.5),
        wash: "#5a2a5e",
        washOpacity: 0.16,
      };
    default:
      return { sky: bands(c.top, mixHex(c.top, c.bottom, 0.5), c.bottom), ground: c.ground, edge: c.groundD, wash: null, washOpacity: 0 };
  }
}

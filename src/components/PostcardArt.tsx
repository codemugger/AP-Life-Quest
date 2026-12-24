// The pictures on the postcards (shared/postcards.ts): 18 places in Singapore, 96 × 60 units, each by
// day, at sunset and at night. The pet is placed on top (Postcards.tsx) at the spot in PET_AT.
import type { ReactElement } from "react";
import { mixHex } from "../../shared/themes";
import type { Light } from "../../shared/postcards";
import { dusky, INK as K, LAMP, rects, type Px } from "./px";

/** Colours as they look in this light, and whether the lamps are on. */
interface L {
  light: Light;
  lit: boolean;
  c: (hex: string) => string;
  /** blocks in this light (lamp-lit windows stay bright) */
  r: (list: Px[], className?: string) => ReactElement[];
}

const SKIES: Record<Light, [string, string, string]> = {
  day: ["#8fd3ff", "#bfe4ff", "#ffe8f3"],
  sunset: ["#7a5ab0", "#ec7d92", "#ffb870"],
  night: ["#1a1745", "#2f2a5e", "#4a3a7a"],
};

function Sky({ l, sun = [74, 8] }: { l: L; sun?: [number, number] }) {
  const [a, b, d] = SKIES[l.light];
  const [x, y] = sun;
  return (
    <>
      {rects([[0, 0, 96, 22, a], [0, 16, 96, 16, b], [0, 30, 96, 30, d]])}
      {l.light === "night"
        ? rects([[x, y, 7, 7, "#f4f0d8"], [x + 3, y + 1, 3, 3, "#d8d2b0"], [8, 6, 1, 1, "#ffffff"], [22, 12, 1, 1, "#ffffff"], [38, 5, 1, 1, "#ffffff"], [56, 11, 1, 1, "#ffffff"], [90, 18, 1, 1, "#ffffff"], [14, 22, 1, 1, "#ffffff"], [66, 4, 1, 1, "#ffffff"]])
        : l.light === "sunset"
          ? rects([[x, 26, 9, 9, "#ffe58a"], [x - 1, 27, 11, 7, "#ffe58a"], [6, 14, 16, 1, "#ffc2b0"], [34, 19, 22, 1, "#ffc2b0"]])
          : rects([[x, y, 7, 7, "#ffd84d"], [8, 9, 12, 3, "#ffffff"], [11, 7, 6, 2, "#ffffff"], [40, 14, 10, 2, "#ffffff"], [42, 12, 5, 2, "#ffffff"]])}
    </>
  );
}

const Tree = (l: L, x: number, y: number, w = 12, g = "#4fae5a") =>
  l.r([[x + w / 2 - 1, y + 7, 2, 46 - y - 7, "#8a5a3c"], [x, y + 2, w, 6, g], [x + 2, y, w - 4, 2, g], [x + 2, y + 6, w - 4, 2, "#3a8f48"]]);
const Palm = (l: L, x: number, y: number) =>
  l.r([[x, y + 2, 2, 46 - y, "#a8743f"], [x - 8, y, 9, 2, "#3a8f48"], [x + 1, y, 9, 2, "#3a8f48"], [x - 5, y - 2, 6, 2, "#4fae5a"], [x + 1, y - 2, 6, 2, "#4fae5a"], [x - 9, y + 2, 3, 2, "#3a8f48"], [x + 8, y + 2, 3, 2, "#3a8f48"], [x - 1, y + 2, 4, 2, "#6d4630"]]);
/** The bay, sea or river, with a few glints. */
const water = (l: L, y: number, h: number): ReactElement[] =>
  rects([[0, y, 96, h, l.light === "night" ? "#20306a" : l.light === "sunset" ? "#6a5fae" : "#5ab8ff"], [12, y + 1, 7, 1, l.light === "day" ? "#d9f0ff" : "#ffc58a"], [48, y + Math.min(3, h - 1), 6, 1, l.light === "day" ? "#d9f0ff" : "#ffc58a"], [80, y + 2, 8, 1, l.light === "day" ? "#d9f0ff" : "#ffc58a"]]);
const grass = (l: L, y = 44): ReactElement[] => l.r([[0, y, 96, 60 - y, "#7ad37a"], [0, y, 96, 1, "#4fae5a"]]);
const Lantern = (x: number, y: number) => rects([[x + 1, y, 1, 2, "#ffb703"], [x - 1, y + 2, 5, 5, "#e5484d"], [x, y + 1, 3, 7, "#e5484d"], [x, y + 3, 1, 3, "#ff8a7a"], [x + 1, y + 8, 1, 2, "#ffb703"]]);
/** A shophouse: pitched roof, two shuttered windows upstairs, a five-foot way below. */
const shophouse = (l: L, x: number, wall: string, shutter: string, roof = "#c8553d", w = 16, top = 20): ReactElement[] =>
  l.r([
    [x, top, w, 28, K], [x + 1, top + 1, w - 1, 27, wall], [x, top - 3, w, 3, roof], [x + 1, top - 5, w - 2, 2, mixHex(roof, "#ffffff", 0.2)], [x + 1, top + 1, w - 1, 1, "#ffffff"],
    [x + 3, top + 4, 4, 7, "#ffffff"], [x + 4, top + 5, 2, 6, shutter], [x + w - 6, top + 4, 4, 7, "#ffffff"], [x + w - 5, top + 5, 2, 6, shutter],
    [x + 1, top + 13, w - 1, 2, "#ffffff"], [x + 3, top + 17, 4, 11, shutter], [x + w - 7, top + 17, 5, 6, K], [x + w - 6, top + 18, 3, 4, LAMP],
  ]);

const ART: Record<string, (l: L) => ReactElement> = {
  ubin: (l) => (
    <>
      <Sky l={l} sun={[44, 6]} />
      {water(l, 38, 7)}
      {l.r([[0, 40, 30, 2, "#8fcf9f"], [4, 38, 18, 2, "#8fcf9f"]])}
      {grass(l, 43)}
      {l.r([[0, 53, 96, 5, "#e2c196"]])}
      {Palm(l, 12, 16)}
      {l.r([[62, 41, 2, 6, "#6d4630"], [84, 41, 2, 6, "#6d4630"], [60, 28, 28, 14, K], [61, 29, 26, 12, "#d39a60"], [61, 33, 26, 1, "#b97f48"], [61, 37, 26, 1, "#b97f48"], [57, 26, 34, 2, K], [58, 22, 32, 4, "#9aa5b5"], [63, 18, 22, 4, "#b5bfcc"], [71, 31, 6, 10, "#5a2a3a"], [63, 31, 5, 5, K], [64, 32, 3, 3, LAMP], [80, 31, 5, 5, K], [81, 32, 3, 3, LAMP], [71, 42, 6, 2, "#8a5a3c"], [70, 44, 8, 2, "#8a5a3c"]])}
      {/* the bicycle */}
      <g fill="none" stroke={K} strokeWidth="1" shapeRendering="geometricPrecision">
        <circle cx="50" cy="51.5" r="4" />
        <circle cx="62" cy="51.5" r="4" />
        <path d="M50 51.5 L54 46 L60 46 L62 51.5 M54 46 L56 51.5 L60 46 M52.5 44.5 H55.5 M60 46 L59.4 43.5 H62" stroke={l.c("#e5484d")} />
      </g>
    </>
  ),
  eastcoast: (l) => (
    <>
      <Sky l={l} sun={[50, 6]} />
      {water(l, 32, 12)}
      {l.r([[10, 30, 18, 3, "#6a6e80"], [22, 26, 4, 4, "#f4f0e8"], [12, 28, 7, 2, "#e5484d"], [60, 31, 12, 2, "#6a6e80"], [68, 28, 3, 3, "#f4f0e8"], [82, 31, 9, 2, "#6a6e80"]])}
      {l.lit && rects([[23, 27, 1, 1, LAMP], [69, 29, 1, 1, LAMP], [84, 30, 1, 1, LAMP]])}
      {l.r([[0, 43, 96, 17, "#f6d58e"], [0, 43, 96, 1, "#fff3d0"], [0, 58, 96, 2, "#e9bf6b"]])}
      {Palm(l, 80, 12)}
      {Palm(l, 91, 18)}
      {l.r([[14, 34, 1, 18, "#8a7a6a"], [5, 32, 19, 3, "#e5484d"], [8, 30, 13, 2, "#e5484d"], [9, 32, 3, 3, "#ffffff"], [17, 32, 3, 3, "#ffffff"], [6, 52, 20, 4, "#5ab8ff"], [6, 53, 20, 1, "#ffffff"], [64, 52, 4, 2, "#ff8fc1"], [65, 51, 2, 1, "#ff8fc1"]])}
    </>
  ),
  hawpar: (l) => (
    <>
      <Sky l={l} sun={[84, 5]} />
      {l.r([[0, 36, 34, 10, "#4fae5a"], [62, 34, 34, 12, "#4fae5a"], [6, 32, 18, 4, "#4fae5a"], [72, 30, 18, 4, "#4fae5a"]])}
      {grass(l, 45)}
      {l.r([[36, 47, 24, 13, "#d9c9b0"], [34, 52, 28, 8, "#e8dcc6"]])}
      {/* the great gate */}
      {l.r([
        [24, 22, 5, 25, K], [25, 22, 3, 25, "#c8102e"], [67, 22, 5, 25, K], [68, 22, 3, 25, "#c8102e"], [22, 45, 9, 3, "#b5b1c8"], [65, 45, 9, 3, "#b5b1c8"],
        [18, 18, 60, 4, K], [20, 14, 56, 4, "#2e9a6a"], [17, 16, 4, 2, "#ffc93c"], [75, 16, 4, 2, "#ffc93c"], [26, 10, 44, 4, "#3fbf8a"], [23, 12, 4, 2, "#ffc93c"], [69, 12, 4, 2, "#ffc93c"], [44, 7, 8, 3, "#ffc93c"],
        [32, 22, 32, 8, K], [33, 23, 30, 6, "#fff1d6"], [36, 24, 4, 4, "#c8102e"], [43, 24, 4, 4, "#c8102e"], [50, 24, 4, 4, "#c8102e"], [57, 24, 4, 4, "#c8102e"],
      ])}
      {/* a tiger and a dragon on their rocks */}
      {l.r([[4, 42, 14, 5, "#9aa0b0"], [5, 34, 11, 8, K], [6, 35, 9, 6, "#ffb347"], [6, 33, 2, 2, "#ffb347"], [13, 33, 2, 2, "#ffb347"], [7, 37, 1, 1, K], [12, 37, 1, 1, K], [9, 35, 1, 2, K], [11, 35, 1, 2, K], [9, 39, 3, 1, "#ffffff"]])}
      {l.r([[78, 42, 15, 5, "#9aa0b0"], [80, 38, 12, 4, "#3fbf8a"], [88, 33, 4, 6, "#3fbf8a"], [84, 30, 8, 4, "#3fbf8a"], [82, 31, 3, 2, "#3fbf8a"], [86, 28, 2, 2, "#ffc93c"], [90, 28, 2, 2, "#ffc93c"], [86, 31, 1, 1, K], [80, 36, 2, 2, "#ffc93c"], [84, 36, 2, 2, "#ffc93c"]])}
    </>
  ),
  botanic: (l) => (
    <>
      <Sky l={l} sun={[12, 5]} />
      {l.r([[0, 32, 96, 14, "#5fb866"], [0, 28, 26, 6, "#5fb866"], [68, 26, 28, 8, "#5fb866"], [10, 24, 12, 5, "#4fae5a"], [76, 21, 14, 6, "#4fae5a"]])}
      {grass(l, 42)}
      {/* the bandstand */}
      {l.r([
        [34, 38, 30, 3, "#e8e0d0"], [32, 41, 34, 2, "#d8cdb8"], [36, 24, 2, 14, "#ffffff"], [44, 24, 2, 14, "#ffffff"], [52, 24, 2, 14, "#ffffff"], [60, 24, 2, 14, "#ffffff"], [36, 34, 26, 1, "#ffffff"],
        [32, 22, 34, 2, K], [33, 19, 32, 3, "#ffffff"], [37, 16, 24, 3, "#e6eaf2"], [42, 13, 14, 3, "#ffffff"], [47, 10, 4, 3, "#e6eaf2"], [48, 7, 2, 3, "#ffc93c"],
      ])}
      {l.lit && rects([[48, 26, 2, 3, LAMP], [40, 26, 1, 2, LAMP], [57, 26, 1, 2, LAMP]])}
      {/* Swan Lake */}
      {l.r([[56, 48, 40, 10, "#5ab8ff"], [60, 46, 36, 2, "#5ab8ff"], [66, 52, 8, 1, "#d9f0ff"]])}
      {rects([[78, 49, 9, 4, "#ffffff"], [76, 44, 2, 7, "#ffffff"], [74, 44, 3, 2, "#ffffff"], [73, 45, 1, 1, "#ff8a3d"], [75, 44, 1, 1, K], [79, 53, 8, 1, "#d9f0ff"]])}
      {l.r([[6, 50, 2, 2, "#c45bd6"], [8, 49, 2, 2, "#f6a3d2"], [7, 52, 1, 4, "#3a8f48"], [14, 53, 2, 2, "#c45bd6"], [16, 52, 2, 2, "#f6a3d2"], [15, 55, 1, 3, "#3a8f48"]])}
    </>
  ),
  merlion: (l) => (
    <>
      <Sky l={l} sun={[36, 5]} />
      {/* Marina Bay Sands across the water */}
      {l.r([[54, 16, 6, 22, "#a8b8d8"], [65, 16, 6, 22, "#a8b8d8"], [76, 16, 6, 22, "#a8b8d8"], [51, 13, 34, 3, "#8a9ac0"], [82, 12, 6, 2, "#8a9ac0"]])}
      {l.lit && rects([18, 22, 26, 30, 34].flatMap((y): Px[] => [[55, y, 1, 1, LAMP], [58, y, 1, 1, LAMP], [67, y, 1, 1, LAMP], [69, y, 1, 1, LAMP], [77, y, 1, 1, LAMP], [80, y, 1, 1, LAMP]]))}
      {water(l, 37, 12)}
      {l.r([[0, 48, 96, 12, "#d8cdb8"], [0, 48, 96, 1, "#efe6d6"]])}
      {/* the Merlion */}
      {rects([
        [10, 42, 18, 7, K], [11, 43, 16, 5, l.c("#c9d3e2")], [13, 14, 13, 14, K], [14, 26, 12, 17, K], [14, 15, 11, 12, l.lit ? "#fff6dc" : "#ffffff"], [15, 27, 10, 15, l.lit ? "#fff6dc" : "#ffffff"],
        [11, 17, 3, 8, K], [12, 18, 2, 6, l.lit ? "#efe2c0" : "#e2e8f2"], [15, 13, 3, 2, K], [20, 13, 3, 2, K], [20, 18, 2, 2, K], [24, 21, 3, 2, K],
        [16, 30, 3, 1, "#b9c3d6"], [21, 30, 3, 1, "#b9c3d6"], [18, 33, 3, 1, "#b9c3d6"], [16, 36, 3, 1, "#b9c3d6"], [21, 36, 3, 1, "#b9c3d6"], [18, 39, 3, 1, "#b9c3d6"],
      ])}
      {rects([[27, 21, 5, 2, "#d9f0ff"], [32, 22, 4, 2, "#d9f0ff"], [36, 24, 3, 3, "#d9f0ff"], [39, 27, 2, 5, "#d9f0ff"], [41, 32, 2, 8, "#d9f0ff"], [38, 40, 8, 1, "#ffffff"], [28, 22, 4, 1, "#ffffff"]])}
    </>
  ),
  barrage: (l) => (
    <>
      <Sky l={l} sun={[10, 5]} />
      {l.r([[4, 26, 5, 18, "#8fa3c8"], [11, 20, 6, 24, "#a0b2d2"], [19, 28, 7, 16, "#8fa3c8"], [28, 23, 5, 21, "#a0b2d2"], [35, 30, 8, 14, "#8fa3c8"]])}
      {l.lit && rects([[12, 23, 1, 1, LAMP], [15, 27, 1, 1, LAMP], [6, 30, 1, 1, LAMP], [22, 32, 1, 1, LAMP], [30, 27, 1, 1, LAMP], [38, 34, 1, 1, LAMP]])}
      {water(l, 40, 6)}
      {/* the grass roof, sloping up */}
      {l.r([[0, 47, 96, 13, "#7ad37a"], [24, 45, 72, 2, "#7ad37a"], [44, 42, 52, 3, "#7ad37a"], [62, 39, 34, 3, "#7ad37a"], [78, 36, 18, 3, "#7ad37a"], [24, 45, 20, 1, "#b8ecb0"], [44, 42, 18, 1, "#b8ecb0"], [62, 39, 16, 1, "#b8ecb0"], [78, 36, 18, 1, "#b8ecb0"], [0, 47, 24, 1, "#b8ecb0"]])}
      <g shapeRendering="geometricPrecision">
        <path d="M34 48 Q46 34 55 17" stroke="#ffffff" strokeWidth="0.5" fill="none" />
        <polygon points="55,6 61,13 55,22 49,13" fill={K} />
        <polygon points="55,7.5 59.6,13 55,13" fill={l.c("#ff5d7a")} />
        <polygon points="55,7.5 50.4,13 55,13" fill={l.c("#ffd84d")} />
        <polygon points="50.6,13 59.4,13 55,20" fill={l.c("#5ab8ff")} />
        <polygon points="80,12 85,17 80,24 75,17" fill={K} />
        <polygon points="80,13.4 83.6,17 80,22.4 76.4,17" fill={l.c("#4fd1a5")} />
      </g>
      {l.r([[54, 23, 2, 1, "#ff5d7a"], [56, 25, 2, 1, "#ffd84d"], [79, 25, 2, 1, "#4fd1a5"], [81, 27, 2, 1, "#ff8fc1"]])}
      {l.lit && rects([[49, 13, 1, 1, "#7dffb0"], [60, 13, 1, 1, "#ff8fc1"], [75, 17, 1, 1, "#ffe066"], [84, 17, 1, 1, "#7dffb0"]])}
    </>
  ),
  chinatown: (l) => (
    <>
      <Sky l={l} sun={[44, 4]} />
      {shophouse(l, 0, "#ffd98f", "#c8553d")}
      {shophouse(l, 16, "#9fd8c8", "#2a6f8a")}
      {shophouse(l, 32, "#ffb3b8", "#2aa88e")}
      {shophouse(l, 48, "#fff1d6", "#c8553d")}
      {shophouse(l, 64, "#b9d8f5", "#7a4a9a")}
      {shophouse(l, 80, "#ffd0a0", "#2aa88e")}
      {l.r([[0, 48, 96, 12, "#b9b3c8"], [0, 48, 96, 1, "#8f8ba6"], [0, 54, 96, 1, "#a9a3ba"]])}
      <path d="M0 9 Q24 19 48 11 T96 9" fill="none" stroke={K} strokeWidth="0.7" shapeRendering="geometricPrecision" />
      {[4, 15, 26, 37, 48, 59, 70, 81, 91].map((x, i) => (
        <g key={x}>
          {l.lit && <circle cx={x + 1} cy={[14, 17, 18, 17, 15, 14, 14, 14, 13][i]} r="6" fill="#ffb347" opacity="0.3" shapeRendering="geometricPrecision" />}
          {Lantern(x, [10, 13, 14, 13, 11, 10, 10, 10, 9][i])}
        </g>
      ))}
    </>
  ),
  littleindia: (l) => (
    <>
      <Sky l={l} sun={[4, 4]} />
      {shophouse(l, -6, "#ffd0a0", "#7a4a9a")}
      {shophouse(l, 86, "#9fd8c8", "#c8553d")}
      {/* the house of every colour */}
      {l.r([
        [12, 15, 72, 33, K], [13, 16, 70, 32, "#ffe07a"], [10, 12, 76, 3, "#2aa88e"], [14, 9, 68, 3, "#4fd1a5"], [38, 5, 20, 4, "#ff8fc1"], [43, 3, 10, 2, "#c45bd6"],
        [13, 30, 70, 3, "#ff8a3d"], [13, 30, 70, 1, "#ffffff"],
      ])}
      {["#e5484d", "#7c5cff", "#2aa88e", "#ff8fc1", "#5ab8ff", "#ff8a3d", "#4fae5a"].map((color, i) => (
        <g key={i}>
          {l.r([[16 + i * 10, 17, 6, 12, "#ffffff"], [17 + i * 10, 18, 4, 11, color], [19 + i * 10, 18, 1, 11, mixHex(color, "#000000", 0.25)], [16 + i * 10, 35, 6, 13, i === 3 ? "#c8102e" : mixHex(color, "#ffffff", 0.35)], [17 + i * 10, 37, 4, 5, i === 3 ? "#ffc93c" : LAMP]])}
        </g>
      ))}
      {l.r([[0, 48, 96, 12, "#d8c4a8"], [0, 48, 96, 1, "#b8a184"]])}
      {/* marigold garlands */}
      {Array.from({ length: 24 }, (_, i) => (
        <rect key={i} x={i * 4} y={1 + [0, 1, 2, 2, 1, 0][i % 6]} width="3" height="3" fill={i % 2 ? "#ffb703" : "#ff8a3d"} />
      ))}
      {l.r([[8, 52, 5, 2, "#c45bd6"], [9, 51, 3, 4, "#ff8fc1"], [10, 52, 1, 2, "#ffe066"], [82, 53, 6, 3, "#ffffff"], [84, 52, 2, 5, "#ff8fc1"], [84, 54, 2, 1, "#ffe066"]])}
    </>
  ),
  kampongglam: (l) => (
    <>
      <Sky l={l} sun={[8, 5]} />
      {/* the Sultan Mosque */}
      {l.r([[34, 30, 40, 18, K], [35, 31, 38, 17, "#fff6e0"], [35, 31, 38, 1, "#e9d9b0"], [30, 18, 5, 30, "#fff1d0"], [73, 18, 5, 30, "#fff1d0"], [30, 16, 5, 2, "#e0a020"], [73, 16, 5, 2, "#e0a020"], [31, 12, 3, 4, "#ffc93c"], [74, 12, 3, 4, "#ffc93c"], [32, 10, 1, 2, "#ffc93c"], [75, 10, 1, 2, "#ffc93c"]])}
      <g shapeRendering="geometricPrecision">
        <path d="M40 31 C36 18 46 14 54 7 C62 14 72 18 68 31 Z" fill={K} />
        <path d="M41.4 30 C38 19 47 15.4 54 9 C61 15.4 70 19 66.6 30 Z" fill={l.light === "night" ? "#f0b030" : "#ffc93c"} />
        <path d="M46 28 C44 20 49 17 52.4 14" fill="none" stroke="#fff3b0" strokeWidth="1.6" />
      </g>
      {l.r([[53, 3, 2, 5, "#ffc93c"], [40, 28, 28, 2, K], [50, 36, 8, 12, "#2a6f5a"], [51, 34, 6, 2, "#2a6f5a"], [39, 36, 6, 8, LAMP], [63, 36, 6, 8, LAMP], [41, 36, 1, 8, "#e0a020"], [66, 36, 1, 8, "#e0a020"]])}
      {shophouse(l, 0, "#9fd8c8", "#c8553d", "#c8553d", 15, 24)}
      {shophouse(l, 82, "#ffb3b8", "#2aa88e", "#c8553d", 15, 24)}
      {l.r([[0, 48, 96, 12, "#d8cdb8"], [0, 48, 96, 1, "#b8a184"], [44, 49, 20, 11, "#e8dcc6"]])}
      {Palm(l, 22, 22)}
    </>
  ),
  jewel: (l) => (
    <>
      <rect width="96" height="60" fill={SKIES[l.light][0]} />
      <rect y="24" width="96" height="36" fill={SKIES[l.light][1]} />
      {/* the glass dome */}
      <g stroke={l.light === "night" ? "#8f8bc0" : "#ffffff"} strokeWidth="0.7" fill="none" opacity="0.85" shapeRendering="geometricPrecision">
        {[-10, 6, 22, 38, 54, 70, 86].map((x) => (
          <path key={x} d={`M${x - 6} 40 L${x + 10} 0 M${x + 22} 40 L${x + 6} 0`} />
        ))}
        <path d="M0 10 H96 M0 22 H96 M0 34 H96" />
      </g>
      {/* terraces of green on both sides */}
      {l.r([
        [0, 26, 26, 6, "#4fae5a"], [0, 31, 28, 3, "#e8e0d0"], [0, 34, 30, 7, "#3a8f48"], [0, 40, 32, 3, "#e8e0d0"], [0, 43, 34, 8, "#4fae5a"],
        [70, 26, 26, 6, "#4fae5a"], [68, 31, 28, 3, "#e8e0d0"], [66, 34, 30, 7, "#3a8f48"], [64, 40, 32, 3, "#e8e0d0"], [62, 43, 34, 8, "#4fae5a"],
        [4, 23, 3, 4, "#5fb866"], [14, 24, 4, 3, "#5fb866"], [80, 23, 4, 4, "#5fb866"], [90, 24, 3, 3, "#5fb866"], [8, 36, 2, 2, "#ff8fc1"], [20, 37, 2, 2, "#ffd84d"], [74, 37, 2, 2, "#c45bd6"], [88, 36, 2, 2, "#ff8fc1"],
      ])}
      {/* the Rain Vortex: purple and pink when the lights come on */}
      {rects(
        l.lit
          ? [[36, 0, 24, 2, "#8f8bc0"], [40, 2, 16, 48, "#a06af0"], [42, 2, 3, 48, "#d9a8ff"], [48, 2, 2, 48, "#ff8fe0"], [52, 2, 2, 48, "#c9a0ff"], [34, 48, 28, 4, "#e8d0ff"]]
          : [[36, 0, 24, 2, "#c9d3e2"], [40, 2, 16, 48, "#bfe4ff"], [42, 2, 3, 48, "#ffffff"], [48, 2, 2, 48, "#ffffff"], [52, 2, 2, 48, "#e6f6ff"], [34, 48, 28, 4, "#ffffff"]],
      )}
      {l.r([[0, 51, 96, 9, "#e8e0d0"], [0, 51, 96, 1, "#c9bda8"]])}
    </>
  ),
  zoo: (l) => (
    <>
      <Sky l={l} sun={[50, 5]} />
      {l.r([[0, 28, 96, 18, "#5fb866"], [0, 22, 34, 8, "#4fae5a"], [58, 24, 38, 6, "#4fae5a"], [8, 18, 18, 5, "#4fae5a"], [70, 19, 18, 6, "#4fae5a"]])}
      {grass(l, 45)}
      {l.r([[8, 14, 4, 34, "#8a5a3c"], [84, 12, 4, 36, "#8a5a3c"], [2, 8, 16, 7, "#3a8f48"], [78, 6, 16, 7, "#3a8f48"], [56, 38, 32, 3, "#a06a40"], [60, 41, 2, 6, "#6d4630"], [80, 41, 2, 6, "#6d4630"]])}
      <path d="M10 18 Q48 32 86 16" fill="none" stroke={l.c("#c9a878")} strokeWidth="1.4" shapeRendering="geometricPrecision" />
      {/* the orangutan, waving from the rope */}
      {l.r([
        [50, 14, 3, 12, "#d2642a"], [58, 26, 3, 9, "#d2642a"], [47, 26, 14, 14, K], [48, 27, 12, 12, "#e0773a"], [48, 19, 12, 9, K], [49, 20, 10, 7, "#e0773a"], [51, 21, 6, 5, "#f7c9a0"], [52, 22, 1, 1, K], [55, 22, 1, 1, K], [53, 24, 3, 1, K],
        [61, 28, 6, 3, "#d2642a"], [66, 23, 3, 6, "#d2642a"], [66, 21, 4, 3, "#f7c9a0"], [48, 38, 4, 3, "#d2642a"], [56, 38, 4, 3, "#d2642a"], [52, 31, 4, 5, "#f0955a"],
      ])}
    </>
  ),
  sentosa: (l) => (
    <>
      <Sky l={l} sun={[6, 5]} />
      {water(l, 38, 8)}
      {l.r([[52, 28, 44, 12, "#5fb866"], [60, 23, 32, 6, "#4fae5a"], [70, 19, 14, 5, "#4fae5a"], [0, 45, 96, 15, "#f6d58e"], [0, 45, 96, 1, "#fff3d0"]])}
      {/* cable car line */}
      <line x1="0" y1="6" x2="96" y2="20" stroke={K} strokeWidth="0.7" shapeRendering="geometricPrecision" />
      {l.r([[80, 18, 3, 22, "#c9d3e2"], [77, 16, 9, 2, "#e5484d"]])}
      {l.r([[29, 11, 1, 4, K], [22, 15, 16, 12, K], [23, 16, 14, 10, "#e5484d"], [24, 17, 12, 5, l.lit ? LAMP : "#d9f0ff"], [29, 17, 1, 5, "#e5484d"], [58, 15, 1, 3, K], [54, 18, 9, 7, K], [55, 19, 7, 5, "#7c5cff"], [56, 20, 5, 2, l.lit ? LAMP : "#d9f0ff"]])}
      {Palm(l, 90, 24)}
      {l.r([[66, 53, 12, 5, "#e9bf6b"], [66, 50, 3, 3, "#e9bf6b"], [75, 50, 3, 3, "#e9bf6b"], [71, 47, 1, 6, "#8a7a6a"], [72, 47, 4, 2, "#e5484d"], [48, 55, 3, 2, "#ff8fc1"]])}
    </>
  ),
  macritchie: (l) => (
    <>
      <Sky l={l} sun={[42, 4]} />
      {l.r([[0, 24, 96, 36, "#5fb866"], [0, 20, 20, 6, "#5fb866"], [30, 22, 26, 4, "#5fb866"], [70, 18, 26, 8, "#5fb866"]])}
      {l.r([[4, 34, 22, 26, "#4fae5a"], [24, 40, 26, 20, "#3a8f48"], [46, 36, 24, 24, "#4fae5a"], [66, 40, 30, 20, "#3a8f48"], [8, 31, 12, 3, "#4fae5a"], [50, 33, 14, 3, "#4fae5a"], [74, 37, 14, 3, "#3a8f48"], [10, 42, 4, 2, "#8fdc8a"], [54, 42, 4, 2, "#8fdc8a"], [80, 46, 4, 2, "#8fdc8a"], [32, 48, 4, 2, "#8fdc8a"]])}
      {/* the suspension bridge */}
      {l.r([[0, 16, 4, 44, "#8a5a3c"], [92, 16, 4, 44, "#8a5a3c"], [0, 46, 96, 3, "#a06a40"], [0, 46, 96, 1, "#c98e57"], [0, 49, 96, 1, K]])}
      <path d="M2 18 Q48 42 94 18" fill="none" stroke={K} strokeWidth="0.9" shapeRendering="geometricPrecision" />
      <g fill={K}>
        {[10, 18, 26, 34, 42, 50, 58, 66, 74, 82, 90].map((x) => {
          const y = 18 + 24 * 2 * ((x - 2) / 92) * (1 - (x - 2) / 92);
          return <rect key={x} x={x} y={y} width="0.7" height={46 - y} />;
        })}
        <rect y="40" width="96" height="0.7" />
      </g>
      {/* a long-tailed macaque keeping an eye on things */}
      {l.r([[80, 39, 6, 7, "#a8876a"], [81, 34, 5, 5, "#a8876a"], [82, 36, 3, 2, "#e8c9a8"], [82, 36, 1, 1, K], [84, 36, 1, 1, K], [86, 43, 4, 1, "#a8876a"], [90, 38, 1, 6, "#a8876a"]])}
    </>
  ),
  tiongbahru: (l) => (
    <>
      <Sky l={l} sun={[4, 5]} />
      {/* streamlined flats with a round corner */}
      {l.r([
        [14, 14, 82, 34, K], [15, 15, 81, 33, "#fffaf0"], [12, 12, 84, 3, "#e8e0d0"], [15, 24, 81, 2, "#e0d6c2"], [15, 35, 81, 2, "#c8553d"], [84, 6, 4, 8, "#fffaf0"], [83, 5, 6, 1, "#c8553d"],
        ...[20, 34, 48, 62, 76].flatMap((x): Px[] => [[x, 17, 9, 6, K], [x + 1, 18, 7, 4, LAMP], [x + 4, 18, 1, 4, K], [x, 27, 9, 7, K], [x + 1, 28, 7, 5, LAMP], [x + 4, 28, 1, 5, K]]),
      ])}
      {/* the bakery downstairs */}
      {l.r([[36, 37, 32, 11, "#5a4a5e"], [38, 40, 10, 8, LAMP], [52, 39, 6, 9, "#2aa88e"], [60, 40, 7, 6, LAMP], [40, 45, 6, 2, "#c98e57"], [61, 44, 5, 2, "#c98e57"]])}
      {Array.from({ length: 8 }, (_, i) => (
        <g key={i}>{l.r([[34 + i * 4.5, 36, 4.5, 4, i % 2 ? "#ffffff" : "#ff8fc1"]])}</g>
      ))}
      {l.r([[0, 48, 96, 12, "#c9c3d2"], [0, 48, 96, 1, "#a9a3ba"]])}
      {Tree(l, 0, 24, 14)}
      {/* a table with kaya toast and kopi */}
      {l.r([[70, 50, 16, 2, "#fffaf0"], [77, 52, 2, 6, K], [72, 48, 5, 2, "#d9a05a"], [72, 47, 5, 1, "#8fdc8a"], [80, 46, 4, 4, "#ffffff"], [80, 46, 4, 1, "#6d4630"], [84, 47, 1, 2, "#ffffff"]])}
    </>
  ),
  joochiat: (l) => (
    <>
      <Sky l={l} sun={[76, 4]} />
      {shophouse(l, 0, "#b9e3f5", "#2a6f8a", "#c8553d", 24, 18)}
      {shophouse(l, 24, "#ffa3c7", "#2aa88e", "#c8553d", 24, 18)}
      {shophouse(l, 48, "#ffe07a", "#7a4a9a", "#c8553d", 24, 18)}
      {shophouse(l, 72, "#a8e6c0", "#c8553d", "#c8553d", 24, 18)}
      {/* tiles, plasterwork and a front gate each */}
      {[0, 24, 48, 72].map((x, i) => (
        <g key={x}>{l.r([[x + 10, 23, 4, 7, "#ffffff"], [x + 11, 24, 2, 6, ["#2a6f8a", "#2aa88e", "#7a4a9a", "#c8553d"][i]], [x + 8, 38, 2, 2, "#ff5d7a"], [x + 11, 38, 2, 2, "#5ab8ff"], [x + 14, 38, 2, 2, "#ff5d7a"], [x + 2, 42, 20, 1, "#ffffff"], [x + 3, 43, 1, 5, "#ffffff"], [x + 7, 43, 1, 5, "#ffffff"], [x + 16, 43, 1, 5, "#ffffff"], [x + 20, 43, 1, 5, "#ffffff"]])}</g>
      ))}
      {l.r([[0, 48, 96, 12, "#d8cdb8"], [0, 48, 96, 1, "#b8a184"], [6, 50, 5, 5, "#d27a32"], [5, 46, 7, 4, "#4fae5a"], [84, 50, 5, 5, "#d27a32"], [83, 46, 7, 4, "#4fae5a"], [7, 45, 2, 2, "#ff8fc1"], [86, 45, 2, 2, "#ff8fc1"]])}
    </>
  ),
  laupasat: (l) => (
    <>
      <Sky l={l} sun={[82, 4]} />
      {l.r([[2, 8, 10, 38, "#a0b2d2"], [14, 14, 8, 32, "#8fa3c8"], [76, 12, 9, 34, "#8fa3c8"], [87, 5, 9, 41, "#a0b2d2"]])}
      {l.lit && rects([12, 17, 22, 27].flatMap((y): Px[] => [[4, y, 1, 1, LAMP], [8, y + 2, 1, 1, LAMP], [17, y + 5, 1, 1, LAMP], [79, y + 4, 1, 1, LAMP], [90, y, 1, 1, LAMP], [93, y + 2, 1, 1, LAMP]]))}
      {/* the old market with its clock tower */}
      {l.r([
        [16, 34, 64, 14, K], [17, 35, 62, 13, "#fffaf0"], [12, 30, 72, 4, "#c8553d"], [18, 26, 60, 4, "#e8775a"], [26, 22, 44, 4, "#c8553d"], [40, 6, 16, 16, K], [41, 7, 14, 15, "#fffaf0"], [38, 4, 20, 3, "#c8553d"], [44, 1, 8, 3, "#e8775a"],
        [44, 10, 8, 8, K], [45, 11, 6, 6, "#ffffff"], [47, 12, 1, 3, K], [48, 14, 2, 1, K],
        ...[20, 32, 44, 56, 68].flatMap((x): Px[] => [[x, 37, 8, 11, LAMP], [x + 1, 36, 6, 1, LAMP], [x - 2, 35, 2, 13, "#7fb8a8"]]), [78, 35, 2, 13, "#7fb8a8"],
      ])}
      {l.r([[0, 48, 96, 12, "#b9b3c8"], [0, 48, 96, 1, "#8f8ba6"]])}
      {/* satay on the grill */}
      {l.r([[62, 50, 22, 4, K], [63, 51, 20, 2, "#6a6e80"], [65, 54, 2, 5, K], [79, 54, 2, 5, K], ...[64, 68, 72, 76, 80].flatMap((x): Px[] => [[x, 48, 3, 3, "#a8552a"], [x + 1, 51, 1, 4, "#e8c98a"]])])}
      {rects([[64, 51, 2, 1, "#ff8a3d"], [70, 51, 3, 1, "#ff5d3a"], [77, 51, 2, 1, "#ff8a3d"], [68, 43, 3, 3, "#ffffff"], [71, 39, 4, 3, "#ffffff"], [76, 42, 2, 2, "#ffffff"]].map(([x, y, w, h, c]) => [x, y, w, h, c] as Px))}
    </>
  ),
  kusu: (l) => (
    <>
      <Sky l={l} sun={[10, 5]} />
      {water(l, 34, 26)}
      {l.r([[30, 32, 66, 6, "#4fae5a"], [40, 28, 40, 5, "#5fb866"], [22, 38, 74, 6, "#f6d58e"], [30, 44, 66, 16, "#f6d58e"], [22, 38, 74, 1, "#fff3d0"]])}
      {/* the temple among the trees */}
      {l.r([[52, 26, 28, 13, K], [53, 27, 26, 12, "#ffe07a"], [48, 23, 36, 3, "#c8102e"], [52, 20, 28, 3, "#e5484d"], [46, 21, 3, 2, "#ffc93c"], [83, 21, 3, 2, "#ffc93c"], [62, 17, 8, 3, "#ffc93c"], [63, 29, 6, 10, "#c8102e"], [55, 30, 5, 5, LAMP], [72, 30, 5, 5, LAMP]])}
      {Palm(l, 90, 18)}
      {/* a tortoise */}
      {l.r([[70, 47, 14, 7, K], [71, 48, 12, 5, "#6a8f4a"], [73, 46, 8, 2, "#6a8f4a"], [73, 49, 3, 2, "#94b86a"], [78, 49, 3, 2, "#94b86a"], [84, 49, 5, 4, "#b8c98a"], [87, 50, 1, 1, K], [71, 54, 3, 2, "#b8c98a"], [80, 54, 3, 2, "#b8c98a"]])}
      {l.r([[50, 55, 4, 2, "#ffffff"], [58, 57, 2, 2, "#ff8fc1"]])}
    </>
  ),
  flyer: (l) => (
    <>
      <Sky l={l} sun={[84, 5]} />
      {l.r([[2, 32, 7, 14, "#8fa3c8"], [11, 26, 6, 20, "#a0b2d2"], [80, 30, 6, 16, "#a0b2d2"], [88, 24, 7, 22, "#8fa3c8"]])}
      {l.lit && rects([[4, 35, 1, 1, LAMP], [13, 30, 1, 1, LAMP], [15, 36, 1, 1, LAMP], [82, 34, 1, 1, LAMP], [91, 28, 1, 1, LAMP], [92, 35, 1, 1, LAMP]])}
      {/* the wheel */}
      <g fill="none" shapeRendering="geometricPrecision">
        <circle cx="50" cy="25" r="21" stroke={l.lit ? "#6ad0ff" : l.c("#ffffff")} strokeWidth="1.8" />
        <circle cx="50" cy="25" r="18.4" stroke={l.lit ? "#c45bd6" : l.c("#c9d3e2")} strokeWidth="0.7" />
        {Array.from({ length: 12 }, (_, i) => {
          const a = (i * Math.PI) / 6;
          return <line key={i} x1="50" y1="25" x2={50 + 20 * Math.cos(a)} y2={25 + 20 * Math.sin(a)} stroke={l.c("#c9d3e2")} strokeWidth="0.5" />;
        })}
      </g>
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i * Math.PI) / 6;
        const [x, y] = [Math.round(50 + 21 * Math.cos(a)) - 2, Math.round(25 + 21 * Math.sin(a)) - 2];
        return <g key={i}>{rects([[x, y, 4, 4, K], [x + 1, y + 1, 2, 2, l.lit ? LAMP : "#d9f0ff"]])}</g>;
      })}
      {l.r([[49, 25, 2, 22, "#c9d3e2"], [48, 24, 4, 3, K]])}
      <path d="M50 26 L38 47 M50 26 L62 47" stroke={l.c("#c9d3e2")} strokeWidth="1.4" shapeRendering="geometricPrecision" />
      {water(l, 44, 5)}
      {l.r([[0, 48, 96, 12, "#7ad37a"], [0, 48, 96, 1, "#4fae5a"], [0, 53, 96, 4, "#e8dcc6"]])}
      {Tree(l, 82, 34, 12)}
    </>
  ),
};

/** Where the pet stands: the middle of it in % from the left, its feet in % from the bottom, its width in %. */
export const PET_AT: Record<string, [number, number, number]> = {
  ubin: [35, 7, 20], eastcoast: [46, 8, 20], hawpar: [50, 5, 20], botanic: [30, 5, 20], merlion: [68, 6, 22], barrage: [32, 5, 20], chinatown: [50, 5, 24], littleindia: [50, 4, 22], kampongglam: [54, 4, 20],
  jewel: [50, 4, 24], zoo: [28, 6, 22], sentosa: [36, 6, 22], macritchie: [46, 21, 20], tiongbahru: [52, 5, 20], joochiat: [50, 4, 24], laupasat: [40, 5, 22], kusu: [50, 9, 20], flyer: [50, 7, 20],
};

export function PostcardArt({ place, light }: { place: string; light: Light }) {
  const c = (hex: string) => (light === "night" ? dusky(hex, 0.42) : light === "sunset" ? mixHex(hex, "#8a3a5e", hex === K ? 0 : 0.2) : hex);
  const lit = light !== "day";
  const l: L = {
    light,
    lit,
    c,
    r: (list, cls) => rects(list.map(([x, y, w, h, f]): Px => [x, y, w, h, f === LAMP ? (lit ? LAMP : "#a9cbe8") : c(f)]), cls),
  };
  return (
    <svg className="pc-art" viewBox="0 0 96 60" preserveAspectRatio="xMidYMid slice" shapeRendering="crispEdges" aria-hidden="true">
      {(ART[place] ?? ART.ubin)(l)}
    </svg>
  );
}

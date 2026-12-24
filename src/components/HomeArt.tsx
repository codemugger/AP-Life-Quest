// The homes beside your pet (shared/homes.ts), in Camp scene units: each fits where the tent stands,
// x 62–108 with its feet on y 66. The tent takes the look's accent colour.
import type { ReactElement } from "react";
import { atNight, INK as K, LAMP, rects, type Px } from "./px";

const each = (xs: number[], f: (x: number, i: number) => Px): Px[] => xs.map(f);

const ATTAP: Px[] = [
  // stilts, walls and windows
  [71, 59, 2, 7, "#6d4630"], [84, 59, 2, 7, "#6d4630"], [95, 59, 2, 7, "#6d4630"], [69, 47, 30, 12, K], [70, 47, 28, 11, "#d39a60"],
  [70, 50, 28, 1, "#b97f48"], [70, 54, 28, 1, "#b97f48"], [73, 50, 5, 5, K], [74, 51, 3, 3, LAMP], [90, 50, 5, 5, K], [91, 51, 3, 3, LAMP],
  // door, veranda and ladder
  [81, 49, 7, 9, K], [82, 50, 5, 8, "#5a2a3a"], [67, 58, 34, 2, "#6d4630"], [81, 60, 7, 2, "#a06a40"], [80, 62, 9, 2, "#8a5a3c"], [79, 64, 11, 2, "#6d4630"],
  // the attap (palm leaf) roof
  [65, 46, 39, 1, K], [66, 43, 37, 3, "#b08a3e"], [68, 40, 33, 3, "#cfa553"], [72, 37, 25, 3, "#e0ba6b"], [76, 34, 17, 3, "#cfa553"], [80, 32, 9, 2, "#b08a3e"],
  [70, 44, 3, 2, "#8f6d2c"], [79, 41, 3, 2, "#b08a3e"], [90, 44, 3, 2, "#8f6d2c"], [86, 38, 3, 2, "#c49a4a"],
];

const KAMPUNG: Px[] = [
  [68, 59, 4, 7, "#f3e6cf"], [96, 59, 4, 7, "#f3e6cf"], [68, 63, 4, 1, "#c9b48f"], [96, 63, 4, 1, "#c9b48f"], [66, 44, 36, 15, K],
  [67, 44, 34, 14, "#7fd0c4"], [67, 48, 34, 1, "#66b8ac"], [67, 53, 34, 1, "#66b8ac"],
  [69, 47, 8, 8, "#ffffff"], [70, 48, 3, 6, "#ff9f43"], [74, 48, 2, 6, LAMP], [92, 47, 8, 8, "#ffffff"], [93, 48, 2, 6, LAMP], [96, 48, 3, 6, "#ff9f43"],
  [79, 46, 11, 12, "#ffffff"], [80, 47, 9, 11, "#c8553d"], [84, 47, 1, 11, "#8f3526"], [87, 52, 1, 2, "#ffd84d"],
  // painted steps
  [65, 58, 38, 2, "#8a5a3c"], [79, 60, 11, 2, "#ffd84d"], [78, 62, 13, 2, "#5ab8ff"], [77, 64, 15, 2, "#ff8fc1"],
  // tiled roof
  [63, 43, 42, 1, K], [64, 40, 40, 3, "#c8553d"], [66, 37, 36, 3, "#e8775a"], [70, 34, 28, 3, "#c8553d"], [74, 31, 20, 3, "#e8775a"], [79, 29, 10, 2, "#c8553d"], [66, 44, 36, 1, "#ffffff"],
  // flower pots
  [72, 62, 3, 4, "#d27a32"], [71, 59, 5, 3, "#4fae5a"], [72, 58, 2, 1, "#ff5d6c"], [93, 62, 3, 4, "#d27a32"], [92, 59, 5, 3, "#4fae5a"], [95, 58, 2, 1, "#ffd84d"],
];

const SHUTTERS = [71, 81, 91].flatMap((x): Px[] => [[x, 31, 8, 12, "#ffffff"], [x + 1, 32, 6, 11, "#2aa88e"], [x + 4, 32, 1, 11, "#1c7a66"]]);
const SHOPHOUSE: Px[] = [
  [67, 27, 35, 39, K], [68, 28, 33, 37, "#ffa3c7"], [65, 25, 39, 1, K], [66, 22, 37, 3, "#c8553d"], [69, 20, 31, 2, "#e8775a"],
  [78, 16, 13, 5, K], [79, 17, 11, 4, "#fff1d6"], [83, 18, 3, 2, "#ffb703"], [68, 26, 33, 2, "#ffffff"],
  ...SHUTTERS,
  // Peranakan tiles
  [68, 45, 33, 4, "#ffffff"], ...each([69, 73, 77, 81, 85, 89, 93, 97], (x, i) => [x, 46, 2, 2, i % 2 ? "#5ab8ff" : "#ff5d7a"]),
  // the five-foot way: pillars, doors, windows and lanterns
  [68, 49, 3, 16, "#fff1d6"], [98, 49, 3, 16, "#fff1d6"], [79, 51, 12, 14, "#ffffff"], [80, 52, 10, 13, "#2aa88e"], [85, 52, 1, 13, "#1c7a66"],
  [72, 52, 5, 8, K], [73, 53, 3, 6, LAMP], [93, 52, 4, 8, K], [94, 53, 2, 6, LAMP], [77, 50, 2, 1, "#ffb703"], [76, 51, 3, 3, "#e5484d"], [91, 50, 2, 1, "#ffb703"], [91, 51, 3, 3, "#e5484d"],
];

const SUPERTREE: Px[] = [
  // trunk with its climbing plants
  [79, 22, 12, 44, K], [80, 22, 10, 43, "#8a4fa3"], [82, 24, 2, 41, "#4fae5a"], [86, 28, 2, 37, "#3a8f48"], [77, 63, 16, 3, "#4fae5a"],
  // canopy
  [62, 12, 46, 2, "#c45bd6"], [65, 14, 40, 2, "#a845bd"], [69, 16, 32, 2, "#c45bd6"], [73, 18, 24, 2, "#a845bd"], [77, 20, 16, 2, "#c45bd6"],
  ...each([63, 69, 75, 81, 87, 93, 99, 105], (x) => [x, 11, 1, 1, LAMP]),
  // the house on its deck
  [66, 48, 38, 2, "#8a5a3c"], [66, 50, 38, 1, K], [69, 33, 32, 15, K], [70, 34, 30, 14, "#ffdca6"], [70, 38, 30, 1, "#eec086"], [70, 43, 30, 1, "#eec086"],
  [67, 29, 36, 1, K], [67, 30, 36, 3, "#2aa88e"], [70, 27, 30, 3, "#4fd1a5"], [73, 38, 6, 6, K], [74, 39, 4, 4, LAMP], [91, 38, 6, 6, K], [92, 39, 4, 4, LAMP],
  [82, 38, 6, 10, K], [83, 39, 4, 9, "#c8553d"],
  // ladder
  [96, 50, 1, 16, "#6d4630"], [101, 50, 1, 16, "#6d4630"], ...each([53, 56, 59, 62], (y) => [96, y, 6, 1, "#a06a40"]), [66, 44, 1, 4, "#6d4630"], [103, 44, 1, 4, "#6d4630"],
];

const Tent = ({ night }: { night: boolean }) => (
  <>
    <g shapeRendering="geometricPrecision">
      <polygon points="69,66 85,37 101,66" fill={K} />
      <polygon points="71,65 85,40 99,65" fill="var(--pink)" />
      <polygon points="78,65 85,52 92,65" fill="#ffffff" opacity="0.45" />
      <polygon points="82,65 85,57 88,65" fill={night ? "#ffd166" : "#5a2a3a"} />
      {night && <polygon points="71,65 85,40 99,65" fill="#0b0818" opacity="0.35" />}
    </g>
    <rect x="84" y="35" width="2" height="3" fill="#8a5a3c" />
    <rect x="86" y="35" width="4" height="2" fill="var(--violet)" />
  </>
);

const DRAWN: Record<string, Px[]> = { attap: ATTAP, kampung: KAMPUNG, shophouse: SHOPHOUSE, supertree: SUPERTREE };

export function HomeArt({ home, night }: { home: string; night: boolean }): ReactElement {
  const art = DRAWN[home];
  return (
    <>
      {art ? rects(atNight(art, night, 0.4)) : <Tent night={night} />}
      {/* light from the door on the grass */}
      {night && <rect x="79" y="66" width="12" height="3" fill="#ffd166" opacity="0.25" />}
    </>
  );
}

/** A home on its own patch of grass, for the wardrobe and the trail. */
export function HomePic({ home, className }: { home: string; className?: string }) {
  return (
    <svg className={className} viewBox="56 8 58 64" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="56" y="8" width="58" height="64" fill="#8fd3ff" />
      <rect x="56" y="36" width="58" height="28" fill="#ffe8f3" opacity="0.6" />
      <rect x="56" y="63" width="58" height="9" fill="#7ad37a" />
      <rect x="56" y="63" width="58" height="1.5" fill="#4fae5a" />
      <HomeArt home={home} night={false} />
    </svg>
  );
}

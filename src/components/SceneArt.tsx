// The Camp backdrops, as pixel art (SVG, 260 × 86 units; phones see the middle 130, wider screens
// more). Skies and grass use the seasonal colour tokens, so every look tints them; the pet and the
// festive touches are drawn on top (Hud.tsx, SeasonDeco.tsx). Motion lives in scenes.css.
import { useId, type ReactElement } from "react";
import { skyColors, type Phase, type SkyColors } from "../../shared/sky";
import { mixHex, type ThemeId } from "../../shared/themes";
import { Aurora, Balloon, Bumboat, Fireflies, Kite, Merlion, Signpost } from "./CampExtras";
import { HomeArt } from "./HomeArt";
import { rects, type Px } from "./px";
import "../scenes.css";

/** What every backdrop gets to draw with. */
interface Scene {
  phase: Phase;
  night: boolean;
  c: SkyColors;
  name: string;
  hideSun: boolean;
  pid: string;
  home: string;
  has: (extra: string) => boolean;
}
/** Blocks that take their colour (or window pattern) from the group around them. */
const blocks = (list: [number, number, number, number][]) => list.map(([x, y, w, h], i) => <rect key={i} x={x} y={y} width={w} height={h} />);

/** Bands of sky, top to bottom (shared/sky.ts). */
function Sky({ c }: { c: SkyColors }) {
  return (
    <>
      <rect y={-HEADROOM} width="260" height={86 + HEADROOM} fill={c.sky[0]} />
      <rect y="22" width="260" height="64" fill={c.sky[1]} />
      <rect y="38" width="260" height="48" fill={c.sky[2]} />
      <rect y="51" width="260" height="35" fill={c.sky[3]} />
    </>
  );
}

/** A daytime colour as it looks at dawn and dusk (`night` is its night colour). */
const atPhase = (phase: Phase, day: string, night: string) =>
  phase === "night" ? night : phase === "dusk" ? mixHex(day, night, 0.45) : phase === "dawn" ? mixHex(day, "#e8b8a0", 0.18) : day;

const STARS: [number, number][] = [
  [8, 6], [24, 18], [40, 8], [58, 26], [70, 12], [88, 4], [101, 20], [118, 9], [134, 24], [147, 6], [160, 16], [176, 28], [196, 8], [212, 20], [228, 6], [244, 16], [252, 30], [30, 32],
];
const Stars = ({ n = STARS.length }: { n?: number }) => (
  <g fill="#ffffff">
    {STARS.slice(0, n).map(([x, y], i) => (
      <rect key={i} x={x} y={y} width="1" height="1" className="sa-twinkle" style={{ animationDelay: `${-(i % 5) * 0.7}s` }} />
    ))}
  </g>
);

function SunMoon({ phase, hideSun }: { phase: Phase; hideSun?: boolean }) {
  if (phase === "night")
    return (
      <g>
        <rect x="176" y="6" width="10" height="10" fill="#f4f0d8" />
        <rect x="180" y="7" width="5" height="5" fill="#d8d2b0" />
      </g>
    );
  if (hideSun) return null;
  // low on the horizon at dawn and dusk, with a glow around it
  if (phase !== "day") {
    const [x, y, sun] = phase === "dawn" ? [176, 32, "#fff3b0"] : [160, 36, "#ffdf7a"];
    return (
      <g>
        <circle cx={x + 5.5} cy={y + 5} r="13" fill={sun} opacity="0.22" shapeRendering="geometricPrecision" />
        <circle cx={x + 5.5} cy={y + 5} r="9" fill={sun} opacity="0.3" shapeRendering="geometricPrecision" />
        {rects([
          [x + 1, y, 9, 11, sun],
          [x, y + 1, 11, 9, sun],
        ])}
      </g>
    );
  }
  return (
    <g>
      <rect x="177" y="8" width="9" height="9" fill="var(--lemon)" />
      <rect x="176" y="9" width="11" height="7" fill="var(--lemon)" />
      <rect x="178" y="10" width="3" height="2" fill="#fff3b0" />
    </g>
  );
}

function Clouds({ phase }: { phase: Phase }) {
  const c = { night: "#6d5fa8", dawn: "#fff0ea", day: "#ffffff", dusk: "#f3a7b5" }[phase];
  return (
    <g fill={c} opacity={{ night: 0.45, dawn: 0.9, day: 0.95, dusk: 0.6 }[phase]}>
      {[
        [0, 9, 70],
        [40, 15, 95],
        [120, 11, 80],
      ].map(([x, y, s], i) => (
        <g key={i} className="sa-drift" style={{ animationDuration: `${s}s`, animationDelay: `${-x}s` }}>
          <rect x="0" y={y} width="14" height="3" />
          <rect x="3" y={y - 2} width="7" height="2" />
        </g>
      ))}
    </g>
  );
}

/** A little pixel tree (round canopy). */
const Tree = ({ x, y, night, big }: { x: number; y: number; night: boolean; big?: boolean }) => {
  const g = night ? "#24503a" : "#4fae5a";
  const d = night ? "#1a3d2c" : "#3a8f48";
  const w = big ? 14 : 10;
  return (
    <g>
      {rects([
        [x + w / 2 - 1, y + 7, 2, 64 - y - 7, night ? "#3d2a22" : "#8a5a3c"],
        [x, y + 2, w, 6, g],
        [x + 2, y, w - 4, 2, g],
        [x + 2, y + 6, w - 4, 2, d],
      ])}
    </g>
  );
};

/** Grass (or sand) and its edge. */
function Ground({ fill, edge }: { fill: string; edge: string }) {
  return (
    <>
      <rect y="64" width="260" height="22" fill={fill} />
      <rect y="64" width="260" height="2" fill={edge} />
    </>
  );
}

/** Sky, stars, sun or moon, clouds, and the extras that fly in every open-air scene. */
function Heavens({ s, tieAt = [176, 47] }: { s: Scene; tieAt?: [number, number] }) {
  const { phase, night } = s;
  return (
    <>
      <Sky c={s.c} />
      {night && s.has("aurora") && <Aurora />}
      {night ? <Stars /> : phase === "dusk" && <Stars n={7} />}
      <SunMoon phase={phase} hideSun={s.hideSun} />
      <Clouds phase={phase} />
      {s.has("balloon") && <Balloon night={night} x={153} y={12} />}
      {s.has("kite") && <Kite night={night} x={tieAt[0]} y={tieAt[1]} />}
    </>
  );
}

const Orchid = ({ x, y }: { x: number; y: number }) => (
  <g>
    {rects([
      [x + 1, y + 2, 1, 4, "#3f9a52"],
      [x, y, 2, 2, "#c45bd6"],
      [x + 2, y - 1, 2, 2, "#f6a3d2"],
      [x - 2, y + 1, 2, 2, "#f6a3d2"],
    ])}
  </g>
);

// ---------------------------------------------------------------------------
// Meadow → the camp: Singapore skyline far behind, the pet's campsite up close
// ---------------------------------------------------------------------------
function Camp({ s }: { s: Scene }) {
  const { night, phase, pid } = s;
  const lit = phase !== "day"; // lights on from dusk until the sun is up
  const far = { night: "#2b2a55", dawn: "#a87a9c", day: "#7f97c4", dusk: "#5e3a6e" }[phase];
  const farOp = { night: 1, dawn: 0.5, day: 0.42, dusk: 0.7 }[phase];
  return (
    <>
      <Heavens s={s} />
      <defs>
        <pattern id={`${pid}win`} width="3" height="3" patternUnits="userSpaceOnUse">
          <rect width="3" height="3" fill={night ? "#2f2a58" : "#f3e6cf"} />
          <rect x="1" y="1" width="1" height="1" fill={lit ? "#ffd166" : "#9fb3c8"} />
        </pattern>
        <pattern id={`${pid}tower`} width="2" height="3" patternUnits="userSpaceOnUse">
          <rect width="2" height="3" fill="#2b2a55" />
          <rect y="1" width="1" height="1" fill="#ffe7a0" />
        </pattern>
      </defs>
      {/* far: the city skyline, Marina Bay Sands, the Flyer, Supertrees */}
      <g fill={night ? `url(#${pid}tower)` : far} opacity={farOp}>
        {blocks([
          [14, 40, 7, 22],
          [23, 34, 6, 28],
          [31, 44, 8, 18],
          [212, 38, 6, 24],
          [220, 44, 9, 18],
          [231, 36, 6, 26],
          [86, 40, 4, 22],
          [93, 40, 4, 22],
          [100, 40, 4, 22],
        ])}
      </g>
      <rect x="83" y="37" width="24" height="3" fill={far} opacity={farOp} />
      {night && <rect x="83" y="37" width="24" height="1" fill="#7c5cff" />}
      <circle cx="118" cy="44" r="8.5" fill="none" stroke={night ? "#6ad0ff" : far} strokeOpacity={farOp} strokeWidth="1.2" shapeRendering="geometricPrecision" />
      <rect x="117.5" y="44" width="1" height="18" fill={far} opacity={farOp} />
      <g opacity={night ? 1 : farOp}>
        {rects([
          [139, 47, 2, 15, far],
          [149, 43, 2, 19, far],
          [158, 49, 2, 13, far],
        ])}
        {rects(
          [
            [135, 44, 10, 2, night ? "#c45bd6" : far],
            [145, 40, 10, 2, night ? "#4fd1a5" : far],
            [155, 46, 8, 2, night ? "#c45bd6" : far],
          ],
          night ? "sa-glow" : undefined,
        )}
      </g>
      {/* the bay */}
      <rect y="60" width="260" height="4" fill={atPhase(phase, "#5ab8ff", "#20306a")} />
      {s.has("merlion") && <Merlion night={night} />}
      {s.has("bumboat") && <Bumboat night={night} />}
      <g className="sa-wave">
        {rects(
          night
            ? [
                [87, 61, 2, 1, "#ffd166"],
                [101, 62, 2, 1, "#ffd166"],
                [146, 61, 2, 1, "#c45bd6"],
                [215, 62, 2, 1, "#ffd166"],
              ]
            : [
                [44, 61, 7, 1, "#d9f0ff"],
                [128, 62, 5, 1, "#d9f0ff"],
                [196, 61, 6, 1, "#d9f0ff"],
              ],
        )}
      </g>
      {/* HDB flats */}
      <rect x="44" y="40" width="16" height="24" fill={`url(#${pid}win)`} />
      <rect x="44" y="40" width="16" height="2" fill={night ? "#5a2f45" : "#e8846b"} />
      <rect x="196" y="44" width="15" height="20" fill={`url(#${pid}win)`} />
      <rect x="196" y="44" width="15" height="2" fill={night ? "#24494a" : "#5fb3a1"} />
      <Tree x={2} y={50} night={night} big />
      <Tree x={240} y={51} night={night} big />
      <Tree x={106} y={52} night={night} />
      <Ground fill={s.c.ground} edge={s.c.edge} />
      {/* the path to camp */}
      {rects([
        [121, 66, 18, 3, night ? "#4a5a52" : "#efe1c0"],
        [119, 70, 22, 3, night ? "#4a5a52" : "#efe1c0"],
        [117, 74, 26, 4, night ? "#4a5a52" : "#efe1c0"],
        [115, 79, 30, 7, night ? "#4a5a52" : "#efe1c0"],
      ])}
      <HomeArt home={s.home} night={night} />
      {/* lamp post */}
      {night && <rect x="96" y="56" width="18" height="12" fill="#ffe7a0" opacity="0.16" />}
      {rects([
        [104, 50, 1, 14, night ? "#151230" : "#3b3554"],
        [102, 48, 5, 2, night ? "#151230" : "#3b3554"],
        [103, 50, 3, 1, night ? "#ffe7a0" : "#fff3b0"],
      ])}
      {/* campfire and log seat */}
      {night && (
        <>
          <rect x="152" y="57" width="30" height="20" fill="#ff9f43" opacity="0.14" />
          <rect x="156" y="61" width="22" height="14" fill="#ff9f43" opacity="0.18" />
        </>
      )}
      {rects([
        [160, 72, 3, 2, night ? "#6a6e80" : "#9aa0b0"],
        [168, 72, 3, 2, night ? "#6a6e80" : "#9aa0b0"],
        [163, 74, 5, 2, night ? "#6a6e80" : "#9aa0b0"],
        [161, 70, 10, 2, night ? "#6d4630" : "#8a5a3c"],
        [164, 68, 4, 2, "#6d4630"],
      ])}
      {night ? (
        <g className="sa-fire">
          {rects([
            [163, 64, 6, 6, "#ff7a3a"],
            [164, 61, 4, 3, "#ff9f43"],
            [165, 58, 2, 3, "#ffd166"],
            [164, 66, 4, 3, "#ffd166"],
          ])}
        </g>
      ) : (
        <g fill="#e6e6ee">
          {[0, 1, 2].map((i) => (
            <rect key={i} x={165 + (i % 2)} y={64} width="2" height="2" className="sa-smoke" style={{ animationDelay: `${-i * 1.2}s` }} />
          ))}
        </g>
      )}
      {night && (
        <g fill="#ffd166">
          {[
            [161, 56],
            [169, 54],
            [166, 51],
          ].map(([x, y], i) => (
            <rect key={i} x={x} y={y} width="1" height="1" className="sa-spark" style={{ animationDelay: `${-i * 0.5}s` }} />
          ))}
        </g>
      )}
      {rects([
        [145, 74, 12, 4, night ? "#6d4630" : "#a8743f"],
        [145, 74, 12, 1, night ? "#8a5a3c" : "#c98e57"],
        [145, 74, 2, 4, night ? "#a8743f" : "#d9b48a"],
      ])}
      <Signpost night={night} name={s.name} gold={s.has("signpost")} />
      {/* a Singapore otter by the pond */}
      <rect x="178" y="73" width="16" height="7" fill={night ? "#20306a" : "#5ab8ff"} />
      <rect x="179" y="72" width="14" height="1" fill={night ? "#20306a" : "#5ab8ff"} />
      <rect x="180" y="75" width="4" height="1" fill={night ? "#3a4a8a" : "#d9f0ff"} />
      <g className="sa-bob">
        {rects([
          [185, 69, 6, 4, "#8a6a4f"],
          [185, 68, 1, 1, "#8a6a4f"],
          [190, 68, 1, 1, "#8a6a4f"],
          [186, 70, 1, 1, "#2d2142"],
          [189, 70, 1, 1, "#2d2142"],
          [187, 71, 2, 1, "#d9b48a"],
        ])}
      </g>
      <Orchid x={62} y={72} />
      <Orchid x={110} y={76} />
      <Orchid x={226} y={74} />
      {rects([
        [92, 72, 3, 2, "#e5484d"],
        [93, 74, 1, 2, "#fff8f0"],
        [92, 72, 1, 1, "#ffffff"],
        [174, 80, 2, 2, "#ffd84d"],
        [56, 80, 2, 2, "#ff8fc1"],
      ])}
      {night && (
        <g fill="#fff3a0">
          {[
            [60, 66],
            [96, 60],
            [138, 70],
            [180, 62],
            [222, 68],
            [30, 72],
          ].map(([x, y], i) => (
            <rect key={i} x={x} y={y} width="1" height="1" className="sa-twinkle" style={{ animationDelay: `${-i * 0.6}s` }} />
          ))}
        </g>
      )}
      {night && s.has("fireflies") && <Fireflies />}
    </>
  );
}

// ---------------------------------------------------------------------------
// Beach → Sentosa: cable car, ships on the horizon, palms, a sandcastle and a crab
// ---------------------------------------------------------------------------
function Palm({ x, night, flip }: { x: number; night: boolean; flip?: boolean }) {
  const d = flip ? -1 : 1;
  const leaf = night ? "#1f6a52" : "#3fbf8a";
  const leafD = night ? "#17503e" : "#2aa87e";
  return (
    <g>
      {rects([
        [x, 40, 3, 6, night ? "#7a5530" : "#a8743f"],
        [x - d, 46, 3, 6, night ? "#7a5530" : "#a8743f"],
        [x - 2 * d, 52, 3, 6, night ? "#7a5530" : "#a8743f"],
        [x - 2 * d, 58, 3, 6, night ? "#7a5530" : "#a8743f"],
        [x - 9, 38, 10, 2, leaf],
        [x + 2, 38, 10, 2, leaf],
        [x - 11, 40, 4, 2, leafD],
        [x + 10, 40, 4, 2, leafD],
        [x - 3, 35, 9, 3, leaf],
        [x, 41, 2, 2, "#6d4630"],
      ])}
    </g>
  );
}

function Beach({ s }: { s: Scene }) {
  const { night, phase } = s;
  return (
    <>
      <Heavens s={s} tieAt={[161, 45]} />
      {/* Sentosa cable car */}
      <line x1="0" y1="9.3" x2="260" y2="27" stroke="#8a7a6a" strokeWidth="0.5" shapeRendering="geometricPrecision" />
      <g className="sa-cable">
        {rects([
          [119, 17, 1, 2, "#8a7a6a"],
          [117, 19, 5, 4, "#e5484d"],
          [118, 20, 3, 1, night ? "#ffd166" : "#d3ecff"],
        ])}
      </g>
      {/* islands and ships */}
      {rects([
        [30, 47, 70, 5, night ? "#24443a" : "#8fcf9f"],
        [44, 44, 40, 3, night ? "#24443a" : "#8fcf9f"],
        [150, 48, 90, 4, night ? "#1f3d34" : "#7fc394"],
        [172, 45, 44, 3, night ? "#1f3d34" : "#7fc394"],
        [182, 49, 10, 2, "#6a6e80"],
        [185, 47, 4, 2, night ? "#ffd166" : "#f4f0e8"],
        [92, 50, 7, 1, "#6a6e80"],
        [94, 49, 2, 1, night ? "#ffd166" : "#f4f0e8"],
      ])}
      {/* sea */}
      <rect y="51" width="260" height="15" fill={atPhase(phase, "#5ab8ff", "#20306a")} />
      <rect y="58" width="260" height="8" fill={atPhase(phase, "#4aa8ef", "#1a2858")} />
      <g className="sa-wave">
        {rects(
          (
            [
              [70, 53, 6, 1],
              [110, 56, 8, 1],
              [150, 54, 5, 1],
              [200, 57, 7, 1],
              [30, 55, 6, 1],
              [235, 53, 5, 1],
              [128, 60, 6, 1],
            ] as [number, number, number, number][]
          ).map(([x, y, w, h]) => [x, y, w, h, night ? "#8fb7ff" : "#d9f0ff"] as Px),
        )}
      </g>
      {night && rects([[180, 53, 2, 1, "#f4f0d8"], [179, 56, 3, 1, "#f4f0d8"], [180, 59, 2, 1, "#f4f0d8"]])}
      <Ground fill={atPhase(phase, "#f6d58e", "#8a7a5a")} edge={atPhase(phase, "#e9bf6b", "#6d5f45")} />
      <Palm x={74} night={night} />
      <Palm x={196} night={night} flip />
      {/* umbrella and towel */}
      {rects([
        [160, 50, 1, 16, "#8a7a6a"],
        [152, 47, 17, 3, night ? "#a03a40" : "#e5484d"],
        [155, 47, 3, 3, "#ffffff"],
        [161, 47, 3, 3, "#ffffff"],
        [155, 45, 11, 2, night ? "#a03a40" : "#e5484d"],
        [150, 72, 14, 4, night ? "#2f5f8f" : "#5ab8ff"],
        [150, 73, 14, 1, "#ffffff"],
      ])}
      {/* sandcastle */}
      {rects([
        [96, 68, 12, 6, night ? "#a8915f" : "#e9bf6b"],
        [96, 64, 3, 4, night ? "#a8915f" : "#e9bf6b"],
        [105, 64, 3, 4, night ? "#a8915f" : "#e9bf6b"],
        [101, 60, 1, 8, "#8a7a6a"],
        [102, 60, 3, 2, "#e5484d"],
        [101, 70, 2, 4, night ? "#6d5f45" : "#c9a050"],
      ])}
      <g className="sa-crab">
        {rects([
          [140, 78, 5, 3, "#ff6b6b"],
          [138, 77, 2, 2, "#ff6b6b"],
          [145, 77, 2, 2, "#ff6b6b"],
          [141, 77, 1, 1, "#2d2142"],
          [143, 77, 1, 1, "#2d2142"],
        ])}
      </g>
      {rects([
        [120, 80, 2, 2, "#ffb08a"],
        [182, 77, 3, 1, "#ffd84d"],
        [183, 76, 1, 3, "#ffd84d"],
        [62, 79, 2, 1, "#fff8f0"],
      ])}
      {night && s.has("fireflies") && <Fireflies />}
    </>
  );
}

// ---------------------------------------------------------------------------
// City Lights → Marina Bay at night: skyline, Marina Bay Sands' light show, the Esplanade, the Merlion
// ---------------------------------------------------------------------------
function City({ pid }: { pid: string }) {
  return (
    <>
      <rect y={-HEADROOM} width="260" height={86 + HEADROOM} fill="#2a2160" />
      <rect y="28" width="260" height="18" fill="#4a3a7a" />
      <rect y="44" width="260" height="10" fill="#7a4a8a" />
      <rect y="52" width="260" height="8" fill="#f08fa0" />
      <Stars n={12} />
      <SunMoon phase="night" />
      <defs>
        <pattern id={`${pid}city`} width="3" height="3" patternUnits="userSpaceOnUse">
          <rect width="3" height="3" fill="#2b2a55" />
          <rect x="1" y="1" width="1" height="1" fill="#ffe7a0" />
        </pattern>
      </defs>
      <g className="sa-laser" stroke="#a78bff" strokeWidth="0.6" opacity="0.5" shapeRendering="geometricPrecision">
        <line x1="152" y1="35" x2="96" y2={-HEADROOM} />
        <line x1="152" y1="35" x2="213.6" y2={-HEADROOM} />
      </g>
      <g fill={`url(#${pid}city)`}>
        {blocks([
          [62, 30, 8, 32],
          [71, 22, 7, 40],
          [79, 34, 9, 28],
          [89, 26, 6, 36],
          [96, 36, 8, 26],
          [20, 34, 9, 28],
          [32, 28, 7, 34],
          [212, 32, 8, 30],
          [222, 40, 10, 22],
          [234, 26, 7, 36],
          [143, 38, 4, 24],
          [150, 38, 4, 24],
          [157, 38, 4, 24],
        ])}
      </g>
      {rects([
        [74, 18, 1, 4, "#2b2a55"],
        [140, 35, 24, 3, "#2b2a55"],
        [140, 35, 24, 1, "#7c5cff"],
      ])}
      {/* Esplanade durians */}
      {rects([
        [112, 55, 10, 7, "#7a6a5a"],
        [113, 53, 8, 2, "#7a6a5a"],
        [124, 53, 12, 9, "#8a7a6a"],
        [126, 51, 8, 2, "#8a7a6a"],
        [114, 56, 1, 1, "#ffd166"],
        [118, 57, 1, 1, "#ffd166"],
        [127, 55, 1, 1, "#ffd166"],
        [131, 56, 1, 1, "#ffd166"],
      ])}
      <circle cx="203" cy="46" r="8" fill="none" stroke="#6ad0ff" strokeWidth="1.1" shapeRendering="geometricPrecision" />
      {/* Merlion on its pier */}
      {rects([
        [176, 62, 12, 2, "#6a6080"],
        [180, 54, 4, 8, "#f4f0e8"],
        [181, 50, 5, 4, "#f4f0e8"],
        [180, 51, 1, 3, "#d8d2c4"],
        [184, 51, 1, 1, "#2d2142"],
        [184, 60, 3, 2, "#f4f0e8"],
      ])}
      <g className="sa-spout" fill="#9fd8ff">
        {rects([
          [186, 52, 2, 1, "#9fd8ff"],
          [188, 52, 2, 1, "#9fd8ff"],
          [190, 53, 2, 1, "#9fd8ff"],
          [192, 55, 1, 2, "#9fd8ff"],
          [193, 57, 1, 3, "#9fd8ff"],
        ])}
      </g>
      {/* the bay and the promenade */}
      <rect y="58" width="260" height="6" fill="#20306a" />
      <g className="sa-wave">
        {rects([
          [66, 60, 2, 1, "#ffd166"],
          [90, 61, 2, 1, "#ffd166"],
          [145, 60, 2, 1, "#ffe7a0"],
          [152, 61, 2, 1, "#ffe7a0"],
          [159, 60, 2, 1, "#ffe7a0"],
          [203, 61, 3, 1, "#6ad0ff"],
          [114, 61, 2, 1, "#ffd166"],
        ])}
      </g>
      <Ground fill="#3b3554" edge="#8a7a9a" />
      <g fill="#2a2540">
        {[70, 90, 110, 130, 150, 170, 190].map((x) => (
          <rect key={x} x={x} y="66" width="1" height="20" />
        ))}
      </g>
      {[84, 176].map((x) => (
        <g key={x}>
          <rect x={x - 8} y="58" width="18" height="12" fill="#ffe7a0" opacity="0.14" />
          {rects([
            [x, 50, 1, 14, "#151230"],
            [x - 2, 48, 5, 2, "#151230"],
            [x - 1, 50, 3, 1, "#ffe7a0"],
          ])}
        </g>
      ))}
    </>
  );
}

// ---------------------------------------------------------------------------
// Sakura Park → Gardens by the Bay: the Flower Dome, Supertrees and the skyway, cherry blossoms
// ---------------------------------------------------------------------------
function Gardens({ s }: { s: Scene }) {
  const { night, phase } = s;
  const trunk = night ? "#3a3448" : "#6d6a7a";
  return (
    <>
      <Heavens s={phase === "day" ? { ...s, c: { ...s.c, sky: ["#ffd6ea", "#ffe0ef", "#ffeaf4", "#fff4f9"] } } : s} tieAt={[196, 46]} />
      {/* Flower Dome */}
      {rects([
        [62, 48, 34, 2, night ? "#7fb8e0" : "#d9f0ff"],
        [59, 50, 40, 2, night ? "#7fb8e0" : "#d9f0ff"],
        [57, 52, 44, 12, night ? "#7fb8e0" : "#d9f0ff"],
      ])}
      <g fill={night ? "#ffe7a0" : "#a9cbe8"} opacity={night ? 0.5 : 1}>
        {[60, 66, 72, 78, 84, 90, 96].map((x) => (
          <rect key={x} x={x} y="50" width="1" height="14" />
        ))}
      </g>
      {/* Supertrees and the skyway */}
      <rect x="145" y="44" width="30" height="1" fill={trunk} />
      {[148, 162, 176].map((x, i) => (
        <g key={x}>
          {rects([
            [x, 40 + (i % 2) * 2, 3, 24 - (i % 2) * 2, trunk],
            [x - 6, 36 + (i % 2) * 2, 15, 3, night ? (i % 2 ? "#4fd1a5" : "#c45bd6") : "#8a7aa0"],
            [x - 4, 39 + (i % 2) * 2, 11, 2, night ? (i % 2 ? "#c45bd6" : "#4fd1a5") : "#9a8ab0"],
            [x - 2, 41 + (i % 2) * 2, 7, 1, night ? "#ffd166" : "#7a6a90"],
          ], night ? "sa-glow" : undefined)}
        </g>
      ))}
      <Ground fill={night ? s.c.ground : atPhase(phase, "#9be39b", s.c.ground)} edge={night ? s.c.edge : atPhase(phase, "#6fcf7a", s.c.edge)} />
      {/* cherry blossoms */}
      {[
        [64, 40],
        [192, 42],
      ].map(([x, y]) => (
        <g key={x}>
          {rects([
            [x + 10, y + 10, 3, 64 - y - 10, night ? "#4a3226" : "#8a5a3c"],
            [x, y + 2, 24, 8, night ? "#a06a8a" : "#ffb3d1"],
            [x + 3, y, 18, 2, night ? "#a06a8a" : "#ffb3d1"],
            [x + 3, y + 10, 18, 2, night ? "#7a4a6a" : "#f07aa9"],
            [x + 4, y + 2, 5, 2, night ? "#c08aa8" : "#ffe0ee"],
            [x + 15, y + 6, 2, 2, night ? "#7a4a6a" : "#f07aa9"],
          ])}
        </g>
      ))}
      {/* flower beds */}
      {(
        [
          [64, 72],
          [76, 76],
          [90, 70],
          [168, 74],
          [182, 70],
          [196, 77],
          [210, 72],
        ] as [number, number][]
      ).map(([x, y], i) => (
        <rect key={i} x={x} y={y} width="2" height="2" fill={["#ff8fc1", "#ffd84d", "#c45bd6", "#ff6b6b"][i % 4]} />
      ))}
      <g fill={night ? "#d79ac0" : "#ff9cc6"}>
        {[70, 92, 118, 150, 176, 206, 230].map((x, i) => (
          <rect key={x} x={x} y="-4" width="2" height="2" className="sa-petal" style={{ animationDelay: `${-i * 1.7}s`, animationDuration: `${8 + (i % 3) * 2}s` }} />
        ))}
      </g>
      {night && s.has("fireflies") && <Fireflies />}
    </>
  );
}

// ---------------------------------------------------------------------------
// Moon Base: Earth in the sky (with a tiny Singapore light), a dome habitat, a rocket and a rover
// ---------------------------------------------------------------------------
function Moon() {
  return (
    <>
      <rect y={-HEADROOM} width="260" height={86 + HEADROOM} fill="#0f0c22" />
      <rect width="260" height="40" fill="#1a1640" />
      <Stars />
      <g className="sa-shoot">
        <rect x="40" y="10" width="6" height="1" fill="#ffffff" opacity="0.8" />
      </g>
      <circle cx="190" cy="18" r="9" fill="#3f8fe0" shapeRendering="geometricPrecision" />
      {rects([
        [184, 13, 5, 3, "#4fbf63"],
        [190, 19, 6, 4, "#4fbf63"],
        [186, 21, 3, 2, "#ffffff"],
        [192, 12, 4, 1, "#ffffff"],
      ])}
      <rect x="193" y="23" width="1" height="1" fill="#ff4d5e" className="sa-twinkle" />
      {rects([
        [30, 56, 50, 6, "#b5b1c8"],
        [42, 53, 26, 3, "#b5b1c8"],
        [184, 57, 60, 5, "#a9a5bf"],
      ])}
      <Ground fill="#c9c6d8" edge="#a9a5bf" />
      {rects([
        [84, 72, 12, 3, "#a9a5bf"],
        [85, 72, 10, 1, "#8f8ba6"],
        [150, 79, 14, 4, "#a9a5bf"],
        [151, 79, 12, 1, "#8f8ba6"],
        [208, 70, 9, 2, "#a9a5bf"],
        [40, 77, 8, 2, "#a9a5bf"],
      ])}
      {/* habitat dome */}
      {rects([
        [70, 48, 22, 2, "#e8e6f2"],
        [68, 50, 26, 2, "#e8e6f2"],
        [66, 52, 30, 12, "#e8e6f2"],
        [66, 62, 30, 2, "#b5b1c8"],
        [70, 54, 3, 3, "#ffd166"],
        [76, 54, 3, 3, "#ffd166"],
        [82, 54, 3, 3, "#6ad0ff"],
        [88, 56, 4, 6, "#4a4560"],
        [96, 58, 8, 3, "#d8d5e5"],
        [104, 44, 1, 20, "#8f8ba6"],
        [101, 41, 7, 3, "#e8e6f2"],
      ])}
      <rect x="104" y="40" width="1" height="1" fill="#ff4d5e" className="sa-twinkle" />
      {/* rocket */}
      {rects([
        [174, 62, 16, 2, "#6a6e80"],
        [179, 40, 6, 22, "#f4f0e8"],
        [180, 36, 4, 4, "#e5484d"],
        [181, 34, 2, 2, "#e5484d"],
        [179, 48, 6, 2, "#e5484d"],
        [181, 43, 2, 2, "#6ad0ff"],
        [177, 56, 2, 6, "#e5484d"],
        [185, 56, 2, 6, "#e5484d"],
      ])}
      <g className="sa-rover">
        {rects([
          [138, 70, 10, 4, "#f4f0e8"],
          [139, 74, 2, 2, "#3b3554"],
          [145, 74, 2, 2, "#3b3554"],
          [146, 66, 1, 4, "#8f8ba6"],
          [146, 66, 1, 1, "#ff4d5e"],
          [139, 71, 3, 1, "#6ad0ff"],
        ])}
      </g>
    </>
  );
}

/** Extra sky above the drawings, so a two-storey home fits under the speech bubble (also on a phone). */
const HEADROOM = 14;

const SCENES: Record<string, (s: Scene) => ReactElement> = {
  meadow: (s) => <Camp s={s} />,
  beach: (s) => <Beach s={s} />,
  city: ({ pid }) => <City pid={pid} />,
  sakura: (s) => <Gardens s={s} />,
  space: () => <Moon />,
};

/** Scenes where it's always night, whatever the clock says. */
export const alwaysNight = (scene: string) => scene === "space" || scene === "city";

/**
 * A Camp backdrop. `phase` is the time of day; `name` goes on the campsite's signpost; `home` and `extras`
 * are what your level has brought; `dim` takes the glare off a daytime sky in dark mode.
 */
export function SceneArt({
  scene,
  phase = "day",
  look = "original",
  name = "",
  home = "tent",
  extras = [],
  dim = false,
}: {
  scene: string;
  phase?: Phase;
  look?: ThemeId;
  name?: string;
  home?: string;
  extras?: string[];
  dim?: boolean;
}) {
  const draw = SCENES[scene] ?? SCENES.meadow;
  const p = alwaysNight(scene) ? "night" : phase;
  const c = skyColors(look, p);
  // each drawing gets its own pattern ids (several scenes can be on screen at once)
  const pid = `sa${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <svg className="scene-art" viewBox={`0 ${-HEADROOM} 260 ${86 + HEADROOM}`} preserveAspectRatio="xMidYMax slice" shapeRendering="crispEdges" aria-hidden="true">
      {/* (the Lunar New Year look hangs its own lanterns where the sun would be) */}
      {draw({ phase: p, night: p === "night", c, name, hideSun: look === "cny", pid, home, has: (x) => extras.includes(x) })}
      {c.wash && <rect y={-HEADROOM} width="260" height={86 + HEADROOM} fill={c.wash} opacity={c.washOpacity} />}
      {dim && p !== "night" && <rect y={-HEADROOM} width="260" height={86 + HEADROOM} fill="#0b0818" opacity="0.25" />}
    </svg>
  );
}

// The Camp extras that levels bring (shared/homes.ts): each belongs in the sky, on the bay or on the
// signpost, never on the grass by the pet. Motion lives in scenes.css.
import type { ReactElement } from "react";
import { dusky, INK, rects, type Px } from "./px";

const shade = (night: boolean, c: string, by = 0.4) => (night ? dusky(c, by) : c);

/** A kite on a string tied at (x, y); after dark it carries little lights, like at Marina Barrage. */
export function Kite({ night, x, y }: { night: boolean; x: number; y: number }) {
  const [kx, ky] = [x + 9, y - 25];
  return (
    <g className="sa-kite" style={{ transformOrigin: `${x}px ${y}px`, transformBox: "view-box" }}>
      <path d={`M${x} ${y} Q${x + 7} ${y - 8} ${kx} ${ky + 7}`} fill="none" stroke={night ? "#8f8bb5" : "#ffffff"} strokeWidth="0.5" shapeRendering="geometricPrecision" />
      <g shapeRendering="geometricPrecision">
        <polygon points={`${kx},${ky - 6} ${kx + 5},${ky} ${kx},${ky + 8} ${kx - 5},${ky}`} fill={INK} />
        <polygon points={`${kx},${ky - 5} ${kx + 4},${ky} ${kx},${ky}`} fill={shade(night, "#ff5d7a")} />
        <polygon points={`${kx},${ky - 5} ${kx - 4},${ky} ${kx},${ky}`} fill={shade(night, "#ffd84d")} />
        <polygon points={`${kx - 4},${ky} ${kx + 4},${ky} ${kx},${ky + 6.6}`} fill={shade(night, "#5ab8ff")} />
      </g>
      {rects([
        [kx + 1, ky + 8, 2, 1, shade(night, "#ff5d7a")],
        [kx - 1, ky + 10, 2, 1, shade(night, "#ffd84d")],
        [kx + 1, ky + 12, 2, 1, shade(night, "#5ab8ff")],
      ])}
      {night && rects([[kx - 5, ky, 1, 1, "#7dffb0"], [kx + 4, ky, 1, 1, "#ff8fc1"], [kx, ky - 6, 1, 1, "#ffe066"]], "sa-twinkle")}
    </g>
  );
}

export function Balloon({ night, x, y }: { night: boolean; x: number; y: number }) {
  const c = (h: string) => shade(night, h, 0.3);
  const art: Px[] = [
    [x + 3, y, 7, 1, INK], [x + 1, y + 1, 11, 1, INK], [x, y + 2, 13, 7, INK], [x + 1, y + 9, 11, 1, INK], [x + 2, y + 10, 9, 1, INK], [x + 4, y + 11, 5, 1, INK],
    [x + 3, y + 1, 7, 1, c("#ff5d7a")], [x + 1, y + 2, 11, 7, c("#ff5d7a")], [x + 2, y + 9, 9, 1, c("#ff5d7a")], [x + 4, y + 10, 5, 1, c("#ff5d7a")],
    [x + 3, y + 2, 2, 7, c("#fff1d6")], [x + 8, y + 2, 2, 7, c("#fff1d6")], [x + 6, y + 1, 1, 10, c("#ffd84d")], [x + 4, y + 9, 1, 1, c("#fff1d6")], [x + 8, y + 9, 1, 1, c("#fff1d6")],
    [x + 4, y + 12, 1, 2, "#8a5a3c"], [x + 8, y + 12, 1, 2, "#8a5a3c"], [x + 4, y + 14, 5, 3, INK], [x + 5, y + 14, 3, 2, c("#c07a3e")],
  ];
  return (
    <g className="sa-balloon">
      {rects(art)}
      {night && <rect x={x + 6} y={y + 12} width="1" height="2" fill="#ffb347" className="sa-glow" />}
    </g>
  );
}

/** Curtains of light, slowly swaying. */
export function Aurora() {
  const bands: [number, string, number][] = [
    [0, "#5affc0", 0.3],
    [7, "#7ad0ff", 0.22],
    [13, "#c08aff", 0.24],
  ];
  return (
    <g shapeRendering="geometricPrecision">
      {bands.map(([dy, fill, op], i) => (
        <path
          key={i}
          className="sa-aurora"
          style={{ animationDelay: `${-i * 2.3}s` }}
          d={`M-20 ${20 + dy} Q20 ${4 + dy} 60 ${16 + dy} T140 ${14 + dy} T220 ${17 + dy} T300 ${12 + dy} V${2 + dy} Q260 ${-6 + dy} 220 ${3 + dy} T140 ${dy} T60 ${2 + dy} T-20 ${4 + dy} Z`}
          fill={fill}
          opacity={op}
        />
      ))}
    </g>
  );
}

const GLOWS: [number, number][] = [
  [72, 70], [80, 56], [93, 73], [104, 62], [112, 48], [121, 68], [141, 56], [150, 70], [158, 52], [171, 60], [187, 68], [190, 50], [40, 66], [216, 62],
];
export function Fireflies() {
  return (
    <g>
      {GLOWS.map(([x, y], i) => (
        <g key={i} className="sa-firefly" style={{ animationDelay: `${-((i * 1.7) % 6)}s`, animationDuration: `${5 + (i % 4)}s` }}>
          <rect x={x - 1} y={y - 1} width="3" height="3" fill="#d8ff7a" opacity="0.28" />
          <rect x={x} y={y} width="1" height="1" fill="#f6ffb0" />
        </g>
      ))}
    </g>
  );
}

/** The Merlion on the far side of the bay, spouting into it. */
export function Merlion({ night }: { night: boolean }) {
  const w = night ? "#f4f0e0" : "#ffffff";
  const s = night ? "#b9b3cc" : "#c9d3e2";
  return (
    <g>
      {rects([
        [152, 47, 6, 1, INK], [151, 48, 8, 5, INK], [152, 53, 7, 5, INK], [151, 57, 9, 3, INK],
        [152, 48, 6, 1, w], [152, 49, 6, 3, w], [153, 52, 5, 5, w], [156, 49, 2, 4, s], [153, 50, 1, 1, INK], [152, 58, 7, 2, s],
        [153, 54, 2, 1, s], [155, 55, 2, 1, s], [153, 56, 2, 1, s],
      ])}
      <g className="sa-spout">{rects([[148, 51, 4, 1, "#d9f0ff"], [146, 52, 2, 2, "#d9f0ff"], [145, 54, 1, 7, "#d9f0ff"], [143, 60, 5, 1, "#ffffff"]])}</g>
    </g>
  );
}

/** A Singapore River bumboat, chugging from one side of the bay to the other. */
export function Bumboat({ night }: { night: boolean }): ReactElement {
  const c = (h: string) => shade(night, h, 0.35);
  return (
    <g className="sa-boat">
      {rects([
        [0, 59, 20, 1, INK], [1, 60, 18, 3, INK], [1, 59, 18, 1, c("#e5484d")], [2, 60, 16, 2, c("#c8553d")], [2, 61, 16, 1, c("#2aa88e")],
        [3, 54, 13, 1, c("#ffb703")], [4, 55, 1, 4, c("#8a5a3c")], [9, 55, 1, 4, c("#8a5a3c")], [14, 55, 1, 4, c("#8a5a3c")], [0, 58, 1, 2, c("#ffffff")], [19, 58, 1, 2, c("#ffffff")],
        // the painted eye that finds the way
        [16, 60, 1, 1, "#ffffff"], [-4, 62, 4, 1, "#d9f0ff"],
        ...(night ? ([[6, 56, 1, 1, "#ffe7a0"], [11, 56, 1, 1, "#ffe7a0"]] as Px[]) : []),
      ])}
    </g>
  );
}

const GOLD: Px[] = [
  [175, 54, 2, 12, "#c98a00"], [166, 47, 20, 8, INK], [167, 48, 18, 6, "#ffc93c"], [167, 48, 18, 1, "#fff0a8"], [167, 53, 18, 1, "#e0a020"], [175, 45, 2, 2, "#ffd84d"],
];
/** The signpost with the pet's name on it, plain wood or gold. */
export function Signpost({ night, name, gold }: { night: boolean; name: string; gold: boolean }) {
  return (
    <>
      {rects(
        gold
          ? GOLD.map(([x, y, w, h, c]): Px => [x, y, w, h, night && c !== INK ? dusky(c, 0.22) : c])
          : [
              [175, 54, 2, 12, night ? "#4a3226" : "#8a5a3c"],
              [166, 47, 20, 8, INK],
              [167, 48, 18, 6, night ? "#7a5638" : "#c98e57"],
            ],
      )}
      <text x="176" y="52.6" textAnchor="middle" fontSize="3.2" fontFamily="'Press Start 2P', monospace" fill={INK}>
        {name.slice(0, 7).toUpperCase()}
      </text>
      {gold && rects([[168, 45, 1, 1, "#fff8d0"], [184, 56, 1, 1, "#fff8d0"], [187, 47, 1, 1, "#fff8d0"]], "sa-twinkle")}
      {night && <rect x="183" y="43" width="3" height="4" fill="#ffd166" className="sa-glow" />}
    </>
  );
}

/** One extra on its own little scene, for the wardrobe and the trail. */
export function ExtraPic({ id, className }: { id: string; className?: string }) {
  const night = id === "fireflies" || id === "aurora";
  const box: Record<string, string> = {
    kite: "176 18 24 24", balloon: "151 14 24 24", fireflies: "136 48 24 24", merlion: "142 42 24 24", signpost: "164 43 24 24", bumboat: "-3 46 24 24", aurora: "120 -2 32 32",
  };
  const [x, y, w, h] = (box[id] ?? "0 0 24 24").split(" ").map(Number);
  return (
    <svg className={className} viewBox={`${x} ${y} ${w} ${h}`} shapeRendering="crispEdges" aria-hidden="true">
      <rect x={x} y={y} width={w} height={h} fill={night ? "#1a1745" : "#8fd3ff"} />
      {(id === "merlion" || id === "bumboat") && <rect x={x} y="60" width={w} height="10" fill="#5ab8ff" />}
      {id === "signpost" && <rect x={x} y="63" width={w} height="6" fill="#7ad37a" />}
      {id === "fireflies" && <rect x={x} y="66" width={w} height="8" fill="#2f6a4f" />}
      <g className="still">
        {id === "kite" && <Kite night={false} x={178} y={52} />}
        {id === "balloon" && <Balloon night={false} x={156} y={17} />}
        {id === "fireflies" && <Fireflies />}
        {id === "merlion" && <Merlion night={false} />}
        {id === "signpost" && <Signpost night={false} name="" gold />}
        {id === "bumboat" && <Bumboat night={false} />}
        {id === "aurora" && <Aurora />}
      </g>
    </svg>
  );
}

// The trail to level 60: the next few rewards as a strip on Camp, and the whole map on the Journey page.
import { useState, type ReactElement } from "react";
import { nextStops, TRAIL, TRAIL_END, xpAt, type Reward, type Stop } from "../../shared/trail";
import { formName } from "../../shared/levels";
import { t } from "../i18n";
import { lookOf, PetIn } from "../sprites";
import { useGame } from "../store";
import { fmt } from "../util";
import { INK as K, rects, type Px } from "./px";
import { RewardPic } from "./RewardPic";
import { Panel } from "./ui";

const EMOJI: Record<Reward["kind"], string> = { evolve: "✨", home: "🏠", wear: "🎀", scene: "🏞️", extra: "🎈", title: "🏅" };

/** The reward worth a picture when a stop has several. */
const BEST: Reward["kind"][] = ["evolve", "home", "extra", "scene", "wear", "title"];
const best = (s: Stop) => [...s.rewards].sort((a, b) => BEST.indexOf(a.kind) - BEST.indexOf(b.kind))[0];

const away = (level: number, now: number) => (level - now === 1 ? t("next level") : t("in {n} levels", { n: level - now }));

/** Camp: the next three rewards and how far away they are. */
export function TrailStrip() {
  const { state } = useGame();
  const p = state.player;
  const stops = nextStops(p.level);
  if (!stops.length) return null;
  const look = lookOf(state.settings);
  return (
    <a className="trail-strip" href="#/journey/trail" title={t("See the whole trail")}>
      {stops.map((s, i) => {
        const r = best(s);
        return (
          <span key={s.level} className="ts-stop">
            <RewardPic r={r} look={look} stage={p.stage} />
            <span className="ts-text">
              <b>{t(r.name)}</b>
              <span className="tiny ink2">
                {away(s.level, p.level)}
                {i === 0 && ` · ${fmt(Math.max(0, xpAt(s.level) - p.xp))} XP`}
              </span>
            </span>
          </span>
        );
      })}
    </a>
  );
}

// ---- the map: six stones a row, winding down from level 1 to 60, through five kinds of country ----
const COLS = 6;
const [CW, RH] = [36, 40];
const ROWS = TRAIL_END / COLS;
const W = COLS * CW;
const at = (level: number): [number, number] => {
  const i = level - 1;
  const row = Math.floor(i / COLS);
  const col = row % 2 ? COLS - 1 - (i % COLS) : i % COLS;
  return [col * CW + CW / 2, row * RH + 26 + (i % 2 ? 3 : 0)];
};

/** Two rows each: ground, a darker line, and what grows there. */
const LANDS: { ground: string; edge: string; path: string; deco: Px[] }[] = [
  { ground: "#7ad37a", edge: "#4fae5a", path: "#f3e2b8", deco: [[4, 6, 2, 2, "#ff8fc1"], [70, 8, 2, 2, "#ffd84d"], [142, 6, 2, 2, "#fff"], [210, 12, 2, 2, "#ff8fc1"], [36, 74, 2, 2, "#fff"], [106, 76, 2, 2, "#ff8fc1"], [180, 72, 2, 2, "#ffd84d"], [34, 6, 8, 5, "#4fae5a"], [36, 4, 4, 2, "#4fae5a"], [176, 5, 8, 5, "#4fae5a"], [178, 3, 4, 2, "#4fae5a"]] },
  { ground: "#f6d58e", edge: "#e2b866", path: "#fff6dc", deco: [[0, 0, 216, 5, "#5ab8ff"], [0, 5, 216, 1, "#d9f0ff"], [30, 2, 10, 1, "#d9f0ff"], [130, 2, 12, 1, "#d9f0ff"], [34, 9, 3, 2, "#ff8fc1"], [106, 10, 4, 2, "#fff"], [70, 74, 3, 2, "#ff8fc1"], [142, 73, 4, 3, "#e5484d"], [176, 8, 2, 8, "#a8743f"], [171, 7, 12, 2, "#3a8f48"], [173, 5, 8, 2, "#4fae5a"]] },
  { ground: "#c3cbe6", edge: "#9aa5cc", path: "#fff8e8", deco: [[32, 0, 8, 12, "#8f9cc8"], [34, 3, 1, 1, "#ffe7a0"], [37, 5, 1, 1, "#ffe7a0"], [68, 2, 7, 10, "#7f8cbc"], [70, 5, 1, 1, "#ffe7a0"], [140, 0, 8, 12, "#8f9cc8"], [142, 3, 1, 1, "#ffe7a0"], [145, 7, 1, 1, "#ffe7a0"], [176, 3, 7, 9, "#7f8cbc"], [178, 6, 1, 1, "#ffe7a0"], [104, 70, 8, 7, "#5fb866"], [106, 68, 4, 2, "#5fb866"], [34, 71, 6, 6, "#5fb866"]] },
  { ground: "#8fb5a0", edge: "#6a937c", path: "#efe6d0", deco: [[30, 6, 14, 6, "#6b7f94"], [33, 3, 8, 3, "#6b7f94"], [35, 1, 4, 2, "#fff"], [100, 5, 16, 7, "#7c90a6"], [104, 2, 8, 3, "#7c90a6"], [106, 0, 4, 2, "#fff"], [172, 6, 14, 6, "#6b7f94"], [175, 3, 8, 3, "#6b7f94"], [177, 1, 4, 2, "#fff"], [68, 72, 6, 6, "#3a7a5a"], [70, 69, 2, 3, "#3a7a5a"], [140, 72, 6, 6, "#3a7a5a"], [142, 69, 2, 3, "#3a7a5a"]] },
  { ground: "#2f2a5e", edge: "#443c80", path: "#b9a6ff", deco: [[8, 6, 1, 1, "#fff"], [36, 3, 2, 2, "#ffe066"], [72, 8, 1, 1, "#fff"], [104, 4, 1, 1, "#fff"], [142, 6, 2, 2, "#ffe066"], [178, 3, 1, 1, "#fff"], [208, 9, 1, 1, "#fff"], [36, 74, 1, 1, "#fff"], [70, 71, 2, 2, "#ffe066"], [106, 75, 1, 1, "#fff"], [144, 72, 1, 1, "#fff"], [180, 75, 2, 2, "#ffe066"]] },
];

function TrailMap({ now }: { now: number }) {
  const { state } = useGame();
  const stops = new Map(TRAIL.map((s) => [s.level, s]));
  const here = Math.min(now, TRAIL_END);
  const dots: ReactElement[] = [];
  for (let l = 1; l < TRAIL_END; l++) {
    const [x, y] = at(l);
    const [u, v] = at(l + 1);
    const land = LANDS[Math.floor((l - 1) / (COLS * 2))];
    for (let k = 1; k < 5; k++) dots.push(<rect key={`${l}-${k}`} x={x + ((u - x) * k) / 5 - 2} y={y + ((v - y) * k) / 5 - 1} width="4" height="3" fill={land.path} opacity={l < now ? 1 : 0.6} />);
  }
  const [px, py] = at(here);
  return (
    <svg className="trail-map" viewBox={`0 0 ${W} ${ROWS * RH + 4}`} shapeRendering="crispEdges" role="img" aria-label={t("The trail from level 1 to {n}. You're at level {level}.", { n: TRAIL_END, level: now })}>
      {LANDS.map((land, i) => (
        <g key={i} transform={`translate(0 ${i * RH * 2})`}>
          {rects([[0, 0, W, RH * 2 + 4, land.ground], [0, 0, W, 1, land.edge], ...land.deco])}
        </g>
      ))}
      {dots}
      {Array.from({ length: TRAIL_END }, (_, i) => {
        const l = i + 1;
        const [x, y] = at(l);
        const stop = stops.get(l);
        const done = l <= now;
        return (
          <g key={l}>
            {rects([[x - 9, y - 7, 18, 14, K], [x - 8, y - 8, 16, 16, K], [x - 8, y - 6, 16, 12, done ? "#7c5cff" : stop ? "#ffc93c" : "#fffaf0"], [x - 7, y - 7, 14, 14, done ? "#7c5cff" : stop ? "#ffc93c" : "#fffaf0"], [x - 7, y - 7, 14, 1, done ? "#a893ff" : "#ffffff"]])}
            <text x={x} y={y + 3.4} textAnchor="middle" className="tm-n" fill={done ? "#fff" : K}>
              {l}
            </text>
            {stop && l !== here && (
              <text x={x + 9} y={y - 5} textAnchor="middle" className="tm-e">
                {EMOJI[best(stop).kind]}
              </text>
            )}
          </g>
        );
      })}
      <g className="tm-pet">
        <PetIn x={px} y={py - 5} height={16 + state.player.stage * 2.4} stage={state.player.stage} {...lookOf(state.settings)} />
      </g>
    </svg>
  );
}

function StopRow({ s }: { s: Stop }) {
  const { state } = useGame();
  const p = state.player;
  const done = s.level <= p.level;
  const look = lookOf(state.settings);
  return (
    <div className={`li trail-row ${done ? "done" : ""}`}>
      <span className="lv-badge">LV {s.level}</span>
      <div className="grow">
        {s.rewards.map((r) => (
          <div key={r.kind + r.id} className="tr-reward">
            <RewardPic r={r} look={look} stage={p.stage} />
            <span>
              {r.kind === "title" ? t("New title: {title}", { title: t(r.name) }) : t(r.name)}
              {r.kind === "evolve" && done && <span className="small muted"> · {t(formName(state.settings.pet_species, Number(r.id)))}</span>}
            </span>
          </div>
        ))}
      </div>
      <span className="small ink2 nowrap">{done ? "✓" : away(s.level, p.level)}</span>
    </div>
  );
}

export function TrailTab() {
  const { state } = useGame();
  const [all, setAll] = useState(false);
  const p = state.player;
  const ahead = TRAIL.filter((s) => s.level > p.level);
  const behind = TRAIL.filter((s) => s.level <= p.level).reverse();
  const next = ahead[0];
  return (
    <div className="grid2">
      <Panel title={t("🥾 The trail")} right={<span className="chip xp">LV {p.level}</span>}>
        <p className="small ink2">
          {next
            ? t("{n} XP to the next reward. Gold stones bring something new, and every level drops a chest.", { n: fmt(Math.max(0, xpAt(next.level) - p.xp)) })
            : t("You've walked the whole trail. Every level still drops a chest!")}
        </p>
        <TrailMap now={p.level} />
      </Panel>
      <div>
        {ahead.length > 0 && (
          <Panel title={t("🎁 Coming up")}>
            <div className="list">
              {(all ? ahead : ahead.slice(0, 8)).map((s) => (
                <StopRow key={s.level} s={s} />
              ))}
            </div>
            {!all && ahead.length > 8 && (
              <button className="linkbtn" onClick={() => setAll(true)}>
                {t("Show all {n}", { n: ahead.length })}
              </button>
            )}
          </Panel>
        )}
        {behind.length > 0 && (
          <Panel title={t("✅ Already yours")}>
            <div className="list">
              {behind.map((s) => (
                <StopRow key={s.level} s={s} />
              ))}
            </div>
          </Panel>
        )}
      </div>
    </div>
  );
}

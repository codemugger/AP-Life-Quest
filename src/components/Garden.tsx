// The year garden: one tile for every day played, a bed for each month. Tap a bed to look closer.
import { useState } from "react";
import { addDays, dateText, prettyDate, WEEKDAY_SHORT, weekday, weekdayShort } from "../../shared/dates";
import { GRADES, type Grade } from "../../shared/garden";
import type { Garden } from "../../shared/types";
import { t, tp } from "../i18n";
import { useServer } from "../store";
import { fmt } from "../util";
import { rects, type Px } from "./px";
import { Empty, Modal, Panel } from "./ui";

const TILE: Px[][] = [
  [[2, 3, 1, 1, "#8a5a3c"], [5, 5, 1, 1, "#8a5a3c"]],
  [[3, 4, 1, 3, "#3a8f48"], [4, 3, 1, 1, "#7ad37a"], [2, 3, 1, 1, "#7ad37a"]],
  [[3, 2, 2, 5, "#3a8f48"], [1, 3, 2, 2, "#4fae5a"], [5, 2, 2, 2, "#4fae5a"], [2, 5, 1, 1, "#4fae5a"]],
  [[3, 4, 1, 3, "#3a8f48"], [5, 5, 1, 1, "#4fae5a"], [2, 1, 3, 3, "#ff8fc1"], [1, 2, 5, 1, "#ff8fc1"], [3, 2, 1, 1, "#ffffff"]],
  [[3, 5, 2, 2, "#3a8f48"], [1, 1, 6, 4, "#ffc93c"], [2, 0, 4, 6, "#ffc93c"], [3, 2, 2, 2, "#ffffff"], [0, 6, 1, 1, "#ffe066"], [7, 0, 1, 1, "#ffe066"]],
  [[1, 2, 6, 4, "#5ab8ff"], [2, 1, 4, 6, "#5ab8ff"], [2, 3, 2, 1, "#d9f0ff"], [5, 1, 2, 1, "#4fae5a"]],
];

/** One day's tile, 8 × 8 units with its corner at (x, y). */
function Tile({ grade, x = 0, y = 0 }: { grade: number; x?: number; y?: number }) {
  const soil = grade < 2;
  return (
    <g transform={`translate(${x} ${y})`}>
      {rects([[0, 0, 8, 8, soil ? "#a9764f" : "#8fce7a"], [0, 7, 8, 1, soil ? "#8a5a3c" : "#6fb562"], ...(TILE[grade] ?? TILE[0])])}
    </g>
  );
}

export function TilePic({ grade, className }: { grade: number | null; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 8 8" shapeRendering="crispEdges" aria-hidden="true">
      {grade === null ? <rect width="8" height="8" className="gd-empty" /> : <Tile grade={grade} />}
    </svg>
  );
}

export const gradeName = (g: number) => t(GRADES[Math.max(0, Math.min(5, g))].name);

type Day = { grade: number; n: number };

/** The days of a month with the empty squares before the 1st (weeks start on Monday). */
function monthDays(year: number, m: number): { date: string; col: number; row: number }[] {
  const first = `${year}-${String(m + 1).padStart(2, "0")}-01`;
  const lead = weekday(first);
  const out: { date: string; col: number; row: number }[] = [];
  for (let d = first, i = lead; d.slice(0, 7) === first.slice(0, 7); d = addDays(d, 1), i++) out.push({ date: d, col: i % 7, row: Math.floor(i / 7) });
  return out;
}

const inBloom = (g: number) => g === 3 || g === 4;

export default function GardenTab() {
  const [year, setYear] = useState<number | null>(null);
  const [month, setMonth] = useState<number | null>(null);
  const { data, error } = useServer<Garden>(`garden${year ? `?year=${year}` : ""}`);
  if (!data) return <Panel>{error ? <Empty emoji="📡">{error}</Empty> : <p className="muted">{t("Loading…")}</p>}</Panel>;
  const days = new Map<string, Day>(data.days.map(([d, grade, n]) => [d, { grade, n }]));
  const all = [...days.values()];
  const bloom = all.filter((d) => inBloom(d.grade)).length;
  return (
    <>
      <Panel
        title={t("🌷 Garden of {year}", { year: data.year })}
        right={
          data.first_year < data.last_year ? (
            <span className="row" style={{ gap: 6 }}>
              <button className="btn xs" disabled={data.year <= data.first_year} onClick={() => setYear(data.year - 1)} aria-label={t("Earlier year")}>
                ◀
              </button>
              <button className="btn xs" disabled={data.year >= data.last_year} onClick={() => setYear(data.year + 1)} aria-label={t("Later year")}>
                ▶
              </button>
            </span>
          ) : undefined
        }
      >
        <p className="small ink2">{t("Every day you play plants a tile. It only counts what you got done, never calories or weight. Tap a month to look closer.")}</p>
        <div className="row wrap gd-sum">
          <span className="chip good">{tp(bloom, "🌸 {n} day in bloom", "🌸 {n} days in bloom")}</span>
          <span className="chip warn">{t("🌟 {n} golden", { n: all.filter((d) => d.grade === 4).length })}</span>
          <span className="chip">{t("✅ {n} quests done", { n: fmt(all.reduce((a, d) => a + d.n, 0)) })}</span>
        </div>
        <div className="gd-beds">
          {Array.from({ length: 12 }, (_, m) => {
            const list = monthDays(data.year, m);
            const played = list.filter((d) => days.has(d.date));
            const name = dateText(list[0].date, { month: "short" });
            return (
              <button key={m} className="gd-bed" disabled={!played.length} onClick={() => setMonth(m)} aria-label={t("{month}: {n} days in bloom", { month: dateText(list[0].date, { month: "long" }), n: played.filter((d) => inBloom(days.get(d.date)!.grade)).length })}>
                <span className="gd-name">{name}</span>
                <svg viewBox="0 0 62 53" shapeRendering="crispEdges" aria-hidden="true">
                  {list.map((d) => {
                    const day = days.get(d.date);
                    return day ? <Tile key={d.date} grade={day.grade} x={d.col * 9} y={d.row * 9} /> : <rect key={d.date} x={d.col * 9} y={d.row * 9} width="8" height="8" className="gd-empty" />;
                  })}
                </svg>
              </button>
            );
          })}
        </div>
        <div className="gd-legend">
          {GRADES.map((g) => (
            <span key={g.grade}>
              <TilePic grade={g.grade} /> {t(g.name)}
            </span>
          ))}
        </div>
      </Panel>
      {month !== null && <MonthModal year={data.year} month={month} days={days} onClose={() => setMonth(null)} />}
    </>
  );
}

function MonthModal({ year, month, days, onClose }: { year: number; month: number; days: Map<string, Day>; onClose: () => void }) {
  const list = monthDays(year, month);
  const [pick, setPick] = useState(() => list.filter((d) => days.has(d.date)).at(-1)?.date ?? "");
  const day = days.get(pick);
  return (
    <Modal title={dateText(list[0].date, { month: "long", year: "numeric" })} onClose={onClose}>
      <div className="gd-month">
        {WEEKDAY_SHORT.map((d, i) => (
          <span key={d} className="tiny muted center">
            {weekdayShort(i)}
          </span>
        ))}
        {list.map((d, i) => {
          const x = days.get(d.date);
          return (
            <button
              key={d.date}
              className={d.date === pick ? "on" : ""}
              style={i === 0 ? { gridColumnStart: d.col + 1 } : undefined}
              disabled={!x}
              onClick={() => setPick(d.date)}
              aria-label={x ? `${prettyDate(d.date)}: ${gradeName(x.grade)}` : prettyDate(d.date)}
            >
              <TilePic grade={(x?.grade as Grade | undefined) ?? null} />
              <span>{Number(d.date.slice(8))}</span>
            </button>
          );
        })}
      </div>
      {day && (
        <p className="gd-day" aria-live="polite">
          <b>{prettyDate(pick)}</b> · {gradeName(day.grade)} · {tp(day.n, "{n} quest done", "{n} quests done")}
        </p>
      )}
    </Modal>
  );
}

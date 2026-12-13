// Body → 🔮 30-day EMA planner: what eating more today does to your 30-day calorie EMA and its band,
// how much more keeps you in your band, and where a steady intake takes you over the next days.
// Also the band chip (🟢 Good … 🟤 Emergency) and the editor for your own bands.
import { useMemo, useState, type ReactNode } from "react";
import { addDays, prettyDate } from "../../shared/dates";
import {
  bandOf,
  bandRange,
  bandsOf,
  bandsProblem,
  bandUpto,
  cleanBands,
  DEFAULT_EMA_BANDS,
  MAX_BANDS,
  maxTotalWithin,
  projectEma,
  whatIfToday,
  type EmaBand,
} from "../../shared/emaplan";
import { textOn } from "../../shared/themes";
import { useGame } from "../store";
import { fmt, series } from "../util";
import { Modal, Panel } from "./ui";
import "../emaplan.css";

const shortDay = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("en-SG", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const num = (s: string) => (s.trim() === "" ? 0 : Math.max(0, Math.round(Number(s) || 0)));

/** A band as a coloured chip, e.g. 🟢 Good. */
export function BandChip({ band, small }: { band: EmaBand; small?: boolean }) {
  return (
    <span className={`chip band-chip ${small ? "sm" : ""}`} style={{ background: band.color, color: textOn(band.color) }}>
      {band.emoji} {band.name}
    </span>
  );
}

/** The chip for an EMA value with your bands (nothing when there's no EMA yet). */
export function EmaChip({ value, bands }: { value: number | null; bands: EmaBand[] }) {
  return value === null ? null : <BandChip band={bandOf(value, bands).band} />;
}

export function EmaPlanner({ budget }: { budget: number | null }) {
  const { state, logDate } = useGame();
  const bands = bandsOf(state.settings.ema_bands);
  const cals = series(state, "calories");
  // the day you're logging (yesterday during grace hours, if chosen); never behind a later entry
  const day = cals.some((c) => c.date > logDate) ? state.today : logDate;
  const dayWord = day === state.today ? "today" : day === addDays(state.today, -1) ? "yesterday" : prettyDate(day);
  const [extra, setExtra] = useState("");
  const [days, setDays] = useState("7");
  const [perDay, setPerDay] = useState(() => String(budget ?? 1800));
  const [editing, setEditing] = useState(false);

  const prior = useMemo(() => cals.filter((c) => c.date < day).map((c) => c.value), [cals, day]);
  const current = cals.find((c) => c.date === day)?.value ?? null;
  const more = num(extra);
  const x = whatIfToday({ prior, current, extra: more });
  const nowBand = x.now === null ? null : bandOf(x.now, bands);
  const afterBand = bandOf(x.after, bands);

  // how much more keeps you in the band you're in now (or the first band, before any log)
  const stayIdx = nowBand?.index ?? 0;
  const upto = bandUpto(bands, stayIdx);
  const maxTotal = upto === null ? null : maxTotalWithin(x.prev, upto);
  const room = maxTotal === null ? null : maxTotal - (current ?? 0);

  // the next days at a steady intake (if nothing is logged for the day yet and no what-if, it counts as day 1)
  const n = Math.min(60, Math.max(1, Math.round(Number(days) || 7)));
  const k = num(perDay);
  const fromToday = current === null && more === 0;
  const start = fromToday ? x.prev : x.after;
  const firstDay = fromToday ? day : addDays(day, 1);
  const proj = projectEma(start, k, n);
  const startBand = start === null ? null : bandOf(start, bands);
  const endBand = bandOf(proj[proj.length - 1], bands);
  const reached = proj.findIndex((e) => bandOf(e, bands).index === endBand.index);

  return (
    <Panel title="🔮 30-day EMA planner" right={<button className="btn sm" onClick={() => setEditing(true)}>🎨 Bands</button>}>
      <div className="ema-plan">
        <div className="ema-today">
          <label className="ema-more">
            <span>More to eat {dayWord}</span>
            <span className="row" style={{ gap: 6 }}>
              <input className="input" type="number" inputMode="numeric" min={0} step={50} placeholder="0" value={extra} onChange={(e) => setExtra(e.target.value)} aria-label={`More kcal to eat ${dayWord}`} />
              <span className="small ink2">kcal</span>
            </span>
          </label>
          <div className="row wrap" style={{ gap: 4 }}>
            {[300, 500, 1000].map((v) => (
              <button key={v} type="button" className="btn xs" onClick={() => setExtra(String(more + v))}>
                +{fmt(v)}
              </button>
            ))}
            {more > 0 && (
              <button type="button" className="btn xs" onClick={() => setExtra("")}>
                Clear
              </button>
            )}
          </div>
        </div>

        <dl className="ema-rows">
          <dt>Calories {dayWord}</dt>
          <dd>
            {current === null ? <span className="muted">nothing logged yet</span> : <b>{fmt(current)}</b>}
            {more > 0 && (
              <>
                {" "}
                → <b>{fmt(x.total)}</b> kcal
              </>
            )}
            {more === 0 && current !== null && " kcal"}
          </dd>
          <dt>30-day EMA</dt>
          <dd>
            {x.now === null ? <span className="muted">–</span> : <b>{fmt(x.now)}</b>} {nowBand && <BandChip band={nowBand.band} small />}
            {more > 0 && (
              <>
                {" "}
                → <b>{fmt(x.after)}</b> <BandChip band={afterBand.band} small />
                {x.now !== null && <span className="small ink2"> (+{fmt(x.after - x.now)})</span>}
              </>
            )}
          </dd>
        </dl>

        {room !== null && nowBand !== null && (
          <p className={`ema-room ${more > room ? "over" : ""}`}>
            {more > room ? (
              <>
                ⚠️ That's {fmt(more - room)} kcal past the limit: {fmt(room)} more is the most that keeps you <BandChip band={nowBand.band} small />.
              </>
            ) : (
              <>
                ✅ Up to <b>{fmt(room)}</b> more kcal {dayWord} keeps you <BandChip band={nowBand.band} small />
                {more > 0 && <> ({fmt(room - more)} left after this)</>}.
              </>
            )}
          </p>
        )}
        {room === null && nowBand !== null && upto !== null && <p className="ema-room over">⚠️ Even eating nothing more {dayWord} can't keep you <BandChip band={nowBand.band} small />.</p>}

        <div className="ema-ahead">
          <div className="row wrap" style={{ gap: 6, alignItems: "center" }}>
            <span>Next</span>
            <input className="input ema-num" type="number" inputMode="numeric" min={1} max={60} value={days} onChange={(e) => setDays(e.target.value)} aria-label="Days ahead" />
            <span>days at</span>
            <input className="input ema-num wide" type="number" inputMode="numeric" min={0} step={50} value={perDay} onChange={(e) => setPerDay(e.target.value)} aria-label="kcal a day" />
            <span>kcal a day:</span>
          </div>
          <p className="ema-end">
            EMA on {shortDay(addDays(firstDay, n - 1))}: <b>{fmt(proj[proj.length - 1])}</b> <BandChip band={endBand.band} small />
            {startBand && startBand.index !== endBand.index && reached >= 0 && (
              <span className="small ink2">
                {" "}
                · {endBand.index < startBand.index ? "back in" : "into"} {endBand.band.name} from {shortDay(addDays(firstDay, reached))}
              </span>
            )}
            {startBand && startBand.index === endBand.index && <span className="small ink2"> · stays {endBand.band.name} all {n === 1 ? "day" : `${n} days`}</span>}
          </p>
          <div className="ema-days" role="list" aria-label="EMA day by day">
            {proj.map((e, i) => {
              const b = bandOf(e, bands).band;
              return (
                <span key={i} role="listitem" className="ema-day" style={{ borderColor: b.color }} title={`${shortDay(addDays(firstDay, i))}: ${fmt(e)} (${b.name})`}>
                  <span className="d">{shortDay(addDays(firstDay, i)).replace(/ \w+$/, "")}</span>
                  <span className="v">
                    {b.emoji} {fmt(e)}
                  </span>
                </span>
              );
            })}
          </div>
          <p className="tiny muted" style={{ marginBottom: 0 }}>
            Eating {fmt(k)} a day, your EMA heads toward {fmt(k)}. Assumes you log every day ({fromToday ? `starting ${dayWord}` : `after ${dayWord}`}); a day you don't log doesn't move it.
          </p>
        </div>

        <div className="ema-legend">
          {bands.map((b, i) => (
            <span key={i} className={nowBand?.index === i ? "on" : ""}>
              <BandChip band={b} small /> <span className="tiny ink2">{bandRange(bands, i, (v) => fmt(v))}</span>
            </span>
          ))}
        </div>
      </div>
      {editing && <BandsEditor bands={bands} onClose={() => setEditing(false)} />}
    </Panel>
  );
}

type Draft = { from: string; name: string; emoji: string; color: string };
const toDraft = (bs: EmaBand[]): Draft[] => bs.map((b) => ({ ...b, from: String(b.from) }));

/** Your bands: names, emoji, colours and where each starts; add or remove; back to the 6 defaults. */
function BandsEditor({ bands, onClose }: { bands: EmaBand[]; onClose: () => void }) {
  const { act, busy } = useGame();
  const [draft, setDraft] = useState<Draft[]>(() => toDraft(bands));
  const [error, setError] = useState<ReactNode>(null);
  const parsed = draft.map((d) => ({ ...d, from: Number(d.from) }));
  const sorted = [...parsed].sort((a, b) => a.from - b.from);
  const set = (i: number, patch: Partial<Draft>) => setDraft(draft.map((d, j) => (j === i ? { ...d, ...patch } : d)));
  const save = async () => {
    const problem = bandsProblem(sorted.map((b) => ({ ...b, from: Number.isFinite(b.from) ? b.from : -1 })));
    if (problem) return setError(problem);
    await act("settings", { ema_bands: cleanBands(sorted) }, "PUT")
      .then(onClose)
      .catch(() => {});
  };
  const add = () => {
    const top = Math.max(...parsed.map((b) => (Number.isFinite(b.from) ? b.from : 0)));
    setDraft([...draft, { from: String(top + 1000), name: "New band", emoji: "⚪", color: "#9e9e9e" }]);
  };
  return (
    <Modal
      title="🎨 30-day EMA bands"
      onClose={onClose}
      wide
      actions={
        <>
          <button className="btn" onClick={() => (setDraft(toDraft(DEFAULT_EMA_BANDS)), setError(null))}>
            ↺ My 6 bands
          </button>
          <button className="btn good" disabled={busy} onClick={save}>
            Save bands
          </button>
        </>
      }
    >
      <p className="small ink2" style={{ marginTop: 0 }}>
        Each band starts at a whole kcal and runs until the next one starts. Your EMA is judged on the number you see (2,300.4 shows as 2,300). The first band always starts at 0.
      </p>
      <div className="band-rows">
        <div className="band-row head tiny muted" aria-hidden="true">
          <span>Emoji</span>
          <span>Name</span>
          <span>Colour</span>
          <span>Starts at</span>
          <span />
        </div>
        {draft.map((d, i) => {
          const at = sorted.findIndex((b) => b === parsed[i]);
          const end = bandUpto(sorted, at);
          // no range while the starts clash (the save explains why)
          const range = Number.isFinite(parsed[i].from) && (end === null || end >= sorted[at].from) ? bandRange(sorted, at, (v) => fmt(v)) : "";
          return (
            <div key={i} className="band-row">
              <input className="input" value={d.emoji} onChange={(e) => set(i, { emoji: e.target.value })} aria-label={`Band ${i + 1} emoji`} />
              <input className="input" value={d.name} maxLength={24} onChange={(e) => set(i, { name: e.target.value })} aria-label={`Band ${i + 1} name`} />
              <input type="color" value={d.color} onChange={(e) => set(i, { color: e.target.value })} aria-label={`Band ${i + 1} colour`} />
              <input
                className="input"
                type="number"
                inputMode="numeric"
                min={0}
                step={50}
                value={d.from}
                disabled={i === 0 && d.from === "0"}
                onChange={(e) => set(i, { from: e.target.value })}
                aria-label={`Band ${i + 1} starts at (kcal)`}
              />
              <button type="button" className="btn xs" disabled={draft.length <= 2} onClick={() => setDraft(draft.filter((_, j) => j !== i))} aria-label={`Remove ${d.name || "band"}`}>
                🗑
              </button>
              <span className="band-range tiny ink2">
                <BandChip band={{ ...parsed[i], from: 0 }} small /> {range && range.replace(/( and up)?$/, " kcal$1")}
              </span>
            </div>
          );
        })}
      </div>
      {draft.length < MAX_BANDS && (
        <button type="button" className="btn sm" onClick={add} style={{ marginTop: 8 }}>
          ＋ Add band
        </button>
      )}
      {error && <p className="ema-room over">⚠️ {error}</p>}
    </Modal>
  );
}

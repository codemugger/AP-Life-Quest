// Body: weight / BMI / calories at a glance, charts, and every tracker (built-in + custom).
import { useEffect, useMemo, useState } from "react";
import { addDays, prettyDate } from "../../shared/dates";
import { bandsOf } from "../../shared/emaplan";
import { bmi, bmiBand, ema, healthyRange, sma } from "../../shared/health";
import type { Metric } from "../../shared/types";
import { api, g } from "../api";
import { useGame } from "../store";
import { BarChart, LineChart, Spark, type Pt } from "../components/charts";
import { EmaChip, EmaPlanner } from "../components/EmaPlanner";
import { Editor } from "../components/Editor";
import { ImportHistory } from "../components/ImportHistory";
import { LogValue } from "../components/QuestRow";
import { Empty, HelpLink, Panel, Seg } from "../components/ui";
import { t, tx } from "../i18n";
import { bodyTrends } from "../insights";
import { fmt, latest, series, valueOn } from "../util";

type Range = "30" | "90" | "365" | "1826" | "all";

export default function Body() {
  const { state, logDate } = useGame();
  const s = state.settings;
  const weightM = state.metrics.find((m) => m.key === "weight")!;
  const calM = state.metrics.find((m) => m.key === "calories")!;
  const w = latest(state, "weight");
  const wSeries = series(state, "weight");
  const weekAgo = [...wSeries].reverse().find((v) => v.date <= addDays(state.today, -7));
  const b = w ? bmi(w.value, s.height_m) : null;
  const band = b ? bmiBand(b) : null;
  const cals = series(state, "calories");
  const ema30 = useMemo(() => ema(cals.map((c) => c.value), 30), [cals]);
  const dma3 = useMemo(() => sma(cals.map((c) => c.value), 3), [cals]);
  const todayCal = valueOn(state, "calories", logDate);
  const [range, setRange] = useState<Range>("90");
  const [all, setAll] = useState<Pt[] | null>(null);
  const [edit, setEdit] = useState<Partial<Metric> | null>(null);
  const [logFor, setLogFor] = useState<Metric | null>(null);
  const [table, setTable] = useState<string | null>(null);
  const shown = state.metrics.find((m) => m.key === table); // (none, or its tracker was just deleted)
  const [importFor, setImportFor] = useState<Metric | null>(null);
  // the whole weight history (the game state only carries the last ~400 days)
  const lastWeigh = wSeries.length ? wSeries[wSeries.length - 1].date + wSeries[wSeries.length - 1].value : "";
  useEffect(() => {
    let live = true;
    api<Pt[]>(g("history/weight"))
      .then((r) => live && setAll(r))
      .catch(() => live && setAll(null));
    return () => {
      live = false;
    };
  }, [lastWeigh]);

  const wData: Pt[] = range === "all" ? (all ?? wSeries) : (Number(range) > 365 ? (all ?? wSeries) : wSeries).filter((v) => v.date >= addDays(state.today, -Number(range)));
  const [hLo, hHi] = healthyRange(s.height_m);
  const target = weightM?.target;

  return (
    <>
      <div className="page-head">
        <h1>{t("💗 Body")} <HelpLink to="body" /></h1>
        <span className="small ink2">{t("Height {h} m · BMI uses Singapore (Asian) cut-offs", { h: fmt(s.height_m, 2) })}</span>
      </div>
      <div className="grid3" style={{ marginBottom: 6 }}>
        <Panel className="tight">
          <div className="stat-tile">
            <span className="label">{t("⚖️ Weight")}</span>
            <span className="value">{w ? `${fmt(w.value, 1)} kg` : "–"}</span>
            {w && weekAgo && (
              <span className={`delta ${w.value <= weekAgo.value ? "good" : "bad"}`}>
                {t("{arrow} {n} kg vs a week ago", { arrow: w.value - weekAgo.value <= 0 ? "▼" : "▲", n: fmt(Math.abs(w.value - weekAgo.value), 1) })}
              </span>
            )}
            {target && w && <span className="delta muted">{t("{n} kg to goal ({target} kg)", { n: fmt(Math.max(0, w.value - target), 1), target })}</span>}
          </div>
        </Panel>
        <Panel className="tight">
          <div className="stat-tile">
            <span className="label">🧮 BMI</span>
            <span className="value">{b ? fmt(b, 1) : "–"}</span>
            {band && (
              <span className={`chip ${band.tone === "good" ? "good" : band.tone === "bad" ? "bad" : "warn"}`} style={{ alignSelf: "flex-start" }}>
                {band.emoji} {t(band.label)}
              </span>
            )}
            <span className="delta muted">{t("Healthy: {lo}–{hi} kg", { lo: fmt(hLo, 1), hi: fmt(hHi, 1) })}</span>
          </div>
        </Panel>
        <Panel className="tight">
          <div className="stat-tile">
            <span className="label">🍱 {t("Calories {day}", { day: t(logDate === state.today ? "today" : "yesterday") })}</span>
            <span className="value">{todayCal !== null ? fmt(todayCal) : "–"}</span>
            {calM?.target && <span className={`delta ${todayCal !== null && todayCal > calM.target ? "bad" : "good"}`}>{t("budget {n} kcal", { n: fmt(calM.target) })}</span>}
          </div>
        </Panel>
        <Panel className="tight">
          <div className="stat-tile">
            <span className="label">📉 {t("30-day EMA")}</span>
            <span className="value">{ema30.length ? fmt(ema30[ema30.length - 1]) : "–"}</span>
            {ema30.length > 0 && (
              <span style={{ alignSelf: "flex-start" }}>
                <EmaChip value={ema30[ema30.length - 1]} bands={bandsOf(s.ema_bands)} />
              </span>
            )}
            <span className="delta muted">3DMA {dma3.length ? fmt(dma3[dma3.length - 1]) : "–"} kcal</span>
          </div>
        </Panel>
      </div>

      <EmaPlanner budget={calM?.target ?? null} />

      <div className="grid2">
        <Panel
          title={t("⚖️ Weight")}
          right={<Seg<Range> options={[{ id: "30", label: t("30d") }, { id: "90", label: t("90d") }, { id: "365", label: t("1y") }, { id: "1826", label: t("5y") }, { id: "all", label: t("All") }]} value={range} onChange={setRange} />}
        >
          {wData.length ? (
            <>
              <LineChart
                data={wData}
                color="var(--violet)"
                unit="kg"
                label={t("Weight over time")}
                refs={target ? [{ value: target, label: t("goal {n} kg", { n: target }), color: "var(--good)" }] : []}
                band={{ from: hLo, to: hHi, color: "var(--mint)", label: t("healthy") }}
              />
              <div className="legend">
                <span><i className="line" style={{ background: "var(--violet)" }} /> {t("Weight")}</span>
                <span><i style={{ background: "var(--mint)", opacity: 0.4 }} /> {t("Healthy BMI range")}</span>
                {target && <span><i className="dash" /> {t("Goal")}</span>}
              </div>
            </>
          ) : (
            <Empty emoji="⚖️">
              {tx("Log your first weigh-in on the Camp page, or {link}.", {
                link: (
                  <button className="linkbtn" onClick={() => setImportFor(weightM)}>
                    {t("import your history")}
                  </button>
                ),
              })}
            </Empty>
          )}
        </Panel>
        <Panel title={t("🍱 Calories · last 30 days")}>
          {cals.length ? (
            <>
              <BarChart
                data={cals}
                days={30}
                end={state.today}
                unit="kcal"
                target={calM?.target}
                label={t("Daily calories")}
                colorOf={(v) => (calM?.target && v > calM.target ? "var(--coral)" : "var(--mint)")}
                trend={{ data: cals.map((c, i) => ({ date: c.date, value: ema30[i] })), color: "var(--violet)", label: "30EMA" }}
              />
              <div className="legend">
                <span><i style={{ background: "var(--mint)" }} /> {t("Within budget")}</span>
                <span><i style={{ background: "var(--coral)" }} /> {t("Over budget")}</span>
                <span><i className="line" style={{ background: "var(--violet)" }} /> {t("30-day EMA")}</span>
                <span><i className="dash" /> {t("Budget")}</span>
              </div>
            </>
          ) : (
            <Empty emoji="🍱">{t("No calories logged yet.")}</Empty>
          )}
        </Panel>
      </div>

      <Trends calories={cals} weights={wSeries} budget={calM?.target ?? null} />

      <Panel title={t("📈 Trackers")} right={<button className="btn sm primary" onClick={() => setEdit({})}>{t("＋ Tracker")}</button>}>
        <div className="list">
          {state.metrics
            .filter((m) => m.active)
            .map((m) => {
              const xs = series(state, m.key);
              const v = valueOn(state, m.key, logDate);
              const last = xs[xs.length - 1];
              return (
                <div className="li" key={m.key}>
                  <span style={{ fontSize: 24, width: 30 }}>{m.emoji}</span>
                  <div className="grow">
                    <div className="row" style={{ gap: 4 }}>
                      <b>{m.name}</b>
                      <button className="linkbtn tiny" onClick={() => setTable(table === m.key ? null : m.key)}>
                        {t("history")}
                      </button>
                      <button className="linkbtn tiny" onClick={() => setEdit(m)} aria-label={t("Edit {name}", { name: m.name })}>
                        {t("edit")}
                      </button>
                      <button className="linkbtn tiny" onClick={() => setImportFor(m)} aria-label={t("Import {name} history", { name: m.name })}>
                        {t("import")}
                      </button>
                    </div>
                    <div className="small ink2">
                      {v !== null
                        ? t(logDate === state.today ? "{value} today" : "{value} yesterday", { value: `${fmt(v, m.decimals)} ${m.unit}` })
                        : last
                          ? t("last {value} · {date}", { value: `${fmt(last.value, m.decimals)} ${m.unit}`, date: prettyDate(last.date) })
                          : t("no data yet")}
                      {m.target !== null && ` · ${t("target {n}", { n: fmt(m.target, m.decimals) })}`}
                      {m.mode === "add" && state.totals[m.key] ? ` · ${t("total {value}", { value: `${fmt(state.totals[m.key], 0)} ${m.unit}` })}` : ""}
                    </div>
                  </div>
                  <span className="hide-sm">
                    <Spark data={xs.slice(-14).map((x) => x.value)} />
                  </span>
                  <button className="btn sm good" onClick={() => setLogFor(m)}>
                    {t("Log")}
                  </button>
                </div>
              );
            })}
        </div>
        {shown && <HistoryTable metric={shown} />}
        {state.metrics.some((m) => !m.active) && (
          <details className="fold" style={{ marginTop: 8 }}>
            <summary className="small">{t("Hidden trackers")}</summary>
            <div className="row wrap">
              {state.metrics
                .filter((m) => !m.active)
                .map((m) => (
                  <button key={m.key} className="btn sm" onClick={() => setEdit(m)}>
                    {m.emoji} {m.name}
                  </button>
                ))}
            </div>
          </details>
        )}
      </Panel>
      {edit && <Editor entity="metrics" row={edit as Record<string, unknown>} onClose={() => setEdit(null)} />}
      {logFor && <LogValue metric={logFor} date={logDate} onClose={() => setLogFor(null)} />}
      {all && <YearByYear data={all} height={s.height_m} />}
      {importFor && (
        <ImportHistory
          metric={importFor}
          onClose={() => setImportFor(null)}
          onDone={() => {
            if (importFor.key !== "weight") return;
            setAll(null);
            setRange("all");
            void api<Pt[]>(g("history/weight")).then(setAll).catch(() => {});
          }}
        />
      )}
    </>
  );
}

function HistoryTable({ metric }: { metric: Metric }) {
  const { state } = useGame();
  const [fix, setFix] = useState<string | null>(null);
  const rows = series(state, metric.key).slice(-60).reverse();
  return (
    <div className="inset" style={{ marginTop: 12 }}>
      <div className="row between">
        <b>
          {metric.emoji} {t("{name}: last {n} entries", { name: metric.name, n: rows.length })}
        </b>
        <span className="tiny muted">{t("tap a row to fix it")}</span>
      </div>
      <div className="list" style={{ maxHeight: 320, overflowY: "auto" }}>
        {rows.map((r) => (
          <button key={r.date} className="li" onClick={() => setFix(r.date)} style={{ background: "none", border: 0, cursor: "pointer", textAlign: "left", width: "100%", borderBottom: "2px dashed var(--grid)" }}>
            <span className="grow">{prettyDate(r.date)}</span>
            <span className="num">
              {fmt(r.value, metric.decimals)} {metric.unit}
            </span>
          </button>
        ))}
        {!rows.length && <div className="muted small">{t("No entries yet.")}</div>}
      </div>
      {fix && <LogValue metric={{ ...metric, mode: "set" }} date={fix} fixedDay onClose={() => setFix(null)} />}
    </div>
  );
}

/** Weigh-ins per year with average, lightest and heaviest (shown once there's more than a year). */
function YearByYear({ data, height }: { data: Pt[]; height: number }) {
  const years = useMemo(() => {
    const by = new Map<string, number[]>();
    for (const p of data) by.set(p.date.slice(0, 4), [...(by.get(p.date.slice(0, 4)) ?? []), p.value]);
    return [...by.entries()].reverse().map(([y, v]) => ({ y, n: v.length, avg: v.reduce((a, x) => a + x, 0) / v.length, lo: Math.min(...v), hi: Math.max(...v) }));
  }, [data]);
  if (years.length < 2) return null;
  return (
    <Panel title={t("📅 Weight year by year")}>
      <div style={{ overflowX: "auto" }}>
        <table className="mini-table wide">
          <thead>
            <tr>
              <th>{t("Year")}</th>
              <th className="num">{t("Weigh-ins")}</th>
              <th className="num">{t("Average")}</th>
              <th className="num">{t("Lightest")}</th>
              <th className="num">{t("Heaviest")}</th>
              <th className="num">{t("Avg BMI")}</th>
            </tr>
          </thead>
          <tbody>
            {years.map((r) => {
              const band = bmiBand(bmi(r.avg, height));
              return (
                <tr key={r.y}>
                  <td>
                    <b>{r.y}</b>
                  </td>
                  <td className="num">{r.n}</td>
                  <td className="num">{fmt(r.avg, 1)} kg</td>
                  <td className="num">{fmt(r.lo, 1)}</td>
                  <td className="num">{fmt(r.hi, 1)}</td>
                  <td className="num" title={t(band.label)}>
                    {fmt(bmi(r.avg, height), 1)} {band.emoji}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

/** Calories and weight in a few plain lines: what's improving, what's creeping up, and how fast. */
function Trends({ calories, weights, budget }: { calories: Pt[]; weights: Pt[]; budget: number | null }) {
  const { state } = useGame();
  const { lines, take } = bodyTrends({ calories, weights, budget, today: state.today, bands: state.settings.ema_bands });
  return (
    <Panel title={t("📊 Trends · past week & month")}>
      <ul className="trend-list">
        {lines.map((l) => (
          <li key={l.text} className={`tone-${l.tone}`}>
            <span className="ico">{l.icon}</span>
            <span>{l.text}</span>
          </li>
        ))}
      </ul>
      {take && (
        <div className={`trend-take ${take.tone}`}>
          {take.icon} {take.text}
        </div>
      )}
    </Panel>
  );
}

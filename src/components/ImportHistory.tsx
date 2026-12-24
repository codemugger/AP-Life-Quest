// Import a tracker's past values (e.g. years of weigh-ins) from Excel, CSV or pasted cells.
import { useMemo, useState } from "react";
import { prettyDate } from "../../shared/dates";
import type { Metric } from "../../shared/types";
import { t, tp, tx } from "../i18n";
import { guessColumns, guessMonthFirst, parseDate, parseNumber, parseText, parseXlsx, pickRows, type Table } from "../importer";
import { useGame } from "../store";
import { fmt } from "../util";
import { Field, Modal, Seg } from "./ui";

const MAX_ROWS = 5000;
const colName = (i: number) => String.fromCharCode(65 + (i % 26)).repeat(Math.floor(i / 26) + 1);

export function ImportHistory({ metric, onClose, onDone }: { metric: Metric; onClose: () => void; onDone?: () => void }) {
  const { state, act, busy } = useGame();
  const [table, setTable] = useState<Table | null>(null);
  const [source, setSource] = useState("");
  const [paste, setPaste] = useState("");
  const [cols, setCols] = useState({ date: 0, value: 1 });
  const [monthFirst, setMonthFirst] = useState(false);
  const [overwrite, setOverwrite] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = (tb: Table, from: string) => {
    if (!tb.length) return setErr(t("Nothing found in there"));
    setErr(null);
    setTable(tb);
    setSource(from);
    const c = guessColumns(tb, [metric.name, metric.key, metric.unit, metric.key === "weight" ? "mass" : ""]);
    setCols(c);
    setMonthFirst(guessMonthFirst(tb.map((r) => r[c.date] ?? "")));
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      const buf = new Uint8Array(await f.arrayBuffer());
      const zip = buf[0] === 0x50 && buf[1] === 0x4b;
      load(zip ? parseXlsx(buf) : parseText(new TextDecoder().decode(buf)), f.name);
    } catch (e) {
      setErr(/\.xls$/i.test(f.name) ? t("Old .xls files aren't supported: save it as .xlsx or CSV first") : (e as Error).message || t("Couldn't read that file"));
    }
  };

  const picked = useMemo(() => (table ? pickRows(table, cols.date, cols.value, monthFirst, state.today) : null), [table, cols, monthFirst, state.today]);
  const rows = picked?.rows ?? [];
  const vals = rows.map((r) => r.value);
  const existing = new Set(state.values.filter((v) => v.metric_key === metric.key).map((v) => v.date));
  const clash = rows.filter((r) => existing.has(r.date)).length;
  const width = table ? Math.max(...table.map((r) => r.length)) : 0;
  // label each column by its header (skipping one-cell title rows), else its first value
  const head = (i: number) =>
    table!.find((r) => r[i] && r.filter(Boolean).length > 1 && !parseDate(r[i]) && parseNumber(r[i]) === null)?.[i] ?? table!.find((r) => r[i])?.[i] ?? "";
  const colOpts = Array.from({ length: width }, (_, i) => ({ i, label: `${colName(i)}: ${head(i).slice(0, 18)}` }));

  const run = async () => {
    try {
      await act(`metrics/${metric.key}/import`, { rows, overwrite });
      onDone?.();
      onClose();
    } catch {}
  };

  return (
    <Modal
      title={t("📥 Import {name} history", { name: `${metric.emoji} ${metric.name}` })}
      onClose={onClose}
      wide
      actions={
        <>
          {table && (
            <button className="btn" style={{ marginRight: "auto" }} onClick={() => setTable(null)}>
              {t("← Start over")}
            </button>
          )}
          <button className="btn" onClick={onClose}>
            {t("Cancel")}
          </button>
          <button className="btn good" disabled={busy || !rows.length || rows.length > MAX_ROWS} onClick={run}>
            {rows.length ? t("Import {n} days", { n: fmt(rows.length) }) : t("Import days")}
          </button>
        </>
      }
    >
      {!table ? (
        <>
          <p className="small ink2" style={{ marginTop: 0 }}>
            {t(
              "Bring in past {name} values from a spreadsheet: one row per day, with a date column and a {unit} column. Headers, titles and notes are skipped. Old days go into your history and charts only (no AP or quests).",
              { name: metric.name.toLowerCase(), unit: metric.unit || t("value") },
            )}
          </p>
          <Field label={t("Excel (.xlsx) or CSV file")}>
            <input className="input" type="file" accept=".xlsx,.csv,.tsv,.txt,text/csv" onChange={(e) => void onFile(e.target.files?.[0])} />
          </Field>
          <Field label={t("…or paste cells")} help={t("Select the date and value columns in Excel or Google Sheets, copy, and paste here.")}>
            <textarea className="input" rows={5} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={"31/10/2016\t58\n07/11/2016\t57.5"} />
          </Field>
          <button className="btn sm" disabled={!paste.trim()} onClick={() => load(parseText(paste), t("pasted cells"))}>
            {t("Read pasted cells")}
          </button>
        </>
      ) : (
        <>
          <div className="small ink2" style={{ marginBottom: 8 }}>
            {tx("From {source}", { source: <b>{source}</b> })}
          </div>
          {width > 2 && (
            <div className="row wrap" style={{ gap: 10 }}>
              <Field label={t("Date column")}>
                <select className="input" value={cols.date} onChange={(e) => setCols({ ...cols, date: Number(e.target.value) })}>
                  {colOpts.map((o) => (
                    <option key={o.i} value={o.i}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t("{name} column", { name: metric.name })}>
                <select className="input" value={cols.value} onChange={(e) => setCols({ ...cols, value: Number(e.target.value) })}>
                  {colOpts.map((o) => (
                    <option key={o.i} value={o.i}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          )}
          <Field group label={t("Dates are written")}>
            <Seg options={[{ id: "dm", label: t("day/month (31/10)") }, { id: "md", label: t("month/day (10/31)") }]} value={monthFirst ? "md" : "dm"} onChange={(v) => setMonthFirst(v === "md")} />
          </Field>
          {rows.length ? (
            <div className="inset">
              <b>
                {t("{n} days · {from} → {to}", { n: fmt(rows.length), from: prettyDate(rows[0].date), to: prettyDate(rows[rows.length - 1].date) })}
              </b>
              <div className="small ink2">
                {fmt(Math.min(...vals), metric.decimals)}–{fmt(Math.max(...vals), metric.decimals)} {metric.unit}
                {picked!.skipped > 0 && ` · ${tp(picked!.skipped, "{n} line skipped (no date or number)", "{n} lines skipped (no date or number)")}`}
                {picked!.repeats > 0 && ` · ${tp(picked!.repeats, "{n} date listed twice (the later row is used)", "{n} dates listed twice (the later row is used)")}`}
              </div>
              <table className="mini-table" style={{ marginTop: 6 }}>
                <tbody>
                  {(rows.length > 6 ? [...rows.slice(0, 3), null, ...rows.slice(-3)] : rows).map((r, i) =>
                    r ? (
                      <tr key={r.date}>
                        <td>{prettyDate(r.date)}</td>
                        <td className="num">
                          {fmt(r.value, metric.decimals)} {metric.unit}
                        </td>
                      </tr>
                    ) : (
                      <tr key={`gap${i}`}>
                        <td className="muted">⋮</td>
                        <td />
                      </tr>
                    ),
                  )}
                </tbody>
              </table>
              {rows.length > MAX_ROWS && <div className="small neg">{t("That's more than {n} days: split it into smaller files.", { n: fmt(MAX_ROWS) })}</div>}
            </div>
          ) : (
            <div className="alert">{t("No rows with both a date and a number. Try the other columns or date order.")}</div>
          )}
          {clash > 0 && (
            <Field group label={t("{n} of these days already have a value in the app", { n: clash })}>
              <Seg options={[{ id: "keep", label: t("Keep the app's") }, { id: "replace", label: t("Use the file's") }]} value={overwrite ? "replace" : "keep"} onChange={(v) => setOverwrite(v === "replace")} />
            </Field>
          )}
          {metric.key === "weight" && (
            <p className="tiny muted">
              {t("BMI uses your height in Settings → Profile ({h} m). Weight goals keep their current starting weight.", { h: fmt(state.settings.height_m, 2) })}
            </p>
          )}
        </>
      )}
      {err && <div className="alert">{err}</div>}
    </Modal>
  );
}

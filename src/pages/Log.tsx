// Adventure log: every AP/XP/HP change this season, with undo (void) and manual adjustments.
// The headings are game days (what an entry counts for); each line shows the real date and time it was made.
import { Fragment, useMemo, useState } from "react";
import { prettyDate, storedWhen } from "../../shared/dates";
import { N, t } from "../i18n";
import { useGame } from "../store";
import { Field, HelpLink, Modal, Panel, Seg, useSolo } from "../components/ui";
import { fmt } from "../util";

type Filter = "all" | "earn" | "spend" | "penalty";
/** Kinds of log entries the server writes, as shown under each line. */
const KINDS: Record<string, string> = {
  earn: N("earn"),
  spend: N("spend"),
  penalty: N("penalty"),
  bonus: N("bonus"),
  loot: N("loot"),
  faint: N("faint"),
  adjust: N("adjust"),
};

export default function Log() {
  const { state, act } = useGame();
  const [filter, setFilter] = useState<Filter>("all");
  const [adj, setAdj] = useState(false);
  const tz = state.settings.timezone;
  const rows = useMemo(
    () =>
      state.ledger
        .filter((l) =>
          filter === "all"
            ? true
            : filter === "earn"
              ? l.ap > 0 || l.xp > 0
              : filter === "spend"
                ? l.kind === "spend" || (l.source === "shop" && l.ap < 0)
                : l.kind === "penalty" || l.kind === "faint" || l.hp < 0,
        )
        // newest day first, newest entry first within it: something ticked today for yesterday belongs under
        // yesterday, instead of starting a second heading for the same day
        .sort((a, b) => (a.date === b.date ? b.id - a.id : a.date < b.date ? 1 : -1)),
    [state.ledger, filter],
  );
  let lastDate = "";
  return (
    <>
      <div className="page-head">
        <h1>{t("📜 Adventure log")} <HelpLink to="log" /></h1>
        <button className="btn primary" onClick={() => setAdj(true)}>
          {t("± Adjust")}
        </button>
      </div>
      <Panel>
        <div className="row between wrap" style={{ marginBottom: 8 }}>
          <Seg<Filter>
            options={[
              { id: "all", label: t("All") },
              { id: "earn", label: t("Earned") },
              { id: "spend", label: t("Spent") },
              { id: "penalty", label: t("Ouch") },
            ]}
            value={filter}
            onChange={setFilter}
          />
          <span className="small muted">
            {t("latest {n} entries", { n: state.ledger.length })} · {tz === "Asia/Singapore" ? t("Singapore time") : tz}
          </span>
        </div>
        <div className="list">
          {rows.map((l) => {
            const head = l.date !== lastDate;
            lastDate = l.date;
            return (
              // (a Fragment, not a div: the row styles need the row directly inside the list)
              <Fragment key={l.id}>
                {head && (
                  <div className="px-font tiny muted" style={{ padding: "12px 0 4px" }}>
                    {prettyDate(l.date)}
                  </div>
                )}
                <div className={`li ${l.voided ? "voided" : ""}`}>
                  <div className="grow">
                    <div>{l.description}</div>
                    <div className="tiny muted">
                      {KINDS[l.kind] ? t(KINDS[l.kind]) : l.kind}
                      {l.crit ? ` · ${t("critical")}` : ""}
                      {" · "}
                      <span className="log-when">{storedWhen(l.ts, tz)}</span>
                    </div>
                  </div>
                  <div className="num small" style={{ textAlign: "right", minWidth: 70 }}>
                    {l.ap !== 0 && <div className={l.ap > 0 ? "pos" : "neg"}>{l.ap > 0 ? "+" : ""}{fmt(l.ap)} AP</div>}
                    {l.xp !== 0 && <div style={{ color: "var(--violet)" }}>{l.xp > 0 ? "+" : ""}{fmt(l.xp)} XP</div>}
                    {l.hp !== 0 && <div className={l.hp > 0 ? "pos" : "neg"}>{l.hp > 0 ? "+" : ""}{l.hp} HP</div>}
                  </div>
                  {!l.voided && (
                    <button
                      className="btn xs"
                      aria-label={t("Void entry")}
                      title={t("Void (undo) this entry")}
                      onClick={() => confirm(t("Void “{entry}”? Its AP/XP/HP will be reversed.", { entry: l.description ?? "" })) && act(`ledger/${l.id}/void`).catch(() => {})}
                    >
                      ↩
                    </button>
                  )}
                </div>
              </Fragment>
            );
          })}
        </div>
      </Panel>
      {adj && <Adjust onClose={() => setAdj(false)} />}
    </>
  );
}

function Adjust({ onClose }: { onClose: () => void }) {
  const { act } = useGame();
  const [ap, setAp] = useState("");
  const [xp, setXp] = useState("");
  const [hp, setHp] = useState("");
  const [desc, setDesc] = useState("");
  const solo = useSolo();
  return (
    <Modal
      title={t("± Manual adjustment")}
      onClose={onClose}
      actions={
        <>
          <button className="btn" onClick={onClose}>
            {t("Cancel")}
          </button>
          <button
            className="btn good"
            onClick={() =>
              void solo(() => act("ledger/adjust", { ap: Number(ap) || 0, xp: Number(xp) || 0, hp: Number(hp) || 0, description: desc }).then(onClose))
            }
          >
            {t("Apply")}
          </button>
        </>
      }
    >
      <p className="small ink2">{t("For one-off rewards (a coaching gig, a rebate, a big win) or corrections. Use negative numbers to deduct.")}</p>
      <Field label={t("Reason")}>
        <input className="input" value={desc} onChange={(e) => setDesc(e.target.value)} placeholder={t("e.g. G-Scheme rebate: coaching at CFS")} />
      </Field>
      <div className="row">
        <Field label="AP">
          <input className="input" type="number" inputMode="numeric" value={ap} onChange={(e) => setAp(e.target.value)} />
        </Field>
        <Field label="XP">
          <input className="input" type="number" inputMode="numeric" value={xp} onChange={(e) => setXp(e.target.value)} />
        </Field>
        <Field label="HP">
          <input className="input" type="number" inputMode="numeric" value={hp} onChange={(e) => setHp(e.target.value)} />
        </Field>
      </div>
    </Modal>
  );
}

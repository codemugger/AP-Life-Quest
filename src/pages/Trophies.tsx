// Trophy room: achievements (with progress), lifetime stats and the Hall of Fame of past seasons.
import { useState } from "react";
import { prettyDate, storedDate } from "../../shared/dates";
import type { Achievement } from "../../shared/types";
import { N, t, tp } from "../i18n";
import { useGame } from "../store";
import { Editor } from "../components/Editor";
import { IconOrEmoji } from "../components/Media";
import { Bar, HelpLink, Panel } from "../components/ui";
import { fmt } from "../util";

const TIERS: Record<string, string> = { bronze: N("Bronze tier"), silver: N("Silver tier"), gold: N("Gold tier"), platinum: N("Platinum tier") };

export default function Trophies() {
  const { state, act } = useGame();
  const [edit, setEdit] = useState<Partial<Achievement> | null>(null);
  const list = state.achievements.filter((a) => a.active);
  const unlocked = list.filter((a) => a.unlocked_at).length;
  const st = state.stats;
  const p = state.player;
  return (
    <>
      <div className="page-head">
        <h1>{t("🏆 Trophy room")} <HelpLink to="trophies" /></h1>
        <button className="btn primary" onClick={() => setEdit({})}>
          {t("＋ Custom achievement")}
        </button>
      </div>
      <Panel title={`${state.season.name}`} right={<span className="chip">{t("since {date}", { date: prettyDate(state.season.started_at) })}</span>}>
        <div className="grid3">
          {[
            ["🏅", t("Achievements"), `${unlocked}/${list.length}`],
            ["⭐", t("Level"), `${p.level} ${p.title}`],
            ["🔥", t("Best streak"), tp(p.best_streak, "{n} day", "{n} days")],
            ["✅", t("Quests done"), fmt(st.quests_done)],
            ["🌟", t("Perfect days"), fmt(st.perfect_days)],
            ["🎁", t("Chests opened"), fmt(st.chests_opened)],
            ["🍀", t("Critical hits"), fmt(st.crits)],
            ["⚔️", t("Bosses beaten"), fmt(st.sprints_won)],
          ].map(([e, l, v]) => (
            <div className="stat-tile" key={l} style={{ padding: "6px 2px" }}>
              <span className="label">
                {e} {l}
              </span>
              <span className="value" style={{ fontSize: 20 }}>
                {v}
              </span>
            </div>
          ))}
        </div>
      </Panel>
      <div className="cards" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))" }}>
        {list.map((a) => {
          const secret = a.hidden && !a.unlocked_at;
          const [cur, target] = a.progress ?? [1, 1];
          return (
            <div key={a.id} className={`panel tight trophy tier-${a.tier} ${a.unlocked_at ? "" : "locked"}`} style={{ margin: 4 }}>
              <div className="t-emoji">{secret ? "❓" : <IconOrEmoji images={a.images} emoji={a.emoji} size={40} />}</div>
              <div className="t-name">{secret ? t("Secret") : a.name}</div>
              <div className="tiny ink2">{secret ? t("Keep playing…") : a.description}</div>
              <div className="tier-bar" title={TIERS[a.tier] ? t(TIERS[a.tier]) : a.tier} />
              {a.unlocked_at ? (
                <span className="tiny muted">✓ {prettyDate(storedDate(a.unlocked_at, state.settings.timezone))}</span>
              ) : !secret && a.progress && target > 1 ? (
                <div style={{ width: "100%" }}>
                  <Bar value={cur} max={target} thin kind="gold" seg={false} />
                  <span className="tiny muted num">
                    {fmt(cur, cur % 1 ? 1 : 0)}/{fmt(target)}
                  </span>
                </div>
              ) : null}
              {!a.unlocked_at && a.rule.includes('"manual"') && (
                <button className="btn xs gold" onClick={() => confirm(t("Claim “{name}”? Be honest!", { name: a.name })) && act(`achievements/${a.id}/claim`).catch(() => {})}>
                  {t("Claim")}
                </button>
              )}
              {a.past_seasons > 0 && <span className="tiny muted">{t("×{n} past seasons", { n: a.past_seasons })}</span>}
              <span className="tiny muted">
                +{a.ap} AP
                <button className="linkbtn tiny" onClick={() => setEdit(a)}>
                  {t("edit")}
                </button>
              </span>
            </div>
          );
        })}
      </div>
      <Panel title={t("🏛️ Hall of Fame")}>
        {state.seasons.filter((s) => s.ended_at).length ? (
          <div className="list">
            {state.seasons
              .filter((s) => s.ended_at)
              .reverse()
              .map((s) => {
                const sum = s.summary ? JSON.parse(s.summary) : {};
                return (
                  <div className="li" key={s.id} style={{ alignItems: "flex-start" }}>
                    <span style={{ fontSize: 26 }}>🏛️</span>
                    <div className="grow">
                      <b>{s.name}</b>{" "}
                      <span className="small muted">
                        {prettyDate(s.started_at)} → {prettyDate(s.ended_at!)}
                      </span>
                      <div className="small ink2">
                        {t("Lv {level} · {ap} AP earned · {quests} quests · best streak {streak} · {n} achievements", {
                          level: sum.level,
                          ap: fmt(sum.ap_earned),
                          quests: fmt(sum.quests_done),
                          streak: sum.best_streak,
                          n: sum.achievements,
                        })}
                        {sum.weight_start ? ` · ${t("weight {from} → {to} kg", { from: fmt(sum.weight_start, 1), to: fmt(sum.weight_end, 1) })}` : ""}
                      </div>
                    </div>
                  </div>
                );
              })}
          </div>
        ) : (
          <p className="small muted" style={{ margin: 0 }}>
            {t("When you start a New Game+ (Settings), this season is archived here with its stats.")}
          </p>
        )}
      </Panel>
      {edit && <Editor entity="achievements" row={edit as Record<string, unknown>} onClose={() => setEdit(null)} />}
    </>
  );
}

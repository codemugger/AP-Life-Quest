// Quest board: dailies, weeklies, habits, to-dos (+ archive). Everything editable.
import { useState } from "react";
import { WEEKDAY_SHORT, weekdayShort } from "../../shared/dates";
import { PRIORITIES, PRIORITY_ORDER, priorityOf } from "../../shared/priority";
import { N, t } from "../i18n";
import { sortTodos } from "../util";
import type { Quest } from "../../shared/types";
import { useGame } from "../store";
import { Editor } from "../components/Editor";
import { QuestRow } from "../components/QuestRow";
import { Empty, HelpLink, Panel, Seg, Tabs } from "../components/ui";

type Tab = "daily" | "weekly" | "habit" | "todo" | "archived";

const BLURB: Record<Tab, string> = {
  daily: N(
    "Due on chosen days: weekdays, every N days or weeks (e.g. alternate Sundays), monthly (e.g. the 26th or the 2nd Sunday) or yearly. Missing one costs HP when the day closes. Linked ones tick themselves when you log a tracker.",
  ),
  weekly: N("Do them N times per week. Checked every Sunday night."),
  habit: N("Tap any time. Good habits pay out; bad habits cost AP and HP. Habits with a unit (e.g. coaching hours) pay per unit."),
  todo: N(
    "One-off quests, sorted by the Eisenhower matrix. Give one a priority and a due date and missing the deadline costs HP (🔥 also its AP, and 🔥/📅 keep hurting each late day). Finishing late pays half; 📅 done early pays +25%.",
  ),
  archived: N("Paused and finished quests. ↩ brings one back, ✎ edits it, 🗑 deletes it forever (what it earned stays in your log and stats)."),
};

/** The quest type as shown on an archived quest. */
const TYPE_WORD: Record<string, string> = { daily: N("daily"), weekly: N("weekly"), habit: N("habit"), todo: N("todo") };

export default function Quests({ sub }: { sub?: string }) {
  const { state, logDate, setLogDate, act } = useGame();
  const [tab, setTab] = useState<Tab>(sub && sub in BLURB ? (sub as Tab) : "daily");
  const [edit, setEdit] = useState<Partial<Quest> | null>(null);
  const active = state.quests.filter((q) => q.active);
  const list =
    tab === "archived"
      ? state.quests.filter((q) => !q.active)
      : active.filter((q) => q.type === tab).sort((a, b) => (tab === "todo" ? Number(isDone(a)) - Number(isDone(b)) : 0));
  function isDone(q: Quest) {
    return state.log.some((l) => l.quest_id === q.id);
  }
  const doneTodos = active.filter((q) => q.type === "todo" && isDone(q)).length;
  const count = (type: Tab) => active.filter((q) => q.type === type).length;

  return (
    <>
      <div className="page-head">
        <h1>
          {t("⚔️ Quest board")} <HelpLink to="quests" />
        </h1>
        <div className="row">
          {state.editable.length > 1 && (
            <Seg options={state.editable.map((d) => ({ id: d, label: t(d === state.today ? "Today" : "Yesterday") }))} value={logDate} onChange={setLogDate} />
          )}
          <button className="btn primary" onClick={() => setEdit({ type: tab === "archived" ? "daily" : tab })}>
            {t("＋ New")}
          </button>
        </div>
      </div>
      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "daily", label: t("Dailies {n}", { n: count("daily") }) },
          { id: "weekly", label: t("Weeklies {n}", { n: count("weekly") }) },
          { id: "habit", label: t("Habits {n}", { n: count("habit") }) },
          { id: "todo", label: t("To-dos {n}", { n: count("todo") }) },
          { id: "archived", label: t("Archive") },
        ]}
      />
      <Panel>
        <p className="small ink2" style={{ marginTop: 0 }}>
          {t(BLURB[tab])}
        </p>
        {tab === "todo" && <TodoMatrix list={list} date={logDate} isDone={isDone} onEdit={setEdit} />}
        <div className="qlist">
          {(tab === "todo" ? [] : list).map((q) =>
            tab === "archived" ? (
              <div className="quest archived-row" key={q.id}>
                <div className="q-emoji faded">{q.emoji}</div>
                <div className="q-body faded">
                  <div className="q-title">{q.title}</div>
                  <div className="small muted">{t(TYPE_WORD[q.type] ?? q.type)}</div>
                </div>
                <button className="btn xs" onClick={() => act(`data/quests/${q.id}`, { active: 1 }, "PUT").catch(() => {})} title={t("Bring it back")} aria-label={t("Restore {title}", { title: q.title })}>
                  ↩
                </button>
                <button className="btn xs" onClick={() => setEdit(q)} aria-label={t("Edit {title}", { title: q.title })}>
                  ✎
                </button>
                <button
                  className="btn xs danger"
                  aria-label={t("Delete {title} forever", { title: q.title })}
                  title={t("Delete forever")}
                  onClick={() => confirm(t("Delete “{title}” forever? What it earned stays in your log and stats.", { title: q.title })) && act(`data/quests/${q.id}`, {}, "DELETE").catch(() => {})}
                >
                  🗑
                </button>
              </div>
            ) : (
              <div key={q.id}>
                <QuestRow q={q} date={logDate} onEdit={() => setEdit(q)} />
                {q.type === "daily" && !q.repeat_rule && q.days !== "1111111" && (
                  <div className="tiny muted" style={{ margin: "2px 0 0 52px" }}>
                    {WEEKDAY_SHORT.flatMap((_, i) => (q.days[i] === "1" ? [weekdayShort(i)] : [])).join(" · ")}
                  </div>
                )}
              </div>
            ),
          )}
          {!list.length && tab !== "todo" && (
            <Empty emoji="🗡️">
              {t("Nothing here yet.")}{" "}
              {tab !== "archived" && (
                <button className="linkbtn" onClick={() => setEdit({ type: tab })}>
                  {t("Add one?")}
                </button>
              )}
            </Empty>
          )}
        </div>
        {tab === "archived" && list.length > 1 && (
          <div className="row" style={{ justifyContent: "flex-end", marginTop: 10 }}>
            <button
              className="btn sm danger"
              onClick={() =>
                confirm(t("Delete all {n} archived quests forever? What they earned stays in your log and stats.", { n: list.length })) &&
                act("quests/delete-archived", { confirm: true }).catch(() => {})
              }
            >
              {t("🗑 Delete all {n} archived", { n: list.length })}
            </button>
          </div>
        )}
        {tab === "todo" && doneTodos > 0 && (
          <div className="row" style={{ justifyContent: "flex-end", marginTop: 10 }}>
            <button className="btn sm" onClick={() => act("quests/clear-done").catch(() => {})}>
              {t("Archive {n} finished", { n: doneTodos })}
            </button>
          </div>
        )}
      </Panel>
      {edit && <Editor entity="quests" row={edit as Record<string, unknown>} onClose={() => setEdit(null)} />}
    </>
  );
}

/** To-dos laid out as the Eisenhower matrix (urgent × important), then unsorted and finished ones. */
function TodoMatrix({ list, date, isDone, onEdit }: { list: Quest[]; date: string; isDone: (q: Quest) => boolean; onEdit: (q: Partial<Quest>) => void }) {
  const open = sortTodos(list.filter((q) => !isDone(q)));
  const finished = list.filter(isDone);
  const unsorted = open.filter((q) => !priorityOf(q.priority));
  const rows = (qs: Quest[]) => qs.map((q) => <QuestRow key={q.id} q={q} date={date} onEdit={() => onEdit(q)} />);
  return (
    <>
      <div className="matrix">
        {PRIORITY_ORDER.map((p) => {
          const qs = open.filter((q) => q.priority === p);
          const info = PRIORITIES[p];
          return (
            <section key={p} className={`quad prio-${p}`}>
              <div className="quad-head">
                <b>
                  {info.emoji} {t(info.label)}
                </b>
                <span className="tiny ink2">{t(info.quadrant)}</span>
                <span className="grow" />
                <button className="btn xs" onClick={() => onEdit({ type: "todo", priority: p, hp_penalty: info.hp })} aria-label={t("New {priority} to-do", { priority: t(info.label) })}>
                  ＋
                </button>
              </div>
              <div className="qlist">{rows(qs)}</div>
              {!qs.length && <div className="tiny muted quad-empty">{t("Nothing here")}</div>}
            </section>
          );
        })}
      </div>
      {unsorted.length > 0 && (
        <>
          <h3 className="board-label">{t("Not sorted yet (no penalty)")}</h3>
          <div className="qlist">{rows(unsorted)}</div>
        </>
      )}
      {finished.length > 0 && (
        <>
          <h3 className="board-label">{t("Done ✓")}</h3>
          <div className="qlist">{rows(finished)}</div>
        </>
      )}
    </>
  );
}

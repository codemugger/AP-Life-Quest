// Journey: life goals (milestones / tracker / manual), sprint boss raids, life events, and how far you've
// come: the trail, the year garden, life skills and postcards.
import { useEffect, useState } from "react";
import { daysBetween, prettyDate } from "../../shared/dates";
import type { Goal, LifeEvent, Sprint } from "../../shared/types";
import { t, tp } from "../i18n";
import { useGame } from "../store";
import { Editor } from "../components/Editor";
import { Gallery, IconOrEmoji, LinkButton, MediaImg } from "../components/Media";
import { Rich } from "../components/Rich";
import { parseImages } from "../media";
import { Bar, Empty, HelpLink, Modal, Panel, Tabs, useSolo } from "../components/ui";
import { fmt, latest, relDay } from "../util";
import GardenTab from "../components/Garden";
import PostcardsTab from "../components/Postcards";
import SkillsTab from "../components/Skills";
import { TrailTab } from "../components/Trail";

const TABS = ["goals", "sprints", "events", "trail", "garden", "skills", "postcards"] as const;
type Tab = (typeof TABS)[number];

export default function Journey({ sub }: { sub?: string }) {
  const [tab, setTab] = useState<Tab>(TABS.find((x) => x === sub) ?? "goals");
  const [edit, setEdit] = useState<{ entity: string; row: Record<string, unknown> } | null>(null);
  const open = (entity: string, row: object = {}) => setEdit({ entity, row: row as Record<string, unknown> });
  // tapping a tab only rewrites the address, so a link back to the first one has to switch the tab here
  useEffect(() => {
    const follow = () => setTab((now) => TABS.find((x) => x === location.hash.split("/")[2]) ?? now);
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, []);
  return (
    <>
      <div className="page-head">
        <h1>{t("🗺️ Journey")} <HelpLink to={tab === "goals" || tab === "sprints" || tab === "events" ? "journey" : "grow"} /></h1>
        {(tab === "goals" || tab === "sprints" || tab === "events") && (
          <button className="btn primary" onClick={() => open(tab)}>
            {tab === "goals" ? t("＋ New goal") : tab === "sprints" ? t("＋ New sprint") : t("＋ New event")}
          </button>
        )}
      </div>
      <Tabs<Tab>
        value={tab}
        onChange={(id) => {
          setTab(id);
          history.replaceState(null, "", `#/journey/${id}`);
        }}
        tabs={[
          { id: "goals", label: t("🎯 Goals") },
          { id: "sprints", label: t("⚔️ Sprints") },
          { id: "events", label: t("📅 Events") },
          { id: "trail", label: t("🥾 Trail") },
          { id: "garden", label: t("🌷 Garden") },
          { id: "skills", label: t("🌱 Skills") },
          { id: "postcards", label: t("📮 Postcards") },
        ]}
      />
      {tab === "goals" && <Goals open={open} />}
      {tab === "sprints" && <Sprints open={open} />}
      {tab === "events" && <Events open={open} />}
      {tab === "trail" && <TrailTab />}
      {tab === "garden" && <GardenTab />}
      {tab === "skills" && <SkillsTab />}
      {tab === "postcards" && <PostcardsTab />}
      {edit && <Editor entity={edit.entity} row={edit.row} onClose={() => setEdit(null)} />}
    </>
  );
}

type Open = (entity: string, row?: object) => void;

/** Notes linked to a goal / sprint / event, plus a shortcut to write a new one. */
function LinkedNotes({ k, id }: { k: "goal_id" | "sprint_id" | "event_id"; id: number }) {
  const { state } = useGame();
  const notes = state.notes.filter((n) => n[k] === id);
  return (
    <div className="row wrap linked-notes">
      {notes.map((n) => (
        <a key={n.id} className="chip note-link" href={`#/notes/${n.id}`}>
          📝 {n.title || t("Untitled note")}
        </a>
      ))}
      <a className="linkbtn" href={`#/notes/new?${k}=${id}`}>
        {t("＋ note")}
      </a>
    </div>
  );
}

function Goals({ open }: { open: Open }) {
  const { state } = useGame();
  const active = state.goals.filter((g) => g.status === "active");
  const done = state.goals.filter((g) => g.status !== "active");
  return (
    <>
      <div className="grid2">
        {active.map((g) => (
          <GoalCard key={g.id} g={g} open={open} />
        ))}
      </div>
      {!active.length && (
        <Panel>
          <Empty emoji="🎯">{t("What do you want to achieve in life? Big dreams become goals; goals become milestones and sprints.")}</Empty>
        </Panel>
      )}
      {done.length > 0 && (
        <Panel title={t("🏁 Completed & dropped")}>
          <div className="list">
            {done.map((g) => (
              <div className="li" key={g.id}>
                <span style={{ fontSize: 24 }}>{g.emoji}</span>
                <div className="grow">
                  <b>{g.title}</b>
                  <div className="small ink2">{g.status === "done" ? t("✅ done {date}", { date: g.completed_at ? prettyDate(g.completed_at) : "" }) : t("dropped")}</div>
                </div>
                <button className="btn xs" onClick={() => open("goals", g)}>
                  ✎
                </button>
              </div>
            ))}
          </div>
        </Panel>
      )}
    </>
  );
}

function GoalCard({ g, open }: { g: Goal; open: Open }) {
  const { state, act, busy } = useGame();
  const [ms, setMs] = useState("");
  const metric = g.metric_key ? state.metrics.find((m) => m.key === g.metric_key) : undefined;
  const now = g.metric_key ? latest(state, g.metric_key)?.value : undefined;
  const claimable = g.mode !== "metric" && g.pct >= 100;
  const solo = useSolo();
  const addMilestone = () =>
    void solo(async () => {
      if (!ms.trim()) return;
      await act("data/milestones", { goal_id: g.id, title: ms.trim(), ap: 20, sort: g.milestones.length });
      setMs("");
    });
  return (
    <Panel
      title={
        <>
          {g.emoji} {g.title}
        </>
      }
      right={
        <button className="btn xs" onClick={() => open("goals", g)} aria-label={t("Edit goal")}>
          ✎
        </button>
      }
    >
      {parseImages(g.images).length > 0 && (
        <div className="cover">
          <MediaImg id={parseImages(g.images)[0]} size="100%" />
        </div>
      )}
      <Rich text={g.description} className="small ink2" />
      {parseImages(g.images).length > 1 && <Gallery images={JSON.stringify(parseImages(g.images).slice(1))} title={g.title} />}
      {g.link && (
        <div style={{ margin: "4px 0 8px" }}>
          <LinkButton href={g.link} />
        </div>
      )}
      <div className="bar-label">
        <span>{Math.round(g.pct)}%</span>
        <span>{g.target_date ? `🎯 ${prettyDate(g.target_date)} (${relDay(g.target_date, state.today)})` : ""}</span>
      </div>
      <Bar value={g.pct} max={100} kind="gold" />
      {g.mode === "metric" && metric && (
        <p className="small">
          {metric.emoji} {g.start_value !== null ? fmt(g.start_value, metric.decimals) : t("start")} → <b>{now !== undefined ? fmt(now, metric.decimals) : "?"}</b> → {fmt(g.target_value, metric.decimals)} {metric.unit}
        </p>
      )}
      {g.mode === "manual" && (
        <div className="row wrap" style={{ marginTop: 8 }}>
          {[0, 25, 50, 75, 100].map((p) => (
            <button key={p} className={`btn xs ${g.progress === p ? "pressed" : ""}`} onClick={() => act(`data/goals/${g.id}`, { progress: p }, "PUT").catch(() => {})}>
              {p}%
            </button>
          ))}
        </div>
      )}
      {g.mode === "milestones" && (
        <div style={{ marginTop: 10 }}>
          {g.milestones.map((m) => (
            <label key={m.id} className="check" style={{ margin: "4px 0" }}>
              <input type="checkbox" checked={!!m.done_at} onChange={() => act(`milestones/${m.id}/toggle`).catch(() => {})} />
              <span className={m.done_at ? "muted" : ""} style={{ textDecoration: m.done_at ? "line-through" : undefined }}>
                {m.title}
              </span>
              <span className="chip ap">+{m.ap}</span>
              <button
                className="linkbtn"
                onClick={(e) => (e.preventDefault(), confirm(t("Remove “{title}”?", { title: m.title })) && act(`data/milestones/${m.id}`, {}, "DELETE").catch(() => {}))}
                aria-label={t("Remove milestone")}
              >
                ✕
              </button>
            </label>
          ))}
          <div className="row">
            <input className="input" placeholder={t("Add a milestone…")} value={ms} onChange={(e) => setMs(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addMilestone()} />
            <button className="btn sm" onClick={addMilestone}>
              {t("Add")}
            </button>
          </div>
        </div>
      )}
      <LinkedNotes k="goal_id" id={g.id} />
      <div className="row between" style={{ marginTop: 10 }}>
        <span className="small ink2">{t("Reward: {ap} AP · {xp} XP · legendary chest", { ap: g.ap, xp: g.xp })}</span>
        {claimable && (
          <button className="btn gold sm" disabled={busy} onClick={() => act(`goals/${g.id}/status`, { status: "done" }).catch(() => {})}>
            {t("🏆 Claim goal!")}
          </button>
        )}
      </div>
    </Panel>
  );
}

function Sprints({ open }: { open: Open }) {
  const { state, act, busy } = useGame();
  const remove = (sp: Sprint) =>
    confirm(t("Remove “{title}” from your battle history? The AP, XP and chests you won stay yours.", { title: sp.title })) &&
    act(`data/sprints/${sp.id}`, {}, "DELETE").catch(() => {});
  const active = state.sprints.filter((s) => s.status === "active");
  const past = state.sprints.filter((s) => s.status !== "active");
  return (
    <>
      <p className="small ink2" style={{ margin: "0 4px 12px" }}>
        {t("A sprint is a 1–4 week boss raid. Every task you finish hits the boss. Defeat it before the end date for an epic chest; if time runs out, the boss escapes.")}
      </p>
      <div className="grid2">
        {active.map((sp) => (
          <BossCard key={sp.id} sp={sp} open={open} />
        ))}
      </div>
      {!active.length && (
        <Panel>
          <Empty emoji="👾">{t("No boss to fight right now. Start a sprint to focus your next couple of weeks.")}</Empty>
        </Panel>
      )}
      {past.length > 0 && (
        <Panel title={t("📜 Battle history")}>
          <div className="list">
            {past.map((sp) => (
              <div className="li" key={sp.id}>
                <span style={{ fontSize: 24 }}>{sp.boss_emoji}</span>
                <div className="grow">
                  <b>{sp.title}</b> <span className="small muted">{t("vs {boss}", { boss: sp.boss })}</span>
                  <div className="small ink2">
                    {prettyDate(sp.start_date)} → {prettyDate(sp.end_date)}
                  </div>
                </div>
                <span className={`chip ${sp.status === "won" ? "good" : sp.status === "lost" ? "bad" : ""}`}>
                  {sp.status === "won" ? t("🏆 won") : sp.status === "lost" ? t("💨 escaped") : sp.status === "cancelled" ? t("cancelled") : sp.status}
                </span>
                <button className="btn xs" disabled={busy} onClick={() => remove(sp)} aria-label={t("Remove {title} from history", { title: sp.title })} title={t("Remove from history")}>
                  ✕
                </button>
              </div>
            ))}
          </div>
        </Panel>
      )}
    </>
  );
}

function BossCard({ sp, open }: { sp: Sprint; open: Open }) {
  const { state, act } = useGame();
  const [task, setTask] = useState("");
  const [hit, setHit] = useState(false);
  const total = sp.tasks.reduce((a, x) => a + x.dmg, 0);
  const dealt = sp.tasks.filter((x) => x.done_at).reduce((a, x) => a + x.dmg, 0);
  const left = daysBetween(state.today, sp.end_date);
  const solo = useSolo();
  const add = () =>
    void solo(async () => {
      const line = task.trim();
      if (!line) return;
      await act("data/sprint_tasks", { sprint_id: sp.id, title: line.replace(/\*+$/, "").trim(), dmg: line.endsWith("*") ? 2 : 1, sort: sp.tasks.length });
      setTask("");
    });
  return (
    <Panel
      title={<>⚔️ {sp.title}</>}
      right={
        <button className="btn xs" onClick={() => open("sprints", sp)} aria-label={t("Edit sprint")}>
          ✎
        </button>
      }
    >
      <div className="row" style={{ gap: 14 }}>
        <div className={`boss-emoji ${hit ? "hit" : ""}`}>
          <IconOrEmoji images={sp.images} emoji={sp.boss_emoji} size={64} />
        </div>
        <div className="grow">
          <b>{sp.boss}</b>
          <div className="bar-label" style={{ marginTop: 4 }}>
            <span>{t("Boss HP")}</span>
            <span className="num">
              {total - dealt}/{total}
            </span>
          </div>
          <Bar value={total - dealt} max={Math.max(1, total)} kind="bad" />
          <div className="small ink2" style={{ marginTop: 4 }}>
            {left > 0 ? tp(left, "{n} day left", "{n} days left") : left === 0 ? t("Last day!") : t("Overtime")} · {t("reward {ap} AP + epic chest", { ap: sp.ap })}
          </div>
        </div>
      </div>
      <div style={{ marginTop: 10 }}>
        {sp.tasks.map((tk) => (
          <label key={tk.id} className="check" style={{ margin: "4px 0" }}>
            <input
              type="checkbox"
              checked={!!tk.done_at}
              onChange={() => {
                if (!tk.done_at) {
                  setHit(true);
                  setTimeout(() => setHit(false), 450);
                }
                act(`sprint_tasks/${tk.id}/toggle`).catch(() => {});
              }}
            />
            <span style={{ textDecoration: tk.done_at ? "line-through" : undefined }} className={tk.done_at ? "muted" : ""}>
              {tk.title}
            </span>
            <span className="chip bad">💥{tk.dmg}</span>
          </label>
        ))}
        <div className="row">
          <input className="input" placeholder={t("Add a task (end with * for 2 damage)")} value={task} onChange={(e) => setTask(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} />
          <button className="btn sm" onClick={add}>
            {t("Add")}
          </button>
        </div>
      </div>
      <LinkedNotes k="sprint_id" id={sp.id} />
    </Panel>
  );
}

/** Event card: photos, story and link. */
function EventCard({ e, onClose, onEdit }: { e: LifeEvent; onClose: () => void; onEdit: () => void }) {
  const { state } = useGame();
  const ids = parseImages(e.images);
  return (
    <Modal
      title={<>{e.emoji} {e.title}</>}
      onClose={onClose}
      wide
      actions={
        <>
          <button className="btn" onClick={() => (onClose(), onEdit())}>
            {t("✎ Edit")}
          </button>
          <button className="btn primary" onClick={onClose}>
            {t("OK")}
          </button>
        </>
      }
    >
      {ids.length > 0 && (
        <div className="cover tall">
          <MediaImg id={ids[0]} size="100%" />
        </div>
      )}
      <p className="small ink2">
        {prettyDate(e.date)}
        {e.end_date ? ` → ${prettyDate(e.end_date)}` : ""} · {relDay(e.date, state.today)}
      </p>
      <Rich text={e.notes} />
      {ids.length > 1 && <Gallery images={e.images} title={e.title} />}
      {e.link && (
        <div style={{ marginTop: 8 }}>
          <LinkButton href={e.link} />
        </div>
      )}
      {!e.notes && !ids.length && <p className="small muted">{t("Add photos and the story by editing this event: it becomes a memory in your timeline.")}</p>}
      <LinkedNotes k="event_id" id={e.id} />
    </Modal>
  );
}

function Events({ open }: { open: Open }) {
  const { state } = useGame();
  const [view, setView] = useState<LifeEvent | null>(null);
  const upcoming = state.events.filter((e) => (e.end_date ?? e.date) >= state.today);
  const past = state.events.filter((e) => (e.end_date ?? e.date) < state.today).reverse();
  return (
    <div className="grid2">
      <Panel title={t("⏳ Coming up")}>
        {upcoming.length ? (
          <div className="list">
            {upcoming.map((e) => (
              <button key={e.id} className="li" onClick={() => setView(e)} style={{ background: "none", border: 0, borderBottom: "2px dashed var(--grid)", width: "100%", textAlign: "left", cursor: "pointer" }}>
                <IconOrEmoji images={e.images} emoji={e.emoji} size={36} className="ev-thumb" />
                <div className="grow">
                  <b>{e.title}</b>
                  <div className="small ink2">
                    {prettyDate(e.date)}
                    {e.end_date ? ` → ${prettyDate(e.end_date)}` : ""}
                  </div>
                </div>
                <span className="countdown">{e.date <= state.today ? t("NOW") : t("{n}d", { n: daysBetween(state.today, e.date) })}</span>
              </button>
            ))}
          </div>
        ) : (
          <Empty emoji="📅">{t("Trips, birthdays, competitions, exams… add something to look forward to!")}</Empty>
        )}
      </Panel>
      <Panel title={t("📸 Timeline")}>
        {past.length ? (
          <div className="list">
            {past.map((e) => (
              <button key={e.id} className="li" onClick={() => setView(e)} style={{ background: "none", border: 0, borderBottom: "2px dashed var(--grid)", width: "100%", textAlign: "left", cursor: "pointer" }}>
                <IconOrEmoji images={e.images} emoji={e.emoji} size={44} className="ev-thumb" />
                <div className="grow">
                  <b>{e.title}</b>
                  <div className="small ink2">
                    {prettyDate(e.date)} · {relDay(e.date, state.today)}
                  </div>
                  {e.notes && <div className="small ellipsis">{e.notes.replace(/[*\[\]]/g, "")}</div>}
                </div>
              </button>
            ))}
          </div>
        ) : (
          <Empty emoji="📸">{t("Past events and memories will collect here.")}</Empty>
        )}
      </Panel>
      {view && <EventCard e={view} onClose={() => setView(null)} onEdit={() => open("events", view)} />}
    </div>
  );
}

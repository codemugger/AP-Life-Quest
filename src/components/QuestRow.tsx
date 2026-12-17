// A single quest row (daily / weekly / habit / to-do) with the right button for its type.
import { useEffect, useState, type ReactElement } from "react";
import { addDays, daysBetween, prettyDate } from "../../shared/dates";
import { drainHp, priorityOf } from "../../shared/priority";
import { DIFFICULTY } from "../../shared/rules";
import { describeRepeat, parseRepeat } from "../../shared/schedule";
import type { Metric, Quest } from "../../shared/types";
import { api, g } from "../api";
import { st, t, tx } from "../i18n";
import { useGame } from "../store";
import { Check } from "../sprites";
import { doneOn, fmt, relDay, valueOn, weekCount } from "../util";
import { parseImages } from "../media";
import { Gallery, IconOrEmoji, LinkButton } from "./Media";
import { Rich } from "./Rich";
import { Field, Modal, RewardChips } from "./ui";

function questStreak(log: { quest_id: number; date: string }[], qid: number, date: string) {
  const days = new Set(log.filter((l) => l.quest_id === qid).map((l) => l.date));
  let n = 0;
  let d = days.has(date) ? date : addDays(date, -1);
  while (days.has(d)) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

export function QuestRow({ q, date, onEdit }: { q: Quest; date: string; onEdit?: () => void }) {
  const { state, act, busy: storeBusy } = useGame();
  const [mine, setBusy] = useState(false);
  const busy = mine || storeBusy;
  const [prompt, setPrompt] = useState<null | "metric" | "qty" | "card">(null);
  const logs = q.type === "todo" ? state.log.filter((l) => l.quest_id === q.id) : doneOn(state, q.id, date);
  const done = logs.length > 0;
  const metric = q.metric_key ? state.metrics.find((m) => m.key === q.metric_key) : undefined;
  const run = async (fn: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
    } catch {
    } finally {
      setBusy(false);
    }
  };
  const complete = (qty?: number) => run(() => act(`quests/${q.id}/complete`, { date, qty }));
  const undo = () => run(() => act(`quests/${q.id}/undo`, { date: q.type === "todo" ? undefined : date }));
  const bad = q.type === "habit" && q.polarity < 0;
  const streak = q.type === "daily" ? questStreak(state.log, q.id, date) : 0;
  const threshold = q.metric_value ?? metric?.target;
  const repeat = parseRepeat(q.repeat_rule);

  let button: ReactElement;
  if (q.type === "daily" || q.type === "todo") {
    if (metric && !done)
      button = (
        <button className={`qcheck ${mine ? "busy" : ""}`} disabled={busy} onClick={() => setPrompt("metric")} aria-label={t("Log {name}", { name: metric.name })}>
          <span style={{ fontSize: 20 }}>{metric.emoji}</span>
        </button>
      );
    else
      button = (
        <button
          className={`qcheck ${done ? (logs[0]?.auto ? "auto" : "on") : ""} ${mine ? "busy" : ""}`}
          disabled={busy}
          onClick={() => (done ? (logs[0]?.auto ? setPrompt("metric") : undo()) : complete())}
          aria-label={done ? t("Undo {title}", { title: q.title }) : t("Complete {title}", { title: q.title })}
          aria-pressed={done}
        >
          {done && <Check scale={3} />}
        </button>
      );
  } else if (q.type === "weekly") {
    button = (
      <div className="row" style={{ gap: 2 }}>
        {logs.length > 0 && (
          <button className="btn xs" onClick={undo} disabled={busy} aria-label={t("Undo one")}>
            ↩
          </button>
        )}
        <button className="btn sm good" onClick={() => complete()} disabled={busy}>
          +1
        </button>
      </div>
    );
  } else {
    button = (
      <div className="row" style={{ gap: 2 }}>
        {logs.length > 0 && (
          <button className="btn xs" onClick={undo} disabled={busy} aria-label={t("Undo last")}>
            ↩
          </button>
        )}
        <button className={`btn sm ${bad ? "danger" : "good"}`} onClick={() => (q.unit ? setPrompt("qty") : complete())} disabled={busy}>
          {bad ? "−" : "+"}
        </button>
      </div>
    );
  }

  const weekN = q.type === "weekly" ? weekCount(state, q.id, date) : 0;
  return (
    <div className={`quest ${done && (q.type === "daily" || q.type === "todo") ? "done" : ""} ${bad ? "bad-habit" : ""}`}>
      <button className="q-emoji" onClick={() => setPrompt("card")} aria-label={t("About {title}", { title: q.title })}>
        <IconOrEmoji images={q.images} emoji={q.emoji} size={32} />
      </button>
      <div className="q-body">
        <button className="q-title linkish" onClick={() => setPrompt("card")}>
          {q.title}
          {(q.notes || q.link || q.images) && <span className="tiny muted"> ›</span>}
        </button>
        <div className="q-meta">
          {bad ? (
            <RewardChips ap={q.ap} hp={q.hp_penalty} bad />
          ) : (
            <RewardChips ap={q.ap} xp={q.xp} hp={q.type === "daily" || q.type === "weekly" ? q.hp_penalty : 0} />
          )}
          {q.unit && <span className="chip">{t("per {unit}", { unit: st(q.unit) })}</span>}
          {metric && q.metric_op !== "logged" && threshold !== null && threshold !== undefined && (
            <span className="chip">
              {metric.emoji} {q.metric_op} {fmt(threshold, metric.decimals)} {metric.unit}
            </span>
          )}
          {metric && valueOn(state, metric.key, date) !== null && (
            <span className="chip good">
              {fmt(valueOn(state, metric.key, date), metric.decimals)} {metric.unit}
            </span>
          )}
          {q.type === "weekly" && (
            <span className={`chip ${weekN >= q.weekly_target ? "good" : ""}`}>
              {t("{n}/{target} this week", { n: weekN, target: q.weekly_target })}
            </span>
          )}
          {q.type === "habit" && logs.length > 0 && <span className="chip">{t("×{n} today", { n: logs.reduce((a, l) => a + l.qty, 0) })}</span>}
          {streak >= 2 && <span className="chip warn">🔥{streak}</span>}
          {q.type === "todo" && state.promises.some((p) => p.quest_id === q.id && p.date === state.today) && (
            <span className="chip promise" title={t("Promised for today: +{pct}% if you finish it today", { pct: Math.round(state.settings.promise_bonus * 100) })}>
              {t("🎯 promised")}
            </span>
          )}
          {q.type === "todo" && <TodoChips q={q} done={done} today={state.today} />}
          {repeat && (q.type === "todo" || q.type === "daily") && <span className="chip">🔁 {describeRepeat(repeat)}</span>}
          {onEdit && (
            <button className="linkbtn" onClick={onEdit} aria-label={t("Edit {title}", { title: q.title })}>
              {t("edit")}
            </button>
          )}
        </div>
      </div>
      {button}
      {prompt === "metric" && metric && <LogValue metric={metric} date={date} onClose={() => setPrompt(null)} />}
      {prompt === "card" && <QuestCard q={q} onClose={() => setPrompt(null)} onEdit={onEdit} />}
      {prompt === "qty" && (
        <QtyPrompt
          q={q}
          onClose={() => setPrompt(null)}
          onSubmit={(n) => {
            setPrompt(null);
            void complete(n);
          }}
        />
      )}
    </div>
  );
}

/** Priority, due date and what's at stake for a to-do. */
function TodoChips({ q, done, today }: { q: Quest; done: boolean; today: string }) {
  const p = priorityOf(q.priority);
  const stakes = !done && q.due_date && p && p.hp > 0;
  const overdue = !done && !!q.due_date && q.due_date < today;
  return (
    <>
      {p && (
        <span className={`chip prio prio-${q.priority}`} title={t(p.quadrant)}>
          {p.emoji} {t(p.label)}
        </span>
      )}
      {q.due_date && !done && <span className={`chip ${overdue ? "bad" : q.due_date === today ? "warn" : ""}`}>{overdue ? t("⏰ {n}d overdue", { n: -daysBetween(today, q.due_date) }) : t("due {when}", { when: relDay(q.due_date, today) })}</span>}
      {stakes && !overdue && (
        <span className="chip hp" title={t("Lost if the deadline passes")}>
          {t(p.fine ? "−{hp} HP −{ap} AP if late" : "−{hp} HP if late", { hp: q.hp_penalty, ap: q.ap })}
        </span>
      )}
      {stakes && overdue && p.drain && <span className="chip hp">{t("−{hp} HP/day · half pay", { hp: drainHp(q.hp_penalty) })}</span>}
      {!done && q.due_date && p?.early && q.due_date > today && <span className="chip ap">{t("+25% early")}</span>}
    </>
  );
}

/** The "quest card": picture(s), notes, link and rewards, like a quest log entry in an RPG. */
function QuestCard({ q, onClose, onEdit }: { q: Quest; onClose: () => void; onEdit?: () => void }) {
  const prio = priorityOf(q.priority);
  const kind = {
    daily: t("Daily quest"),
    weekly: t("Weekly quest · {n}× a week", { n: q.weekly_target }),
    habit: t(q.polarity < 0 ? "Bad habit" : "Habit"),
    todo: prio ? t("To-do · {priority}", { priority: `${prio.emoji} ${t(prio.label)}` }) : t("To-do"),
  }[q.type];
  return (
    <Modal
      title={<>📜 {kind}</>}
      onClose={onClose}
      actions={
        <>
          {onEdit && (
            <button className="btn" onClick={() => (onClose(), onEdit())}>
              {t("✎ Edit")}
            </button>
          )}
          <button className="btn primary" onClick={onClose}>
            {t("OK")}
          </button>
        </>
      }
    >
      <div className="quest-card">
        <div className="qc-icon">
          <IconOrEmoji images={q.images} emoji={q.emoji} size={72} />
        </div>
        <h3 className="qc-title">{q.title}</h3>
        <div className="row wrap" style={{ justifyContent: "center" }}>
          {q.polarity < 0 ? <RewardChips ap={q.ap} hp={q.hp_penalty} bad /> : <RewardChips ap={q.ap} xp={q.xp} hp={q.type === "daily" || q.type === "weekly" ? q.hp_penalty : 0} />}
          {q.unit && <span className="chip">{t("per {unit}", { unit: st(q.unit) })}</span>}
          <span className="chip">{t(DIFFICULTY[q.difficulty]?.label ?? q.difficulty)}</span>
        </div>
      </div>
      <Rich text={q.notes} />
      {parseImages(q.images).length > 1 && <Gallery images={JSON.stringify(parseImages(q.images).slice(1))} title={q.title} />}
      {q.link && (
        <div className="row" style={{ marginTop: 8 }}>
          <LinkButton href={q.link} />
        </div>
      )}
      {!q.notes && !q.link && <p className="small muted">{t("Tip: add notes, pictures or a link (e.g. a workout video) by editing this quest.")}</p>}
    </Modal>
  );
}

function QtyPrompt({ q, onClose, onSubmit }: { q: Quest; onClose: () => void; onSubmit: (n: number) => void }) {
  const [v, setV] = useState("1");
  return (
    <Modal
      title={`${q.emoji} ${q.title}`}
      onClose={onClose}
      actions={
        <>
          <button className="btn" onClick={onClose}>
            {t("Cancel")}
          </button>
          <button className="btn good" onClick={() => Number(v) > 0 && onSubmit(Number(v))}>
            {t("Log it")}
          </button>
        </>
      }
    >
      <Field label={t("How many {unit}?", { unit: st(q.unit) ?? "" })} help={t("{ap} AP per {unit}", { ap: q.ap, unit: st(q.unit) ?? "" })}>
        <input className="input" type="number" inputMode="decimal" step="0.25" value={v} onChange={(e) => setV(e.target.value)} autoFocus />
      </Field>
      <div className="row wrap">
        {[0.5, 1, 1.5, 2, 3].map((n) => (
          <button key={n} className="btn sm" onClick={() => onSubmit(n)}>
            {n} {st(q.unit)}
          </button>
        ))}
      </div>
    </Modal>
  );
}

/** Days of tracker values the game state carries (older ones are fetched when needed). */
const LOADED_DAYS = 399;

/**
 * Modal to log (or fix) a tracker value. Any day works: today and yesterday count for quests,
 * older days just go into your history and charts.
 */
export function LogValue({ metric, date, onClose, fixedDay = false }: { metric: Metric; date: string; onClose: () => void; fixedDay?: boolean }) {
  const { state, act, busy } = useGame();
  const [day, setDay] = useState(date);
  const loaded = day >= addDays(state.today, -LOADED_DAYS);
  const [old, setOld] = useState<{ day: string; value: number | null } | null>(null);
  useEffect(() => {
    if (loaded) return;
    let live = true;
    api<{ date: string; value: number }[]>(g(`history/${metric.key}`))
      .then((rows) => live && setOld({ day, value: rows.find((r) => r.date === day)?.value ?? null }))
      .catch(() => live && setOld({ day, value: null }));
    return () => {
      live = false;
    };
  }, [day, loaded, metric.key]);
  const current = loaded ? valueOn(state, metric.key, day) : old?.day === day ? old.value : null;
  const add = metric.mode === "add";
  const [v, setV] = useState(add ? "" : current !== null ? String(current) : "");
  // switching days shows that day's value
  useEffect(() => {
    if (!add) setV(current !== null ? String(current) : "");
  }, [add, day, current]);
  const closedDay = day <= state.closed;
  const save = async (val: number | null, mode?: string) => {
    try {
      await act(`metrics/${metric.key}/log`, { date: day, value: val, mode });
      onClose();
    } catch {}
  };
  const label = day === state.today ? t("today") : day === addDays(state.today, -1) ? t("yesterday") : prettyDate(day);
  return (
    <Modal
      title={`${metric.emoji} ${metric.name} · ${label}`}
      onClose={onClose}
      actions={
        <>
          {current !== null && (
            <button className="btn danger sm" style={{ marginRight: "auto" }} onClick={() => save(null)}>
              {t("Clear")}
            </button>
          )}
          <button className="btn" onClick={onClose}>
            {t("Cancel")}
          </button>
          <button className="btn good" disabled={busy || v === "" || (!loaded && old?.day !== day)} onClick={() => v !== "" && save(Number(v))}>
            {t(add ? "Add" : "Save")}
          </button>
        </>
      }
    >
      {!fixedDay && (
        <Field label={t("Day")}>
          <div className="row wrap" style={{ gap: 6 }}>
            <input className="input" type="date" max={state.today} value={day} onChange={(e) => e.target.value && e.target.value <= state.today && setDay(e.target.value)} style={{ maxWidth: 180 }} aria-label={t("Day")} />
            {[state.today, addDays(state.today, -1)].map((d) => (
              <button key={d} className={`btn xs ${day === d ? "primary" : ""}`} onClick={() => setDay(d)}>
                {t(d === state.today ? "Today" : "Yesterday")}
              </button>
            ))}
          </div>
        </Field>
      )}
      {closedDay && (
        <p className="tiny ink2" style={{ marginTop: -4 }}>
          {t("📜 That day is closed: this goes into your history and charts (no quests or AP).")}
        </p>
      )}
      {add && current !== null && (
        <p className="small ink2">
          {tx("So far: {total}. Enter an amount to add (negative to correct).", {
            total: (
              <b>
                {fmt(current, metric.decimals)} {metric.unit}
              </b>
            ),
          })}
        </p>
      )}
      <Field
        label={t(add ? "Add ({unit})" : "Value ({unit})", { unit: metric.unit })}
        help={metric.target ? t("Target: {value} {unit}", { value: fmt(metric.target, metric.decimals), unit: metric.unit }) : undefined}
      >
        <input
          className="input"
          type="number"
          inputMode="decimal"
          step="any"
          value={v}
          onChange={(e) => setV(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && v !== "" && save(Number(v))}
          autoFocus
        />
      </Field>
      {add && metric.quick && (
        <div className="row wrap">
          {metric.quick.split(",").map((n) => (
            <button key={n} className="btn sm" onClick={() => save(Number(n))}>
              +{n} {metric.unit}
            </button>
          ))}
        </div>
      )}
      {add && current !== null && (
        <button className="linkbtn" onClick={() => save(Number(v || current), "set")}>
          {t("Replace the day's total with this number instead")}
        </button>
      )}
    </Modal>
  );
}

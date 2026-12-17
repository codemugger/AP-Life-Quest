// Camp → 💬 Chat: ask your pet about your body stats, trends, urgent to-dos, a quote of the day, or a
// purely random 4D / TOTO quick pick. Answers stay in the chat until you close it.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { prettyDate } from "../../shared/dates";
import { getLang } from "../../shared/i18n";
import { PRIORITIES } from "../../shared/priority";
import { petBus } from "../fx";
import { N, st, t, tp, tx } from "../i18n";
import { bodyTrends } from "../insights";
import { bodyStats, fourD, toto, urgentTodos } from "../petchat";
import { quoteOf } from "../quotes";
import { lookOf, Pet } from "../sprites";
import { useGame } from "../store";
import { fmt, relDay, series } from "../util";
import { BandChip } from "./EmaPlanner";
import "../petchat.css";

type Ask = "stats" | "trends" | "todos" | "quote" | "4d" | "toto";

const CHIPS: { id: Ask; label: string; ask: string }[] = [
  { id: "stats", label: N("📊 Stats"), ask: N("📊 How's my body right now?") },
  { id: "trends", label: N("📈 Trends"), ask: N("📈 How did my past week and month go?") },
  { id: "todos", label: N("📌 To-dos"), ask: N("📌 What do I have to do today?") },
  { id: "quote", label: N("💬 Quote"), ask: N("💬 Quote of the day, please!") },
  { id: "4d", label: N("🎲 4D"), ask: N("🎲 Give me a 4D quick pick!") },
  { id: "toto", label: N("🎱 TOTO"), ask: N("🎱 Give me a TOTO quick pick!") },
];

interface Msg {
  id: number;
  from: "me" | "pet";
  body: ReactNode;
}

export function PetChat({ onClose }: { onClose: () => void }) {
  const { state, logDate } = useGame();
  const s = state.settings;
  const p = state.player;
  const [msgs, setMsgs] = useState<Msg[]>(() => [
    { id: 0, from: "pet", body: t("Hi {name}! What would you like to know? Tap a question below.", { name: s.player_name }) },
  ]);
  const [typing, setTyping] = useState(false);
  const busy = useRef(false); // "Again" in an older answer sees the live value
  const logRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const nextId = useRef(1);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // keep the newest answer in view (inside the chat, and the chat on the page)
  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [msgs, typing]);
  useEffect(() => {
    boxRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    return () => clearTimeout(timer.current);
  }, []);

  // Each answer is drawn once, when asked: a later change doesn't rewrite what was said.
  const answer = (id: Ask): ReactNode => {
    switch (id) {
      case "stats":
        return stats();
      case "trends":
        return trends();
      case "todos":
        return todos();
      case "quote":
        return quote();
      case "4d":
        return pick4d(fourD());
      case "toto":
        return pickToto(toto());
    }
  };

  const ask = (id: Ask) => {
    if (busy.current) return;
    busy.current = true;
    const chip = CHIPS.find((c) => c.id === id)!;
    setMsgs((m) => [...m, { id: nextId.current++, from: "me", body: t(chip.ask) }]);
    setTyping(true);
    // a short "…" first, then the answer (and a happy hop)
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      busy.current = false;
      setTyping(false);
      setMsgs((m) => [...m, { id: nextId.current++, from: "pet", body: answer(id) }]);
      petBus.dispatchEvent(new CustomEvent("anim", { detail: "jump" }));
    }, 450);
  };

  function stats() {
    const b = bodyStats(state, logDate);
    const dayWord = logDate === state.today ? t("today") : t("yesterday");
    if (!b.weight && b.calories.value === null && !b.ema) return <>{t("No body data yet. Log your weight and calories in the Quick log, and I'll keep track!")}</>;
    return (
      <>
        <p className="pc-lead">{t("Here's your body right now:")}</p>
        <dl className="pc-stats">
          <dt>⚖️ {t("Weight")}</dt>
          <dd>
            {b.weight ? (
              <>
                <b>{fmt(b.weight.value, 1)} kg</b>
                {b.weight.date !== state.today && <span className="tiny ink2"> · {relDay(b.weight.date, state.today)}</span>}
              </>
            ) : (
              <span className="muted">{t("not logged yet")}</span>
            )}
          </dd>
          <dt>🧮 BMI</dt>
          <dd>
            {b.bmi ? (
              <>
                <b>{fmt(b.bmi.value, 1)}</b>{" "}
                <span className={`chip sm ${b.bmi.band.tone === "good" ? "good" : b.bmi.band.tone === "bad" ? "bad" : "warn"}`}>
                  {b.bmi.band.emoji} {t(b.bmi.band.label)}
                </span>
              </>
            ) : (
              <span className="muted">–</span>
            )}
          </dd>
          <dt>🍱 {t("Calories {day}", { day: dayWord })}</dt>
          <dd>
            {b.calories.value === null ? <span className="muted">{t("not logged yet")}</span> : <b>{fmt(b.calories.value)}</b>}
            {b.calories.target ? <span className="tiny ink2"> / {fmt(b.calories.target)} kcal</span> : b.calories.value !== null && " kcal"}
          </dd>
          <dt>📉 {t("30-day EMA")}</dt>
          <dd>{b.ema ? <><b>{fmt(b.ema.value)}</b> <BandChip band={b.ema.band} small /></> : <span className="muted">–</span>}</dd>
        </dl>
        <a className="linkbtn tiny" href="#/body">
          {t("More in 💗 Body →")}
        </a>
      </>
    );
  }

  function trends() {
    const calM = state.metrics.find((m) => m.key === "calories");
    const { lines, take } = bodyTrends({
      calories: series(state, "calories"),
      weights: series(state, "weight"),
      budget: calM?.target ?? null,
      today: state.today,
      bands: s.ema_bands,
    });
    return (
      <>
        <p className="pc-lead">{t("Here's how the past week and month went:")}</p>
        <ul className="trend-list pc-trends">
          {lines.map((l) => (
            <li key={l.text} className={`tone-${l.tone}`}>
              <span className="ico">{l.icon}</span>
              <span>{l.text}</span>
            </li>
          ))}
        </ul>
        {take && (
          <p className={`pc-take ${take.tone}`}>
            {take.icon} {take.text}
          </p>
        )}
        <a className="linkbtn tiny" href="#/body">
          {t("More in 💗 Body →")}
        </a>
      </>
    );
  }

  function todos() {
    const list = urgentTodos(state);
    const SHOW = 8;
    if (!list.length)
      return (
        <>
          {t("Nothing urgent today! 🎉 No to-dos are due or overdue.")}{" "}
          <a className="linkbtn tiny" href="#/quests/todo">
            {t("All to-dos →")}
          </a>
        </>
      );
    return (
      <>
        <p className="pc-lead">{tp(list.length, "This one needs you today:", "These {n} need you today:")}</p>
        <ul className="pc-todos">
          {list.slice(0, SHOW).map(({ quest: q, late, promised }) => (
            <li key={q.id}>
              <span className="ico">{q.emoji || "📌"}</span>
              <span className="pc-todo-title">{q.title}</span>
              <span className="pc-tags">
                {late !== null && late > 0 && <span className="chip sm bad">{tp(late, "⚠️ {n} day late", "⚠️ {n} days late")}</span>}
                {late === 0 && <span className="chip sm warn">{t("📅 due today")}</span>}
                {q.priority === "do" && (
                  <span className="chip sm">
                    {PRIORITIES.do.emoji} {t(PRIORITIES.do.label)}
                  </span>
                )}
                {promised && <span className="chip sm good">{t("🎯 promised")}</span>}
              </span>
            </li>
          ))}
        </ul>
        {list.length > SHOW && <p className="tiny ink2">{t("…and {n} more.", { n: list.length - SHOW })}</p>}
        <a className="linkbtn tiny" href="#/quests/todo">
          {t("All to-dos →")}
        </a>
      </>
    );
  }

  function quote() {
    const q = quoteOf(state.today);
    const zh = getLang() === "zh";
    const main = zh ? q.zh : q.en;
    // the original wording too, when it was written in the other language
    const orig = q.orig === "zh" ? (zh ? null : q.zh) : zh ? q.en : null;
    return (
      <>
        <p className="pc-lead">{t("Today's words for you:")}</p>
        <blockquote className="pc-quote">
          <p className="pc-q">{zh ? `「${main}」` : `“${main}”`}</p>
          {orig && (
            <p className="pc-orig" lang={q.orig === "zh" ? "zh-Hans" : "en"}>
              {orig}
            </p>
          )}
          <footer className="small ink2">— {zh ? q.by.zh : q.by.en}</footer>
        </blockquote>
        <p className="tiny muted" style={{ margin: 0 }}>
          {t("A new one every day ({date}).", { date: prettyDate(state.today) })}
        </p>
      </>
    );
  }

  const shopLink = (re: RegExp) => {
    const item = state.shop.find((i) => i.active !== 0 && re.test(i.name));
    return item ? (
      <a className="linkbtn tiny" href="#/shop">
        {tx("🛒 {item} in the Shop →", { item: st(item.name) })}
      </a>
    ) : null;
  };

  function pick4d(digits: string) {
    return (
      <>
        <p className="pc-lead">{t("Huat ah! 🍀 Your 4D quick pick:")}</p>
        <div className="pc-4d" aria-label={t("4D number {n}", { n: digits })}>
          {digits.split("").map((d, i) => (
            <span key={i} className="pc-digit">
              {d}
            </span>
          ))}
        </div>
        {lucky("4d", shopLink(/\b4D\b|万字/i))}
      </>
    );
  }

  function pickToto(nums: number[]) {
    return (
      <>
        <p className="pc-lead">{t("Huat ah! 🍀 Your TOTO quick pick:")}</p>
        <div className="pc-toto" aria-label={t("TOTO numbers {list}", { list: nums.join(", ") })}>
          {nums.map((n) => (
            <span key={n} className={`pc-ball b${Math.min(4, Math.floor((n - 1) / 10))}`}>
              {n}
            </span>
          ))}
        </div>
        {lucky("toto", shopLink(/\bTOTO\b|多多/i))}
      </>
    );
  }

  function lucky(again: Ask, shop: ReactNode) {
    return (
      <>
        <p className="tiny muted" style={{ margin: "6px 0 0" }}>
          {t("Purely random, just for fun. Please play responsibly.")}
        </p>
        <div className="row wrap" style={{ gap: 8, marginTop: 4 }}>
          <button type="button" className="btn xs" onClick={() => ask(again)}>
            {t("🔁 Again")}
          </button>
          {shop}
        </div>
      </>
    );
  }

  return (
    <div id="pet-chat" className="pet-chat" ref={boxRef} role="region" aria-label={t("Chat with {pet}", { pet: s.pet_name })}>
      <div className="pc-head">
        <span className="px-font">💬 {t("Chat with {pet}", { pet: s.pet_name })}</span>
        <button type="button" className="btn xs" onClick={onClose} aria-label={t("Close chat")}>
          ✕
        </button>
      </div>
      <div className="pc-log" ref={logRef} aria-live="polite">
        {msgs.map((m) =>
          m.from === "me" ? (
            <div key={m.id} className="pc-msg me">
              <div className="pc-bubble">{m.body}</div>
            </div>
          ) : (
            <div key={m.id} className="pc-msg pet">
              <span className="pc-ava" aria-hidden="true">
                <Pet stage={p.stage} mood="happy" {...lookOf(s)} scale={2} maxW={34} maxH={30} />
              </span>
              <div className="pc-bubble">{m.body}</div>
            </div>
          ),
        )}
        {typing && (
          <div className="pc-msg pet">
            <span className="pc-ava" aria-hidden="true">
              <Pet stage={p.stage} mood="happy" {...lookOf(s)} scale={2} maxW={34} maxH={30} />
            </span>
            <div className="pc-bubble pc-typing" aria-label={t("{pet} is thinking…", { pet: s.pet_name })}>
              <span />
              <span />
              <span />
            </div>
          </div>
        )}
      </div>
      <div className="pc-chips" role="group" aria-label={t("Ask {pet}", { pet: s.pet_name })}>
        {CHIPS.map((c) => (
          <button key={c.id} type="button" className="btn xs" disabled={typing} onClick={() => ask(c.id)}>
            {t(c.label)}
          </button>
        ))}
      </div>
    </div>
  );
}

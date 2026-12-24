// The "juice": floating numbers, toasts, celebrations, confetti, sounds and pet reactions.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Fx, GameState, Postcard } from "../shared/types";
import { COSMETICS, evolvesAt } from "../shared/levels";
import { prettyDate } from "../shared/dates";
import { FESTIVALS } from "../shared/festive";
import { areaOf } from "../shared/skills";
import { TRAIL } from "../shared/trail";
import { Evolution, type EvolutionShow } from "./components/Evolution";
import { PostcardCard } from "./components/PostcardCard";
import { RewardPic } from "./components/RewardPic";
import { joinList, st, t, tp, trServer, tx } from "./i18n";
import { sfx } from "./sound";
import { Chest, lookOf, Pet, rarityName, type PetLook } from "./sprites";

interface FxApi {
  play: (list: Fx[], state?: GameState) => void;
  toast: (msg: string, emoji?: string) => void;
  error: (msg: string) => void;
  /** plays the evolution scene (again) */
  evolve: (show: EvolutionShow) => void;
}

const FxCtx = createContext<FxApi | null>(null);
export const useFx = () => useContext(FxCtx)!;

/** Pet reactions are broadcast so any visible pet can animate. */
export const petBus = new EventTarget();
const petAnim = (kind: "jump" | "hurt") => petBus.dispatchEvent(new CustomEvent("anim", { detail: kind }));

type Float = { id: number; text: string; cls: string; x: number; y: number };
type Toast = { id: number; msg: string; emoji: string; tone: string };
type Modal =
  | { kind: "levelup"; level: number; title: string; stage: number; look: PetLook; pet: string }
  | ({ kind: "evolve" } & EvolutionShow)
  | { kind: "postcard"; card: Postcard; pet: string; now: PetLook & { stage: number } }
  | { kind: "loot"; fx: Extract<Fx, { t: "loot" }> }
  | { kind: "fainted"; ap: number; pet: string; need: number }
  | { kind: "revived"; pet: string; stage: number; look: PetLook }
  | { kind: "goal"; title: string; emoji: string }
  | { kind: "boss"; title: string; boss: string; won: boolean }
  | { kind: "court"; fx: Extract<Fx, { t: "obligation" }> }
  | { kind: "report"; days: Extract<Fx, { t: "report" }>[]; pet: string };

let uid = 1;
const lastPointer = { x: 0, y: 0, t: 0 };
if (typeof window !== "undefined")
  window.addEventListener(
    "pointerdown",
    (e) => {
      lastPointer.x = e.clientX;
      lastPointer.y = e.clientY;
      lastPointer.t = Date.now();
    },
    { capture: true },
  );

const CONFETTI_COLORS = ["#ff8fc1", "#4fd1a5", "#5ab8ff", "#ffd84d", "#7c5cff", "#ffb08a"];

/** A chest by rarity, e.g. "rare chest" (the tag shows it in capitals). */
const chestName = (rarity: string) => t("{rarity} chest", { rarity: rarityName(rarity) });
/** A hat, face or scene's name in the app's language (undefined if unknown). */
const lookName = (id: string | undefined) => {
  const c = COSMETICS.find((h) => h.id === id);
  return c ? t(c.name) : undefined;
};
/**
 * A line from a day report ("🏃 Morning walk", "📝 Tax form (2d late)", "🍔 Waiver Ticket (60 AP)"): the emoji
 * stays, a starter title and the note in brackets come out in the app's language.
 */
function reportItem(x: string) {
  const sp = x.indexOf(" ");
  const emoji = x.slice(0, sp + 1);
  const rest = x.slice(sp + 1);
  const m = / \((deadline|(\d+)d late|(-?[\d,.]+) AP)\)$/.exec(rest);
  if (!m) return emoji + st(rest);
  const title = st(rest.slice(0, m.index));
  if (m[1] === "deadline") return emoji + t("{title} (deadline)", { title });
  if (m[2]) return emoji + t("{title} ({n}d late)", { title, n: m[2] });
  return emoji + t("{title} ({ap} AP)", { title, ap: m[3] });
}
const reportList = (xs: string[]) => joinList(xs.map(reportItem));

export function FxProvider({ children }: { children: ReactNode }) {
  const [floats, setFloats] = useState<Float[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [modals, setModals] = useState<Modal[]>([]);
  const [confetti, setConfetti] = useState<{ id: number; left: number; color: string; dur: number; delay: number }[]>([]);
  const rootRef = useRef<HTMLDivElement>(null);

  const addToast = useCallback((msg: string, emoji = "✨", tone = "") => {
    const id = uid++;
    setToasts((ts) => [...ts.slice(-3), { id, msg, emoji, tone }]);
    setTimeout(() => setToasts((ts) => ts.filter((x) => x.id !== id)), tone === "error" ? 4500 : 3200);
  }, []);

  const float = useCallback((text: string, cls: string, i: number) => {
    const fresh = Date.now() - lastPointer.t < 2500;
    const x = fresh ? lastPointer.x : window.innerWidth / 2;
    const y = (fresh ? lastPointer.y : 120) - i * 26;
    const id = uid++;
    setTimeout(() => {
      setFloats((f) => [...f, { id, text, cls, x, y }]);
      setTimeout(() => setFloats((f) => f.filter((v) => v.id !== id)), 1400);
    }, i * 140);
  }, []);

  const boom = useCallback((n = 40) => {
    const pieces = Array.from({ length: n }, () => ({
      id: uid++,
      left: Math.random() * 100,
      color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
      dur: 1.3 + Math.random() * 1.2,
      delay: Math.random() * 0.4,
    }));
    setConfetti((c) => [...c, ...pieces]);
    setTimeout(() => setConfetti((c) => c.filter((p) => !pieces.includes(p))), 3000);
  }, []);

  const shake = useCallback(() => {
    const el = document.getElementById("root");
    if (!el) return;
    el.classList.remove("shake");
    void el.offsetWidth;
    el.classList.add("shake");
  }, []);

  const play = useCallback(
    (list: Fx[], gs?: GameState) => {
      let i = 0;
      const s = gs?.settings;
      const reports: Extract<Fx, { t: "report" }>[] = [];
      const add: Modal[] = [];
      const look = s ? lookOf(s) : {};
      const pet = s?.pet_name ?? t("Your pet");
      const levels = list.flatMap((f) => (f.t === "levelup" ? [f.level] : []));
      for (const f of list) {
        switch (f.t) {
          case "ap":
            float(`${f.v > 0 ? "+" : ""}${f.v} AP`, f.v < 0 ? "neg" : f.crit ? "crit" : "", i++);
            if (f.crit) {
              float(t("CRITICAL!"), "crit", i++);
              sfx.crit();
              shake();
            } else if (f.v > 0) sfx.coin();
            else sfx.spend();
            if (f.v > 0) petAnim("jump");
            break;
          case "xp":
            float(`+${f.v} XP`, "xp", i++);
            break;
          case "hp":
            float(`${f.v > 0 ? "+" : ""}${f.v} HP`, f.v > 0 ? "heal" : "hp", i++);
            if (f.v < 0) {
              sfx.hurt();
              petAnim("hurt");
              shake();
            }
            break;
          case "levelup": {
            // the window still shows the old form: the new one steps out in its own scene, right after
            const to = evolvesAt(f.level);
            add.push({ kind: "levelup", level: f.level, title: f.title, stage: to === null ? (gs?.player.stage ?? 1) : to - 1, look, pet });
            if (to !== null) add.push({ kind: "evolve", from: to - 1, to, look, pet });
            break;
          }
          case "kept": {
            const fest = FESTIVALS.find((x) => x.id === f.festival);
            addToast(t("Yours to keep: {items}! Wear them any time of the year.", { items: joinList(f.items.map((id) => lookName(id) ?? id)) }), fest?.emoji ?? "🎀", "gold");
            break;
          }
          case "skill": {
            const a = areaOf(f.area);
            addToast(t("Life skill up: {skill} is now level {n}!", { skill: t(a.skill), n: f.level }), a.emoji, "gold");
            break;
          }
          case "postcard":
            add.push({ kind: "postcard", card: f.card, pet, now: { ...look, stage: gs?.player.stage ?? 1 } });
            break;
          case "achievement":
            sfx.achievement();
            addToast(
              f.ap ? t("Achievement unlocked: {name} (+{ap} AP)", { name: st(f.name), ap: f.ap }) : t("Achievement unlocked: {name}", { name: st(f.name) }),
              f.emoji,
              "gold",
            );
            break;
          case "chest": {
            if (levels.some((l) => f.source === `Level ${l}`)) break; // (the level-up window says so)
            const found = { chest: chestName(f.rarity), source: trServer(f.source) };
            addToast(f.rarity === "epic" ? t("You found an {chest}! ({source})", found) : t("You found a {chest}! ({source})", found), "🎁", "gold");
            break;
          }
          case "loot":
            add.push({ kind: "loot", fx: f });
            break;
          case "fainted":
            add.push({ kind: "fainted", ap: f.ap_lost, pet, need: s?.revive_quests ?? 3 });
            break;
          case "revived":
            add.push({ kind: "revived", pet, stage: gs?.player.stage ?? 1, look });
            break;
          case "hat":
            // (a level's own reward is already in the level-up window)
            if (levels.includes(COSMETICS.find((c) => c.id === f.hat)?.unlock as number)) break;
            addToast(t("New look unlocked: {name}! Try it in the Camp wardrobe.", { name: lookName(f.hat) ?? f.hat }), "🎀", "gold");
            break;
          case "boss":
            if (f.won) add.push({ kind: "boss", title: f.title, boss: f.boss, won: true });
            else addToast(t('{boss} escaped… sprint "{title}" ended.', { boss: st(f.boss), title: st(f.title) }), "💨");
            break;
          case "goal":
            add.push({ kind: "goal", title: f.title, emoji: f.emoji });
            break;
          case "obligation":
            add.push({ kind: "court", fx: f });
            break;
          case "report":
            reports.push(f);
            break;
          case "toast":
            addToast(trServer(f.msg), f.emoji);
            break;
        }
      }
      if (reports.length) add.unshift({ kind: "report", days: reports, pet: s?.pet_name ?? "Mochi" });
      if (add.length) setModals((m) => [...m, ...add]);
    },
    [addToast, float, shake],
  );

  // celebrate when a modal appears
  const top = modals[0];
  useEffect(() => {
    if (!top) return;
    if (top.kind === "levelup") {
      sfx.levelUp();
      boom(60);
    } else if (top.kind === "goal" || (top.kind === "boss" && top.won)) {
      sfx.achievement();
      boom(70);
    } else if (top.kind === "loot") {
      sfx.chest();
      if (top.fx.rarity === "epic" || top.fx.rarity === "legendary") boom(50);
    } else if (top.kind === "fainted") sfx.faint();
    else if (top.kind === "postcard") sfx.mail();
    else if (top.kind === "revived") {
      sfx.levelUp();
      boom(30);
    }
  }, [top, boom]);

  const api = useMemo<FxApi>(
    () => ({
      play,
      toast: (m, e) => addToast(m, e),
      error: (m) => {
        sfx.error();
        addToast(m, "⚠️", "error");
      },
      evolve: (show) => setModals((m) => [...m, { kind: "evolve", ...show }]),
    }),
    [play, addToast],
  );

  const close = () => setModals((m) => m.slice(1));

  return (
    <FxCtx.Provider value={api}>
      <div ref={rootRef}>{children}</div>
      {floats.map((f) => (
        <div key={f.id} className={`float-num ${f.cls}`} style={{ left: f.x, top: f.y - 20 }}>
          {f.text}
        </div>
      ))}
      <div className={`toasts ${top ? "up" : ""}`} aria-live="polite">
        {toasts.map((ts) => (
          <div key={ts.id} className={`panel toast ${ts.tone === "gold" ? "tinted" : ""}`} style={ts.tone === "error" ? { background: "#ffe1e1", color: "#3b0d0d" } : undefined}>
            <span className="t-emoji">{ts.emoji}</span>
            <span>{ts.msg}</span>
          </div>
        ))}
      </div>
      {confetti.map((p) => (
        <i key={p.id} className="confetti" style={{ left: `${p.left}vw`, background: p.color, animationDuration: `${p.dur}s`, animationDelay: `${p.delay}s` }} />
      ))}
      {top?.kind === "evolve" && <Evolution key={top.to} {...top} onClose={close} />}
      {top && top.kind !== "evolve" && (
        <div className="overlay" onClick={(e) => e.target === e.currentTarget && close()}>
          <div className="panel modal">
            <ModalBody m={top} close={close} />
          </div>
        </div>
      )}
    </FxCtx.Provider>
  );
}

function ModalBody({ m, close }: { m: Exclude<Modal, { kind: "evolve" }>; close: () => void }) {
  const ok = (label = t("Yay!")) => (
    <div className="modal-actions" style={{ justifyContent: "center" }}>
      <button className="btn primary" onClick={close} autoFocus>
        {label}
      </button>
    </div>
  );
  switch (m.kind) {
    case "levelup": {
      const evolves = evolvesAt(m.level) !== null;
      const rewards = TRAIL.find((x) => x.level === m.level)?.rewards.filter((r) => r.kind !== "evolve" && r.kind !== "title") ?? [];
      return (
        <div className="celebrate">
          <div className="px-font tiny muted">{t("LEVEL UP!")}</div>
          <div style={{ display: "flex", justifyContent: "center", margin: "10px 0" }}>
            <Pet stage={m.stage} mood="happy" {...m.look} scale={6} className="pet-sprite" />
          </div>
          <h3>{t("Level {n}", { n: m.level })}</h3>
          <p>{tx("You are now: {title}. HP fully restored and a chest dropped. 🎁", { title: <b>{t(m.title)}</b> })}</p>
          {rewards.length > 0 && (
            <div className="new-things">
              {rewards.map((r) => (
                <div key={r.id} className="panel tight">
                  <RewardPic r={r} look={m.look} stage={m.stage} />
                  <span className="tiny muted">{r.kind === "home" ? t("New home") : r.kind === "extra" ? t("New at Camp") : r.kind === "scene" ? t("New scene") : t("New in the wardrobe")}</span>
                  <b className="small">{t(r.name)}</b>
                </div>
              ))}
            </div>
          )}
          {evolves && <p className="ev-hint">{t("✨ Something is happening to {pet}…", { pet: m.pet })}</p>}
          {ok(evolves ? t("Look!") : t("Let's go!"))}
        </div>
      );
    }
    case "postcard":
      return (
        <div className="celebrate">
          <h3>{t("📮 A postcard from {pet}!", { pet: m.pet })}</h3>
          <p className="small ink2">{t("You had a good week, so {pet} spent Sunday out.", { pet: m.pet })}</p>
          <PostcardCard card={m.card} now={m.now} name={m.pet} />
          <div className="modal-actions" style={{ justifyContent: "center" }}>
            <button
              className="btn"
              onClick={() => {
                location.hash = "#/journey/postcards";
                close();
              }}
            >
              {t("See the album")}
            </button>
            <button className="btn primary" onClick={close} autoFocus>
              {t("Lovely!")}
            </button>
          </div>
        </div>
      );
    case "loot": {
      const f = m.fx;
      return (
        <div className={`celebrate rarity-${f.rarity}`}>
          <span className="rarity-tag">{chestName(f.rarity)}</span>
          <div style={{ display: "flex", justifyContent: "center", margin: "14px 0" }} className="glow">
            <Chest rarity={f.rarity} scale={8} />
          </div>
          <h3>+{f.ap} AP · +{f.xp} XP</h3>
          {/* the item comes as "🎟️ Name": trServer keeps the emoji and translates a starter name */}
          {f.item && <p>{tx("🎒 Bonus item: {item} (in your Bag)", { item: <b>{trServer(f.item)}</b> })}</p>}
          {f.hat && <p>{tx("🎀 New look: {name}!", { name: <b>{lookName(f.hat)}</b> })}</p>}
          {ok(t("Sweet!"))}
        </div>
      );
    }
    case "fainted":
      return (
        <div className="celebrate">
          <div className="big">😵</div>
          <h3>{t("{pet} fainted!", { pet: m.pet })}</h3>
          <p>{tx("HP hit zero. You lost {ap} and your streak. While fainted, quests pay half.", { ap: <b>{m.ap} AP</b> })}</p>
          <p className="ink2">
            {tx("Revive {pet} by completing {quests}. You can do this. 💪", { pet: m.pet, quests: <b>{tp(m.need, "{n} quest", "{n} quests")}</b> })}
          </p>
          {ok(t("I'll get back up"))}
        </div>
      );
    case "revived":
      return (
        <div className="celebrate">
          <div style={{ display: "flex", justifyContent: "center", margin: "10px 0" }}>
            <Pet stage={m.stage} mood="happy" {...m.look} scale={6} className="pet-sprite" />
          </div>
          <h3>{t("{pet} is back!", { pet: m.pet })}</h3>
          <p>{t("Revived with half HP. Welcome back, hero.")}</p>
          {ok()}
        </div>
      );
    case "goal":
      return (
        <div className="celebrate">
          <div className="big">{m.emoji}</div>
          <h3>{t("Goal complete!")}</h3>
          <p>{tx("{title}, done. A legendary chest is waiting for you. 🌟", { title: <b>{st(m.title)}</b> })}</p>
          {ok(t("Legendary!"))}
        </div>
      );
    case "boss":
      return (
        <div className="celebrate">
          <div className="big">⚔️</div>
          <h3>{t("Boss defeated!")}</h3>
          <p>{tx("You beat {boss} and finished the sprint “{title}”. Epic chest dropped!", { boss: <b>{st(m.boss)}</b>, title: st(m.title) })}</p>
          {ok(t("Victory!"))}
        </div>
      );
    case "court":
      return (
        <div>
          <div className="modal-title">{t("⚖️ Calorie Court summons")}</div>
          <p>
            {tx("{date} landed in the {item} band. You must use one ({price} AP at full price).", {
              date: prettyDate(m.fx.date),
              item: <b>{st(m.fx.item)}</b>,
              price: m.fx.price,
            })}
          </p>
          <p className="ink2 small">{t("Settle it before the day closes to use a voucher or a ticket from your Bag. Otherwise it's auto-billed at full price.")}</p>
          <div className="modal-actions">
            <button className="btn" onClick={close}>
              {t("Later")}
            </button>
            <button
              className="btn primary"
              onClick={() => {
                location.hash = "#/shop/court";
                close();
              }}
            >
              {t("Settle now")}
            </button>
          </div>
        </div>
      );
    case "report": {
      const hp = m.days.reduce((a, d) => a + d.hp, 0);
      return (
        <div>
          <div className="modal-title">{t("📜 While you were away")}</div>
          <div className="list">
            {m.days.map((d) => (
              <div className="li" key={d.date} style={{ alignItems: "flex-start" }}>
                <div style={{ fontSize: 24 }}>{d.rest ? "🏖️" : d.perfect && !d.late?.length ? "🌟" : d.missed.length || d.late?.length ? "😿" : "✅"}</div>
                <div className="grow">
                  <b>{prettyDate(d.date)}</b>{" "}
                  <span className="muted small">{d.rest ? t("rest day") : t("{done}/{due} dailies", { done: d.done, due: d.due })}</span>
                  {d.missed.length > 0 && !d.rest && <div className="small ink2">{t("Missed: {list}", { list: reportList(d.missed) })}</div>}
                  {!!d.late?.length && !d.rest && <div className="small neg">{t("⏰ To-dos late: {list}", { list: reportList(d.late) })}</div>}
                  {d.promises && (
                    <div className={`small ${d.promises.broken.length && !d.rest ? "neg" : "pos"}`}>
                      {d.promises.broken.length > 0
                        ? t("🎯 Promises kept {kept}/{total}: broke {list}", {
                            kept: d.promises.kept,
                            total: d.promises.kept + d.promises.broken.length,
                            list: reportList(d.promises.broken),
                          })
                        : t("🎯 Promises kept {kept}/{total}", { kept: d.promises.kept, total: d.promises.kept + d.promises.broken.length })}
                    </div>
                  )}
                  {d.billed.length > 0 && <div className="small neg">{t("Auto-billed: {list}", { list: reportList(d.billed) })}</div>}
                </div>
                <div className="small num" style={{ textAlign: "right" }}>
                  {d.hp !== 0 && <div className={d.hp < 0 ? "neg" : "pos"}>{d.hp > 0 ? "+" : ""}{d.hp} HP</div>}
                  <div>🔥 {d.streak}</div>
                </div>
              </div>
            ))}
          </div>
          <p className="small ink2" style={{ marginTop: 10 }}>
            {hp < 0 ? t("{pet} took {n} damage. Let's make today a good one!", { pet: m.pet, n: -hp }) : t("{pet} is proud of you!", { pet: m.pet })}
          </p>
          {ok(t("Onward!"))}
        </div>
      );
    }
  }
}

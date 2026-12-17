// App side of the translations: loading a language, switching it (the app redraws in the new
// language), rich text with React parts, and Chinese for text the server or the starter
// content wrote in English. The rules for writing translatable text are in src/i18n/README.md.
import { createContext, Fragment, useCallback, useContext, useState, type ReactNode } from "react";
import { getLang, isLang, known, registerDict, setLang, t, type Lang } from "../shared/i18n";
import type { GameState } from "../shared/types";

export { joinList, locale, N, t, tp } from "../shared/i18n";
export type { Lang } from "../shared/i18n";

const KEY = "aplq-lang";

/** Starter content (seed titles, names, notes) and server texts, kept apart from the screens' words
 * so a quest you named "Save" never turns into a button label. */
let starter: Record<string, string> = {};
let server: Record<string, string> = {};
let patterns: { re: RegExp; slots: string[]; zh: string; fixed: number }[] = [];

/** The language this device last used (the login and account pages use it). */
export function deviceLang(): Lang {
  try {
    const v = localStorage.getItem(KEY);
    return isLang(v) ? v : "en";
  } catch {
    return "en";
  }
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Loads a language's words (Chinese comes in its own file, fetched only when chosen) and makes it current. */
let zhLoaded = false;

export async function loadLang(l: Lang) {
  if (l === "zh" && !zhLoaded) {
    const m = await import("./i18n/zh");
    zhLoaded = true;
    registerDict("zh", m.ui);
    starter = m.starter;
    server = {};
    patterns = [];
    for (const [en, zh] of Object.entries(m.server)) {
      if (!/\{\w+\}/.test(en)) {
        server[en] = zh;
        continue;
      }
      if (!en.replace(/\{\w+\}/g, "").trim()) continue; // a pattern needs some words of its own
      const slots: string[] = [];
      const re = new RegExp(
        "^" +
          en
            .split(/(\{\w+\})/)
            .map((p) => {
              const m2 = /^\{(\w+)\}$/.exec(p);
              if (!m2) return escapeRe(p);
              slots.push(m2[1]);
              return "([\\s\\S]+?)";
            })
            .join("") +
          "$",
      );
      patterns.push({ re, slots, zh, fixed: en.replace(/\{\w+\}/g, "").length });
    }
    // the most specific first (most words of its own), so "Missed dailies: {list}" wins over "{title} ({n}/{target})"
    patterns.sort((a, b) => b.fixed - a.fixed || a.slots.length - b.slots.length);
  }
  setLang(l);
  if (typeof document !== "undefined") document.documentElement.lang = l === "zh" ? "zh-Hans-SG" : "en-SG";
  try {
    localStorage.setItem(KEY, l);
  } catch {
    /* private mode: the character setting still remembers it */
  }
}

/** Rich text: tx("Tap {btn} to start", { btn: <b>Go</b> }). The translation may put the parts in any order. */
export function tx(en: string, vars: Record<string, ReactNode>): ReactNode {
  const parts = t(en).split(/\{(\w+)\}/g);
  return (
    <>
      {parts.map((p, i) => (i % 2 === 0 ? p : <Fragment key={i}>{p in vars ? vars[p] : `{${p}}`}</Fragment>))}
    </>
  );
}

/** Starter content in the current language: "Morning weigh-in" → "早上称体重". Anything else is left as it is. */
export function st(s: string): string;
export function st(s: string | null): string | null;
export function st(s: string | null | undefined): string | null | undefined;
export function st(s: string | null | undefined) {
  if (!s || getLang() === "en") return s;
  return starter[s] ?? starter[s.trim()] ?? s;
}

/** A name inside a server sentence: a screen word (an item, a level title), starter content or another server text. */
const slotWord = (v: string) => (known(v) ? t(v) : trServer(v));
/** Names people chose stay as written (a pet called "Mochi" isn't 麻糬); lists are split and joined the Chinese way. */
const KEEP_SLOTS = new Set(["pet", "player"]);
const slotText = (name: string, v: string) =>
  KEEP_SLOTS.has(name) ? v : /list$/i.test(name) ? v.split(", ").map(slotWord).join("、") : slotWord(v);

/**
 * Text the server wrote in English (error messages, history lines, rule descriptions) in the
 * current language. Known sentences are swapped whole; sentences with names in them are matched
 * against patterns, and the names inside are translated too when they are starter content.
 */
export function trServer(s: string): string;
export function trServer(s: string | null): string | null;
export function trServer(s: string | null | undefined): string | null | undefined;
export function trServer(s: string | null | undefined) {
  if (!s || getLang() === "en") return s;
  const exact = server[s] ?? starter[s] ?? (known(s) ? t(s) : undefined);
  if (exact !== undefined) return exact;
  // a leading emoji ("🏆 First Step") is kept and the rest translated
  const lead = /^(\p{Extended_Pictographic}[\p{Extended_Pictographic}‍️\u{1F3FB}-\u{1F3FF}]*\s+)([\s\S]+)$/u.exec(s);
  if (lead) {
    const rest = trServer(lead[2]);
    if (rest !== lead[2]) return lead[1] + rest;
  }
  for (const p of patterns) {
    const m = p.re.exec(s);
    if (!m) continue;
    const vals: Record<string, string> = {};
    p.slots.forEach((name, i) => (vals[name] = slotText(name, m[i + 1])));
    return p.zh.replace(/\{(\w+)\}/g, (all, k: string) => vals[k] ?? all);
  }
  return s;
}

const mapList = <T,>(xs: T[], f: (x: T) => T) => xs.map(f);

/**
 * The game state with starter content and server-written text in the current language. Only words
 * people read change: ids, keys, units, shop categories and anything compared in code stay as they are.
 * (Saving an item you opened in the editor keeps the words you see.)
 */
export function localizeState(s: GameState): GameState {
  if (getLang() === "en") return s;
  return {
    ...s,
    player: { ...s.player, title: t(s.player.title) },
    season: { ...s.season, name: trServer(s.season.name) },
    seasons: mapList(s.seasons, (x) => ({ ...x, name: trServer(x.name) })),
    quests: mapList(s.quests, (q) => ({ ...q, title: st(q.title), notes: st(q.notes) })),
    metrics: mapList(s.metrics, (m) => ({ ...m, name: st(m.name), unit: st(m.unit) })),
    // category stays as stored: vouchers scoped to categories compare it (show it with st())
    shop: mapList(s.shop, (i) => ({ ...i, name: st(i.name), notes: st(i.notes) })),
    vouchers: mapList(s.vouchers, (v) => ({
      ...v,
      name: st(v.name),
      description: st(v.description),
      condition: st(v.condition),
      rule_text: trServer(v.rule_text),
    })),
    achievements: mapList(s.achievements, (a) => ({ ...a, name: st(a.name), description: st(a.description) })),
    goals: mapList(s.goals, (g) => ({ ...g, title: st(g.title), description: st(g.description) })),
    purchases: mapList(s.purchases, (p) => ({ ...p, item_name: st(p.item_name), voucher_name: st(p.voucher_name) })),
    promises: mapList(s.promises, (p) => ({ ...p, title: st(p.title) })),
    ledger: mapList(s.ledger, (r) => ({ ...r, description: trServer(r.description) })),
  };
}

// ---- switching ----
const LangCtx = createContext<{ lang: Lang; change: (l: Lang) => Promise<void> }>({ lang: "en", change: async () => {} });
export const useLang = () => useContext(LangCtx);

/** Holds the language; changing it redraws the whole app (the page you're on stays, it's in the address). */
export function LangRoot({ children }: { children: ReactNode }) {
  const [lang, setL] = useState<Lang>(getLang());
  const change = useCallback(async (l: Lang) => {
    if (l === getLang()) return;
    try {
      await loadLang(l);
    } catch {
      return; // offline and the words aren't on this device yet: stay as we are
    }
    setL(l);
  }, []);
  return (
    <LangCtx.Provider value={{ lang, change }}>
      <Fragment key={lang}>{children}</Fragment>
    </LangCtx.Provider>
  );
}

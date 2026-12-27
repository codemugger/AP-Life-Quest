// App shell: auth gate → account (choose your save) → game, with hash routing and
// a side nav (laptop) / tab bar (phone).
import { Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { api, clearCachedStates, readCache, setCharacter, writeCache } from "./api";
import { AccountProvider, useAccount, type Me } from "./account";
import { FxProvider, useFx } from "./fx";
import { reminderDue } from "./notes";
import { applyAudio, GameProvider, useGame } from "./store";
import type { GameState } from "../shared/types";
import { Pet } from "./sprites";
import { Boundary, lazyPage } from "./components/Boundary";
import { Hud } from "./components/Hud";
import { HighwayButton, HighwayProvider } from "./components/Highway";
import { useLook } from "./look";
import { musicSection } from "./music";
import { N, t, tx } from "./i18n";
import Camp from "./pages/Camp";
import { Join, Login, Setup } from "./pages/Login";
import Quests from "./pages/Quests";

const Body = lazyPage(() => import("./pages/Body"));
const Notes = lazyPage(() => import("./pages/Notes"));
const Guide = lazyPage(() => import("./pages/Guide"));
const Shop = lazyPage(() => import("./pages/Shop"));
const Journey = lazyPage(() => import("./pages/Journey"));
const Trophies = lazyPage(() => import("./pages/Trophies"));
const Log = lazyPage(() => import("./pages/Log"));
const SettingsPage = lazyPage(() => import("./pages/Settings"));
const Characters = lazyPage(() => import("./pages/Characters"));
const AccountPage = lazyPage(() => import("./pages/Account"));
const Admin = lazyPage(() => import("./pages/Admin"));

function useRoute() {
  const parse = () => {
    const parts = location.hash.replace(/^#\/?/, "").split("/");
    return { page: parts[0] || "camp", sub: parts[1] };
  };
  const [r, setR] = useState(parse);
  useEffect(() => {
    const on = () => {
      setR(parse());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return r;
}

function Splash({ text = t("Loading your save…") }: { text?: string }) {
  return (
    <div className="login-wrap">
      <div className="center">
        <div style={{ display: "flex", justifyContent: "center" }}>
          <Pet stage={0} mood="sleep" color="pink" scale={5} className="pet-sprite" />
        </div>
        <p className="px-font tiny muted">{text}</p>
      </div>
    </div>
  );
}

const GAME_NAV = [
  { id: "camp", label: N("Camp"), ico: "🏕️" },
  { id: "quests", label: N("Quests"), ico: "⚔️" },
  { id: "notes", label: N("Notes"), ico: "📒" },
  { id: "body", label: N("Body"), ico: "💗" },
  { id: "shop", label: N("Shop"), ico: "🛒" },
  { id: "journey", label: N("Journey"), ico: "🗺️" },
  { id: "trophies", label: N("Trophies"), ico: "🏆" },
  { id: "log", label: N("Log"), ico: "📜" },
  { id: "settings", label: N("Settings"), ico: "⚙️" },
  { id: "guide", label: N("Guide"), ico: "📖" },
];
/** How many of GAME_NAV fit in the phone tab bar (the rest live under ☰ More). */
const TABBAR = 5;
const ACCOUNT_PAGES = ["characters", "account", "admin"];
const MORE = ["journey", "trophies", "log", "settings", "guide", "more", ...ACCOUNT_PAGES];

function accountNav(owner: boolean) {
  return [
    { id: "characters", label: N("Characters"), ico: "🎮" },
    { id: "account", label: N("Account"), ico: "👤" },
    ...(owner ? [{ id: "admin", label: N("Admin"), ico: "👑" }] : []),
  ];
}

const go = (id: string) => (location.hash = id === "camp" ? "#/" : `#/${id}`);

/** Account-level pages (no character loaded). */
function AccountShell({ page }: { page: string }) {
  const { account } = useAccount();
  const hasChar = account.characters.some((c) => c.id === account.user.last_character);
  return (
    <div className="app">
      <header className="hud">
        <div className="hud-inner">
          {/* the title wraps first so the buttons keep one row; they only wrap on the narrowest phones */}
          <span className="px-font" style={{ fontSize: 12, flex: "1 1 0" }}>
            AP LIFE QUEST
          </span>
          <nav className="row wrap" aria-label={t("Account")} style={{ justifyContent: "flex-end", gap: 2, minWidth: 0 }}>
            <HighwayButton />
            {hasChar && (
              <button className="btn xs" onClick={() => go("camp")} aria-label={t("Back to game")}>
                ◀ {tx("{back}game", { back: <span className="hide-sm">{t("Back to\u00a0")}</span> })}
              </button>
            )}
            {accountNav(account.user.role === "owner").map((n) => (
              <button key={n.id} className={`btn xs ${page === n.id ? "gold" : ""}`} onClick={() => go(n.id)} aria-current={page === n.id ? "page" : undefined}>
                {n.ico} <span className="hide-sm">{t(n.label)}</span>
              </button>
            ))}
          </nav>
        </div>
      </header>
      <main className="main solo">
        <Boundary key={page}>
          <Suspense fallback={<div className="empty">{t("Loading…")}</div>}>
            {page === "account" ? <AccountPage /> : page === "admin" && account.user.role === "owner" ? <Admin /> : <Characters />}
          </Suspense>
        </Boundary>
      </main>
    </div>
  );
}

/** Ticks every 30 s and announces note reminders as they come due (in-app nudges). Returns "now". */
function useReminders() {
  const { state } = useGame();
  const fx = useFx();
  const [now, setNow] = useState(() => Date.now());
  const told = useRef(new Set<string>());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    const fresh = state.notes.filter((n) => reminderDue(n.remind_at, now) && !told.current.has(`${n.id}@${n.remind_at}`));
    fresh.forEach((n) => told.current.add(`${n.id}@${n.remind_at}`));
    for (const n of fresh.slice(0, 3)) fx.toast(t("Reminder: {title}", { title: n.title || t("a note") }), "⏰");
  }, [state.notes, now, fx]);
  return now;
}

function GameShell() {
  const { state } = useGame();
  const { account } = useAccount();
  const { page, sub } = useRoute();
  useLook(state.settings, state.today);

  const now = useReminders();
  const badges: Record<string, number> = {
    camp: state.chests.length,
    shop: state.obligations.length,
    notes: state.notes.filter((n) => reminderDue(n.remind_at, now)).length,
  };
  const extra = accountNav(account.user.role === "owner");
  let content: ReactNode;
  switch (page) {
    case "quests":
      content = <Quests sub={sub} key={sub} />;
      break;
    case "notes":
      content = <Notes sub={sub} />;
      break;
    case "body":
      content = <Body />;
      break;
    case "shop":
      content = <Shop sub={sub} key={sub} />;
      break;
    case "journey":
      content = <Journey sub={sub} key={sub} />;
      break;
    case "trophies":
      content = <Trophies />;
      break;
    case "log":
      content = <Log />;
      break;
    case "settings":
      content = <SettingsPage />;
      break;
    case "guide":
      content = <Guide sub={sub} />;
      break;
    case "more":
      content = <More />;
      break;
    default:
      content = <Camp />;
  }
  const isOn = (id: string) => page === id || (id === "camp" && !GAME_NAV.some((x) => x.id === page) && page !== "more");
  return (
    <div className="app">
      <nav className="sidenav" aria-label={t("Main")}>
        <div className="brand">
          AP LIFE
          <br />
          QUEST
        </div>
        {GAME_NAV.map((n) => (
          <button key={n.id} className={isOn(n.id) ? "on" : ""} onClick={() => go(n.id)}>
            <span>{n.ico}</span> {t(n.label)}
            {!!badges[n.id] && <span className="badge-dot">{badges[n.id]}</span>}
          </button>
        ))}
        <div className="nav-sep" />
        {extra.map((n) => (
          <button key={n.id} onClick={() => go(n.id)}>
            <span>{n.ico}</span> {t(n.label)}
          </button>
        ))}
        <div className="foot">
          {state.settings.player_name} · {state.season.name}
          <br />v{__APP_VERSION__}
        </div>
      </nav>
      <Hud />
      <main className="main">
        <Boundary key={page}>
          <Suspense fallback={<div className="empty">{t("Loading…")}</div>}>{content}</Suspense>
        </Boundary>
      </main>
      <nav className="tabbar" aria-label={t("Main")}>
        {[...GAME_NAV.slice(0, TABBAR), { id: "more", label: N("More"), ico: "☰" }].map((n) => {
          const on = n.id === "more" ? MORE.includes(page) : isOn(n.id);
          return (
            <button key={n.id} className={on ? "on" : ""} onClick={() => go(n.id)} aria-current={on ? "page" : undefined}>
              <span className="ico">{n.ico}</span>
              {t(n.label)}
              {!!badges[n.id] && <span className="badge-dot">{badges[n.id]}</span>}
            </button>
          );
        })}
      </nav>
    </div>
  );
}

function More() {
  const { account } = useAccount();
  return (
    <>
      <div className="page-head">
        <h1>{t("☰ More")}</h1>
      </div>
      <div className="cards">
        {[...GAME_NAV.slice(TABBAR), ...accountNav(account.user.role === "owner")].map((n) => (
          <a key={n.id} href={`#/${n.id}`} className="panel trophy" style={{ textDecoration: "none", color: "inherit", margin: 4 }}>
            <span className="t-emoji">{n.ico}</span>
            <span className="t-name">{t(n.label)}</span>
          </a>
        ))}
      </div>
    </>
  );
}

/** A tapped phone reminder opens /?play=<character>: switch to that character first. */
function usePlayLink() {
  const { account, refresh } = useAccount();
  const [switching, setSwitching] = useState(() => new URLSearchParams(location.search).has("play"));
  useEffect(() => {
    const id = new URLSearchParams(location.search).get("play");
    if (!id) return;
    history.replaceState(null, "", location.pathname + location.hash);
    if (id === account.user.last_character || !account.characters.some((c) => c.id === id)) return setSwitching(false);
    void api(`characters/${id}/select`, { body: {} })
      .then(() => refresh())
      .catch(() => {})
      .finally(() => setSwitching(false));
  }, []); // once, on opening
  return switching;
}

/** Logged in: pick the character to play (or show account pages). */
function Authed({ onLoggedOut }: { onLoggedOut: () => void }) {
  const { account } = useAccount();
  const { page } = useRoute();
  useEffect(() => musicSection(page), [page]);
  useEffect(() => () => musicSection(null), []); // logged out
  const cid = account.characters.some((c) => c.id === account.user.last_character) ? account.user.last_character : null;
  // sound on or off as last seen on this device: no waiting for the server, also offline and on the account pages
  useEffect(() => {
    const seen = cid ? readCache<GameState>(cid) : null;
    if (seen) applyAudio(seen.settings);
  }, [cid]);
  if (usePlayLink()) return <Splash />;
  if (ACCOUNT_PAGES.includes(page) || !cid) return <AccountShell page={cid ? page : ACCOUNT_PAGES.includes(page) ? page : "characters"} />;
  setCharacter(cid);
  return (
    <GameProvider key={cid} onLoggedOut={onLoggedOut}>
      {(loading) => (loading ? <Splash /> : <GameShell />)}
    </GameProvider>
  );
}

export default function App() {
  // the last login seen on this device lets the game open straight away (and offline); the
  // server's answer replaces it a moment later, and logging out wipes it
  const [me, setMe] = useState<Me | null>(() => readCache<Me>("me"));
  const [offline, setOffline] = useState(false);
  const route = useRoute();
  const loadMe = useCallback(() => {
    api<Me>("auth/me")
      .then((r) => {
        setMe(r);
        setOffline(false);
        if (r.authed) writeCache("me", r);
        else clearCachedStates();
      })
      .catch(() => setOffline(!readCache("me")));
  }, []);
  useEffect(() => loadMe(), [loadMe]);
  const out = useCallback(() => setMe((m) => (m ? { ...m, authed: false, user: null } : m)), []);
  let body: ReactNode;
  if (offline)
    body = (
      <div className="login-wrap">
        <div className="panel login">
          <div style={{ fontSize: 40 }}>📡</div>
          <h1>{t("Can't reach the castle")}</h1>
          <button className="btn primary" onClick={loadMe}>
            {t("Try again")}
          </button>
        </div>
      </div>
    );
  else if (!me) body = <Splash text={t("Waking up…")} />;
  else if (!me.authed) {
    if (route.page === "join" && route.sub) body = <Join code={route.sub} onDone={loadMe} />;
    else if (me.needs_setup) body = <Setup me={me} onDone={loadMe} />;
    else body = <Login onDone={loadMe} />;
  } else
    body = (
      <AccountProvider key={me.user?.id} onLoggedOut={out} loading={<Splash />}>
        <HighwayProvider>
          <Authed onLoggedOut={out} />
        </HighwayProvider>
      </AccountProvider>
    );
  return <FxProvider>{body}</FxProvider>;
}

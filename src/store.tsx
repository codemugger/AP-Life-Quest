// Game state store: loads/refreshes state, runs actions and hands their effects to the FX layer.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { DEFAULT_SETTINGS } from "../shared/rules";
import type { Fx, GameState } from "../shared/types";
import { api, ApiError, g, getCharacter, readCache, writeCache } from "./api";
import { useFx } from "./fx";
import { localizeState, t, useLang } from "./i18n";
import { setMusic } from "./music";
import { setSoundEnabled } from "./sound";

interface Store {
  state: GameState;
  refresh: () => Promise<void>;
  /** POST/PUT/DELETE an API path, play its effects, refresh. Returns the response's `data`. */
  act: (path: string, body?: unknown, method?: string) => Promise<any>;
  busy: boolean;
  /** Date quests/trackers are logged against (today, or yesterday while it's still open). */
  logDate: string;
  setLogDate: (d: string) => void;
}

const Ctx = createContext<Store | null>(null);

function applyAudio(s: GameState["settings"]) {
  setSoundEnabled(s.sound);
  // (a save from before v2.12, kept on this device, has no music settings yet)
  setMusic(s.music ?? DEFAULT_SETTINGS.music, s.music_volume ?? DEFAULT_SETTINGS.music_volume);
}

export function useGame() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useGame outside GameProvider");
  return s;
}

/**
 * Something the game state doesn't carry (the garden, life skills, postcards), read from the server. It's
 * read again whenever the state changes, and the last answer stays on screen meanwhile.
 */
export function useServer<T>(path: string): { data: T | null; error: string } {
  const { state } = useGame();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    api<T>(g(path)).then(
      (d) => live && (setData(d), setError("")),
      (e) => live && setError(e instanceof Error ? e.message : String(e)),
    );
    return () => void (live = false);
  }, [path, state]);
  return { data, error };
}

export function GameProvider({ children, onLoggedOut }: { children: (loading: boolean) => ReactNode; onLoggedOut: () => void }) {
  const fx = useFx();
  const { change: changeLang } = useLang();
  const cid = getCharacter();
  // Draw the last state seen on this device straight away; fresh data replaces it in a moment.
  const [state, setStateRaw] = useState<GameState | null>(() => (cid ? readCache<GameState>(cid) : null));
  const setState = useCallback(
    (s: GameState) => {
      setStateRaw(s);
      if (cid) writeCache(cid, s);
    },
    [cid],
  );
  const stateRef = useRef(state);
  stateRef.current = state;
  const [busy, setBusy] = useState(false);
  const [logDate, setLogDate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const loadingRef = useRef(false);

  const handleErr = useCallback(
    (e: unknown) => {
      if (e instanceof ApiError && e.status === 401) {
        onLoggedOut();
        return;
      }
      fx.error(e instanceof Error ? e.message : String(e));
    },
    [fx, onLoggedOut],
  );

  const load = useCallback(async () => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    try {
      // Close any finished days first (penalties, streaks, auto-billing), then load.
      const reports: Fx[] = [];
      try {
        for (let i = 0; i < 20; i++) {
          const r = await api<{ fx: Fx[]; remaining: number }>(g("process"), { body: {} });
          reports.push(...r.fx);
          if (!(r.remaining > 0)) break;
        }
      } catch (e) {
        if (e instanceof ApiError && (e.status === 401 || e.status === 0)) throw e; // logged out / offline: handled below
        // Never block the game because a day couldn't be closed; it retries on the next open.
        fx.error(t("Couldn't close finished days yet ({error}). Will retry.", { error: e instanceof Error ? e.message : String(e) }));
      }
      const s = await api<GameState>(g("state"));
      setState(s);
      applyAudio(s.settings);
      setError(null);
      if (reports.length) fx.play(reports, localizeState(s));
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) onLoggedOut();
      else {
        setError(e instanceof Error ? e.message : String(e));
        // with a saved view on screen, keep it and say so
        if (stateRef.current) fx.error(t("Can't reach the server right now: showing what you last saw. Pull down or reopen to retry."));
      }
    } finally {
      loadingRef.current = false;
    }
  }, [fx, onLoggedOut, setState]);

  useEffect(() => {
    void load();
    const onVis = () => document.visibilityState === "visible" && void load();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [load]);

  // A new day starts on "today". (Yesterday stays open during the grace hours, so without this an app left
  // open overnight, or opened from its saved copy, would quietly go on logging for yesterday.)
  const dayRef = useRef("");
  useEffect(() => {
    if (!state) return;
    if (state.today !== dayRef.current || !state.editable.includes(logDate)) setLogDate(state.today);
    dayRef.current = state.today;
  }, [state, logDate]);

  const refresh = useCallback(async () => {
    try {
      const s = await api<GameState>(g("state"));
      setState(s);
      applyAudio(s.settings);
    } catch (e) {
      handleErr(e);
    }
  }, [handleErr, setState]);

  const act = useCallback(
    async (path: string, body?: unknown, method?: string) => {
      setBusy(true);
      try {
        const r = await api<{ fx?: Fx[]; data?: unknown }>(g(path), { method: method ?? "POST", body: body ?? {} });
        const s = await api<GameState>(g("state"));
        setState(s);
        applyAudio(s.settings);
        if (r.fx?.length) fx.play(r.fx, localizeState(s));
        return r.data;
      } catch (e) {
        handleErr(e);
        throw e;
      } finally {
        setBusy(false);
      }
    },
    [fx, handleErr, setState],
  );

  // The character's language wins: switching redraws the app in it (see src/i18n.tsx).
  const lang = state?.settings.lang ?? "en";
  useEffect(() => {
    if (state) void changeLang(lang);
  }, [lang, changeLang, state]);

  // starter content and server-written text in the current language (the language never changes
  // while this is mounted: a switch redraws the app)
  const view = useMemo(() => (state ? localizeState(state) : null), [state]);

  if (!state || !view) {
    return (
      <Ctx.Provider value={null}>
        {error ? (
          <div className="login-wrap">
            <div className="panel login">
              <div style={{ fontSize: 40 }}>📡</div>
              <h1>{t("Connection lost")}</h1>
              <p className="muted">{error}</p>
              <button className="btn primary" onClick={() => void load()}>
                {t("Try again")}
              </button>
            </div>
          </div>
        ) : (
          children(true)
        )}
      </Ctx.Provider>
    );
  }
  return (
    <Ctx.Provider value={{ state: view, refresh, act, busy, logDate: logDate || state.today, setLogDate }}>{children(false)}</Ctx.Provider>
  );
}

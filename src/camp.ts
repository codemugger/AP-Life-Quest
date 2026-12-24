// What the Camp scene looks like right now: the time of day, the look, your home and your extras.
import { useEffect, useState } from "react";
import { extrasFor, homeFor } from "../shared/homes";
import { phaseFor } from "../shared/sky";
import { resolveTheme } from "../shared/themes";
import { useDark } from "./look";
import { useGame } from "./store";

/** The time, re-read every minute (so the sky changes while the app is open). */
export function useMinute() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/** Everything SceneArt needs besides the scene itself. */
export function useCampView() {
  const { state } = useGame();
  const s = state.settings;
  const now = useMinute();
  const dark = useDark(s);
  return {
    phase: phaseFor(s, now, dark),
    look: resolveTheme(s.look ?? "original", state.today),
    name: s.pet_name,
    home: homeFor(s.home, s.hats, state.player.level),
    extras: extrasFor(s.extras_off, s.hats, state.player.level),
    dim: dark,
  };
}

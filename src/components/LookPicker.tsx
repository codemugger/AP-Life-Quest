// Settings → Look: seasonal / festive themes, and Original's colours.
import { useState } from "react";
import { PALETTES, resolveTheme, seasonFor, swatches, THEMES, type ThemeId } from "../../shared/themes";
import { t } from "../i18n";
import { useDark } from "../look";
import { useGame } from "../store";
import { Field, Seg } from "./ui";

function Swatches({ colors }: { colors: string[] }) {
  return (
    <span className="look-sw" aria-hidden="true">
      {colors.map((c, i) => (
        <i key={i} style={{ background: c }} />
      ))}
    </span>
  );
}

export function LookPicker() {
  const { state, act, busy } = useGame();
  const s = state.settings;
  const dark = useDark(s);
  const choice = s.look ?? "original";
  const palette = s.palette ?? "classic";
  const current = resolveTheme(choice, state.today);
  const [own, setOwn] = useState(/^#/.test(palette) ? palette : "#5fb3a1");
  const set = (patch: Record<string, unknown>) => act("settings", patch, "PUT").catch(() => {});
  const autoNow = THEMES.find((th) => th.id === seasonFor(state.today))!;
  const cur = THEMES.find((th) => th.id === current);
  const tile = (id: string, emoji: string, name: string, colors: string[], on: boolean, onClick: () => void, title: string) => (
    <button key={id} type="button" className={`look-tile ${on ? "on" : ""}`} disabled={busy} onClick={onClick} title={title} aria-pressed={on}>
      <span className="look-emoji">{emoji}</span>
      <span className="look-name">{name}</span>
      <Swatches colors={colors} />
    </button>
  );
  return (
    <>
      <Field group label={t("Season & festival theme")} help={cur ? t(cur.blurb) : undefined}>
        <div className="look-grid">
          {tile("auto", "📅", t("Auto"), swatches(autoNow.id, palette, dark), choice === "auto", () => set({ look: "auto" }), t("Follows the calendar (now: {name})", { name: t(autoNow.name) }))}
          {THEMES.map((th) => tile(th.id, th.emoji, t(th.name), swatches(th.id as ThemeId, palette, dark), choice === th.id, () => set({ look: th.id }), t(th.blurb)))}
        </div>
      </Field>
      {choice === "auto" && (
        <p className="tiny muted" style={{ marginTop: -6 }}>
          {t(
            "Auto: Lunar New Year from about 10 days before CNY until Chap Goh Mei, otherwise Spring (Mar–May), Summer (Jun–Aug), Autumn (Sep–Nov) and Winter (Dec–Feb). Right now: {now}.",
            { now: `${autoNow.emoji} ${t(autoNow.name)}` },
          )}
        </p>
      )}
      {current === "original" && (
        <Field
          group
          label={t("{theme}'s colours", { theme: cur ? t(cur.name) : "" })}
          help={t("Each palette is tuned for light and dark mode. Your own colour gets matching shades so text stays easy to read.")}
        >
          <div className="look-grid">
            {PALETTES.map((p) => tile(`p-${p.id}`, p.emoji, t(p.name), swatches("original", p.id, dark), palette === p.id, () => set({ palette: p.id }), t(p.name)))}
            {/^#/.test(palette) && tile("p-own", "🎨", t("Yours"), swatches("original", palette, dark), true, () => {}, t("Your own colour"))}
          </div>
          <div className="row wrap" style={{ marginTop: 8 }}>
            <label className="row small">
              {t("Your own colour:")}
              <input type="color" value={own} onChange={(e) => setOwn(e.target.value)} style={{ width: 54, height: 36, border: 0, background: "none" }} aria-label={t("Pick your own colour")} />
            </label>
            <button className="btn sm" disabled={busy} onClick={() => set({ palette: own.toLowerCase() })}>
              {t("Use this colour")}
            </button>
          </div>
        </Field>
      )}
      <Field group label={t("Camp sky")} help={s.sky === "mode" ? t("Day or night at Camp matches the app's light or dark mode.") : t("Sunrise, day, sunset and night at Camp follow the real time where you are.")}>
        <Seg<"clock" | "mode">
          options={[
            { id: "clock", label: t("Follows the clock") },
            { id: "mode", label: t("Matches light and dark") },
          ]}
          value={s.sky ?? "clock"}
          onChange={(sky) => set({ sky })}
        />
      </Field>
    </>
  );
}

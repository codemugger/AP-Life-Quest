// Settings: profile, look & sound, game rules, save points/backups, resets, security, about.
import { useEffect, useRef, useState } from "react";
import { addDays, monthDay, prettyDate } from "../../shared/dates";
import { DEFAULT_SETTINGS, type Settings as S } from "../../shared/rules";
import { api, download, g } from "../api";
import { useFx } from "../fx";
import { useGame } from "../store";
import { Bar, Field, HelpLink, Modal, Panel, TimeInput, useSolo } from "../components/ui";
import { PhoneReminders } from "../components/Reminders";
import { FontPicker } from "../components/FontPicker";
import { LanguagePicker } from "../components/LanguagePicker";
import { LookPicker } from "../components/LookPicker";
import { nextSong, setMusic, useNowPlaying } from "../music";
import { darkScheduled } from "../../shared/themes";
import { locale, N, t, trServer, tx } from "../i18n";
import { fmt } from "../util";

interface Snap {
  id: number;
  label: string;
  kind: string;
  created_at: string;
  size: number;
}

/** Save point kinds, as shown under each save. */
const KIND_NAMES: Record<string, string> = { manual: N("manual"), auto: N("auto"), "pre-reset": N("pre-reset"), "pre-restore": N("pre-restore") };

const RULES: { k: keyof S; label: string; help: string; step?: string }[] = [
  { k: "day_start_hour", label: N("Day starts at (hour)"), help: N("Before this hour it still counts as yesterday (night owls: 4)") },
  { k: "grace_hours", label: N("Grace hours"), help: N("Yesterday stays open until this hour today, for dailies and promises (16 = 4 pm, 12 = noon, 0 = closes when the day ends)") },
  { k: "max_hp", label: N("Max HP"), help: "" },
  { k: "crit_chance", label: N("Critical-hit chance"), help: N("0.1 = 10% of quests pay double"), step: "0.01" },
  { k: "crit_mult", label: N("Critical multiplier"), help: "", step: "0.1" },
  { k: "streak_threshold", label: N("Streak threshold"), help: N("Share of dailies needed to keep the streak (0.8 = 80%)"), step: "0.05" },
  { k: "streak_bonus_per_day", label: N("Streak AP bonus per day"), help: N("0.02 = +2% AP per streak day"), step: "0.01" },
  { k: "streak_bonus_cap", label: N("Streak bonus cap"), help: N("0.5 = max +50%"), step: "0.05" },
  { k: "complete_heal", label: N("HP healed per quest"), help: "" },
  { k: "perfect_day_heal", label: N("HP healed on a perfect day"), help: "" },
  { k: "perfect_day_chest_chance", label: N("Perfect-day chest chance"), help: "", step: "0.05" },
  { k: "faint_ap_pct", label: N("AP lost when fainting"), help: N("0.1 = 10% of balance"), step: "0.01" },
  { k: "faint_min_ap", label: N("Minimum AP lost when fainting"), help: "" },
  { k: "revive_quests", label: N("Quests needed to revive"), help: "" },
  { k: "revive_hp", label: N("HP after reviving"), help: "" },
  { k: "fainted_earn_mult", label: N("Earnings while fainted"), help: N("0.5 = half AP"), step: "0.05" },
  { k: "promise_max", label: N("Promises per day (top N)"), help: N("To-dos you can promise each day (1–5); Camp shows this many slots") },
  { k: "promise_bonus", label: N("Bonus for a kept promise"), help: N("0.5 = +50% AP and XP"), step: "0.05" },
  { k: "promise_hp", label: N("HP per broken promise"), help: N("Lost when the day closes (after the grace hours)") },
];

// What's in the boxes. Numbers stay text while you type (a half-typed "0." isn't a number yet).
const profileOf = (s: S) => ({ player_name: s.player_name, pet_name: s.pet_name, height_m: String(s.height_m), birthday: s.birthday ?? "", timezone: s.timezone });
const rulesOf = (s: S): Record<string, string> => Object.fromEntries(RULES.map((r) => [r.k, String(s[r.k])]));

export default function Settings() {
  const { state, act } = useGame();
  const fx = useFx();
  const s = state.settings;
  const [prof, setProf] = useState(() => profileOf(s));
  const [rules, setRules] = useState(() => rulesOf(s));
  const [reset, setReset] = useState<null | "season" | "factory">(null);
  // when the saved values change (saved, or a save point, backup or reset came in), show those
  const savedProfile = JSON.stringify(profileOf(s));
  const savedRules = JSON.stringify(rulesOf(s));
  useEffect(() => setProf(JSON.parse(savedProfile)), [savedProfile]);
  useEffect(() => setRules(JSON.parse(savedRules)), [savedRules]);

  const saveProfile = () => {
    const birthday = prof.birthday.trim() ? monthDay(prof.birthday) : "";
    if (birthday === null) return fx.error(t("A birthday looks like 03-27: the month, then the day"));
    const height = prof.height_m.trim() ? Number(prof.height_m) : s.height_m;
    act("settings", { ...prof, height_m: height, birthday: birthday || null }, "PUT")
      .then(() => setProf((p) => ({ ...p, height_m: String(height), birthday })))
      .catch(() => {});
  };
  const saveRules = () => {
    // (an emptied box keeps its saved value)
    const next = Object.fromEntries(RULES.map((r) => [r.k, rules[r.k].trim() ? Number(rules[r.k]) : (s[r.k] as number)]));
    act("settings", next, "PUT")
      .then(() => setRules(Object.fromEntries(RULES.map((r) => [r.k, String(next[r.k])]))))
      .catch(() => {});
  };

  return (
    <>
      <div className="page-head">
        <h1>{t("⚙️ Settings")} <HelpLink to="saves" /></h1>
      </div>
      <div className="grid2">
        <Panel title={t("🧑 Profile")}>
          <Field label={t("Your name")}>
            <input className="input" value={prof.player_name} onChange={(e) => setProf({ ...prof, player_name: e.target.value })} />
          </Field>
          <Field label={t("Pet name")}>
            <input className="input" value={prof.pet_name} onChange={(e) => setProf({ ...prof, pet_name: e.target.value })} />
          </Field>
          <Field label={t("Height (m)")} help={t("Used for BMI")}>
            <input className="input" type="number" step="0.01" inputMode="decimal" value={prof.height_m} onChange={(e) => setProf({ ...prof, height_m: e.target.value })} />
          </Field>
          <Field label={t("Birthday (MM-DD)")} help={t("Unlocks birthday voucher rules")}>
            <input className="input" placeholder={t("e.g. 03-27")} value={prof.birthday} onChange={(e) => setProf({ ...prof, birthday: e.target.value })} />
          </Field>
          <Field label={t("Timezone")}>
            <input className="input" value={prof.timezone} onChange={(e) => setProf({ ...prof, timezone: e.target.value })} />
          </Field>
          <button className="btn good" onClick={saveProfile}>
            {t("Save profile")}
          </button>
        </Panel>

        <Panel title={t("🎨 Look & sound")}>
          <LanguagePicker />
          <LookPicker />
          <FontPicker />
          <Field label={t("Light or dark")}>
            <select className="input" value={s.theme} onChange={(e) => act("settings", { theme: e.target.value }, "PUT").catch(() => {})}>
              <option value="auto">{t("Auto (follow phone)")}</option>
              <option value="day">{t("☀️ Day")}</option>
              <option value="night">{t("🌙 Night")}</option>
              <option value="schedule">{t("🕗 On a schedule")}</option>
            </select>
          </Field>
          {s.theme === "schedule" && <DarkSchedule />}
          <label className="check">
            <input type="checkbox" checked={s.sound} onChange={(e) => act("settings", { sound: e.target.checked }, "PUT").catch(() => {})} />
            {t("8-bit sound effects")}
          </label>
          <MusicSettings />
          <p className="small ink2">{t("Tip: 🎀 Wardrobe on the Camp scene changes hats, colours and scenes.")}</p>
        </Panel>

        <PhoneReminders />

        <Panel title={t("🎲 Game rules")} className="span2">
          <p className="small ink2" style={{ marginTop: 0 }}>
            {t("Tune the difficulty. Quest rewards and penalties are edited on each quest; shop prices on each item.")}
          </p>
          <div className="grid3">
            {RULES.map((r) => (
              <Field key={r.k} label={t(r.label)} help={r.help ? t(r.help) : undefined}>
                <input className="input" type="number" step={r.step ?? "1"} inputMode="decimal" value={rules[r.k]} onChange={(e) => setRules({ ...rules, [r.k]: e.target.value })} />
              </Field>
            ))}
          </div>
          <div className="row">
            <button className="btn good" onClick={saveRules}>
              {t("Save rules")}
            </button>
            <button className="btn" onClick={() => setRules(rulesOf(DEFAULT_SETTINGS))}>
              {t("Restore defaults")}
            </button>
          </div>
        </Panel>

        <SavePoints />

        <ExportData />

        <Pictures />

        <Panel title={t("💥 Danger zone")}>
          <div className="col">
            <div className="inset">
              <b>{t("🌱 New Game+")}</b>
              <p className="small ink2">
                {t(
                  "Archive this season to the Hall of Fame and start fresh: AP, XP, level, HP, streak, inventory and achievements reset. Your quests, shop, vouchers, trackers and health history are kept. A save point is made first.",
                )}
              </p>
              <button className="btn gold" onClick={() => setReset("season")}>
                {t("Start New Game+")}
              </button>
            </div>
            <div className="inset">
              <b>{t("🧨 Factory reset")}</b>
              <p className="small ink2">{t("Wipe everything back to the starter content (a save point is made first, so this can be undone from Save points).")}</p>
              <button className="btn danger" onClick={() => setReset("factory")}>
                {t("Factory reset")}
              </button>
            </div>
          </div>
        </Panel>

        <Security />
      </div>
      {reset && <ResetModal kind={reset} onClose={() => setReset(null)} />}
    </>
  );
}

/** Background music: on or off, how loud, and what's playing. */
function MusicSettings() {
  const { state, act } = useGame();
  const s = state.settings;
  const now = useNowPlaying();
  const [vol, setVol] = useState(s.music_volume);
  const slider = useRef<HTMLInputElement>(null);
  useEffect(() => setVol(s.music_volume), [s.music_volume]);
  // React's onChange fires all the way along the drag (you hear it move); the save waits for the release
  useEffect(() => {
    const el = slider.current;
    if (!el) return;
    const save = () => void act("settings", { music_volume: Number(el.value) }, "PUT").catch(() => {});
    el.addEventListener("change", save);
    return () => el.removeEventListener("change", save);
  }, [act, s.music]);
  return (
    <>
      <label className="check">
        <input
          type="checkbox"
          checked={s.music}
          onChange={(e) => {
            setMusic(e.target.checked, vol); // straight away, the save follows
            act("settings", { music: e.target.checked }, "PUT").catch(() => setMusic(s.music, vol));
          }}
        />
        {t("Background music")}
      </label>
      {s.music && (
        <div className="music-box">
          <label className="row small">
            <span>{t("Volume")}</span>
            <input
              ref={slider}
              className="range"
              type="range"
              min={0}
              max={100}
              step={5}
              value={vol}
              onChange={(e) => {
                setVol(Number(e.target.value));
                setMusic(true, Number(e.target.value));
              }}
            />
            <span className="num music-vol">{vol}%</span>
          </label>
          <div className="row between">
            <span className="small ink2">
              {now.title ? (
                <>
                  ♪ <span className="song-title">{now.title}</span>
                </>
              ) : now.unavailable ? (
                t("The songs aren't on this server.")
              ) : (
                t("♪ Starts with your next tap")
              )}
            </span>
            <button className="btn sm" onClick={nextSong} disabled={!now.title}>
              {t("⏭ Next song")}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

function SavePoints() {
  const { state, act } = useGame();
  const fx = useFx();
  const [snaps, setSnaps] = useState<Snap[] | null>(null);
  const [label, setLabel] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const load = () => api<Snap[]>(g("snapshots")).then(setSnaps).catch(() => setSnaps([]));
  useEffect(() => void load(), []);
  const kindLabel: Record<string, string> = { manual: "💾", auto: "🕒", "pre-reset": "🧯", "pre-restore": "↩️" };
  return (
    <Panel title={t("💾 Save points & backups")} className="span2">
      <p className="small ink2" style={{ marginTop: 0 }}>
        {t(
          "Save points are full copies of your game stored in the cloud database. One is made automatically every week and before any reset or restore. For off-site safety, download a backup file now and then.",
        )}
      </p>
      <div className="row wrap">
        <input className="input" style={{ flex: 1, minWidth: 180 }} placeholder={t("Name this save (optional)")} value={label} onChange={(e) => setLabel(e.target.value)} />
        <button
          className="btn good"
          onClick={async () => {
            try {
              await api(g("snapshots"), { body: { label: label || "Manual save" } });
              setLabel("");
              fx.toast(t("Game saved"), "💾");
              void load();
            } catch (e) {
              fx.error((e as Error).message);
            }
          }}
        >
          {t("Save now")}
        </button>
        <button className="btn" onClick={() => download(g("export"), `ap-life-quest-${state.today}.json`).catch((e) => fx.error(e.message))}>
          {t("⬇ Download backup")}
        </button>
        <button className="btn" onClick={() => file.current?.click()}>
          {t("⬆ Import backup")}
        </button>
        <input
          ref={file}
          type="file"
          accept="application/json,.json"
          className="hide"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            if (!confirm(t("Replace ALL current data with “{name}”? (A save point of the current game is made first.)", { name: f.name }))) return;
            try {
              await act("import", JSON.parse(await f.text()));
              void load();
            } catch (err) {
              if (err instanceof SyntaxError) fx.error(t("That file isn't valid JSON"));
            }
          }}
        />
      </div>
      <div className="list" style={{ marginTop: 10 }}>
        {snaps === null && <div className="muted small">{t("Loading…")}</div>}
        {snaps?.length === 0 && <div className="muted small">{t("No save points yet.")}</div>}
        {snaps?.map((sp) => (
          <div className="li" key={sp.id}>
            <span style={{ fontSize: 20 }}>{kindLabel[sp.kind] ?? "💾"}</span>
            <div className="grow">
              <b>{trServer(sp.label)}</b>
              <div className="tiny muted">
                {new Date(sp.created_at.replace(" ", "T") + "Z").toLocaleString(locale())} · {fmt(sp.size / 1024, 0)} KB · {t(KIND_NAMES[sp.kind] ?? sp.kind)}
              </div>
            </div>
            <button
              className="btn xs gold"
              onClick={async () => {
                if (!confirm(t("Load “{name}”? Your current game is saved first, then replaced.", { name: trServer(sp.label) }))) return;
                const notes = confirm(t("Roll your notebook (notes & journal) back to this save point too?\n\nOK = yes, roll notes back · Cancel = keep today's notes"));
                try {
                  await act(`snapshots/${sp.id}/restore`, { notes });
                  void load();
                } catch {}
              }}
            >
              {t("Load")}
            </button>
            <button className="btn xs" onClick={() => download(g(`snapshots/${sp.id}/download`), `ap-life-quest-savepoint-${sp.id}.json`).catch((e) => fx.error(e.message))} aria-label={t("Download")}>
              ⬇
            </button>
            <button
              className="btn xs"
              aria-label={t("Delete")}
              onClick={async () => {
                if (!confirm(t("Delete save point “{name}”?", { name: trServer(sp.label) }))) return;
                await api(g(`snapshots/${sp.id}`), { method: "DELETE" }).catch((e) => fx.error(e.message));
                void load();
              }}
            >
              🗑
            </button>
          </div>
        ))}
      </div>
    </Panel>
  );
}

/** Your data as a spreadsheet (like the old APES sheet) or CSV files. */
type Preset = "all" | "this-month" | "last-month" | "last-30" | "this-year" | "custom";

/** First and last day of the month `date` is in. */
const monthOf = (date: string) => {
  const [y, m] = date.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${date.slice(0, 7)}-01`, to: `${date.slice(0, 7)}-${String(last).padStart(2, "0")}` };
};

function presetPeriod(p: Preset, today: string, custom: { from: string; to: string }) {
  switch (p) {
    case "this-month":
      return monthOf(today);
    case "last-month":
      return monthOf(addDays(`${today.slice(0, 7)}-01`, -1));
    case "last-30":
      return { from: addDays(today, -29), to: today };
    case "this-year":
      return { from: `${today.slice(0, 4)}-01-01`, to: `${today.slice(0, 4)}-12-31` };
    case "custom":
      return custom;
    default:
      return null;
  }
}

function ExportData() {
  const { state } = useGame();
  const fx = useFx();
  const [busy, setBusy] = useState<null | "xlsx" | "csv">(null);
  const [preset, setPreset] = useState<Preset>("all");
  const [custom, setCustom] = useState(() => monthOf(state.today));
  const period = presetPeriod(preset, state.today, custom);
  const badRange = !!period && (!period.from || !period.to || period.from > period.to);
  const run = async (kind: "xlsx" | "csv") => {
    if (badRange) return;
    setBusy(kind);
    try {
      const { exportData } = await import("../export");
      const n = await exportData(kind, state.settings.player_name, state.today, period);
      fx.toast(t("Exported {n} rows", { n: fmt(n) }), "📊");
    } catch (e) {
      fx.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  return (
    <Panel title={t("📊 Export to Excel / CSV")}>
      <p className="small ink2" style={{ marginTop: 0 }}>
        {t(
          "Everything this character has collected, as a spreadsheet: trackers by date (weight, calories, BMI…), the AP ledger with a running balance, quests done, purchases, goals, sprints, trophies, events and your notes as text. Opens in Excel, Numbers or Google Sheets. (For restoring the game, use the backup file above instead.)",
        )}
      </p>
      <Field label={t("Period")}>
        <select className="input" value={preset} onChange={(e) => setPreset(e.target.value as Preset)}>
          <option value="all">{t("Everything")}</option>
          <option value="this-month">{t("This month")}</option>
          <option value="last-month">{t("Last month")}</option>
          <option value="last-30">{t("Last 30 days")}</option>
          <option value="this-year">{t("This year")}</option>
          <option value="custom">{t("Choose dates…")}</option>
        </select>
      </Field>
      {preset === "custom" && (
        <div className="row wrap export-dates">
          <label className="field">
            <span>{t("From")}</span>
            <input className="input" type="date" value={custom.from} max={custom.to || undefined} onChange={(e) => setCustom({ ...custom, from: e.target.value })} />
          </label>
          <label className="field">
            <span>{t("To")}</span>
            <input className="input" type="date" value={custom.to} min={custom.from || undefined} onChange={(e) => setCustom({ ...custom, to: e.target.value })} />
          </label>
        </div>
      )}
      <p className={`small ${badRange ? "neg" : "ink2"}`} style={{ margin: "0 0 8px" }}>
        {badRange
          ? t("Pick a start date on or before the end date.")
          : period
            ? t(
                "{from} – {to}: dated things (trackers, the AP log, quests done, purchases, events, notes, trophies won) in this range, plus totals for the period on the Summary tab. Your quest and goal lists are always included in full.",
                { from: prettyDate(period.from), to: prettyDate(period.to) },
              )
            : t("Everything since the start.")}
      </p>
      <div className="row wrap">
        <button className="btn good" disabled={!!busy || badRange} onClick={() => run("xlsx")}>
          {busy === "xlsx" ? t("Building…") : "⬇ Excel (.xlsx)"}
        </button>
        <button className="btn" disabled={!!busy || badRange} onClick={() => run("csv")}>
          {busy === "csv" ? t("Building…") : t("⬇ CSV files (.zip)")}
        </button>
      </div>
    </Panel>
  );
}

interface MediaStats {
  count: number;
  bytes: number;
  unused: number;
  limit: number;
}

function Pictures() {
  const { act } = useGame();
  const fx = useFx();
  const [m, setM] = useState<MediaStats | null>(null);
  const load = () => api<MediaStats>(g("media")).then(setM).catch(() => setM(null));
  useEffect(() => void load(), []);
  return (
    <Panel title={t("🖼️ Pictures & voice memos")}>
      {m ? (
        <>
          <p className="small">
            {t("{n} file(s) · {used} MB of {limit} MB", { n: m.count, used: fmt(m.bytes / 1024 / 1024, 1), limit: fmt(m.limit / 1024 / 1024, 0) })}
          </p>
          <Bar value={m.bytes} max={m.limit} kind="gold" thin seg={false} />
          <div className="row wrap" style={{ marginTop: 10 }}>
            <button
              className="btn sm"
              disabled={!m.unused}
              onClick={() =>
                confirm(
                  t(
                    "Delete {n} picture(s) / voice memo(s) that nothing uses any more (notes in the trash still count as using them)? Older save points may then show a placeholder.",
                    { n: m.unused },
                  ),
                ) &&
                act("media/cleanup").then(load).catch((e) => fx.error(e.message))
              }
            >
              {t("🧹 Remove {n} unused", { n: m.unused })}
            </button>
          </div>
        </>
      ) : (
        <p className="small muted">{t("Loading…")}</p>
      )}
      <p className="tiny muted">
        {t("Add pictures to quests, events, goals, shop items, vouchers, achievements and sprint bosses from their edit screens, and pictures, sketches and voice memos to notes.")}
      </p>
    </Panel>
  );
}

function ResetModal({ kind, onClose }: { kind: "season" | "factory"; onClose: () => void }) {
  const { act } = useGame();
  const [typed, setTyped] = useState("");
  const [name, setName] = useState("");
  const [notes, setNotes] = useState(false);
  const solo = useSolo(); // (a double tap would start two seasons)
  const phrase = kind === "season" ? "NEW GAME" : "RESET EVERYTHING";
  return (
    <Modal
      title={kind === "season" ? t("🌱 New Game+") : t("🧨 Factory reset")}
      onClose={onClose}
      actions={
        <>
          <button className="btn" onClick={onClose}>
            {t("Cancel")}
          </button>
          <button
            className={`btn ${kind === "season" ? "gold" : "danger"}`}
            disabled={typed !== phrase}
            onClick={() =>
              void solo(async () => {
                await act(kind === "season" ? "reset/season" : "reset/factory", { confirm: typed, name, notes });
                onClose();
                location.hash = "#/";
              })
            }
          >
            {kind === "season" ? t("Begin new season") : t("Wipe & restart")}
          </button>
        </>
      }
    >
      {kind === "season" ? (
        <>
          <p>{t("A fresh start doesn't erase who you are. It just gives you a new run. Your history and setup stay.")}</p>
          <Field label={t("Name your new season")}>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={t("e.g. Season 2: The Comeback")} />
          </Field>
        </>
      ) : (
        <>
          <p>{t("Everything goes back to the starter content. A save point is created first.")}</p>
          <p className="small ink2">{t("Your notebook (notes & journal) is life, not game progress, so it stays unless you tick this:")}</p>
          <label className="check">
            <input type="checkbox" checked={notes} onChange={(e) => setNotes(e.target.checked)} /> {t("Also delete my notebook")}
          </label>
        </>
      )}
      <Field label={t("Type {phrase} to confirm", { phrase })}>
        <input className="input" value={typed} onChange={(e) => setTyped(e.target.value)} autoCapitalize="characters" />
      </Field>
    </Modal>
  );
}

function Security() {
  const { state } = useGame();
  return (
    <Panel title={t("🔐 Security & about")} className="span2">
      <div className="grid2">
        <div>
          <p className="small ink2" style={{ marginTop: 0 }}>
            {t("Only you can get in: password (+ optional 2FA codes), sessions in secure HttpOnly cookies, and a lock-out after repeated wrong guesses.")}
          </p>
          <div className="row wrap">
            <button className="btn" onClick={() => api("auth/logout", { body: {} }).finally(() => location.reload())}>
              {t("Log out")}
            </button>
            <button className="btn danger" onClick={() => confirm(t("Log out on every device (phone, laptop…)?")) && api("account/logout-all", { body: {} }).finally(() => location.reload())}>
              {t("Log out everywhere")}
            </button>
          </div>
          <p className="tiny muted">
            {tx("Password, 2FA and devices: {account} · Switch or create characters: {characters}", {
              account: <a href="#/account">{t("Account page")}</a>,
              characters: <a href="#/characters">{t("Characters")}</a>,
            })}
          </p>
        </div>
        <div className="small ink2">
          <div>
            {tx("App {app} · server v{server}", { app: <b>v{__APP_VERSION__}</b>, server: state.version })}
          </div>
          <div>{t("Built {date}", { date: new Date(__BUILD_TIME__).toLocaleString(locale()) })}</div>
          <div>
            {t("Today (game day): {today} · closed through {closed}", { today: state.today, closed: state.closed })}
          </div>
          <div className="tiny muted" style={{ marginTop: 6 }}>
            {tx("Update: {deploy} · Roll back: {rollback} · See README.md", {
              deploy: <span className="kbd">npm run deploy</span>,
              rollback: <span className="kbd">npm run rollback</span>,
            })}
          </div>
        </div>
      </div>
    </Panel>
  );
}

/** Light or dark by the clock, e.g. dark from 20:00 until 07:00. */
function DarkSchedule() {
  const { state, act } = useGame();
  const s = state.settings;
  const set = (patch: Record<string, string>) => act("settings", patch, "PUT").catch(() => {});
  const dark = darkScheduled(s.dark_from, s.dark_until, new Date(), s.timezone);
  return (
    <div className="inset" style={{ marginBottom: 10 }}>
      <div className="row wrap" style={{ gap: 8 }}>
        <label className="row small" style={{ gap: 6 }}>
          {t("🌙 Dark from")}
          <TimeInput value={s.dark_from} onSave={(v) => set({ dark_from: v })} label={t("Dark mode from")} />
        </label>
        <label className="row small" style={{ gap: 6 }}>
          {t("☀️ Light from")}
          <TimeInput value={s.dark_until} onSave={(v) => set({ dark_until: v })} label={t("Light mode from")} />
        </label>
      </div>
      <div className="tiny muted" style={{ marginTop: 6 }}>
        {s.dark_from === s.dark_until
          ? t("Pick two different times.")
          : t("Dark {from}–{until}, light the rest of the day ({tz} time). Right now: {now}.", {
              from: s.dark_from,
              until: s.dark_until,
              tz: s.timezone,
              now: t(dark ? "🌙 dark" : "☀️ light"),
            })}
      </div>
    </div>
  );
}

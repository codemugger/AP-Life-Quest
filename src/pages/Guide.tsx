// The in-game guide: how everything works, with this character's own rule values filled in.
// Pages link here with a small "?" (HelpLink) that opens the matching chapter.
// The Chinese chapters are in GuideZh.tsx (same ids and emoji): change both together.
import { useEffect } from "react";
import { festiveItems } from "../../shared/levels";
import { FESTIVALS, KEEP_QUESTS } from "../../shared/festive";
import { POSTCARD_DAYS } from "../../shared/garden";
import { EXTRAS, HOMES } from "../../shared/homes";
import { getLang } from "../../shared/i18n";
import { LIGHTS, PLACES } from "../../shared/postcards";
import { PRIORITIES, PRIORITY_ORDER, drainHp } from "../../shared/priority";
import { DIFFICULTY } from "../../shared/rules";
import { TRAIL_END } from "../../shared/trail";
import { WELCOME_AFTER, WELCOME_BONUS, WELCOME_QUESTS } from "../../shared/welcome";
import { t } from "../i18n";
import { useGame } from "../store";
import { Panel } from "../components/ui";
import { CHAPTERS_ZH, pct, type Chapter } from "./GuideZh";

const CHAPTERS: Chapter[] = [
  {
    id: "start",
    emoji: "🌱",
    title: "Your first day",
    body: () => (
      <ol>
        <li>
          <b>Camp</b> is home: your pet, today's dailies, your to-dos and quick logging. Open it every morning: it shows a <i>While you were away</i> report for the
          day that just closed.
        </li>
        <li>
          Tick quests as you do them. Each pays <b>AP</b> (spend it) and <b>XP</b> (level up).
        </li>
        <li>Log weight and calories in the Quick log; trackers tick their own quests.</li>
        <li>Spend AP on real treats in the Shop, and use them from your Bag when you enjoy them.</li>
        <li>Make it yours: everything (quests, rewards, rules) is editable. Look for ✎ and ＋.</li>
      </ol>
    ),
  },
  {
    id: "points",
    emoji: "🪙",
    title: "AP, XP, HP and levels",
    body: (s) => (
      <ul>
        <li>
          <b>AP 🪙</b> is money: earned from quests, chests, trophies, goals and sprints; spent in the Shop.
        </li>
        <li>
          <b>XP ⭐</b> is never spent. Level 1→2 needs 100 XP, then 50 more for each level. Every level-up drops a chest, fully heals you, and many bring
          something new: a pet form, a home, an outfit, a scene (see <a href="#/guide/grow">Trail, garden, skills and postcards</a>).
        </li>
        <li>
          <b>HP ❤️</b> (max {s.max_hp}) is your discipline health. Missed dailies, bad habits and late to-dos hurt; each finished quest heals {s.complete_heal}; a
          perfect day heals {s.perfect_day_heal}.
        </li>
        <li>
          <b>Your pet</b> hatches at level 3 and evolves into a new, bigger form at levels 10, 20 and 35 (e.g. Mewbit → Neko → Tora → Nekomata). Choose the animal in 🎀 Wardrobe (the button on the Camp scene), where the evolution line shows forms you haven't reached as silhouettes. Its mood follows your HP and today's effort.
        </li>
        <li>
          <b>💬 Chat</b> (the other button on the Camp scene): ask your pet for 📊 your body stats (weight, BMI, calories today, 30-day EMA), 📈 trends over the
          past week and month, 📌 urgent to-dos for today, 💬 a quote of the day, 🎲 a random 4D quick pick or 🎱 a random TOTO quick pick (purely random, just
          for fun).
        </li>
        <li>
          <b>Difficulty</b> sets a quest's rewards: {Object.values(DIFFICULTY).map((d) => `${d.label} ${d.ap} AP`).join(" · ")}.
        </li>
      </ul>
    ),
  },
  {
    id: "quests",
    emoji: "⚔️",
    title: "Quests and schedules",
    body: () => (
      <ul>
        <li>
          <b>Dailies</b> are due on their days; missing one costs its HP when the day closes. Schedules: chosen weekdays, every N days, every N weeks on some
          weekdays (alternate Sundays), monthly on a date (the 26th) or a weekday (the 2nd Sunday), or yearly. Off-days don't count.
        </li>
        <li>
          <b>Weeklies</b>: do them N times a week (checked Sunday night).
        </li>
        <li>
          <b>Habits</b>: tap any time. Good ones pay (per hour if they have a unit); bad ones cost AP and HP.
        </li>
        <li>
          <b>To-dos</b>: one-offs with a priority and a due date (next chapter). They can repeat too: finish one and the next appears with its new date.
        </li>
        <li>
          <b>Tracker quests</b> (🍱, ⚖️, 📔…) tick themselves when you log the tracker, and untick if you change the value.
        </li>
        <li>Made a mistake? Tap the tick again to undo; everything is reversed.</li>
      </ul>
    ),
  },
  {
    id: "todos",
    emoji: "📋",
    title: "To-do priorities (Eisenhower matrix)",
    body: () => (
      <>
        <p>Sort each to-do by how urgent and how important it is. A missed deadline costs HP depending on the square:</p>
        <ul>
          {PRIORITY_ORDER.map((p) => {
            const x = PRIORITIES[p];
            return (
              <li key={p}>
                <b>
                  {x.emoji} {x.label}
                </b>{" "}
                ({x.quadrant}):{" "}
                {x.hp
                  ? `−${x.hp} HP when the deadline passes${x.fine ? " and you lose its AP" : ""}${x.drain ? `, then −${drainHp(x.hp)} HP each day it's still late (up to 7)` : ""}${x.early ? "; done early pays +25%" : ""}.`
                  : "no penalty, ever."}
              </li>
            );
          })}
        </ul>
        <p>
          Finishing late pays half. Penalties need a due date (🔥 Do now is due today unless you pick one). Unsorted to-dos have no penalty. The HP amount can be
          changed on each to-do.
        </p>
      </>
    ),
  },
  {
    id: "big3",
    emoji: "🎯",
    title: "Top promises: lock in your most important to-dos",
    body: (s) => (
      <ul>
        <li>
          Each morning, promise up to <b>{s.promise_max}</b> to-dos you'll finish <i>today</i> (Camp → 🎯 Today's Top {s.promise_max}, with one slot per promise; it
          asks once a day). They're marked 🎯 on the Quest board and counted in the top bar.
        </li>
        <li>
          <b>Kept</b>: <b>+{pct(s.promise_bonus)} AP and XP</b> on top of everything else. A promise counts until its day closes, like dailies: the next day until{" "}
          {Math.max(s.grace_hours, s.day_start_hour)}:00 (your grace hours). Yesterday's open promises show on Camp with the time left. <b>Broken</b>:{" "}
          <b>−{s.promise_hp} HP</b> each when the day closes, and it's in the <i>While you were away</i> report.
        </li>
        <li>You can take a promise back for 10 minutes (for a mis-tap). After that it's locked in; deleting the to-do still counts as broken.</li>
        <li>🤝 Promise streak: days in a row with every promise kept. It drops chests at 3, 7, 14, 30, 60 and 100 days. Days without promises don't break it; rest days freeze it.</li>
        <li>Change the number of promises, the bonus and the HP in Settings → Game rules.</li>
      </ul>
    ),
  },
  {
    id: "reminders",
    emoji: "🔔",
    title: "Phone reminders",
    body: (s) => (
      <ul>
        <li>
          Settings → 🔔 Phone reminders → <b>Turn on for this device</b>. On iPhone, do it from the Home Screen app (Share → Add to Home Screen first); iPhone only
          allows notifications for installed web apps.
        </li>
        <li>
          ☀️ Morning brief{s.push_morning ? ` (${s.push_morning})` : ""}: what's due today, what's late, and a nudge to pick your Big 3. 🌙 Evening check
          {s.push_evening ? ` (${s.push_evening})` : ""}: promises, deadlines and dailies still open (it stays quiet when everything's done). ⏰ Note reminders at the
          time you set.
        </li>
        <li>Turn off 👀 Show names to see only counts on the lock screen. Messages are encrypted for your device, so the push service can't read them.</li>
        <li>Reminders belong to this character. Remove old phones from the device list.</li>
      </ul>
    ),
  },
  {
    id: "streaks",
    emoji: "🔥",
    title: "Streaks, crits and chests",
    body: (s) => (
      <ul>
        <li>
          <b>Streak</b>: +1 for each day you finish at least {pct(s.streak_threshold)} of the day's dailies. Each streak day adds +{pct(s.streak_bonus_per_day)} AP to
          every quest (max +{pct(s.streak_bonus_cap)}). Days 3, 7, 14, 30, 60 and 100 drop chests. A 🛡️ Streak Shield saves it once.
        </li>
        <li>
          <b>Critical hits</b>: {pct(s.crit_chance)} of quest completions pay ×{s.crit_mult} AP.
        </li>
        <li>
          <b>Perfect day</b> (every daily done): +{s.perfect_day_heal} HP and a {pct(s.perfect_day_chest_chance)} chance of a chest.
        </li>
        <li>
          <b>Chests 🎁</b> come from level-ups, streaks, perfect days, gold/platinum trophies, sprint wins and goals. Open them on Camp for AP, XP, hats and
          scenes.
        </li>
        <li>
          <b>The day</b> starts at {s.day_start_hour}:00. Yesterday stays open until {Math.max(s.grace_hours, s.day_start_hour)}:00 today (your grace hours: 16 = 4 pm,
          12 = noon, 0 = closes when the day ends), so you can tick it in the morning. 🏖️ Rest Day Passes freeze everything for a sick day.
        </li>
      </ul>
    ),
  },
  {
    id: "faint",
    emoji: "😵",
    title: "Fainting and getting back up",
    body: (s) => (
      <p>
        If HP hits 0 your pet faints: you lose {pct(s.faint_ap_pct)} of your AP (at least {s.faint_min_ap}), your streak resets, and quests pay ×{s.fainted_earn_mult}{" "}
        until you finish {s.revive_quests} quests to revive (with {s.revive_hp} HP). Undoing whatever knocked you out undoes the faint. A 🧪 Health Potion from the
        Shop heals 30.
      </p>
    ),
  },
  {
    id: "trackers",
    emoji: "📝",
    title: "Logging any day, the Quick log and importing",
    body: () => (
      <ul>
        <li>Camp's 📝 Quick log shows the trackers you chose (⚙), in your order. The 📅 day box logs for another day.</li>
        <li>Today and yesterday count for quests and AP; older days go into your history and charts only.</li>
        <li>Years of old data (e.g. weigh-ins in a spreadsheet)? Body → the tracker → import. More in the next chapter.</li>
      </ul>
    ),
  },
  {
    id: "body",
    emoji: "💗",
    title: "Trackers and health",
    body: () => (
      <ul>
        <li>Body shows each tracker's chart, your BMI (Singapore cut-offs) and the 30-day moving average, which is steadier than daily weigh-ins.</li>
        <li>
          <b>30-day EMA of calories</b> (exponential moving average): each day's number counts most, and older days fade away gradually instead of dropping off a
          cliff.
          <div className="formula">
            EMA<sub>today</sub> = α × calories<sub>today</sub> + (1 − α) × EMA<sub>previous</sub>
            <br />
            α = 2 ÷ (30 + 1) ≈ 0.065
          </div>
          So today weighs about 6.5%, yesterday's EMA carries the other 93.5%. It starts from your first logged day and moves one step per day you log calories
          (days without a log are skipped, not counted as 0). Example: EMA 1,800 and today 2,400 → 0.065 × 2,400 + 0.935 × 1,800 ≈ <b>1,839</b>. The{" "}
          <b>3DMA</b> is simpler: the plain average of your last 3 logged days, so it reacts fast while the EMA shows the trend.
        </li>
        <li>
          <b>30EMA bands</b>: your EMA gets a label like BMI does: 🟢 Good (below 2,000), 🟡 Moderate (2,000–2,300), 🟠 Unhealthy (2,301–3,000), 🔴 Very
          Unhealthy (3,001–4,000), 🟣 Hazardous (4,001–5,000) and 🟤 Emergency (5,001 and up). The label goes by the whole number you see. Change names, emoji,
          colours and ranges, or add and remove bands, with 🎨 Bands on the planner (↺ puts the 6 back).
        </li>
        <li>
          <b>🔮 30-day EMA planner</b> (Body): type how much more you might eat today to see today's new total, the EMA it would give and its band, plus how
          much more keeps you in your band. Each extra kcal today moves the EMA by α ≈ 0.065 kcal, so +2,000 kcal is about +129. Below that, pick a number of
          days and a daily intake to see where the EMA lands day by day (it assumes you log every day; a steady intake pulls the EMA toward it).
        </li>
        <li>"Add" trackers (water, CSD hours) sum up during the day; "set" trackers (weight, calories) keep one value per day.</li>
        <li>Make your own trackers with ＋ Tracker; then link quests, trophies and vouchers to them.</li>
        <li>
          <b>Any day:</b> the Log window and Camp's 📝 Quick log have a day picker. Today and yesterday count for quests as usual; older days go into your history and
          charts only (no AP, quests or streaks). Calories logged up to a week late still go to the Calorie Court.
        </li>
        <li>
          <b>Quick log:</b> tap ⚙ to choose which trackers show on Camp and in what order (or tick "Show in Camp's Quick log" on a tracker).
        </li>
        <li>
          <b>Import history:</b> Body → a tracker → <i>import</i>, then pick an Excel file, a CSV, or paste two columns (date, value). You see a preview first; days
          you've already logged keep their value unless you choose the file's. Weight goals keep their starting weight.
        </li>
      </ul>
    ),
  },
  {
    id: "shop",
    emoji: "🛒",
    title: "Shop, vouchers, bag and court",
    body: () => (
      <ul>
        <li>🐧 Pengu minds the stall and points out something you can afford. Tap it to hear more.</li>
        <li>Buy rewards with AP. Some carry a tax multiplier; items you buy go to your Bag until you use them.</li>
        <li>Vouchers take a % off. Some have automatic checks (e.g. AP earned this month, CSD this week, your birthday); others are on your honour.</li>
        <li>
          <b>⚖️ Calorie Court</b>: a day in a waiver band needs that ticket. Settle it in Shop → Court (use one, buy one, or grant an exception); ignore it and it's
          auto-billed at full price when the day closes.
        </li>
        <li>Bought by mistake? Void it in the Log (only if you haven't used it).</li>
      </ul>
    ),
  },
  {
    id: "journey",
    emoji: "🗺️",
    title: "Goals, sprints and events",
    body: () => (
      <ul>
        <li>
          <b>Goals</b> track big dreams by milestones, a tracker (e.g. reach 55 kg) or by hand. Finishing one pays its reward and a legendary chest.
        </li>
        <li>
          <b>Sprints</b> are 1–4 week boss raids: each task you finish hits the boss. Win before the end date for an epic chest. Tap ✕ in the battle history to
          tidy it up (your rewards stay).
        </li>
        <li>
          <b>Events</b> are things to look forward to, and become a photo timeline once they've passed.
        </li>
        <li>Link notes (meeting minutes, plans) to any of them from the note's 🔗 menu.</li>
      </ul>
    ),
  },
  {
    id: "grow",
    emoji: "🥾",
    title: "Trail, garden, skills and postcards",
    body: () => (
      <ul>
        <li>
          <b>🥾 Trail</b> (Journey → Trail) is a map of what each level brings, up to level {TRAIL_END}. Gold stones bring something new. Camp shows the next
          three; tap them to open the map.
        </li>
        <li>
          <b>🏡 Your home</b> grows with you:{" "}
          {HOMES.slice(1)
            .map((h) => `${h.name} at level ${h.level}`)
            .join(", ")}
          . The newest one moves in by itself; pick an older one in 🎀 Wardrobe → Home. From level {EXTRAS[0].level}, extras join your Camp too (a kite,
          fireflies, a hot-air balloon…). Tap one in the same place to put it away.
        </li>
        <li>
          <b>🎽 Outfits</b> (Wardrobe → Outfits) go with any hat. <b>Festive ones</b> come out in season:{" "}
          {FESTIVALS.map((f) => `${f.emoji} ${f.name} (${festiveItems(f.id).map((c) => c.name).join(", ")})`).join(", ")}. That's all of December, 10 days before CNY until Chap
          Goh Mei, and 1–16 August. Finish {KEEP_QUESTS} quests in
          one week of the festival (Monday to Sunday) and they're yours for good.
        </li>
        <li>
          <b>✨ Evolution</b>: when your pet reaches a new form you get to watch. Tap to skip it, or see it again from the Wardrobe.
        </li>
        <li>
          <b>🌷 Garden</b> plants one tile for every day you play: a sprout for a start, leaves for half your dailies, a flower for all of them, a golden flower
          for all of them plus every promise, and a pond on a rest day. It only counts what you got done, never calories or weight.
        </li>
        <li>
          <b>🌱 Skills</b>: each area of life has its own level, from the XP its quests pay. Change a quest's area with ✎. New Game+ doesn't touch them.
        </li>
        <li>
          <b>📮 Postcards</b>: do half or more of your dailies on {POSTCARD_DAYS} days of a week (rest days count, but at least three must be real ones) and your
          pet spends Sunday somewhere in Singapore and sends a card. There are {PLACES.length * LIGHTS.length} to collect: {PLACES.length} places by day, at
          sunset and at night.
        </li>
        <li>
          <b>👋 Welcome back</b>: after {WELCOME_AFTER} or more days with nothing done, your next {WELCOME_QUESTS} quests pay +{pct(WELCOME_BONUS)} XP. The missed
          days still cost what they always do.
        </li>
      </ul>
    ),
  },
  {
    id: "trophies",
    emoji: "🏆",
    title: "Trophies",
    body: () => (
      <p>
        Trophies unlock by themselves when you reach them (quests done, streaks, weight lost, journal days…), or you claim "manual" ones yourself. Gold and
        platinum trophies also drop a chest. Make your own with ＋; they reset each season so you can earn them again.
      </p>
    ),
  },
  {
    id: "notebook",
    emoji: "📒",
    title: "Notebook and journal",
    body: () => (
      <ul>
        <li>Binder tabs on top, Keep-style cards below. Pin, colour, label, search, archive; the trash keeps notes for 30 days.</li>
        <li>Rich text, checklists, tables, photos, sketches and voice memos. Notes save themselves.</li>
        <li>
          <b>📔 Journal</b>: one tap for today's entry. 30+ words ticks the journal quest; writing every day builds a streak and unlocks writing trophies.
        </li>
        <li>☀️ shows a note on Camp, 🔗 links it to a goal/sprint/event, ⏰ reminds you (in the app).</li>
      </ul>
    ),
  },
  {
    id: "highway",
    emoji: "🛣️",
    title: "The Highway (your favourite sites)",
    body: () => (
      <ul>
        <li>Tap 🛣️ in the top bar on any page (or the strip on Camp) and tap a site: it opens in a new window.</li>
        <li>✎ Edit, then <b>drag</b> a tile to move it (finger or mouse), or tap it to rename, change or remove it. Each icon can be the site's own logo (↻ Try another logo if it looks wrong), an emoji, or your own picture or pixel art.</li>
        <li>It's the same in all your characters. Logos are fetched once and kept in your app, never loaded from other websites.</li>
      </ul>
    ),
  },
  {
    id: "looks",
    emoji: "🎨",
    title: "Seasonal looks, fonts and music",
    body: () => (
      <ul>
        <li>
          Settings → 🎨 Look & sound → <b>Season & festival theme</b>: 🏕️ Original, 🌸 Spring (Gardens by the Bay orchids), 🏖️ Summer (Sentosa sand, National Day
          bunting and fireworks at night), 🏮 Autumn (Mid-Autumn lanterns and the full moon), ❄️ Winter (Orchard Road lights and snow) or 🧧 Lunar New Year (red and gold,
          lanterns, ang baos and mandarin oranges).
        </li>
        <li>📅 <b>Auto</b> follows the calendar: Lunar New Year from about 10 days before CNY until Chap Goh Mei, otherwise the season of the month.</li>
        <li>Original's colours: Classic, Sakura, Matcha, Ocean, Sunset or Kopi, or pick your own colour (its shades are worked out so text stays readable).</li>
        <li>
          Every look has a light and a dark version: <b>Light or dark</b> in the same panel. Auto follows your phone; <b>🕗 On a schedule</b> switches by the clock
          (e.g. dark from 20:00, light from 07:00). Each look also gives the page its own faint wallpaper.
        </li>
        <li>
          <b>Camp scenes</b> (🎀 Wardrobe → Scene): Meadow is your campsite and home with the Singapore skyline behind it, Beach is Sentosa, City Lights is Marina Bay at
          night, Sakura Park is Gardens by the Bay and Moon Base is up in space. The sky follows the real time where you are: sunrise, day, sunset and night. (Settings → 🎨 Look & sound → <b>Camp sky</b> can match light and dark mode instead.) Your pet potters about now and then, naps by
          the campfire late at night, and hops with a 💗 when you tap it.
        </li>
        <li>Turning down motion on your phone stills the decorations and the wandering.</li>
        <li>
          <b>Font</b> (same panel): 👾 Classic (the original pixel font), 🕹️ Pixel Smooth (Classic drawn finer), 🍡 Rounded, 🔍 Hyperlegible (0/O, 1/l/I and 5/S never look alike), 📱
          Phone's own or ✍️ Handwritten. <b>Titles and labels</b> can stay chunky pixel or use the same font, which is easier to read on small labels. Notes
          follow the app font unless you give a note its own (🔤).
        </li>
        <li>
          <b>🌐 Language</b>: Settings → 🎨 Look & sound → 🌐 Language · 语言 switches the app between English and 简体中文 (Singapore). Your own notes and names stay
          as you wrote them.
        </li>
        <li>
          <b>🎵 Background music</b> (same panel): the Shop has its own song, and every other section starts a random one. Untick it to mute, drag the volume, or
          tap ⏭ Next song. It starts with your first tap, and goes quiet while you record or play a voice memo.
        </li>
      </ul>
    ),
  },
  {
    id: "log",
    emoji: "📜",
    title: "The log (undo anything)",
    body: () => (
      <p>
        Every AP, XP and HP change is a line in the Log, with the date and time it happened. ↩ Void reverses one (quests, purchases, penalties). ± Adjust adds a manual correction with a reason. A
        voided faint gives you your streak back.
      </p>
    ),
  },
  {
    id: "saves",
    emoji: "💾",
    title: "Save points, exports and resets",
    body: () => (
      <ul>
        <li>
          <b>Save points</b> are copies of your game in the cloud: weekly, before every reset, and whenever you like. Loading one can leave your notebook as it is.
        </li>
        <li>
          <b>Backup file</b> (.json) restores the game; <b>Excel / CSV export</b> is for looking at your data in a spreadsheet.
        </li>
        <li>
          <b>🌱 New Game+</b> starts a fresh season (AP, XP, level, streak, trophies) but keeps your setup and history. <b>🧨 Factory reset</b> goes back to the
          starter content. Both make a save point first, and both keep your notebook.
        </li>
      </ul>
    ),
  },
];

export default function Guide({ sub }: { sub?: string }) {
  const { state } = useGame();
  const s = state.settings;
  const chapters = getLang() === "zh" ? CHAPTERS_ZH : CHAPTERS;
  useEffect(() => {
    if (!sub) return;
    const el = document.getElementById(`guide-${sub}`);
    if (el) setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }, [sub]);
  return (
    <>
      <div className="page-head">
        <h1>{t("📖 Adventurer's guide")}</h1>
      </div>
      <p className="small ink2" style={{ margin: "0 4px 12px" }}>
        {t("How {pet}'s world works. Numbers below are {player}'s own game rules (change them in Settings → Game rules).", {
          pet: s.pet_name,
          player: s.player_name,
        })}
      </p>
      <nav className="guide-index" aria-label={t("Chapters")}>
        {chapters.map((c) => (
          <a key={c.id} className={`chip-btn ${sub === c.id ? "on" : ""}`} href={`#/guide/${c.id}`}>
            {c.emoji} {c.title}
          </a>
        ))}
      </nav>
      {chapters.map((c) => (
        <section key={c.id} id={`guide-${c.id}`} className="guide-chapter">
          <Panel title={`${c.emoji} ${c.title}`} className={sub === c.id ? "guide-on" : ""}>
            <div className="guide-body">{c.body(s)}</div>
          </Panel>
        </section>
      ))}
    </>
  );
}

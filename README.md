# 🐣 AP Life Quest

A cute pixel-RPG for your real life. Log your weight, calories, focus hours and habits, clear daily quests, earn **AP** (Achievement Points) and **XP**, raise a pet that evolves as you level up, and spend AP on real-life rewards in the AP Shop. Slack off and you lose HP, and the Calorie Court sends you a bill.

It runs as a website (laptop + iPhone home-screen app). It's **invite-only**: you're the owner, and anyone you invite gets their own private account with their own characters. It costs **$0/month** on Cloudflare's free tier.

---

## Contents

1. [How the game works](#1-how-the-game-works)
2. [A day in the life](#2-a-day-in-the-life)
3. [Accounts, characters and invites](#3-accounts-characters-and-invites)
4. [Make it yours: looks, pictures, notes, links and the Highway](#4-make-it-yours-looks-pictures-notes-links-and-the-highway)
5. [Notebook & journal](#5-notebook--journal)
6. [First-time setup (≈10 minutes)](#6-first-time-setup)
7. [Upgrading from v1](#7-upgrading-from-v1)
8. [Install on your iPhone](#8-install-on-your-iphone)
9. [Updating the app](#9-updating-the-app)
10. [Rolling back: code, data, or both](#10-rolling-back)
11. [Resets: New Game+ and Factory reset](#11-resets)
12. [Adding new things](#12-adding-new-things)
13. [Security](#13-security)
14. [Costs and free-tier limits](#14-costs-and-limits)
15. [Thinking of going commercial?](#15-thinking-of-going-commercial)
16. [Local development](#16-local-development)
17. [Project structure](#17-project-structure)
18. [Troubleshooting](#18-troubleshooting)

---

## 1. How the game works

> **In the game:** 📖 **Guide** (sidebar, or ☰ More on the phone) explains all of this with *your* rule values, and the **?** next to each page title opens the matching chapter.

| Thing | What it means |
|---|---|
| **AP** 🪙 | Your currency. Earned from quests, chests, achievements, goals and sprints. Spent in the AP Shop. |
| **XP** ⭐ | Never spent. Fills your level bar. Level 1→2 needs 100 XP, then +50 more per level. |
| **HP** ❤️ | Your discipline health (max 100). Missed dailies hurt; completing quests heals a little; a perfect day heals 10; levelling up fully heals. |
| **Level & title** | Sprout → Wanderer → Apprentice → Adventurer → Knight → Ranger → Champion → Hero → Guardian → Legend → Mythic… |
| **Pet** | Hatches from an egg and evolves at levels 3, 10, 20 and 35. Mood follows your HP and today's effort. |
| **Streak** 🔥 | +1 for each day you finish ≥ 80% of your dailies. Each streak day adds +2% AP to every quest (max +50%). Milestones (3, 7, 14, 30, 60, 100) drop chests. |
| **Critical hits** | 10% of quest completions pay **double AP** (fixed per quest per day, so undo/redo can't re-roll it). |
| **Chests** 🎁 | Drop on level-ups, perfect days, streak milestones, gold/platinum achievements, sprint wins and goals. Open them for AP, XP, hats, outfits, scenes and free items (never festive ones). Level-up and goal rewards are paid once per season, so undo/redo can't farm them. |
| **Fainting** 😵 | If HP hits 0 your pet faints: you lose 10% of your AP (min 20), your streak resets, and quests pay half until you complete **3 quests** to revive. Undoing whatever knocked you out undoes the faint. |

**🌱 Things that grow with you** (the numbers are per character):

| | What it does |
|---|---|
| 🥾 **Trail** (Journey → Trail) | A map of what every level brings, up to level 60. Gold stones bring something new: a pet form, a home, an outfit, a scene, a Camp extra or a title. Camp shows the next three under the XP bar. |
| 🏡 **Home** | The tent becomes an **attap hut** (Lv 7), a **kampung house** (Lv 18), a **Peranakan shophouse** (Lv 30) and a **Supertree house** (Lv 45). The newest moves in by itself; Wardrobe → Home brings back an older one. |
| 🪁 **Camp extras** | Kite (Lv 28), fireflies at night (33), the Merlion across the bay (42), a golden signpost (50), a hot-air balloon (52), a bumboat (58) and an aurora sky (60). Tap one in Wardrobe → Home to put it away. |
| ✨ **Evolution scene** | Reaching a new form (Lv 3, 10, 20, 35) plays a short scene. Tap to skip it; Wardrobe → *Watch the evolution again* replays it. |
| 🌷 **Garden** (Journey → Garden) | One tile for every day you play: bare soil (nothing done), sprout (a start), leaves (half your dailies or more), flower (all of them), golden flower (all of them and every promise), pond (rest day). It only counts what got done, **never calories or weight**. Days from before v3 are worked out from your history. |
| 🌱 **Life skills** (Journey → Skills) | Each of the 9 life areas (Body, Mind, Career, Family, Friends, Money, Home, Fun, Life) has its own level, from the XP its quests have paid since the first day. Level 1→2 takes 40 XP, then 20 more each time. A deleted quest still counts. |
| 📮 **Postcards** (Journey → Postcards) | Do half or more of your dailies on **5 days** of a week (rest days count, but at least 3 must be real ones) and your pet spends Sunday somewhere in Singapore and sends a card when that Sunday closes. 18 places, by day, at sunset and at night: **54 cards**, new places first. |
| 👋 **Welcome back** | After 2 or more days in a row with nothing done, your next 3 quests pay **+50% XP** (once per time away). The missed days still cost what they always cost, so staying away never pays. |

**Quest types**

- **Dailies:** due on their days; missing one costs HP when the day closes. Many tick themselves when you log a tracker (weigh-in, calories ≤ budget, CSD ≥ 6 h…). "Due on" can be chosen weekdays, **every N days**, **every N weeks** on some weekdays (e.g. alternate Sundays), **monthly** on a date (the 26th, or the last day) or a weekday (the 2nd Sunday), or **yearly**. A preview shows the next dates; on other days the daily doesn't exist, so it can't hurt you.
- **Weeklies:** do N times a week.
- **Habits:** tap any time. Good ones pay (e.g. *coaching* pays per hour); bad ones cost AP + HP.
- **To-dos:** one-offs, sorted by the **Eisenhower matrix** (Quests → To-dos shows the four squares; Camp shows the most pressing ones under your dailies). Penalties need a due date:

  | Priority | Deadline missed | Each extra day late (up to 7) | Pay |
  |---|---|---|---|
  | 🔥 **Do now** (urgent + important) | −HP (default 10) **and** its AP | −half the HP | half if late |
  | 📅 **Schedule** (important, not urgent) | −HP (default 6) | −half the HP | **+25% if done early**, half if late |
  | ⚡ **Quick task** (urgent, not important) | −HP (default 3) | none | half if late |
  | 🧹 **Someday** (neither) | none | none | normal |

  "Do now" without a date is due today. Unsorted to-dos (like ones made before priorities existed) have no penalty. Rest days skip deadline damage too.

  **Repeating to-dos** (e.g. *pay parents by the 26th*): pick a schedule under **Repeat**. When you finish one, the next appears with its new due date, priority and penalty (🔁 on the row). Finish it early or late, and the next one still follows the schedule. Undoing the tick removes the next one again.

  **🎯 Top N promises (lock in):** each morning, promise up to N to-dos you'll finish *today* (N = *Promises per day* in Game rules, default 3). Camp shows **Today's Top N** with one slot per promise (it asks once a day); they're also marked 🎯 on the Quest board and counted in the top bar.

  - **Kept**: **+50% AP and XP**. Like dailies, a promise counts until its day closes, so yesterday's can still be kept the next morning within the grace hours. Camp shows them with the time left.
  - **Broken**: **−5 HP each** when the day closes, listed in the overnight report.
  - You can take a promise back for 10 minutes (for a mis-tap). After that it's locked in, and deleting the to-do still counts as broken.
  - 🤝 **Promise streak:** days in a row with every promise kept. It drops chests at 3, 7, 14, 30, 60 and 100 days. Days without promises don't break it; rest days freeze it.
  - The number of promises, the bonus and the HP are in Settings → Game rules.
- **Archive:** paused quests and finished to-dos (**Archive N finished**). Each row has ↩ restore, ✎ edit and 🗑 delete forever, plus **🗑 Delete all archived**. Deleting never takes back what a quest earned: your log, stats, trophies and exports keep it (shown as *(deleted quest)*).

**When does a day close?** The game day starts at **4 am**. Yesterday stays open until the **grace hour** the next day (Settings → Game rules → *Grace hours*, read like a clock: **16 = 4 pm** (default), 12 = noon, 0 = closes as soon as the day ends), so you can catch up dailies and promises in the morning. Closing applies missed-quest damage, the streak, perfect-day healing, Calorie Court auto-billing and sprint deadlines, then shows a "While you were away" report. Each day can only ever be scored once, even if your phone and laptop open the app at the same moment.

**⚖️ Calorie Court:** a day in a waiver band (3000–3999, 4000–4999…) requires that Calorie Waiver Ticket (×3 tax). Settle it in **Shop → Court**:

- use a ticket from your bag,
- buy one (vouchers allowed). Buying and using a waiver ticket from the Shop also settles the case, or
- grant an exception.

If you ignore it, it's auto-billed at full price.

**Vouchers** can have automatic checks (AP earned this month, CSD this week, fasting total, weight + 30-day calorie EMA, recent calories, birthday…) or use the honour system.

**📝 Trackers and history:**

- **Any day:** the Log window and Camp's Quick log have a day picker. Today and yesterday count for quests as usual. Older days go into your history and charts only (no AP, quests or streaks); calories logged up to a week late still go to the Calorie Court.
- **Quick log:** tap ⚙ on Camp's Quick log to choose which trackers show there and in what order (or tick *Show in Camp's Quick log* on a tracker).
- **Import history:** Body → a tracker → **import**, then choose an Excel file (.xlsx), a CSV, or paste two columns from a spreadsheet (date, value). It finds the date and value columns (e.g. DATE and MASS/KG), reads day/month dates the Singapore way, skips titles and notes, and shows a preview before anything is saved. Days you've already logged keep their value unless you choose the file's. Weight goals keep their starting weight.
- **Body** shows weight over 30 days, 90 days, 1 year, 5 years or all of it, plus a **year-by-year** table (weigh-ins, average, lightest, heaviest, average BMI).
- **30EMA bands:** the 30-day calorie EMA gets a label like BMI does: 🟢 **Good** (below 2,000), 🟡 **Moderate** (2,000–2,300), 🟠 **Unhealthy** (2,301–3,000), 🔴 **Very Unhealthy** (3,001–4,000), 🟣 **Hazardous** (4,001–5,000), 🟤 **Emergency** (5,001 and up), judged on the whole number shown. Names, emoji, colours and ranges are yours to change (2–10 bands) under 🎨 Bands on the planner; ↺ restores the six.
- **🔮 30-day EMA planner** (Body, under the top tiles): type how much more you might eat today → today's new total, the EMA it gives (and its band), and the most you can still eat while staying in your band. Then pick *N days at X kcal a day* to see the EMA day by day and when it changes band. Each extra kcal today moves the EMA by 2⁄31 ≈ 0.065 kcal (+2,000 kcal ≈ +129). It works on the day you're logging (yesterday during grace hours, if you switched to it) and assumes you log every day.
- **📊 Trends** (below the calories chart): the 30-day calorie EMA with its band, how far the next band is, and against your budget, the last 3 days against that average, and how your weight moved over the past week and month (smoothed over nearby weigh-ins), each called *steady*, *minor* or *sharp*, with a one-line takeaway. Steady: under 0.3 kg a week / 0.5 kg a month; sharp: 0.7 kg a week / 2 kg a month or more.

**🔔 Phone reminders** (Settings → Phone reminders): real notifications even when the app is closed.

- ☀️ **Morning brief** (default 08:00): what's due, what's late, yesterday's promises still open, and a nudge to pick today's.
- 🌙 **Evening check** (default 20:00): promises, deadlines and dailies still open. It stays quiet when everything's done.
- ⏰ **Note reminders** at the time you set on a note.
- Turn off *Show names* to see only counts on the lock screen. Reminders belong to the character, and go to every device you turn them on for (on iPhone: from the Home Screen app, see [section 8](#8-install-on-your-iphone)).

---

## 2. A day in the life

1. **Morning:** the ☀️ morning brief arrives on your phone. Open the app, read the overnight report and **lock in today's top promises**. Weigh in (Camp → Quick log); the weigh-in quest ticks itself.
2. **During the day:** tap **+0.5 / +1 / +2** for focus or CSD hours, start the **fasting timer**, and tap habits as they happen.
3. **Evening:** the 🌙 evening check lists what's still open. Enter the day's calories (one box), tick what you did, open chests.
4. **Treat yourself** in the Shop, and use rewards from your Bag when you enjoy them.
5. **Weekly:** check Body (weight trend, BMI, 30-day EMA) and Journey (goals, sprint boss, upcoming trips, your garden). After a good week, a 📮 postcard arrives when Sunday closes.

---

## 3. Accounts, characters and invites

- **Your account** = your login (username + password, optional 2FA). Manage it under **Account**.
- **Characters** = separate games, like save files. Each has its own name, pet, looks, quests, shop, trackers, history, pictures and save points. Switch with **Characters** ("Choose your save"). You can have up to 10; members get 3 by default.
- **New character wizard:** name → design your pet → pick a starting template:
  - **Healthy-life starter**: water, sleep, movement, focus, and everyday rewards. For anyone.
  - **Anson's original**: your full v1 setup (CSD, calorie court, your 15 vouchers). Owner only.
  - **Copy one of your characters**: the same quests, trackers, shop and vouchers, with fresh progress.
  - **Blank**: build everything yourself.
- **Inviting someone (owner):** **Admin → Invite someone** → send the link. Each invite works once and expires (default 14 days). In Admin you can also set someone's character limit, disable an account, or give them a temporary password.
- **Privacy:** every character lives in its **own separate database**. Nobody, including you as owner, can open someone else's characters through the app.

---

## 4. Make it yours: looks, pictures, notes, links and the Highway

**🎀 Wardrobe** (the button on the Camp scene; tapping your pet pats it):

| | Options | How to get them |
|---|---|---|
| Animal | Neko (cat), Shiba, Kuma (bear), Pengu (penguin), Red panda, Mochi blob, Usagi (bunny), Dino. Each comes in its natural colour and evolves Pokémon-style from an egg through 4 hand-drawn forms (Lv 3 / 10 / 20 / 35), e.g. Pupshi → Shibako → Shiba → Okami. The **evolution line** shows forms you haven't reached as silhouettes | free, switch any time |
| Eyes | Classic, Big & shiny, Sparkly | free |
| Colour | 13 presets **or any colour** you pick | free |
| Hats | Beanie (free), Headband (Lv 5), Party hat (Lv 10), Flower (Lv 15), Wizard (Lv 25), Crown (Lv 40), Bow & Coach cap (chest drops), three festive ones | level up / chests / festivals |
| Face | Round glasses (free), Cool shades (chest) | free / chests |
| Outfit | Red scarf (Lv 14), Hero's cape (22), Tiny backpack (38), Starry cape (48), Little wings (55), three festive ones. Any hat goes with any outfit | level up / chests / festivals |
| Home | Tent, attap hut (Lv 7), kampung house (18), Peranakan shophouse (30), Supertree house (45), plus the Camp extras | level up |
| Scene | Meadow & Beach (free), City Lights (Lv 8), Sakura Park (Lv 12), Moon Base (Lv 20) | level up / chests |

Chests can drop locked items early, but never festive ones.

**🎄 Festive hats and outfits** come out in season, and anyone can wear them while it lasts. Finish **20 quests in one week** of the festival (Monday to Sunday) and they're yours for good; otherwise they go back in the box until next year.

| Festival | When | Hat and outfit |
|---|---|---|
| 🎄 Christmas | December | Santa hat, candy cane scarf |
| 🧧 Lunar New Year | 10 days before CNY until Chap Goh Mei | lion dance hat, New Year jacket |
| 🎆 National Day | 1–16 August | red & white cap, National Day tee |

**🏕️ Camp scenes** are pixel-art backdrops (they take each look's sky and grass colours). The sky follows the real time in your timezone: sunrise from 6:25, day from 7:40, sunset from 18:15, night from 19:35. Settings → 🎨 Look & sound → *Camp sky* can match light and dark mode instead.

| Scene | What's there |
|---|---|
| Meadow | your campsite (your home, a campfire and log seat, a signpost with your pet's name, an otter in the pond) with Marina Bay Sands, the Flyer, Supertrees and HDB flats behind; lit windows and glowing Supertrees at night |
| Beach | Sentosa: the cable car, ships on the horizon, palms, a sandcastle, a crab |
| City Lights | Marina Bay at night: the skyline, Marina Bay Sands' light show, the Esplanade, the Merlion |
| Sakura Park | Gardens by the Bay: the Flower Dome, Supertrees and the skyway, cherry blossoms (the Supertrees glow at night) |
| Moon Base | a dome habitat, a rocket and a rover, with Earth (and a tiny Singapore light) in the sky |

Your pet now and then wanders a few steps and turns, naps by the campfire late at night, and hops with a 💗 when you tap it (🎀 Wardrobe opens the wardrobe). Its sprite and size are unchanged.

**💬 Chat with your pet** (the button beside 🎀 Wardrobe): a chat card opens under the scene and your pet answers in bubbles (earlier answers stay until you close it). Tap a question:

| Ask | Your pet answers with |
|---|---|
| 📊 Stats | latest weight, BMI and its band, calories for the day you're logging (with your budget) and the 30-day EMA with its band: the same numbers as the Body tiles |
| 📈 Trends | the Body trends: 30-day EMA vs your budget, the last 3 days, and how weight moved over the past week and month |
| 📌 To-dos | open to-dos that are overdue, due today or 🔥 Do now, plus today's promises, most pressing first |
| 💬 Quote | a quote of the day from classic sayings (the Analects, Tao Te Ching, Xunzi, Tang poems, Seneca, Marcus Aurelius, Mandela…), with the original wording and a translation; the same all day |
| 🎲 4D | a random 4-digit quick pick, 0000–9999 (🔁 Again for another) |
| 🎱 TOTO | a random TOTO quick pick: 6 different numbers from 1 to 49 |

The 4D and TOTO picks are purely random (your browser's secure random numbers), just for fun.

**🎨 Seasonal and festive looks** (Settings → 🎨 Look & sound → *Season & festival theme*), each with its own light and dark palette:

| Look | Singapore flavour on Camp |
|---|---|
| 🏕️ **Original** | the cosy cream-and-lavender look; choose its colours: **Classic, Sakura, Matcha, Ocean, Sunset, Kopi**, or **your own colour** (its shades are worked out so text stays readable) |
| 🌸 **Spring** | Gardens by the Bay orchids and drifting petals |
| 🏖️ **Summer** | Sentosa sand and sea, National Day red-and-white bunting, fireworks at night |
| 🏮 **Autumn** | Mid-Autumn lanterns floating up, the full moon at night |
| ❄️ **Winter** | Orchard Road Christmas lights and gentle snow |
| 🧧 **Lunar New Year** | red and gold, hanging lanterns, falling ang baos and gold, mandarin oranges |

📅 **Auto** follows the calendar: Lunar New Year from about 10 days before CNY until Chap Goh Mei, otherwise Spring (Mar–May), Summer (Jun–Aug), Autumn (Sep–Nov) and Winter (Dec–Feb). *Light or dark* in the same panel picks the mode: Auto follows your phone, Day or Night stay put, and **🕗 On a schedule** switches by the clock in your timezone (e.g. dark from 20:00, light from 07:00). Each look also gives the page a faint **wallpaper** (pixel clouds, orchids, waves, lanterns, snowflakes, lucky clouds and coins) instead of plain dots. Looks belong to the character, like the rest of Settings. Turning down motion on your phone stills the decorations and the pet's wandering.

**🔤 Fonts** (Settings → 🎨 Look & sound → *Font*): 👾 **Classic** (the original Jersey 10 pixel font, the default), 🕹️ **Pixel Smooth** (Jersey 20: the Classic look drawn finer), 🍡 **Rounded** (Nunito), 🔍 **Hyperlegible** (Atkinson Hyperlegible Next: 0/O, 1/l/I and 5/S never look alike), 📱 **Phone's own** (the system font, nothing to download) and ✍️ **Handwritten** (Patrick Hand). *Titles and labels* stay chunky pixel (Press Start 2P) or switch to the same font, which reads better on small labels. Each font is sized to sit like Classic, so layouts don't shift. Notes follow the app font unless a note picks its own (🔤). Fonts are self-hosted (SIL Open Font License, `src/fonts/`) and only downloaded when shown.

**🌐 Language · 语言** (Settings → 🎨 Look & sound): English or **简体中文** (Simplified Chinese, written the Singapore way: 组屋, 宵夜, 万字, 多多, 上载, 电邮…). Everything on the screens switches, including dates (2026年12月17日, 周四), phone reminders and server messages. Starter items you haven't renamed (quests, trackers, shop items, vouchers, trophies) show in Chinese, while the save itself stays as it is; your own notes and names are never changed. The choice belongs to the character, and the device remembers it for the login page. Chinese is a separate download, fetched only when chosen.

**🎵 Background music** (Settings → 🎨 Look & sound → *Background music*): **Shop BGM** plays in the Shop, only in the Shop, and nothing else plays there. Every other section starts a random song from the rest of the soundtrack; all of them come up before one repeats. Untick the box to mute it, drag *Volume* (it starts at 40%), or tap **⏭ Next song**. It's separate from the sound effects switch, and both belong to the character.

- Phones and browsers only allow sound after a tap, so the first song starts with your first tap.
- The next song is fetched ahead of time. If one is slow or fails, a song your device already has plays instead and the app tries again. If a phone call or another app stops the sound, it comes back by itself or with your next tap.
- Music stops while you record or play a voice memo, and when the app is in the background.
- Each song is downloaded once (1.3–6.5 MB, about 93 MB for all 29) and kept on the device, so it also plays offline.

**🖼️ Pictures:** you can add pictures to quests, events, goals, shop items, vouchers, achievements and sprint bosses. When adding one you choose:

- **📷 Photo**: resized on your phone to keep it small, or
- **👾 Pixel art**: turns any picture into a crunchy 8-bit icon that matches the game.

The first picture is the icon or cover; tap ⭐ on another to make it the cover. Events become a photo **timeline of memories**, and goals get a **vision board**. Your characters can store 500 MB of pictures and voice memos each (invited members: 50 MB), and **Settings → Pictures & voice memos** shows usage and can remove unused ones.

**📝 Notes** support `**bold**`, `*italic*`, `- lists` and links.

**🐧 Pengu's stall** at the top of the Shop greets you, dresses up for the season and points out something you can afford (never a calorie waiver or alcohol). Tap Pengu for another line; buying something makes it cheer.

**🔗 Links** (workout videos, maps, booking pages…) show as a button on the quest, event or goal card.

**🛣️ The Highway** is your launcher for the sites you use every day. Tap 🛣️ in the top bar on any page (or use the strip on Camp), then tap a site to open it in a new window.

- It starts with ChatGPT, Claude, Gemini, DeepSeek, Facebook, Google Calendar, Udemy, LinkedIn, Outlook, Gmail and Google (owner account; invited members start empty).
- **✎ Edit** to add a site (quick-add chips for YouTube, WhatsApp, Drive and more, or any address), rename it, change its address or remove it. **Drag** a tile to move it (finger or mouse; ◀ ▶ in a site's settings works too). Up to 48 sites.
- **Icons:** 🌐 the site's own logo (if it looks wrong, **↻ Try another logo** cycles between three logo services), 😀 an emoji, or 🖼️ your own picture or pixel art.
- It belongs to your **account**, so every character sees the same Highway. Logos are fetched once by the server and stored with your account, so the app never loads pictures from other websites.

---

## 5. Notebook & journal

**📒 Notes** (tab bar) is your Google Keep + OneNote inside the game.

- **Binders:** coloured tabs at the top (📒 Notes and 📔 Journal to start). Make more with **＋**, for example ⏰ CET, 💼 Work or 💡 Ideas. Tap an open tab again to rename, recolour, move or delete it. Deleting a binder moves its notes; nothing is lost.
- **The board:** Keep-style cards with 📌 **pinned** notes first. Every note has a **card colour** 🎨 and a **paper** 📄 (plain, lined, grid or dots).
- **Labels** 🏷 work across binders, like tags. Tap a label chip to filter.
- **Search** looks inside every note, not just titles.
- **🗄️ Archive** puts notes out of the way. **🗑️ Trash** keeps them for 30 days.
- **"Take a note…"** starts a note. The buttons next to it start a checklist ☑, a sketch ✏️, a voice memo 🎙️ or a photo note 📷.

**Writing** (the toolbar scrolls sideways on a phone):

| | |
|---|---|
| Text | **bold**, *italic*, underline, ~~strike~~, 9 text colours, 6 highlighter pens, 4 sizes |
| Fonts | Pixel, Arcade, Clean, Serif, Mono, Handwritten (per selection, or 🔤 for the whole note) |
| Blocks | headings, bullet / numbered lists, ☑ checklists, quotes, code, dividers, alignment |
| Tables | ＋ → Table, then add/remove rows and columns, header row, merge cells (handy for a CET timetable) |
| Media | 📷 photos, 👾 pixel art, ✏️ **sketches** (finger, mouse or Apple Pencil with pressure; tap a sketch to draw on it again), 🎙️ **voice memos** (up to ~5 min, or pick an audio file) |
| Extras | 🔗 links, 🕐 time stamp, 📅 today's date, paste or drag pictures straight in |

Typing shortcuts also work: `# ` heading, `- ` list, `[ ] ` checklist, `> ` quote, `---` divider, Ctrl/⌘+B / I / U.

**Notes save themselves** as you type ("Saved ✓"). If the same note was changed on another device, you'll be asked which version to keep.

**In the game:**

- **📔 Journal:** entries are dated (one tap: **✍️ Today's entry**), with a mood row and optional **✨ Prompts** (wins, gratitude, lessons, tomorrow's to-dos). The words you write each day go into the 📔 *Journal* tracker. Writing **30+ words** ticks the daily quest **"Write in your journal"** (+5 AP, +15 XP, no HP penalty), and your writing streak 🔥 shows on the Journal tab. Trophies: *Dear Diary*, *Scribe* (7 days in a row), *Chronicler* (30 days), *Wordsmith* (10,000 words), *Bookworm* (25 notes). Change the target or the penalty like any other quest or tracker.
- **☀️ Show on Camp:** pin a note (today's timetable, your rules) to the Camp page.
- **🔗 Link to a goal, sprint or event:** the note shows on that card in Journey, and **＋ note** there writes a new linked one.
- **⏰ Reminders:** a date and time, optionally repeating daily, weekly or monthly. When one is due, the app shows a nudge on Camp, a toast and a badge on 📒 Notes (in the app only, no push notifications). **✓ Done** clears it, or moves a repeating one to its next time.

**Your notebook is life, not game progress:**

- loading a save point leaves it alone unless you choose to roll it back too;
- a factory reset keeps it unless you tick *Also delete my notebook*;
- New Game+ never touches it.

Pictures and voice memos share the character's media storage (**Settings → Pictures & voice memos**).

---

## 6. First-time setup

You need **Node.js 20+** (already on this PC) and a free **Cloudflare account** (<https://dash.cloudflare.com/sign-up>). In a terminal in this folder:

```bash
npm install
npm run setup
```

This logs you in to Cloudflare in the browser, creates the database, checks, builds and deploys, then asks for a **setup password** (and offers 2FA).

Open the site address it prints (`https://ap-life-quest.<you>.workers.dev`). The first visit shows **Claim your castle**: enter the setup password and choose your owner username and password. Then create your first character. Commit the updated `wrangler.jsonc` afterwards (it holds the database ID, which isn't secret).

For **phone reminders**, run `npm run push-keys` once. It makes the key pair the server signs notifications with and stores it as Cloudflare secrets (`npm run push-keys -- --local` for local dev). Running it again makes new keys, and every device then has to turn reminders on again.

---

## 7. Upgrading from v1

If v1 is already deployed and you've been logging in it:

1. In the main project folder: `git merge v2` (your `wrangler.jsonc` there already has the real database ID).
2. `npm install`, then `npm run deploy`. It adds the accounts tables and leaves your v1 data untouched.
3. Open the site and click **Claim your castle**. The setup password is your **v1 password**, and if you had 2FA in v1, your current code (it keeps working for your new owner account).
4. On **Choose your save**, click **Import** on the "Your v1 save is waiting" banner. Everything you logged becomes your first character.

---

## 8. Install on your iPhone

Open the site in **Safari** → **Share** → **Add to Home Screen**. It opens full-screen, stays logged in for 30 days (refreshed as you use it), and iPhone can save your password and 2FA codes (Settings → Passwords).

It keeps the app itself on the phone and remembers your last view, so it opens instantly, even with a weak or no signal (showing what you last saw until it can sync). Your game data is never stored by the app cache, and logging out wipes the saved view from the device. After an update, close and reopen the app once to get the new version.

**Phone reminders on iPhone** (iOS 16.4 or later): open the app **from the Home Screen icon**, go to **Settings → 🔔 Phone reminders → Turn on for this device**, allow notifications, then tap **Send a test**. iPhone only allows notifications for web apps added to the Home Screen, so this doesn't work from a Safari tab. To stop them, tap ✕ next to the device, or turn notifications off in the iPhone's Settings → Notifications.

---

## 9. Updating the app

```bash
npm run dev              # try changes locally (section 16)
git add -A && git commit -m "Describe the change"
git tag v2.1.0           # optional: easy rollback point
npm run deploy           # typecheck + tests → build → migrate DB → deploy
```

**Database changes:** only ever **add** tables or columns (with defaults); never drop or rename. That keeps code rollbacks safe.

- Account tables: new file in `migrations/`.
- Character tables: new file in `worker/schema/`, plus one line in the `SCHEMA` list in `worker/character.ts`. Every character upgrades itself automatically the next time it's opened.

---

## 10. Rolling back

**Undo one mistake:**

- tap the quest again, or
- **📜 Log → ↩ Void** (AP/XP/HP reversed). Every line shows the date and time it happened, in your timezone (Singapore unless you change it), or
- **± Adjust** for manual corrections.

**Roll back a character's data:**

- **Settings → Save points → Load**. A save point is made weekly and before every reset, import or load. You choose whether your notebook goes back in time too (default: keep today's notes).
- **⬇ Download backup** / **⬆ Import backup** (a JSON file; pictures aren't included in the file).
- **📊 Export to Excel / CSV** (Settings) is for *looking at* your data, not restoring it: one workbook (named `APES <name> <date>.xlsx`) with tabs for trackers by date (with BMI), the AP ledger with a running balance, quests done, all quests and their schedules, purchases, goals, sprints, trophies, events, notes (as text) and seasons. Dates are real dates, so you can chart them, and times are in your timezone, named in the column heading. The CSV option gives the same tabs as separate files in a .zip.
  - **Period:** Everything, This month, Last month, Last 30 days, This year, or **Choose dates…** (e.g. 1 Nov 2026 to 30 Nov 2026; the file becomes `APES <name> 2026-11-01 to 2026-11-30`). Dated tabs keep only that period; the ledger's running balance still counts everything before it; sprints and events show if they overlap it; notes show if they were written or changed in it. The Summary tab adds the period's totals: AP earned and spent, XP, quests done, weight change and average calories.

**Roll back the code:**

```bash
npm run versions         # recent deployments
npm run rollback         # back to the previous version
```

Or use the Cloudflare dashboard: **Workers & Pages → ap-life-quest → Deployments → Rollback**. Rolling back code never touches data. To redeploy an older tag: `git checkout v1.0.0 && npm run deploy`.

**Account database:** `npm run backup` saves a SQL dump. For a point-in-time restore over the last 7 days:

```bash
npx wrangler d1 time-travel restore ap-life-quest-db --timestamp=<time>
```

---

## 11. Resets

Both are in **Settings → Danger zone** (per character). Both need you to type a confirmation and make a save point first.

| | 🌱 **New Game+** | 🧨 **Factory reset** |
|---|---|---|
| AP, XP, level, HP, streak, inventory, achievements | reset | reset |
| Quests, trackers, shop, vouchers, rules | **kept** | back to the template |
| Tracker history | **kept** | wiped |
| Homes, hats, outfits, scenes and Camp extras you've reached | **kept** | gone |
| Garden, life skills, postcards | **kept** | wiped |
| Notebook (notes, journal, labels) | **kept** | **kept**, unless you tick *Also delete my notebook* |
| Old season | archived in the 🏛️ Hall of Fame | gone (except in the save point) |

To start over completely, create a new character (or delete one under **Characters**).

---

## 12. Adding new things

**In the app (no code):**

- quests, trackers, shop items, vouchers, achievements (21 rule types or "claim manually"), goals, sprints and events, all with pictures, notes and links;
- notebooks, labels and notes (see [Notebook & journal](#5-notebook--journal));
- game rules (crit chance, streak bonus, HP, faint penalty, day start, grace hours);
- profile and looks.

**Voucher rule JSON:**

```
{"t":"month_earned","min":600}
{"t":"metric_week_sum","metric":"csd","min":42}
{"t":"metric_total","metric":"fasting","min":1080}
{"t":"metric_recent","metric":"calories","max":2267}
{"t":"metric_latest","metric":"weight","max":55}
{"t":"metric_ema","metric":"calories","period":30,"max":1800}
{"t":"birthday"}
{"t":"all","rules":[…]}
```

**Shop item effects:** `heal:30`, `rest_day`, `streak_freeze`.

**In code:**

- Game engine: `worker/game.ts`. Game routes: `worker/game/api.ts`. Accounts and admin: `worker/index.ts`.
- Make a new column editable: add it in a migration, then to the whitelist in `worker/crud.ts` and the field list in `src/components/Editor.tsx`.
- New pet hats, faces or outfits: `shared/petgrid.ts` (pixel grids) and `COSMETICS` in `shared/levels.ts` (unlock: a level, `"chest"` or a festival). `tests/pets.test.ts` checks that each fits every pet.
- A new home or Camp extra: `shared/homes.ts` (level and name) and its drawing in `src/components/HomeArt.tsx` or `CampExtras.tsx`. The trail, the wardrobe and New Game+ pick it up by themselves.
- A new festival: `shared/festive.ts` (dates), then its hat and outfit in `COSMETICS`. Postcard places: `shared/postcards.ts` plus a drawing in `src/components/PostcardArt.tsx`.
- New templates: `worker/seed.ts` (add the Chinese for new starter text to `src/i18n/zh/starter.ts`).
- New screen text: write `t("English")` (or `tx`/`tp`) and add the Chinese to the group's file in `src/i18n/zh/`; `npm test` fails until every text has its translation. Rules and the Singapore glossary: `src/i18n/README.md`.
- A new song: put the MP3 in `Soundtrack/`, add a line to `TRACKS` in `shared/music.ts`, deploy. Which song plays where is `musicFor` in the same file. A replaced file needs a new id, because devices keep the copy they already have. Deploy from the PC that has the `Soundtrack/` folder: a build without it has no music (the build says so).
- A new page: load it with `lazyPage` in `src/App.tsx` (not plain `lazy`), so an app left open during an update reloads itself instead of breaking.
- Highway starter sites and quick-add chips: `shared/highway.ts` (changing them only affects new accounts; existing ones edit theirs in the app).
- Notebook: server in `worker/notes.ts`; what a note may contain (nodes, marks, fonts, colours) in `shared/notedoc.ts`; the editor in `src/components/notes/NoteEditor.tsx`. A new formatting option needs all three: the editor extension, the whitelist entry, and a case in `src/components/NoteView.tsx` (cards).

---

## 13. Security

- **Invite-only:** the owner is created once with the setup password; everyone else needs a single-use, expiring invite code (stored hashed).
- **Passwords:** salted PBKDF2-SHA256 hashes. **Optional 2FA** (TOTP) per user, set up with a QR code under Account. Each code works only once. Turning 2FA on or off, changing your password and deleting your account all re-ask for your password.
- **Lock-outs:**
  - 10 wrong attempts per IP (IPv6 per /64) per 15 min;
  - 10 per username;
  - a 40-per-15-min global backstop.

  Devices you've logged in from before skip the per-username and global limits, so a stranger spamming wrong passwords can't lock you out. Login timing doesn't reveal which usernames exist.
- **Sessions:** random 256-bit tokens in `HttpOnly`, `Secure`, `SameSite=Lax`, `__Host-` cookies, stored hashed, with a 30-day sliding expiry. Changing your password logs out your other devices; **Log out everywhere** is in Account. Disabled accounts are locked out immediately.
- **Isolation:** each character is its own Durable Object database. Every request is checked for login and ownership before it's forwarded. Only the headers the game needs are passed on, and the internal operations can't be reached from the internet. Owner-only templates are protected by a flag that backups can't change.
- **Fair use:** per character, members get 200 MB of storage with 50 MB of pictures and voice memos (owner: 1 GB / 500 MB). Other limits: 12 manual save points, 120 changes a minute, 8 MB per upload or import, 5,000 notes of up to ~15,000 words each. Character creation can't exceed each person's limit.
- **Pictures:** only JPEG, PNG, WebP or GIF, checked by their actual bytes (no SVG or HTML), max 1.5 MB, served with `nosniff` and a locked-down Content-Security-Policy. Access is re-checked against your login on every view (nothing readable from the browser cache after logging out).
- **Voice memos:** M4A/MP4, MP3, WebM, OGG or WAV, also checked by their bytes, max ~1.9 MB. The microphone is only used while you're recording and is allowed for this site alone.
- **Music:** the songs are other people's work, so they're for logged-in players only: they sit under `/api/`, where the Worker checks your login before handing one over. They're git-ignored, never in the repo.
- **Imports** are validated like typed input: bad links and picture lists are dropped, sizes are capped, and imported notes are cleaned like typed ones.
- **Highway:** only `http(s)` addresses are accepted (no `javascript:`), sites open with `noopener noreferrer`, and each account sees and changes only its own. Logos are fetched by the server (5 s timeout, max 200 KB, checked by their bytes), stored with the account and served only to its owner.
- **Phone reminders:** standard Web Push. Each message is encrypted for the receiving device (RFC 8291), so Apple's or Google's push service only carries ciphertext, and it's signed with the server's VAPID key (a Cloudflare secret). The server only sends to the real push services (Apple, Google, Microsoft, Mozilla), at most 10 devices per character. Turn off *Show names* to keep to-do and note titles off the lock screen.
- **Tracker imports** run in your browser: the file is read on the device, and only the dates and numbers are sent. Rows with impossible dates, future dates or non-numbers are dropped.
- **Notes** are rendered without HTML. Rich notes are stored as editor JSON, and the server keeps only whitelisted formatting (fonts, colours and sizes from fixed lists; links only `http(s)`, `mailto:` and `tel:`; pictures only by their id in your own storage), so a note can't carry scripts or outside content.
- **CSRF guard** (custom header + same-origin check), strict security headers, and `noindex` so search engines stay away.
- **Secrets never committed:** `.dev.vars`, `backups/`, `Soundtrack/` and your `.xlsx` files are git-ignored.

**Recovery:**

- A member forgot their password → **Admin → Reset password**.
- You (owner) forgot yours, or lost your 2FA phone → `npm run reset-owner` (needs your Cloudflare login on this PC).

---

## 14. Costs and limits

Everything fits Cloudflare's **free** plan for you plus a handful of invited people:

| Resource | Free allowance |
|---|---|
| Requests (Worker + character databases) | 100,000 / day |
| Storage (account DB + all characters) | 5 GB total |
| Account DB rows read / written | 5 M / 100 k per day |
| Per character (app limit) | members 200 MB incl. 50 MB pictures; owner 1 GB incl. 500 MB |
| Phone reminders | free: each character wakes itself only when a reminder is due (a few times a day) |

Beyond roughly 20–50 active players, move to **Workers Paid (US$5/month)**. No code changes are needed.

---

## 15. Thinking of going commercial?

The architecture is already multi-tenant (a private database per character), so scaling up is mostly *product* and *legal* work rather than a rewrite. Before taking strangers or payments:

1. **Personal data law (Singapore PDPA):** weight, BMI, blood pressure and calories are sensitive health data. You'd need:
   - a privacy policy and clear consent at sign-up;
   - data export and delete-my-account for users (delete already exists);
   - a breach-response plan and someone responsible for data protection.

   Keep it entirely separate from your day job: no work devices, accounts or data.
2. **Terms of use** and a medical disclaimer: "not medical advice"; calorie and weight goals should be healthy and safe.
3. **Public sign-up:** you'd add email verification and password-reset emails (an email service such as Resend or Postmark, with free tiers), plus abuse protection (Cloudflare Turnstile).
4. **Payments:** Stripe Checkout + webhooks to switch an account's plan (for example `max_characters` or picture storage). As a web app (PWA) there's no App Store cut.
5. **Generic content and branding:** the *Healthy-life starter* template is the base for public users. Your personal template stays owner-only. Pick a product name and check the trademark.
6. **Operations:** Workers Paid plan, monitoring (Cloudflare observability is already on), backups, and a support email.

---

## 16. Local development

```bash
npm install
npm run set-password -- --local   # local setup password (.dev.vars)
npm run db:migrate:local          # local account database
npm run dev                       # http://localhost:5173 (UI + API + character databases)
```

| Command | What it does |
|---|---|
| `npm run check` | Type-check (UI + Worker) and unit tests |
| `npm run test:api` | 297 end-to-end API checks (needs a **fresh** local server; see the top of `tests/api-regression.mjs`). Set `APLQ_STATE=.wrangler/e2e-state` for both the server and the tests to use a scratch database and keep your own local data |
| `npm run build` / `npm run deploy` | Production build / check → build → migrate → deploy |
| `npm run versions` / `npm run rollback` | Deployments |
| `npm run backup` | SQL dump of the account database |
| `npm run set-password` / `npm run setup-2fa` | Setup password (for claiming the owner account) |
| `npm run push-keys` | Keys for phone reminders (once; `-- --local` for dev) |
| `npm run reset-owner` | Set a new owner password (`-- --local` for dev) |
| `npm run icons` | Re-render the home-screen icons |

Local data lives in `.wrangler/state` (git-ignored). Delete it and re-run `npm run db:migrate:local` for a fresh start.

---

## 17. Project structure

```
├── migrations/            account database (D1): 0001 = v1 game tables (kept), 0002 = accounts, 0003 = Highway
├── worker/
│   ├── index.ts           accounts, invites, admin, v1 import, secure proxy to characters
│   ├── highway.ts         the Highway: sites, order, server-fetched logos, own icons
│   ├── auth.ts            passwords, TOTP, sessions, lock-outs
│   ├── accounts.ts        users, invites, character registry
│   ├── character.ts       the per-character Durable Object (own SQLite, self-migrating)
│   ├── schema/            character database migrations (0002 = pictures & links, 0003 = notebook,
│   │                      0004–0005 = to-do priorities & repeats, 0006 = Quick log, promises, reminders,
│   │                      0007 = grace hours as a clock time, 0008 = garden, postcards, skills, welcome back)
│   ├── do-db.ts           D1-style adapter over Durable Object SQL
│   ├── game/api.ts        the game API for one character (+ pictures)
│   ├── game.ts            engine: rewards, crits, quests, trackers, closing days, fainting
│   ├── economy.ts         shop, vouchers, bag, calorie court, chests
│   ├── progress.ts        goals, milestones, sprints
│   ├── world.ts           the year garden, life skills and postcards
│   ├── achievements.ts    stats + achievement rules
│   ├── state.ts           the full game state for the UI
│   ├── crud.ts            whitelisted create/update/delete for everything editable
│   ├── backup.ts          save points (built inside SQLite), export/import, resets
│   ├── notes.ts           notebook: notes, binders, labels, reminders, journal → game
│   ├── promises.ts        top-N promises: promise / take back (rewards in game.ts)
│   ├── push.ts            phone reminders: what to send and when (run from the character's alarm)
│   ├── webpush.ts         Web Push: VAPID signing + aes128gcm encryption (WebCrypto only)
│   └── seed.ts            templates: Healthy-life starter, Anson's original, Blank
├── shared/                levels & cosmetics, pixel pet, dates, pricing, BMI/EMA, rules,
│                          notedoc (what a rich note may contain + previews/word counts)
│                          priority (to-do matrix), schedule (repeats), highway (starter sites, URL rules),
│                          themes (seasonal looks + palettes for light/dark, Auto calendar, contrast maths),
│                          fonts (the app fonts and title choice), music (the songs, and which plays where),
│                          homes (homes + Camp extras), trail (what each level brings), festive, garden, skills,
│                          postcards, sky (time of day at Camp), welcome (the welcome-back bonus)
├── src/                   React UI (pages/, components/, account flow, pictures, effects)
│   ├── pages/Guide.tsx    the in-game guide (? buttons link to its chapters)
│   ├── components/Highway.tsx  🛣️ launcher, Camp strip, site editor
│   ├── music.ts           background music: one player, fades, songs kept on the device (sound.ts = effects)
│   ├── components/Boundary.tsx  a broken page shows a Reload card, not a blank app; lazyPage() for pages
│   ├── export.ts          Excel / CSV export (built in the browser)
│   ├── importer.ts        tracker history import: .xlsx / CSV / pasted cells → dates + values
│   ├── insights.ts        Body trends: calorie EMA (+ band) / 3-day average, weight steady / minor / sharp
│   ├── components/EmaPlanner.tsx + emaplan.css  🔮 30-day EMA planner, band chips and the band editor (maths: shared/emaplan.ts)
│   ├── components/PetChat.tsx + petchat.ts + quotes.ts  💬 chat with your pet (stats, trends, to-dos, quote of the day, 4D/TOTO picks)
│   ├── i18n.tsx + i18n/   English/Chinese: t()/tx() (engine in shared/i18n.ts), zh/ dictionaries per screen group, README with the rules and glossary
│   ├── components/Big3.tsx, Reminders.tsx, ImportHistory.tsx
│   ├── look.ts            applies the seasonal look (colour tokens, wallpaper, light/dark incl. schedule, app font, status bar); LookPicker.tsx, FontPicker.tsx = Settings
│   ├── fonts.css + fonts/ the choosable fonts (@font-face, sized to match Classic) and their OFL licences
│   ├── components/SeasonDeco.tsx + seasons.css  festive touches on the Camp stage
│   ├── components/SceneArt.tsx + scenes.css  the 5 Camp backdrops (pixel-art SVG, four times of day) and the pet's idle moments
│   ├── components/HomeArt.tsx, CampExtras.tsx  the homes and the extras in those backdrops; px.tsx = shared pixel shapes
│   ├── components/Trail.tsx, Garden.tsx, Skills.tsx, Postcards.tsx + PostcardCard.tsx + PostcardArt.tsx  Journey's newer tabs
│   ├── components/Evolution.tsx, RewardPic.tsx, Shopkeeper.tsx + world.css  the evolution scene, reward pictures, Pengu's stall
│   ├── camp.ts            the time of day, home and extras to draw at Camp
│   ├── pages/Notes.tsx    binder tabs, board, journal, labels/notebook managers
│   └── components/notes/  editor (TipTap, loaded on demand), sketch pad, voice recorder
├── public/                icons, manifest, security headers, sw.js (keeps the app on the device, shows notifications)
├── scripts/               setup, passwords, 2FA, owner reset, backup, icons, push keys,
│                          soundtrack (copies the songs into the build)
├── Soundtrack/            the MP3s (only on the owner's PC, git-ignored)
└── tests/                 unit tests + end-to-end API checks
```

---

## 18. Troubleshooting

| Problem | Fix |
|---|---|
| "Almost there: no owner yet" | Run `npm run set-password` (or `-- --local`), then reload |
| Locked out after wrong passwords | Wait 15 minutes |
| Member forgot password / lost 2FA | Owner: **Admin → Reset password** (also removes their 2FA) |
| Owner forgot password / lost 2FA | `npm run reset-owner` |
| Lost or stolen phone | Account → **Log out everywhere** (from another device), then change your password |
| A day was scored unfairly | Log → void the penalty. For planned rest days, buy a 🏖️ Rest Day Pass |
| Something broke after an update | `npm run rollback` (code) and/or Save points → Load (data) |
| Picture won't upload | Max 1.5 MB after compression; JPEG, PNG, WebP or GIF; 50 MB per character for members, 500 MB for the owner |
| The app shows old numbers for a second | That's the last-known view drawn instantly while fresh data loads. Offline, it stays and says so; it refreshes when you're back online |
| "Storage is full" | Settings → delete old save points or remove unused pictures; empty the notebook trash |
| Voice memo says the microphone is blocked | iPhone: Settings → Safari (or the home-screen app) → Microphone → Allow. Laptop: click the 🔒 in the address bar → Microphone → Allow |
| "This note was changed on another device" | Choose **Load theirs** (keep the other device's version) or **Keep mine** (overwrite with this one) |
| No music | It starts with your first tap, and any tap brings it back. Check Settings → Background music and its volume, and the iPhone's silent switch (music follows it, like a game). "The songs aren't on this server" means the last deploy was made without the `Soundtrack/` folder |
| "Oops, this page tripped" | Tap **Reload**; your data is on the server. If it keeps happening on one page, note which one: that's a bug to fix |
| Phone reminders don't arrive | iPhone: open the app from the Home Screen icon (not Safari), turn them on again in Settings → Phone reminders, and check iPhone Settings → Notifications → AP Life Quest. Use **Send a test**. Focus modes can hold notifications back |
| Imported dates look swapped (e.g. 7 Nov became 11 Jul) | In the import preview, switch *Dates are written* to the other order |
| Journal quest didn't tick | It needs 30+ words in that day's entries (change the threshold in Quests). Entries for days already closed still count toward the tracker and trophies |

---

*Fonts: [Jersey 10](https://fonts.google.com/specimen/Jersey+10), [Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P) and [Patrick Hand](https://fonts.google.com/specimen/Patrick+Hand) (SIL Open Font License). Note editor: [Tiptap](https://tiptap.dev) / ProseMirror (MIT). QR codes: [uqr](https://github.com/unjs/uqr) (MIT). Pixel art, sounds and game design made for this project.*

// One editor for every configurable thing. Field specs live here; the server whitelists columns.
import { useMemo, useState, type ReactElement } from "react";
import { PRIORITIES, PRIORITY_ORDER, priorityOf } from "../../shared/priority";
import { DIFFICULTY } from "../../shared/rules";
import type { GameState } from "../../shared/types";
import { N, st, t } from "../i18n";
import { useGame } from "../store";
import { ImagesInput } from "./Media";
import { RepeatInput } from "./RepeatInput";
import { DaysInput, EmojiInput, Field, Modal } from "./ui";

type FType = "text" | "textarea" | "number" | "select" | "emoji" | "date" | "bool" | "days" | "multi" | "json" | "images" | "url" | "repeat";
interface F {
  k: string;
  label: string;
  type: FType;
  options?: [string, string][];
  help?: string;
  show?: (d: Record<string, any>) => boolean;
  step?: string;
  list?: string[];
  max?: number;
  /** repeat fields: label of the "no schedule" choice */
  none?: string;
}
interface Spec {
  /** what it is, as in "New {thing}" / "Edit {thing}" */
  title: string;
  pk: "id" | "key";
  defaults: Record<string, any>;
  fields: F[];
  /** turn editor draft into API body */
  toBody?: (d: Record<string, any>) => Record<string, any>;
  /** turn a stored row into an editor draft */
  fromRow?: (r: Record<string, any>) => Record<string, any>;
}

const AREAS: [string, string][] = [
  ["body", N("💪 Body & health")],
  ["mind", N("📚 Mind & learning")],
  ["career", N("💼 Career & coaching")],
  ["family", N("👪 Family")],
  ["social", N("🫶 Friends & social")],
  ["money", N("💰 Money")],
  ["home", N("🏠 Home")],
  ["fun", N("🎮 Fun")],
  ["life", N("🌱 Life")],
];

const ACH_RULES: [string, string, "n" | "metric+n" | "metric" | "none"][] = [
  ["quests_done", N("Complete N quests"), "n"],
  ["streak", N("Reach an N-day streak"), "n"],
  ["level", N("Reach level N"), "n"],
  ["perfect_days", N("N perfect days"), "n"],
  ["metric_days", N("Log a tracker on N days"), "metric+n"],
  ["metric_total", N("Tracker all-time total ≥ N"), "metric+n"],
  ["metric_week_sum", N("Tracker total in one week ≥ N"), "metric+n"],
  ["under_target_streak", N("N days in a row at/under tracker target"), "metric+n"],
  ["metric_streak", N("Log a tracker N days in a row"), "metric+n"],
  ["notes", N("Keep N notes in the notebook"), "n"],
  ["metric_target", N("Reach the tracker's target"), "metric"],
  ["weight_lost", N("Lose N kg from first weigh-in"), "n"],
  ["bmi_below", N("BMI below N"), "n"],
  ["purchases", N("Buy N things"), "n"],
  ["ap_balance", N("Hold N AP at once"), "n"],
  ["chests_opened", N("Open N chests"), "n"],
  ["crits", N("Land N critical hits"), "n"],
  ["sprints_won", N("Win N sprints"), "n"],
  ["goals_done", N("Complete N goals"), "n"],
  ["revives", N("Revive N times"), "n"],
  ["manual", N("I'll claim it myself"), "none"],
];

const V_RULES: [string, string][] = [
  ["", N("No automatic check (honour system)")],
  ["month_earned", N("AP earned this month ≥ N")],
  ["metric_week_sum", N("Tracker total this week ≥ N")],
  ["metric_total", N("Tracker all-time total ≥ N")],
  ["metric_recent", N("Latest value (today/yesterday) ≤ N")],
  ["metric_latest", N("Latest value ever ≤ N")],
  ["metric_ema", N("Tracker 30-day EMA ≤ N")],
  ["birthday", N("Only on my birthday")],
  ["json", N("Advanced (JSON)")],
];

function specs(s: GameState): Record<string, Spec> {
  const metricOpts: [string, string][] = s.metrics.map((m) => [m.key, `${m.emoji} ${m.name}`]);
  // categories are stored (and compared) as written; starter ones are shown in the app's language
  const categories = [...new Set(s.shop.map((i) => i.category))];
  const areas = AREAS.map(([k, l]): [string, string] => [k, t(l)]);
  return {
    quests: {
      title: t("quest"),
      pk: "id",
      defaults: { type: "daily", title: "", emoji: "⭐", difficulty: "medium", ap: 10, xp: 20, hp_penalty: 5, polarity: 1, days: "1111111", weekly_target: 1, area: "life", active: 1 },
      fields: [
        { k: "type", label: t("Type"), type: "select", options: [["daily", t("Daily — due every (chosen) day")], ["weekly", t("Weekly — N times a week")], ["habit", t("Habit — tap any time, good or bad")], ["todo", t("To-do — one-off")]] },
        { k: "title", label: t("Title"), type: "text" },
        // to-dos: how pressing it is comes first
        {
          k: "priority",
          label: t("Priority (Eisenhower matrix)"),
          type: "select",
          options: [["", t("— not sorted (no penalty) —")], ...PRIORITY_ORDER.map((p): [string, string] => [p, `${PRIORITIES[p].emoji} ${t(PRIORITIES[p].label)} · ${t(PRIORITIES[p].quadrant)}`])],
          help: t("Sets what a missed deadline costs. 🔥 −HP and its AP, then keeps hurting · 📅 −HP, keeps hurting, +25% AP if early · ⚡ −HP once · 🧹 nothing. Late = half pay."),
          show: (d) => d.type === "todo",
        },
        {
          k: "due_date",
          label: t("Due date"),
          type: "date",
          help: t("Deadline penalties need a due date ({label} defaults to today). Repeating to-dos: leave empty to use the next date on the schedule.", {
            label: `${PRIORITIES.do.emoji} ${t(PRIORITIES.do.label)}`,
          }),
          show: (d) => d.type === "todo",
        },
        {
          k: "repeat_rule",
          label: t("Repeat"),
          type: "repeat",
          none: t("Doesn't repeat"),
          help: t("When you finish it, the next one appears with its new due date (same priority and penalty)."),
          show: (d) => d.type === "todo",
        },
        { k: "emoji", label: t("Icon"), type: "emoji" },
        { k: "images", label: t("Picture (optional, replaces the icon)"), type: "images", max: 3 },
        { k: "difficulty", label: t("Difficulty (sets rewards)"), type: "select", options: Object.entries(DIFFICULTY).map(([k, v]) => [k, `${t(v.label)} · ${v.ap} AP · ${v.xp} XP`]) },
        { k: "polarity", label: t("Good or bad habit?"), type: "select", options: [["1", t("😇 Good (+AP)")], ["-1", t("😈 Bad (−AP, −HP)")]], show: (d) => d.type === "habit" },
        { k: "ap", label: "AP", type: "number", help: t("Per completion (per unit if the habit has a unit)") },
        { k: "xp", label: "XP", type: "number" },
        {
          k: "hp_penalty",
          label: t("HP damage"),
          type: "number",
          help: t("Dailies/weeklies: when missed. Bad habits: per tap. To-dos: when the deadline passes (half of it each extra late day for 🔥/📅)."),
          show: (d) => (d.type === "todo" ? !!d.priority && d.priority !== "later" : !(d.type === "habit" && Number(d.polarity) > 0)),
        },
        { k: "unit", label: t("Unit (optional)"), type: "text", help: t("e.g. h — then you'll be asked how many (coaching hours)"), show: (d) => d.type === "habit" },
        { k: "repeat_rule", label: t("Due on"), type: "repeat", none: t("Specific weekdays"), show: (d) => d.type === "daily" },
        { k: "days", label: t("Weekdays"), type: "days", show: (d) => d.type === "daily" && !d.repeat_rule },
        { k: "weekly_target", label: t("Times per week"), type: "number", show: (d) => d.type === "weekly" },
        { k: "metric_key", label: t("Auto-complete from a tracker"), type: "select", options: [["", t("— no, I'll tick it —")], ...metricOpts], show: (d) => d.type === "daily" || d.type === "todo" },
        { k: "metric_op", label: t("Complete when…"), type: "select", options: [["logged", t("anything is logged")], ["<=", t("value ≤ threshold")], [">=", t("value ≥ threshold")]], show: (d) => !!d.metric_key },
        { k: "metric_value", label: t("Threshold"), type: "number", help: t("Leave empty to follow the tracker's target"), show: (d) => !!d.metric_key && d.metric_op !== "logged" },
        { k: "area", label: t("Life area"), type: "select", options: areas },
        { k: "notes", label: t("Notes / instructions"), type: "textarea", help: t('Supports **bold**, *italic*, "- " lists and links') },
        { k: "link", label: t("Link (workout video, map, website…)"), type: "url" },
        { k: "active", label: t("Active"), type: "bool" },
      ],
      toBody: (d) => ({
        ...d,
        metric_key: d.metric_key || null,
        metric_op: d.metric_key ? d.metric_op || "logged" : null,
        ...("priority" in d ? { priority: d.priority || null } : {}),
        // only habits show the good/bad choice; other quests keep the default (good)
        ...(d.polarity !== undefined && d.polarity !== null ? { polarity: Number(d.polarity) } : {}),
      }),
    },
    metrics: {
      title: t("tracker"),
      pk: "key",
      defaults: { key: "", name: "", emoji: "📈", unit: "", mode: "set", direction: "none", decimals: 1, active: 1 },
      fields: [
        { k: "key", label: t("Key (permanent id)"), type: "text", help: t("lowercase, e.g. steps, sleep, pushups"), show: (d) => !d.__existing },
        { k: "name", label: t("Name"), type: "text" },
        { k: "emoji", label: t("Icon"), type: "emoji" },
        { k: "unit", label: t("Unit"), type: "text" },
        { k: "mode", label: t("Logging"), type: "select", options: [["set", t("One value per day (weight, BP)")], ["add", t("Adds up during the day (hours, glasses)")]] },
        { k: "direction", label: t("Which way is good?"), type: "select", options: [["down", t("⬇️ Lower is better")], ["up", t("⬆️ Higher is better")], ["none", t("— neutral —")]] },
        { k: "target", label: t("Target / budget"), type: "number", step: "any" },
        { k: "decimals", label: t("Decimals"), type: "number" },
        { k: "quick", label: t("Quick-add buttons"), type: "text", help: t("comma list, e.g. 0.5,1,2"), show: (d) => d.mode === "add" },
        { k: "active", label: t("Show this tracker"), type: "bool" },
        { k: "quick_log", label: t("Show in Camp's Quick log"), type: "bool", help: t("Order them with ⚙ on the Quick log") },
      ],
    },
    shop_items: {
      title: t("shop item"),
      pk: "id",
      defaults: { name: "", emoji: "🎁", category: "Treats", base_price: 50, tax: 1, unit: "ticket", voucher_ok: 1, min_level: 0, active: 1 },
      fields: [
        { k: "name", label: t("Name"), type: "text" },
        { k: "emoji", label: t("Icon"), type: "emoji" },
        { k: "images", label: t("Picture (optional)"), type: "images", max: 3 },
        { k: "category", label: t("Category"), type: "text", list: categories },
        { k: "base_price", label: t("Base price (AP)"), type: "number" },
        { k: "tax", label: t("Tax multiplier"), type: "number", step: "any", help: t("1 = no tax, 3 = x3 tax") },
        { k: "unit", label: t("Unit"), type: "text", help: t("ticket, hour, pass…") },
        { k: "voucher_ok", label: t("Vouchers allowed"), type: "bool" },
        { k: "effect", label: t("Special effect"), type: "select", options: [["", t("— none (real-life reward) —")], ["heal:30", t("Heal 30 HP")], ["heal:60", t("Heal 60 HP")], ["rest_day", t("Rest day")], ["streak_freeze", t("Streak shield (auto)")]] },
        { k: "trigger_metric", label: t("Required automatically when a tracker…"), type: "select", options: [["", t("— never —")], ...metricOpts] },
        { k: "trigger_min", label: t("…is at least"), type: "number", show: (d) => !!d.trigger_metric },
        { k: "trigger_max", label: t("…and at most (empty = no limit)"), type: "number", step: "any", show: (d) => !!d.trigger_metric },
        { k: "min_level", label: t("Unlocks at level"), type: "number" },
        { k: "notes", label: t("Notes / T&Cs"), type: "textarea", help: t('Supports **bold**, *italic*, "- " lists and links') },
        { k: "active", label: t("In stock"), type: "bool" },
      ],
      toBody: (d) => ({ ...d, effect: d.effect || null, trigger_metric: d.trigger_metric || null }),
    },
    vouchers: {
      title: t("voucher"),
      pk: "id",
      defaults: { name: "", emoji: "🎟️", discount: 0.2, scope: "all", limit_type: "infinite", limit_count: 1, active: 1, _rt: "" },
      fields: [
        { k: "name", label: t("Name"), type: "text" },
        { k: "emoji", label: t("Icon"), type: "emoji" },
        { k: "images", label: t("Picture (optional)"), type: "images", max: 1 },
        { k: "discount", label: t("Discount (0.3 = 30% off)"), type: "number", step: "0.05" },
        { k: "description", label: t("Description"), type: "text" },
        { k: "scope", label: t("Applies to"), type: "select", options: [["all", t("All items (that allow vouchers)")], ["categories", t("Only some categories")], ["items", t("Only some items")]] },
        { k: "_cats", label: t("Categories"), type: "multi", options: categories.map((c) => [c, st(c)]), show: (d) => d.scope === "categories" },
        { k: "_items", label: t("Items"), type: "multi", options: s.shop.map((i) => [String(i.id), `${i.emoji} ${i.name}`]), show: (d) => d.scope === "items" },
        { k: "limit_type", label: t("Usage limit"), type: "select", options: [["infinite", t("Unlimited")], ["once", t("Once per season")], ["per_week", t("Per week")], ["per_month", t("Per month")]] },
        { k: "limit_count", label: t("Uses per period"), type: "number", show: (d) => d.limit_type === "per_week" || d.limit_type === "per_month" },
        { k: "condition", label: t("Condition (shown as a reminder)"), type: "textarea" },
        { k: "_rt", label: t("Automatic check"), type: "select", options: V_RULES.map(([k, l]): [string, string] => [k, t(l)]) },
        { k: "_rm", label: t("Tracker"), type: "select", options: metricOpts, show: (d) => String(d._rt).startsWith("metric") },
        { k: "_rn", label: "N", type: "number", step: "any", show: (d) => !!d._rt && d._rt !== "birthday" && d._rt !== "json" },
        { k: "rule", label: t("Rule JSON"), type: "json", show: (d) => d._rt === "json", help: t("e.g. {example}", { example: '{"t":"all","rules":[{"t":"metric_latest","metric":"weight","max":55}]}' }) },
        { k: "active", label: t("Active"), type: "bool" },
      ],
      fromRow: (r) => {
        let rule: any = null;
        try {
          rule = r.rule ? JSON.parse(r.rule) : null;
        } catch {}
        let vals: string[] = [];
        try {
          vals = r.scope_values ? JSON.parse(r.scope_values) : [];
        } catch {}
        const simple = rule && rule.t !== "all";
        return {
          ...r,
          _cats: r.scope === "categories" ? vals : [],
          _items: r.scope === "items" ? vals.map(String) : [],
          _rt: !rule ? "" : simple ? rule.t : "json",
          _rm: rule?.metric ?? metricOpts[0]?.[0],
          _rn: rule ? (rule.min ?? rule.max ?? "") : "",
          rule: r.rule ?? "",
        };
      },
      toBody: (d) => {
        const { _cats, _items, _rt, _rm, _rn, ...rest } = d;
        let rule: any = null;
        const n = Number(_rn);
        if (_rt === "json") rule = d.rule || null;
        else if (_rt === "birthday") rule = { t: "birthday" };
        else if (_rt === "month_earned") rule = { t: _rt, min: n };
        else if (_rt === "metric_week_sum" || _rt === "metric_total") rule = { t: _rt, metric: _rm, min: n };
        else if (_rt === "metric_recent" || _rt === "metric_latest") rule = { t: _rt, metric: _rm, max: n };
        else if (_rt === "metric_ema") rule = { t: _rt, metric: _rm, period: 30, max: n };
        if (d.limit_type === "once") rest.limit_count = 1; // (the box is hidden, so an old number would stay)
        return { ...rest, rule, scope_values: d.scope === "categories" ? _cats : d.scope === "items" ? _items.map(Number) : null };
      },
    },
    achievements: {
      title: t("achievement"),
      pk: "id",
      defaults: { name: "", emoji: "🏆", tier: "bronze", ap: 20, xp: 30, hidden: 0, active: 1, _t: "manual", _n: 1, _m: "weight" },
      fields: [
        { k: "name", label: t("Name"), type: "text" },
        { k: "emoji", label: t("Icon"), type: "emoji" },
        { k: "description", label: t("Description"), type: "text" },
        { k: "images", label: t("Badge picture (optional)"), type: "images", max: 1 },
        { k: "_t", label: t("Unlocks when…"), type: "select", options: ACH_RULES.map(([k, l]) => [k, t(l)]) },
        { k: "_m", label: t("Tracker"), type: "select", options: metricOpts, show: (d) => ACH_RULES.find((r) => r[0] === d._t)?.[2].startsWith("metric") ?? false },
        { k: "_n", label: "N", type: "number", step: "any", show: (d) => ["n", "metric+n"].includes(ACH_RULES.find((r) => r[0] === d._t)?.[2] ?? "") },
        { k: "tier", label: t("Tier"), type: "select", options: [["bronze", t("🥉 Bronze")], ["silver", t("🥈 Silver")], ["gold", t("🥇 Gold (+rare chest)")], ["platinum", t("💎 Platinum (+epic chest)")]] },
        { k: "ap", label: t("AP reward"), type: "number" },
        { k: "xp", label: t("XP reward"), type: "number" },
        { k: "hidden", label: t("Secret (hidden until unlocked)"), type: "bool" },
        { k: "active", label: t("Active"), type: "bool" },
      ],
      fromRow: (r) => {
        let rule: any = {};
        try {
          rule = JSON.parse(r.rule);
        } catch {}
        return { ...r, _t: rule.t ?? "manual", _n: rule.n ?? rule.kg ?? rule.value ?? 1, _m: rule.metric ?? "weight" };
      },
      toBody: (d) => {
        const { _t, _n, _m, ...rest } = d;
        const n = Number(_n);
        const rule: any = { t: _t };
        if (_t === "weight_lost") rule.kg = n;
        else if (_t === "bmi_below") rule.value = n;
        else if (_t !== "manual" && _t !== "metric_target") rule.n = n;
        if (String(_t).startsWith("metric") || _t === "under_target_streak") rule.metric = _m;
        return { ...rest, rule };
      },
    },
    goals: {
      title: t("life goal"),
      pk: "id",
      defaults: { title: "", emoji: "🎯", area: "life", mode: "milestones", progress: 0, ap: 200, xp: 200 },
      fields: [
        { k: "title", label: t("Goal"), type: "text" },
        { k: "emoji", label: t("Icon"), type: "emoji" },
        { k: "description", label: t("Why it matters"), type: "textarea", help: t('Supports **bold**, *italic*, "- " lists and links') },
        { k: "images", label: t("Vision board pictures"), type: "images", max: 6 },
        { k: "link", label: t("Link (optional)"), type: "url" },
        { k: "area", label: t("Life area"), type: "select", options: areas },
        { k: "target_date", label: t("Target date"), type: "date" },
        { k: "mode", label: t("Progress from"), type: "select", options: [["milestones", t("🚩 Milestones checklist")], ["metric", t("📈 A tracker reaching a value")], ["manual", t("🎚️ Manual %")]] },
        { k: "metric_key", label: t("Tracker"), type: "select", options: [["", "—"], ...metricOpts], show: (d) => d.mode === "metric" },
        { k: "start_value", label: t("Start value"), type: "number", step: "any", help: t("Empty = where you are now (your latest value)"), show: (d) => d.mode === "metric" },
        { k: "target_value", label: t("Target value"), type: "number", step: "any", show: (d) => d.mode === "metric" },
        { k: "progress", label: t("Progress %"), type: "number", show: (d) => d.mode === "manual" },
        { k: "ap", label: t("AP reward"), type: "number" },
        { k: "xp", label: t("XP reward"), type: "number" },
      ],
      toBody: (d) => ({ ...d, metric_key: d.metric_key || null }),
    },
    sprints: {
      title: t("sprint (boss raid)"),
      pk: "id",
      defaults: { title: "", boss: t("Procrastination Slime"), boss_emoji: "👾", start_date: s.today, end_date: "", ap: 150, xp: 150, _tasks: "" },
      fields: [
        { k: "title", label: t("Sprint name"), type: "text" },
        { k: "boss", label: t("Boss name"), type: "text", help: t("Name the thing you're fighting: Sugar Dragon, Doomscroll Demon…") },
        { k: "images", label: t("Boss picture (try pixel art!)"), type: "images", max: 1 },
        { k: "boss_emoji", label: t("Boss"), type: "select", options: [["👾", t("👾 Slime")], ["🐉", t("🐉 Dragon")], ["👹", t("👹 Ogre")], ["🦑", t("🦑 Kraken")], ["🧟", t("🧟 Zombie")], ["🤖", t("🤖 Robot")], ["👻", t("👻 Ghost")], ["🦖", t("🦖 Rex")]] },
        { k: "start_date", label: t("Start"), type: "date" },
        { k: "end_date", label: t("End"), type: "date", help: t("1–4 weeks works well") },
        { k: "goal_id", label: t("Part of goal"), type: "select", options: [["", "—"], ...s.goals.filter((g) => g.status === "active").map((g) => [String(g.id), `${g.emoji} ${g.title}`] as [string, string])] },
        { k: "_tasks", label: t("Tasks (one per line, add * for double damage)"), type: "textarea", show: (d) => !d.__existing },
        { k: "ap", label: t("AP reward"), type: "number" },
        { k: "xp", label: t("XP reward"), type: "number" },
      ],
      toBody: (d) => {
        const { _tasks, ...rest } = d;
        return { ...rest, goal_id: d.goal_id ? Number(d.goal_id) : null };
      },
    },
    events: {
      title: t("event"),
      pk: "id",
      defaults: { title: "", emoji: "📅", kind: "event", date: s.today },
      fields: [
        { k: "title", label: t("What"), type: "text" },
        { k: "emoji", label: t("Icon"), type: "emoji" },
        { k: "kind", label: t("Type"), type: "select", options: [["event", t("📅 Event")], ["trip", t("✈️ Trip / adventure")], ["milestone", t("🏁 Life milestone")], ["memory", t("📸 Memory")]] },
        { k: "date", label: t("Date"), type: "date" },
        { k: "end_date", label: t("Until (optional)"), type: "date" },
        { k: "images", label: t("Photos"), type: "images", max: 12 },
        { k: "notes", label: t("Notes / story"), type: "textarea", help: t('Supports **bold**, *italic*, "- " lists and links') },
        { k: "link", label: t("Link (booking, map, album…)"), type: "url" },
      ],
    },
  };
}

export function Editor({ entity, row, onClose }: { entity: string; row?: Record<string, any> | null; onClose: () => void }) {
  const { state, act } = useGame();
  const spec = useMemo(() => specs(state)[entity], [state, entity]);
  const existing = !!row && row[spec.pk] !== undefined;
  const [d, setD] = useState<Record<string, any>>(() => {
    const base = { ...spec.defaults, ...(row ? (spec.fromRow ? spec.fromRow(row) : row) : {}) };
    // new to-dos start as 📅 Schedule (important, not urgent)
    if (entity === "quests" && !existing && base.type === "todo" && base.priority === undefined) Object.assign(base, { priority: "schedule", hp_penalty: PRIORITIES.schedule.hp });
    return { ...base, __existing: existing };
  });
  const [saving, setSaving] = useState(false);
  const set = (k: string, v: any) =>
    setD((prev) => {
      const next = { ...prev, [k]: v };
      if (entity === "quests" && k === "difficulty" && DIFFICULTY[v])
        Object.assign(next, { ap: DIFFICULTY[v].ap, xp: DIFFICULTY[v].xp, hp_penalty: next.type === "todo" ? (priorityOf(next.priority)?.hp ?? 0) : DIFFICULTY[v].hp });
      // a to-do's priority sets its deadline damage; "Do now" is due today unless you pick a date
      if (entity === "quests" && k === "priority") {
        next.hp_penalty = priorityOf(v)?.hp ?? 0;
        if (v === "do" && !next.due_date) next.due_date = state.today;
      }
      if (entity === "quests" && k === "type" && v === "todo" && next.priority === undefined) Object.assign(next, { priority: "schedule", hp_penalty: PRIORITIES.schedule.hp });
      return next;
    });

  const visible = spec.fields.filter((f) => !f.show || f.show(d));

  const save = async () => {
    setSaving(true);
    try {
      const draft: Record<string, any> = {};
      for (const f of spec.fields) if (f.k in d) draft[f.k] = d[f.k];
      // drop hidden fields (unless another visible field edits the same column, e.g. repeat_rule)
      for (const f of spec.fields) if (f.show && !f.show(d) && !f.k.startsWith("_") && !visible.some((v) => v.k === f.k)) delete draft[f.k];
      let body = spec.toBody ? spec.toBody(draft) : draft;
      for (const k of Object.keys(body)) if (k.startsWith("_")) delete body[k];
      if (existing) await act(`data/${entity}/${row![spec.pk]}`, body, "PUT");
      else {
        const res = await act(`data/${entity}`, body, "POST");
        if (entity === "sprints" && d._tasks && res?.id) {
          const lines = String(d._tasks).split("\n").map((l) => l.trim()).filter(Boolean);
          for (const [i, l] of lines.entries())
            await act("data/sprint_tasks", { sprint_id: res.id, title: l.replace(/\*+$/, "").trim(), dmg: l.endsWith("*") ? 2 : 1, sort: i });
        }
      }
      onClose();
    } catch {
      /* error toast already shown */
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    const name = row?.title ?? row?.name;
    if (!confirm(name ? t("Delete “{name}”? This can't be undone (but save points can).", { name }) : t("Delete this? This can't be undone (but save points can)."))) return;
    try {
      await act(`data/${entity}/${row![spec.pk]}`, {}, "DELETE");
      onClose();
    } catch {}
  };

  return (
    <Modal
      title={t(existing ? "Edit {thing}" : "New {thing}", { thing: spec.title })}
      onClose={onClose}
      actions={
        <>
          {existing && (
            <button className="btn danger sm" onClick={remove} style={{ marginRight: "auto" }}>
              {t("Delete")}
            </button>
          )}
          <button className="btn" onClick={onClose}>
            {t("Cancel")}
          </button>
          <button className="btn good" onClick={save} disabled={saving}>
            {saving ? t("Saving…") : t("Save")}
          </button>
        </>
      }
    >
      {visible.map((f) => (
        <FieldInput key={f.k} f={f} value={d[f.k]} onChange={(v) => set(f.k, v)} />
      ))}
    </Modal>
  );
}

/** Fields made of several buttons or boxes. */
const GROUPS = new Set<F["type"]>(["multi", "emoji", "images", "days", "repeat"]);

function FieldInput({ f, value, onChange }: { f: F; value: any; onChange: (v: any) => void }) {
  const today = useGame().state.today;
  if (f.type === "bool")
    return (
      <label className="check">
        <input type="checkbox" checked={!!Number(value)} onChange={(e) => onChange(e.target.checked ? 1 : 0)} />
        {f.label}
      </label>
    );
  let input: ReactElement;
  switch (f.type) {
    case "textarea":
      input = <textarea className="input" value={value ?? ""} onChange={(e) => onChange(e.target.value)} style={{ fontFamily: "inherit", fontSize: 16 }} />;
      break;
    case "json":
      input = (
        <textarea
          className="input"
          value={typeof value === "string" ? value : value ? JSON.stringify(value) : ""}
          onChange={(e) => onChange(e.target.value)}
        />
      );
      break;
    case "number":
      input = (
        <input
          className="input"
          type="number"
          inputMode="decimal"
          step={f.step ?? "1"}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value === "" ? null : e.target.value)}
        />
      );
      break;
    case "select":
      input = (
        <select className="input" value={value ?? ""} onChange={(e) => onChange(e.target.value)}>
          {f.options!.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      );
      break;
    case "multi": {
      const arr: string[] = Array.isArray(value) ? value.map(String) : [];
      input = (
        <div className="row wrap">
          {f.options!.map(([v, l]) => (
            <label key={v} className="chip" style={{ cursor: "pointer", padding: "4px 8px", background: arr.includes(v) ? "var(--mint)" : undefined }}>
              <input type="checkbox" className="sr" checked={arr.includes(v)} onChange={() => onChange(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v])} />
              {l}
            </label>
          ))}
        </div>
      );
      break;
    }
    case "emoji":
      input = <EmojiInput value={value} onChange={onChange} />;
      break;
    case "images":
      input = <ImagesInput value={value ?? null} onChange={onChange} max={f.max} />;
      break;
    case "url":
      input = <input className="input" type="url" inputMode="url" placeholder="https://…" value={value ?? ""} onChange={(e) => onChange(e.target.value || null)} />;
      break;
    case "days":
      input = <DaysInput value={value} onChange={onChange} />;
      break;
    case "repeat":
      input = <RepeatInput value={value} onChange={onChange} today={today} noneLabel={f.none ?? t("Doesn't repeat")} />;
      break;
    case "date":
      input = <input className="input" type="date" value={value ?? ""} onChange={(e) => onChange(e.target.value || null)} />;
      break;
    default:
      input = (
        <>
          <input className="input" value={value ?? ""} onChange={(e) => onChange(e.target.value)} list={f.list ? `dl-${f.k}` : undefined} />
          {f.list && (
            <datalist id={`dl-${f.k}`}>
              {f.list.map((x) => (
                <option key={x} value={x} label={st(x) !== x ? st(x) : undefined} />
              ))}
            </datalist>
          )}
        </>
      );
  }
  return (
    <Field label={f.label} help={f.help} group={GROUPS.has(f.type)}>
      {input}
    </Field>
  );
}

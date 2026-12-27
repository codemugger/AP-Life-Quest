// The game API for ONE character. Runs inside that character's Durable Object, against its own
// private SQLite database (exposed as c.env.DB). Auth and ownership are checked by the Worker
// before a request ever reaches here.
import { Hono, type Context } from "hono";
import { FESTIVALS, festivalOn } from "../../shared/festive";
import { HOMES, isExtra, reached } from "../../shared/homes";
import { COSMETICS, EYES, isFestive, isUnlocked, levelInfo, SPECIES, type Slot } from "../../shared/levels";
import { isPetColor } from "../../shared/petgrid";
import { SKY_CHOICES } from "../../shared/sky";
import { bandsProblem, cleanBands, type EmaBand } from "../../shared/emaplan";
import { FONT_IDS, TITLE_FONTS, type TitleFont } from "../../shared/fonts";
import { isLang } from "../../shared/i18n";
import { DEFAULT_SETTINGS, EDITABLE_SETTINGS } from "../../shared/rules";
import { claimAchievement } from "../achievements";
import { createSnapshot, exportJson, factoryReset, importAll, maybeAutoSnapshot, restoreSnapshot, seasonReset, snapshotJson } from "../backup";
import { createRow, deleteRow, ENTITIES, RETIRE_QUEST, updateRow } from "../crud";
import { all, bad, first, HttpError, notFound, run, stmt } from "../db";
import { openChest, purchase, resolveObligation, useItem } from "../economy";
import {
  award,
  completeQuest,
  finalize,
  importMetric,
  loadCtx,
  processDays,
  setMetric,
  settingStmt,
  startFast,
  stopFast,
  uncompleteQuest,
  voidLedger,
  type Ctx,
} from "../game";
import {
  createLabel,
  createNote,
  createNotebook,
  deleteLabel,
  deleteNote,
  deleteNotebook,
  duplicateNote,
  emptyTrash,
  getNote,
  listNotes,
  reminderDone,
  searchNotes,
  syncJournal,
  trashNote,
  updateLabel,
  updateNote,
  updateNotebook,
  type NoteResult,
} from "../notes";
import { setGoalStatus, toggleMilestone, toggleTask } from "../progress";
import { dropPromise, makePromise } from "../promises";
import { addDevice, deliver, devices, removeDevice } from "../push";
import type { Vapid } from "../webpush";
import { isClockTime } from "../../shared/dates";
import { isPalette, THEME_CHOICES, type ThemeChoice } from "../../shared/themes";
import { buildState } from "../state";
import { album, garden, skills } from "../world";

export const VERSION = "3.0.1";

type GameEnv = { Bindings: { DB: D1Database; VAPID?: Vapid | null; CHAR_ID?: string | null } };
type C = Context<GameEnv>;

/** Allowed ranges for numeric settings. */
const RANGES: Record<string, [number, number]> = {
  height_m: [0.5, 2.5],
  day_start_hour: [0, 23],
  grace_hours: [0, 48],
  max_hp: [10, 1000],
  crit_chance: [0, 1],
  crit_mult: [1, 10],
  streak_threshold: [0, 1],
  streak_bonus_per_day: [0, 1],
  streak_bonus_cap: [0, 10],
  complete_heal: [0, 100],
  perfect_day_heal: [0, 100],
  perfect_day_chest_chance: [0, 1],
  faint_ap_pct: [0, 1],
  faint_min_ap: [0, 100000],
  revive_quests: [1, 50],
  revive_hp: [1, 1000],
  fainted_earn_mult: [0, 1],
  promise_max: [1, 5],
  promise_bonus: [0, 2],
  promise_hp: [0, 50],
  music_volume: [0, 100],
};

const SLOT_OF: Record<string, Slot> = { hat: "hat", face: "face", wear: "wear", scene: "scene" };

export const gameApp = new Hono<GameEnv>();

/** Run a mutation inside a game context, then finalize (level-ups, achievements, faint) and return effects. */
async function act(c: C, fn: (ctx: Ctx, body: Record<string, any>) => Promise<unknown>) {
  const body = c.req.method === "GET" ? {} : await c.req.json<Record<string, any>>().catch(() => ({}));
  const ctx = await loadCtx(c.env.DB);
  const data = await fn(ctx, body ?? {});
  await finalize(ctx);
  return c.json({ ok: true, fx: ctx.fx, data: data ?? null });
}

const id = (c: C) => {
  const n = Number(c.req.param("id"));
  if (!Number.isInteger(n) || n <= 0) throw bad("Bad id");
  return n;
};

gameApp.get("/api/state", async (c) => {
  const ctx = await loadCtx(c.env.DB);
  return c.json(await buildState(ctx, VERSION));
});

/** Closes finished days (penalties/streaks/billing). The UI calls this until remaining = 0. */
gameApp.post("/api/process", async (c) => {
  const ctx = await loadCtx(c.env.DB);
  const remaining = await processDays(ctx);
  await finalize(ctx);
  if (remaining === 0) c.executionCtx.waitUntil(maybeAutoSnapshot(ctx).catch((e) => console.error("weekly auto-save failed", e)));
  return c.json({ ok: true, fx: ctx.fx, remaining });
});

// quests
gameApp.post("/api/quests/:id/complete", (c) => act(c, (ctx, b) => completeQuest(ctx, id(c), { date: b.date, qty: b.qty })));
gameApp.post("/api/quests/:id/undo", (c) => act(c, (ctx, b) => uncompleteQuest(ctx, id(c), b.date)));
gameApp.post("/api/quests/clear-done", (c) =>
  act(c, async (ctx) => {
    await ctx.db.prepare("UPDATE quests SET active = 0 WHERE type = 'todo' AND active = 1 AND id IN (SELECT quest_id FROM quest_log)").run();
  }),
);
/** Deletes every archived quest for good (what they earned stays in the log and stats). */
gameApp.post("/api/quests/delete-archived", (c) =>
  act(c, async (ctx, b) => {
    if (b.confirm !== true) throw bad("Confirm first");
    const ids = (await all<{ id: number }>(ctx.db, "SELECT id FROM quests WHERE active = 0")).map((q) => q.id);
    await ctx.db.batch([...ids.flatMap((qid) => RETIRE_QUEST.map((sql) => stmt(ctx.db, sql, qid))), ctx.db.prepare("DELETE FROM quests WHERE active = 0")]);
    ctx.fx.push({ t: "toast", msg: `Deleted ${ids.length} archived quest(s)`, emoji: "🗑️" });
  }),
);

// trackers
gameApp.post("/api/metrics/:key/log", (c) =>
  act(c, (ctx, b) => setMetric(ctx, c.req.param("key"), { date: b.date, value: b.value, mode: b.mode, note: b.note })),
);
gameApp.post("/api/metrics/:key/import", (c) => act(c, (ctx, b) => importMetric(ctx, c.req.param("key"), b.rows, !!b.overwrite)));
/** Which trackers show in Camp's Quick log, in order (the rest are hidden there). */
gameApp.put("/api/quick-log", (c) =>
  act(c, async (ctx, b) => {
    if (!Array.isArray(b.keys) || b.keys.length > 30) throw bad("Bad list");
    const keys = [...new Set(b.keys.map(String))];
    await ctx.db.batch([
      ctx.db.prepare("UPDATE metrics SET quick_log = 0"),
      ...keys.map((k, i) => stmt(ctx.db, "UPDATE metrics SET quick_log = ? WHERE key = ?", i + 1, k)),
    ]);
  }),
);
gameApp.get("/api/history/:key", async (c) =>
  c.json(await all(c.env.DB, "SELECT date, value, note FROM metric_values WHERE metric_key = ? ORDER BY date", c.req.param("key"))),
);
gameApp.post("/api/fast/start", (c) => act(c, (ctx) => startFast(ctx)));
gameApp.post("/api/fast/stop", (c) => act(c, (ctx, b) => stopFast(ctx, !!b.cancel)));

// Big 3 promises (today's to-dos you commit to)
gameApp.post("/api/promises/:id", (c) => act(c, (ctx) => makePromise(ctx, id(c))));
gameApp.delete("/api/promises/:id", (c) => act(c, (ctx) => dropPromise(ctx, id(c))));

// phone reminders (Web Push)
gameApp.get("/api/push", async (c) => {
  const list = await devices(c.env.DB);
  return c.json({
    ready: !!c.env.VAPID,
    key: c.env.VAPID?.publicKey ?? null,
    devices: list.map((d) => ({ id: d.id, label: d.label, created_at: d.created_at, last_ok: d.last_ok, endpoint: d.endpoint })),
  });
});
gameApp.post("/api/push/devices", (c) =>
  act(c, async (ctx, b) => {
    if (!c.env.VAPID) throw bad("Phone reminders aren't set up on the server yet");
    await addDevice(ctx.db, b);
    ctx.fx.push({ t: "toast", msg: "Reminders are on for this device", emoji: "🔔" });
  }),
);
gameApp.delete("/api/push/devices/:id", (c) => act(c, (ctx) => removeDevice(ctx.db, id(c))));
gameApp.post("/api/push/test", (c) =>
  act(c, async (ctx) => {
    const v = c.env.VAPID;
    if (!v) throw bad("Phone reminders aren't set up on the server yet");
    // at most one test every 20 seconds
    const slot = String(Math.floor(ctx.now.getTime() / 20_000));
    const r = await stmt(ctx.db, "INSERT OR IGNORE INTO push_sent (kind, ref) VALUES ('test', ?)", slot).run();
    if (!r.meta.changes) throw new HttpError(429, "Give it a few seconds between tests");
    const out = await deliver(
      ctx,
      v,
      [{ kind: "test", ref: slot, title: "🔔 Test from AP Life Quest", body: `${ctx.s.pet_name} says hi! Reminders work on this device.`, url: "/#/settings", ttl: 600 }],
      c.env.CHAR_ID ?? null,
    );
    if (!out.devices) throw bad("No devices yet: turn reminders on first");
    ctx.fx.push({ t: "toast", msg: out.failed ? `Sent to ${out.ok}, failed on ${out.failed}` : `Sent to ${out.ok} device${out.ok === 1 ? "" : "s"}`, emoji: "🔔" });
    return out;
  }),
);

// shop & inventory
gameApp.post("/api/shop/buy", (c) =>
  act(c, (ctx, b) => purchase(ctx, { item_id: Number(b.item_id), qty: b.qty, voucher_id: b.voucher_id, note: b.note, use_now: !!b.use_now })),
);
gameApp.post("/api/items/:id/use", (c) => act(c, (ctx, b) => useItem(ctx, id(c), { qty: b.qty, note: b.note })));
gameApp.post("/api/obligations/:id/resolve", (c) =>
  act(c, (ctx, b) => {
    if (!["use", "buy", "waive"].includes(b.method)) throw bad("Unknown method");
    return resolveObligation(ctx, id(c), b.method, b.voucher_id);
  }),
);
gameApp.post("/api/chests/:id/open", (c) => act(c, (ctx) => openChest(ctx, id(c))));

// goals & sprints
gameApp.post("/api/goals/:id/status", (c) =>
  act(c, (ctx, b) => {
    if (!["done", "active", "dropped"].includes(b.status)) throw bad("Unknown status");
    return setGoalStatus(ctx, id(c), b.status);
  }),
);
gameApp.post("/api/milestones/:id/toggle", (c) => act(c, (ctx) => toggleMilestone(ctx, id(c))));
gameApp.post("/api/sprint_tasks/:id/toggle", (c) => act(c, (ctx) => toggleTask(ctx, id(c))));
gameApp.post("/api/achievements/:id/claim", (c) => act(c, (ctx) => claimAchievement(ctx, id(c))));

// Journey: the year garden, life skills and the postcard album
gameApp.get("/api/garden", async (c) => c.json(await garden(await loadCtx(c.env.DB), Number(c.req.query("year") || NaN))));
gameApp.get("/api/skills", async (c) => c.json(await skills(await loadCtx(c.env.DB))));
gameApp.get("/api/postcards", async (c) => c.json(await album(await loadCtx(c.env.DB))));

// ledger
gameApp.post("/api/ledger/:id/void", (c) => act(c, (ctx) => voidLedger(ctx, id(c))));
gameApp.post("/api/ledger/adjust", (c) =>
  act(c, async (ctx, b) => {
    const n = (v: unknown) => Math.max(-1e6, Math.min(1e6, Math.round(Number(v) || 0)));
    const ap = n(b.ap);
    const xp = n(b.xp);
    const hp = n(b.hp);
    if (!ap && !xp && !hp) throw bad("Nothing to adjust");
    const description = String(b.description ?? "").trim().slice(0, 200) || "Manual adjustment";
    await award(ctx, { kind: "adjust", ap, xp, hp, source: "manual", description });
  }),
);

// settings (profile, looks, rules)
gameApp.put("/api/settings", (c) =>
  act(c, async (ctx, b) => {
    const stmts: D1PreparedStatement[] = [];
    const level = levelInfo(ctx.before.xp).level;
    for (const [k, v] of Object.entries(b)) {
      if (!EDITABLE_SETTINGS.includes(k)) throw bad(`Unknown setting: ${k}`);
      if (k === "ema_bands") {
        const problem = bandsProblem(v);
        if (problem) throw bad(problem);
        stmts.push(settingStmt(ctx, k, cleanBands(v as EmaBand[])));
        continue;
      }
      if (k === "extras_off") {
        if (!Array.isArray(v) || !v.every(isExtra)) throw bad("Unknown Camp extra");
        stmts.push(settingStmt(ctx, k, [...new Set(v as string[])]));
        continue;
      }
      const def = (DEFAULT_SETTINGS as unknown as Record<string, unknown>)[k];
      let val: unknown = v;
      if (typeof def === "number") {
        val = Number(v);
        if (!Number.isFinite(val as number)) throw bad(`${k} must be a number`);
        const range = RANGES[k];
        if (range && ((val as number) < range[0] || (val as number) > range[1])) throw bad(`${k} must be between ${range[0]} and ${range[1]}`);
      } else if (typeof def === "boolean") val = !!v;
      else if (v !== null) val = String(v).trim().slice(0, 200);
      if (k === "player_name" || k === "pet_name") {
        if (!val) throw bad("Names can't be empty");
        val = String(val).slice(0, 40);
      }
      if (k === "pet_species" && !SPECIES.some((s) => s.id === val)) throw bad("Unknown species");
      if (k === "pet_eyes" && !EYES.some((s) => s.id === val)) throw bad("Unknown eye style");
      if (k === "pet_color" && !isPetColor(String(val))) throw bad("Colour must be a preset or #rrggbb");
      if ((k === "push_morning" || k === "push_evening") && val !== "" && !isClockTime(val)) throw bad("Reminder times look like 08:00");
      if (k === "look" && !THEME_CHOICES.includes(val as ThemeChoice)) throw bad("Unknown theme");
      if (k === "palette" && !isPalette(val)) throw bad("Colours must be a palette or #rrggbb");
      if (k === "font" && !FONT_IDS.includes(String(val))) throw bad("Unknown font");
      if (k === "title_font" && !TITLE_FONTS.includes(val as TitleFont)) throw bad("Titles must be pixel or text");
      if (k === "lang" && !isLang(val)) throw bad("Language must be en or zh");
      if (k === "theme" && !["auto", "day", "night", "schedule"].includes(String(val))) throw bad("Light or dark must be auto, day, night or schedule");
      if ((k === "dark_from" || k === "dark_until") && !isClockTime(val)) throw bad("Dark-mode times look like 20:00");
      if (SLOT_OF[k]) {
        if (k === "scene" && !val) val = "meadow";
        if (val) {
          const item = COSMETICS.find((x) => x.id === val);
          if (!item || item.slot !== SLOT_OF[k]) throw bad("Unknown item");
          if (!isUnlocked(String(val), ctx.s.hats, level, festivalOn(ctx.today)?.id))
            throw bad(
              isFestive(item)
                ? `${item.name} only comes out for ${FESTIVALS.find((f) => f.id === item.unlock)!.name}`
                : item.unlock === "chest"
                  ? `${item.name} drops from chests`
                  : `${item.name} unlocks at level ${item.unlock}`,
            );
        }
      }
      if (k === "home") {
        val ??= "";
        const h = HOMES.find((x) => x.id === val);
        if (val && !h) throw bad("Unknown home");
        if (h && !reached(h, ctx.s.hats, level)) throw bad(`${h.name} unlocks at level ${h.level}`);
      }
      if (k === "sky" && !(SKY_CHOICES as readonly string[]).includes(String(val))) throw bad("The sky follows the clock or the light and dark mode");
      if (k === "timezone") {
        try {
          new Intl.DateTimeFormat("en", { timeZone: String(val) });
        } catch {
          throw bad("Unknown timezone");
        }
      }
      stmts.push(settingStmt(ctx, k, val));
    }
    if (stmts.length) await ctx.db.batch(stmts);
  }),
);

// generic config CRUD: /api/data/<collection>[/<id>]
gameApp.post("/api/data/:entity", (c) => act(c, (ctx, b) => createRow(ctx, c.req.param("entity"), b).then((pk) => ({ id: pk }))));
gameApp.put("/api/data/:entity/:pk", (c) => act(c, (ctx, b) => updateRow(ctx, c.req.param("entity"), c.req.param("pk"), b)));
gameApp.delete("/api/data/:entity/:pk", (c) => act(c, (ctx) => deleteRow(ctx, c.req.param("entity"), c.req.param("pk"))));
gameApp.get("/api/data", (c) => c.json(Object.keys(ENTITIES)));

// ---------- notebook ----------
/** Note writes skip the game engine, unless a journal entry's word count has to reach it. */
async function noteAct(c: C, fn: (db: D1Database, b: Record<string, any>) => Promise<NoteResult>) {
  const b = c.req.method === "DELETE" ? {} : await c.req.json<Record<string, any>>().catch(() => ({}));
  const r = await fn(c.env.DB, b ?? {});
  const fx = await syncJournal(c.env.DB, r.dates ?? [], r.force ?? !!b?.sync);
  return c.json({ ok: true, fx, data: r.data ?? null });
}

gameApp.get("/api/notes", async (c) => c.json(await listNotes(c.env.DB)));
gameApp.get("/api/notes/search", async (c) => c.json(await searchNotes(c.env.DB, c.req.query("q") ?? "")));
gameApp.get("/api/notes/:id", async (c) => c.json(await getNote(c.env.DB, id(c))));
gameApp.post("/api/notes", (c) => noteAct(c, (db, b) => createNote(db, b)));
gameApp.post("/api/notes/empty-trash", (c) => noteAct(c, (db) => emptyTrash(db)));
gameApp.put("/api/notes/:id", (c) => noteAct(c, (db, b) => updateNote(db, id(c), b)));
gameApp.post("/api/notes/:id/trash", (c) => noteAct(c, (db) => trashNote(db, id(c), true)));
gameApp.post("/api/notes/:id/restore", (c) => noteAct(c, (db) => trashNote(db, id(c), false)));
gameApp.post("/api/notes/:id/duplicate", (c) => noteAct(c, (db) => duplicateNote(db, id(c))));
gameApp.post("/api/notes/:id/remind-done", (c) => noteAct(c, (db) => reminderDone(db, id(c))));
gameApp.delete("/api/notes/:id", (c) => noteAct(c, (db) => deleteNote(db, id(c))));
gameApp.post("/api/notebooks", (c) => noteAct(c, (db, b) => createNotebook(db, b)));
gameApp.put("/api/notebooks/:id", (c) => noteAct(c, (db, b) => updateNotebook(db, id(c), b)));
gameApp.delete("/api/notebooks/:id", (c) => noteAct(c, (db) => deleteNotebook(db, id(c))));
gameApp.post("/api/note-labels", (c) => noteAct(c, (db, b) => createLabel(db, b)));
gameApp.put("/api/note-labels/:id", (c) => noteAct(c, (db, b) => updateLabel(db, id(c), b)));
gameApp.delete("/api/note-labels/:id", (c) => noteAct(c, (db) => deleteLabel(db, id(c))));

// ---------- pictures & voice memos ----------
const MAX_PICTURE = 1_500_000;
const MAX_AUDIO = 1_900_000; // character databases hold values up to 2 MB
/** Media storage per character (owner / invited members). */
const pictureLimit = (c: C) => (c.req.header("x-aplq-owner") === "1" ? 500 : 50) * 1024 * 1024;
const ascii = (b: Uint8Array, from: number, to: number) => String.fromCharCode(...b.slice(from, to));
const MAGIC: Record<string, (b: Uint8Array) => boolean> = {
  "image/jpeg": (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  "image/png": (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  "image/gif": (b) => b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46,
  "image/webp": (b) => ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WEBP",
  "audio/mp4": (b) => ascii(b, 4, 8) === "ftyp",
  "audio/webm": (b) => b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3,
  "audio/ogg": (b) => ascii(b, 0, 4) === "OggS",
  "audio/mpeg": (b) => ascii(b, 0, 3) === "ID3" || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0),
  "audio/wav": (b) => ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WAVE",
};
const MIME_ALIAS: Record<string, string> = { "audio/x-m4a": "audio/mp4", "audio/m4a": "audio/mp4", "audio/mp3": "audio/mpeg", "audio/x-wav": "audio/wav", "audio/wave": "audio/wav" };
const IMAGE_COLUMNS = ["quests", "events", "goals", "shop_items", "vouchers", "achievements", "sprints"];
/** Every column that points at media (JSON arrays of media ids). */
const MEDIA_REFS: [string, string][] = [...IMAGE_COLUMNS.map((t): [string, string] => [t, "images"]), ["notes", "media_ids"]];

gameApp.post("/api/media", async (c) => {
  const raw = (c.req.header("content-type") ?? "").split(";")[0].trim().toLowerCase();
  const mime = MIME_ALIAS[raw] ?? raw;
  const check = MAGIC[mime];
  if (!check) throw bad("Pictures must be JPEG, PNG, WebP or GIF; voice memos M4A, MP3, WebM, OGG or WAV");
  const audio = mime.startsWith("audio/");
  const buf = await c.req.arrayBuffer();
  if (buf.byteLength < 24) throw bad("That file is empty");
  if (buf.byteLength > (audio ? MAX_AUDIO : MAX_PICTURE)) throw bad(audio ? "Voice memo too long (max about 5 minutes)" : "Picture too big (max 1.5 MB after compression)");
  if (!check(new Uint8Array(buf, 0, 12))) throw bad(audio ? "That file isn't really audio" : "That file isn't really a picture");
  const used = (await first<{ s: number }>(c.env.DB, "SELECT COALESCE(SUM(size), 0) AS s FROM media"))?.s ?? 0;
  if (used + buf.byteLength > pictureLimit(c)) throw bad(`Picture & voice memo storage is full (${pictureLimit(c) / 1024 / 1024} MB). Remove unused ones in Settings.`);
  const dim = (h: string) => Math.max(0, Math.min(10000, Math.round(Number(c.req.header(h)) || 0))) || null;
  const row = await stmt(c.env.DB, "INSERT INTO media (mime, width, height, size, data) VALUES (?,?,?,?,?) RETURNING id", mime, dim("x-width"), dim("x-height"), buf.byteLength, buf).first<{ id: number }>();
  return c.json({ ok: true, id: row!.id });
});

gameApp.get("/api/media/:id", async (c) => {
  // Pictures never change, so an ETag lets the browser re-check access cheaply (304) on every view,
  // instead of keeping them readable from cache after logging out.
  // (The upload time is part of it: a deleted picture's id can be given to a new one.)
  const known = await first<{ size: number; created_at: string }>(c.env.DB, "SELECT size, created_at FROM media WHERE id = ?", id(c));
  if (!known) throw notFound("Picture not found");
  const etag = `"m${id(c)}-${known.size}-${known.created_at.replace(/\D/g, "")}"`;
  if (c.req.header("if-none-match") === etag) return new Response(null, { status: 304, headers: { ETag: etag, "Cache-Control": "private, no-cache" } });
  const row = await first<{ mime: string; data: ArrayBuffer }>(c.env.DB, "SELECT mime, data FROM media WHERE id = ?", id(c));
  if (!row || !MAGIC[row.mime]) throw notFound("Picture not found");
  const headers: Record<string, string> = {
    "Content-Type": row.mime,
    ETag: etag,
    "Cache-Control": "private, no-cache",
    "Content-Security-Policy": "default-src 'none'",
    "Content-Disposition": "inline",
    "X-Content-Type-Options": "nosniff",
    "Accept-Ranges": "bytes",
  };
  // Audio players (Safari especially) ask for byte ranges.
  const size = row.data.byteLength;
  const range = /^bytes=(\d*)-(\d*)$/.exec(c.req.header("range")?.trim() ?? "");
  if (range && (range[1] || range[2])) {
    const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start >= size || start > end) return new Response(null, { status: 416, headers: { ...headers, "Content-Range": `bytes */${size}` } });
    return new Response(row.data.slice(start, end + 1), { status: 206, headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${size}` } });
  }
  return new Response(row.data, { headers });
});

// "Nothing points at this file" — one NOT EXISTS per column (character databases cap compound SELECTs).
const unusedSql = MEDIA_REFS.map(
  ([t, col]) => `NOT EXISTS (SELECT 1 FROM ${t} x, json_each(x.${col}) j WHERE x.${col} IS NOT NULL AND json_valid(x.${col}) AND CAST(j.value AS INTEGER) = media.id)`,
).join(" AND ");

gameApp.get("/api/media", async (c) => {
  const [tot, refd] = await c.env.DB.batch([
    c.env.DB.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(size), 0) AS bytes FROM media"),
    c.env.DB.prepare(`SELECT COUNT(*) AS n FROM media WHERE ${unusedSql}`),
  ]);
  const t = tot.results[0] as { n: number; bytes: number };
  return c.json({ count: t.n, bytes: t.bytes, unused: (refd.results[0] as { n: number }).n, limit: pictureLimit(c) });
});

/** Deletes pictures nothing points at (older save points may then show a placeholder). */
gameApp.post("/api/media/cleanup", async (c) => {
  const r = await run(c.env.DB, `DELETE FROM media WHERE ${unusedSql} AND created_at < datetime('now', '-1 hour')`);
  return c.json({ ok: true, removed: r.meta.changes, fx: [{ t: "toast", msg: `Removed ${r.meta.changes} unused picture(s) / voice memo(s)`, emoji: "🧹" }] });
});

// ---------- save points, export/import, resets ----------
gameApp.get("/api/snapshots", async (c) => c.json(await all(c.env.DB, "SELECT id, label, kind, created_at, size FROM snapshots ORDER BY id DESC")));
gameApp.post("/api/snapshots", async (c) => {
  const b = await c.req.json<{ label?: string }>().catch(() => ({}) as { label?: string });
  const snapId = await createSnapshot(c.env.DB, String(b.label || "Manual save").slice(0, 120));
  return c.json({ ok: true, id: snapId });
});
gameApp.post("/api/snapshots/:id/restore", async (c) => {
  const b = await c.req.json<{ notes?: boolean }>().catch(() => ({}) as { notes?: boolean });
  await restoreSnapshot(c.env.DB, id(c), { notes: !!b.notes });
  return c.json({ ok: true, fx: [{ t: "toast", msg: "Save point loaded", emoji: "💾" }] });
});
gameApp.get("/api/snapshots/:id/download", async (c) => {
  const json = await snapshotJson(c.env.DB, id(c));
  c.header("Content-Disposition", `attachment; filename="ap-life-quest-savepoint-${id(c)}.json"`);
  c.header("Content-Type", "application/json; charset=utf-8");
  return c.body(json);
});
gameApp.delete("/api/snapshots/:id", async (c) => {
  await c.env.DB.batch([
    c.env.DB.prepare("DELETE FROM snapshots WHERE id = ?").bind(id(c)),
    c.env.DB.prepare("DELETE FROM snapshot_chunks WHERE snapshot_id = ?").bind(id(c)),
  ]);
  return c.json({ ok: true });
});
gameApp.get("/api/export", async (c) => {
  const [json, ctx] = [await exportJson(c.env.DB), await loadCtx(c.env.DB)];
  c.header("Content-Disposition", `attachment; filename="ap-life-quest-backup-${ctx.today}.json"`);
  c.header("Content-Type", "application/json; charset=utf-8");
  return c.body(json);
});
gameApp.post("/api/import", async (c) => {
  const data = await c.req.json().catch(() => null);
  if (!data) throw bad("Could not read that file");
  await createSnapshot(c.env.DB, "Before importing a backup", "pre-restore");
  await importAll(c.env.DB, data, { keepTemplate: true });
  return c.json({ ok: true, fx: [{ t: "toast", msg: "Backup imported", emoji: "📦" }] });
});
gameApp.post("/api/reset/season", (c) =>
  act(c, async (ctx, b) => {
    if (b.confirm !== "NEW GAME") throw bad('Type "NEW GAME" to confirm');
    await seasonReset(ctx, String(b.name ?? ""));
  }),
);
gameApp.post("/api/reset/factory", async (c) => {
  const b = await c.req.json<{ confirm?: string; notes?: boolean }>().catch(() => ({}) as { confirm?: string; notes?: boolean });
  if (b.confirm !== "RESET EVERYTHING") throw bad('Type "RESET EVERYTHING" to confirm');
  const ctx = await loadCtx(c.env.DB);
  const s = ctx.s;
  const keep = {
    player_name: s.player_name,
    pet_name: s.pet_name,
    height_m: s.height_m,
    timezone: s.timezone,
    birthday: s.birthday,
    template: s.template,
    pet_color: s.pet_color,
    pet_species: s.pet_species,
    pet_eyes: s.pet_eyes,
    // how the app talks and sounds is about you, not the game
    lang: s.lang,
    sound: s.sound,
    music: s.music,
    music_volume: s.music_volume,
  };
  await factoryReset(c.env.DB, keep, { notes: !!b.notes });
  return c.json({ ok: true, fx: [{ t: "toast", msg: `Factory reset complete${b.notes ? "" : " (your notebook was kept)"}. A save point was made first.`, emoji: "💥" }] });
});

gameApp.all("/api/*", () => {
  throw new HttpError(404, "No such endpoint");
});

gameApp.onError((err, c) => {
  if (err instanceof HttpError) return c.json({ error: err.message }, err.status as 400);
  console.error(err);
  return c.json({ error: "Something went wrong on the server" }, 500);
});

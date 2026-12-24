// Writes starter content into an empty character database (new character / factory reset).
import { gameDate } from "../shared/dates";
import { first, insertStmt, stmt } from "./db";
import { SEED_NOTEBOOKS, seedSettings, templateContent, TEMPLATES, type TemplateContent } from "./seed";

/** True when this character may use owner-only templates (a trusted flag set only by the Worker at creation). */
export async function ownerTemplatesAllowed(db: D1Database) {
  const row = await first<{ value: string }>(db, "SELECT value FROM _meta WHERE key = 'owner_templates'").catch(() => null);
  return row?.value === "1";
}

/** Quick log picks for a setup that has none yet (new character, or a backup from before v2.5). */
export const QUICK_LOG_DEFAULTS = `UPDATE metrics SET quick_log = CASE key WHEN 'weight' THEN 1 WHEN 'calories' THEN 2 WHEN 'csd' THEN 3
    WHEN 'fasting' THEN 4 WHEN 'water' THEN 5 WHEN 'focus' THEN 6 END
  WHERE (key IN ('weight', 'calories') OR (key IN ('csd', 'fasting', 'water', 'focus') AND active = 1))
    AND NOT EXISTS (SELECT 1 FROM metrics m WHERE m.quick_log > 0)`;

/**
 * Grace hours used to count from the day start (12 = 4 pm with a 4 am day start); now the number
 * is the clock hour (16 = 4 pm). Settings from before that (old saves, backups) move over once.
 */
export const GRACE_TO_CLOCK = [
  `UPDATE settings SET value = printf('%g', CAST(value AS REAL) + COALESCE((SELECT CAST(value AS REAL) FROM settings WHERE key = 'day_start_hour'), 4))
   WHERE key = 'grace_hours' AND NOT EXISTS (SELECT 1 FROM settings WHERE key = 'grace_clock')`,
  // (only in a set-up character: an empty settings table means "not created yet")
  "INSERT OR IGNORE INTO settings (key, value) SELECT 'grace_clock', 'true' WHERE EXISTS (SELECT 1 FROM settings)",
];

/**
 * `keep` = profile + looks to carry over (and `template`, which picks the content).
 * `content` overrides the template (used when copying setup from another character).
 */
export async function seedAll(db: D1Database, keep: Record<string, unknown> = {}, content?: TemplateContent, allowOwnerOnly = false) {
  let template = String(keep.template ?? "starter");
  if (!TEMPLATES[template] || (TEMPLATES[template].ownerOnly && !allowOwnerOnly && !content)) template = "starter";
  const tpl = content ?? templateContent(template);
  const settings: Record<string, unknown> = { ...seedSettings(), ...(tpl.settings ?? {}), ...keep, template, current_season: 1 };
  // Day one is the player's own game day. (The UTC date can be a day behind, and then the new
  // character would be scored for a day before it existed.)
  const today = gameDate(new Date(), String(settings.timezone), Number(settings.day_start_hour) || 0);
  const batch: D1PreparedStatement[] = [
    // Fails (and rolls back the whole batch) if this database was already seeded.
    stmt(db, "INSERT INTO settings (key, value) VALUES ('seeded_at', ?)", JSON.stringify(new Date().toISOString())),
    ...Object.entries(settings).map(([k, v]) => stmt(db, "INSERT INTO settings (key, value) VALUES (?, ?)", k, JSON.stringify(v))),
    stmt(db, "INSERT INTO seasons (id, name, started_at) VALUES (1, 'Season 1', ?)", today),
    stmt(db, "INSERT INTO player (id, hp) VALUES (1, ?)", (settings.max_hp as number) ?? 100),
    ...tpl.metrics.map((r) => insertStmt(db, "metrics", r)),
    db.prepare(QUICK_LOG_DEFAULTS),
    ...tpl.quests.map((r) => insertStmt(db, "quests", { ...r, created_at: today })),
    ...tpl.shop.map((r) => insertStmt(db, "shop_items", r)),
    ...tpl.vouchers.map((r) => insertStmt(db, "vouchers", r)),
    ...tpl.achievements.map((r) => insertStmt(db, "achievements", r)),
    ...tpl.goals.map((r) => insertStmt(db, "goals", r)),
    ...(tpl.milestones ?? []).map((r) => insertStmt(db, "milestones", r)),
    // starter binders, unless the notebook survived a factory reset
    stmt(
      db,
      `INSERT INTO notebooks (name, emoji, color, kind, sort)
       SELECT json_extract(j.value, '$.name'), json_extract(j.value, '$.emoji'), json_extract(j.value, '$.color'),
              json_extract(j.value, '$.kind'), json_extract(j.value, '$.sort') FROM json_each(?) j
       WHERE NOT EXISTS (SELECT 1 FROM notebooks)`,
      JSON.stringify(SEED_NOTEBOOKS),
    ),
  ];
  await db.batch(batch);
}

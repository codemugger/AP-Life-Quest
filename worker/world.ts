// The year garden, life skills, postcards and festival keepsakes (rules in shared/).
import { addDays, daysBetween, isDate, weekStart } from "../shared/dates";
import { festiveWeek, KEEP_QUESTS } from "../shared/festive";
import { earnsPostcard, goodDays, gradeDay, POSTCARD_DAYS, type Grade } from "../shared/garden";
import { festiveItems, levelInfo, petStage } from "../shared/levels";
import { nextPostcard } from "../shared/postcards";
import { questDue } from "../shared/schedule";
import { AREAS, areaOf, skillInfo } from "../shared/skills";
import type { Festive, Garden, Postcard, PostcardAlbum, PostcardPet, Skill } from "../shared/types";
import { all, first, rand, rows, stmt } from "./db";
import { settingStmt, type Ctx } from "./game";

/** Completions that count: not bad habits (a deleted quest is judged by what it paid). */
const GOOD = `FROM quest_log l LEFT JOIN quests q ON q.id = l.quest_id LEFT JOIN ledger g ON g.id = l.ledger_id
  WHERE COALESCE(q.polarity, CASE WHEN g.kind = 'penalty' THEN -1 ELSE 1 END) > 0`;

/** How many quests were finished on a day (for the garden and the welcome-back count). */
export const finishedOn = (db: D1Database, date: string) => stmt(db, `SELECT COUNT(*) AS c ${GOOD} AND l.date = ?`, date);
/** …and between two dates. */
export const finishedBetween = (db: D1Database, from: string, to: string) => stmt(db, `SELECT COUNT(*) AS c ${GOOD} AND l.date BETWEEN ? AND ?`, from, to);

// ---------------------------------------------------------------------------
// Garden
// ---------------------------------------------------------------------------

/**
 * How each day went, from `from` to `to`. Closed days use the grade saved when they closed. Days from
 * before v3 are worked out from the history: "Perfect day" entries say every daily was done, otherwise
 * the dailies you have now stand in for the ones you had. Open days (today, and yesterday in the grace
 * hours) are graded as they stand.
 */
export async function gradesBetween(ctx: Ctx, from: string, to: string): Promise<Map<string, { grade: Grade; n: number }>> {
  const db = ctx.db;
  const [savedR, restR, countR, doneR, perfectR, promR, dailyR] = await db.batch([
    stmt(db, "SELECT date, grade FROM garden WHERE date BETWEEN ? AND ?", from, to),
    stmt(db, "SELECT date FROM rest_days WHERE date BETWEEN ? AND ?", from, to),
    stmt(db, `SELECT l.date, COUNT(*) AS n ${GOOD} AND l.date BETWEEN ? AND ? GROUP BY l.date`, from, to),
    stmt(db, "SELECT DISTINCT l.date, l.quest_id FROM quest_log l JOIN quests q ON q.id = l.quest_id WHERE q.type = 'daily' AND l.date BETWEEN ? AND ?", from, to),
    stmt(db, "SELECT DISTINCT date FROM ledger WHERE source = 'perfect' AND voided = 0 AND date BETWEEN ? AND ?", from, to),
    stmt(
      db,
      `SELECT p.date, COUNT(*) AS promised,
         SUM(EXISTS (SELECT 1 FROM quest_log l WHERE l.quest_id = p.quest_id AND l.date <= date(p.date, '+1 day'))) AS kept
       FROM promises p WHERE p.date BETWEEN ? AND ? GROUP BY p.date`,
      from,
      to,
    ),
    db.prepare("SELECT id, days, repeat_rule, created_at FROM quests WHERE type = 'daily' AND active = 1"),
  ]);
  const saved = new Map(rows<{ date: string; grade: number }>(savedR).map((r) => [r.date, r.grade as Grade]));
  const rest = new Set(rows<{ date: string }>(restR).map((r) => r.date));
  const count = new Map(rows<{ date: string; n: number }>(countR).map((r) => [r.date, r.n]));
  const perfect = new Set(rows<{ date: string }>(perfectR).map((r) => r.date));
  const proms = new Map(rows<{ date: string; promised: number; kept: number }>(promR).map((r) => [r.date, r]));
  const dailies = rows<{ id: number; days: string; repeat_rule: string | null; created_at: string }>(dailyR);
  const done = new Map<string, Set<number>>();
  for (const r of rows<{ date: string; quest_id: number }>(doneR)) (done.get(r.date) ?? done.set(r.date, new Set()).get(r.date)!).add(r.quest_id);

  const out = new Map<string, { grade: Grade; n: number }>();
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const n = count.get(d) ?? 0;
    const old = saved.get(d);
    if (old !== undefined) {
      out.set(d, { grade: old, n });
      continue;
    }
    const due = dailies.filter((q) => q.created_at.slice(0, 10) <= d && questDue(q, d));
    const did = due.filter((q) => done.get(d)?.has(q.id)).length;
    const p = proms.get(d);
    const facts = { rest: rest.has(d), any: n, due: due.length, done: did, promised: p?.promised ?? 0, kept: p?.kept ?? 0 };
    if (d <= ctx.closed) {
      if (perfect.has(d)) facts.done = facts.due = Math.max(1, facts.due);
      // (no "Perfect day" entry: today's list of dailies says every one was done, but that day's didn't)
      else if (facts.due > 0 && facts.done >= facts.due) facts.done = facts.due - 0.5;
    }
    out.set(d, { grade: gradeDay(facts), n });
  }
  return out;
}

/** The first day of the garden: when the character began, or its earliest finished quest. */
async function firstDay(ctx: Ctx) {
  const r = await first<{ d: string | null }>(ctx.db, "SELECT MIN(d) AS d FROM (SELECT MIN(started_at) AS d FROM seasons UNION ALL SELECT MIN(date) FROM quest_log)");
  const d = r?.d?.slice(0, 10);
  return isDate(d) && d <= ctx.today ? d : ctx.today;
}

export async function garden(ctx: Ctx, year: number): Promise<Garden> {
  const start = await firstDay(ctx);
  const lo = Number(start.slice(0, 4));
  const hi = Number(ctx.today.slice(0, 4));
  const y = Math.max(lo, Math.min(hi, Number.isInteger(year) ? year : hi));
  const from = start > `${y}-01-01` ? start : `${y}-01-01`;
  const to = ctx.today < `${y}-12-31` ? ctx.today : `${y}-12-31`;
  const g = await gradesBetween(ctx, from, to);
  return { year: y, first_year: lo, last_year: hi, days: [...g].map(([date, v]) => [date, v.grade, v.n]) };
}

// ---------------------------------------------------------------------------
// Life skills: XP that quests have paid, by life area, over every season
// ---------------------------------------------------------------------------

const SKILL_FROM = `FROM quest_log l JOIN ledger g ON g.id = l.ledger_id AND g.voided = 0 AND g.xp > 0 LEFT JOIN quests q ON q.id = l.quest_id`;
// a quest you still have counts under the area it has now; a deleted one under the area it had
const SKILL_AREA = "COALESCE(q.area, l.area, 'life')";

export async function skills(ctx: Ctx): Promise<Skill[]> {
  const list = await all<{ area: string; xp: number; n: number; week: number }>(
    ctx.db,
    `SELECT ${SKILL_AREA} AS area, SUM(g.xp) AS xp, COUNT(*) AS n, COALESCE(SUM(CASE WHEN l.date >= ? THEN g.xp END), 0) AS week
     ${SKILL_FROM} GROUP BY 1`,
    weekStart(ctx.today),
  );
  const by = new Map(AREAS.map((a) => [a.id, { xp: 0, quests: 0, week: 0 }]));
  for (const r of list) {
    const s = by.get(areaOf(r.area).id)!;
    s.xp += r.xp;
    s.quests += r.n;
    s.week += r.week;
  }
  return [...by].map(([area, s]) => ({ area, ...s, ...skillInfo(s.xp) }));
}

/** Announces a life skill going up a level, after a quest paid `gained` XP. */
export async function noteSkill(ctx: Ctx, area: string, gained: number) {
  const id = areaOf(area).id;
  if (gained <= 0) return;
  const same = AREAS.filter((a) => a.id !== "life").map((a) => a.id);
  // (areas the app doesn't know count as Life, so Life is "everything that isn't one of the others")
  const xp = (
    id === "life"
      ? await first<{ xp: number }>(ctx.db, `SELECT COALESCE(SUM(g.xp), 0) AS xp ${SKILL_FROM} WHERE ${SKILL_AREA} NOT IN (${same.map(() => "?").join(",")})`, ...same)
      : await first<{ xp: number }>(ctx.db, `SELECT COALESCE(SUM(g.xp), 0) AS xp ${SKILL_FROM} WHERE ${SKILL_AREA} = ?`, id)
  )!.xp;
  const level = skillInfo(xp).level;
  if (level > skillInfo(xp - gained).level) ctx.fx.push({ t: "skill", area: id, level });
}

// ---------------------------------------------------------------------------
// Postcards
// ---------------------------------------------------------------------------

async function cardsOf(db: D1Database): Promise<Postcard[]> {
  const list = await all<{ week: string; place: string; light: string; pet: string }>(db, "SELECT week, place, light, pet FROM postcards ORDER BY week DESC");
  return list.map((c) => {
    let pet: PostcardPet | null = null;
    try {
      const p = JSON.parse(c.pet) as PostcardPet;
      if (p && typeof p.stage === "number") pet = p;
    } catch {
      /* an odd row (an edited backup): the card shows the pet as it is now */
    }
    return { ...c, pet };
  });
}

/** Closing a Sunday: if the week went well, the statement that adds its postcard. */
export async function postcardStmt(ctx: Ctx, sunday: string, sundayGrade: Grade): Promise<D1PreparedStatement | null> {
  const week = weekStart(sunday);
  const start = await firstDay(ctx);
  const before = await gradesBetween(ctx, week, addDays(sunday, -1));
  const grades = [...before].map(([d, g]) => (d < start ? null : g.grade));
  if (!earnsPostcard([...grades, sundayGrade])) return null;
  const have = await cardsOf(ctx.db);
  if (have.some((c) => c.week === week)) return null;
  const { place, light } = nextPostcard(have, rand());
  const s = ctx.s;
  const pet: PostcardPet = {
    stage: petStage(levelInfo(ctx.before.xp).level), species: s.pet_species, color: s.pet_color, eyes: s.pet_eyes, hat: s.hat, face: s.face, wear: s.wear,
  };
  ctx.fx.push({ t: "postcard", card: { week, place, light, pet } });
  return stmt(ctx.db, "INSERT OR IGNORE INTO postcards (week, place, light, pet) VALUES (?,?,?,?)", week, place, light, JSON.stringify(pet));
}

export async function album(ctx: Ctx): Promise<PostcardAlbum> {
  const week = weekStart(ctx.today);
  const start = await firstDay(ctx);
  const g = await gradesBetween(ctx, week, ctx.today);
  const grades = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(week, i);
    return d < start || daysBetween(d, ctx.today) < 0 ? null : g.get(d)!.grade;
  });
  return { cards: await cardsOf(ctx.db), week, grades, good: goodDays(grades), need: POSTCARD_DAYS, earned: earnsPostcard(grades) };
}

// ---------------------------------------------------------------------------
// Festivals
// ---------------------------------------------------------------------------

/** The festival that's on, and how close this week is to keeping its items. */
export function festiveNow(ctx: Ctx, done: number): Festive | null {
  const w = festiveWeek(ctx.today);
  if (!w) return null;
  return { id: w.id, to: w.to, done, need: KEEP_QUESTS, kept: festiveItems(w.id).every((c) => ctx.s.hats.includes(c.id)) };
}

/** After a quest: enough of them this festival week, and its hat and outfit are yours for good. */
export async function keepFestive(ctx: Ctx, date: string) {
  const w = festiveWeek(date);
  if (!w) return;
  const fresh = festiveItems(w.id).filter((c) => !ctx.s.hats.includes(c.id));
  if (!fresh.length) return;
  const n = (await finishedBetween(ctx.db, w.from, w.to).first<{ c: number }>())!.c;
  if (n < KEEP_QUESTS) return;
  ctx.s.hats.push(...fresh.map((c) => c.id));
  await settingStmt(ctx, "hats", ctx.s.hats).run();
  ctx.fx.push({ t: "kept", festival: w.id, items: fresh.map((c) => c.id) });
}

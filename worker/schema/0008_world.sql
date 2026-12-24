-- Character schema v8 (v3.0): the year garden, postcards, life skills and the welcome-back bonus.

-- How each closed day went (see gradeDay in shared/garden.ts). Days closed before v3 aren't here:
-- they're worked out from the history when the garden is drawn.
CREATE TABLE garden (
  date  TEXT PRIMARY KEY,
  grade INTEGER NOT NULL
);

-- One postcard per good week.
CREATE TABLE postcards (
  week       TEXT PRIMARY KEY,           -- the Monday of that week
  place      TEXT NOT NULL,              -- an id from shared/postcards.ts
  light      TEXT NOT NULL DEFAULT 'day', -- day | sunset | night
  pet        TEXT NOT NULL DEFAULT '{}', -- how the pet looked that day (JSON: stage, species, colour, clothes)
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Welcome-back bonus: days in a row with nothing done, and quests left that pay extra XP.
ALTER TABLE player ADD COLUMN idle_days INTEGER NOT NULL DEFAULT 0;
ALTER TABLE player ADD COLUMN welcome_left INTEGER NOT NULL DEFAULT 0;

-- A completion remembers its life area (so a deleted quest still counts for its skill), and whether
-- it used up one of the welcome-back quests (so undoing it gives that back).
ALTER TABLE quest_log ADD COLUMN area TEXT;
ALTER TABLE quest_log ADD COLUMN welcome INTEGER NOT NULL DEFAULT 0;
UPDATE quest_log SET area = (SELECT area FROM quests WHERE quests.id = quest_log.quest_id);

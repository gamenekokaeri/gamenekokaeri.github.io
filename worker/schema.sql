-- nekokaeri play stats (Cloudflare D1 / SQLite). Safe to run again: it only creates what is missing.

-- One row per event sent by the game:
--   open  = the title screen finished loading
--   start = a game started (the start button, or "again" on the result screen)
--   win   = got home          lose = ran out of time
--   quit  = left a game from the quit button
-- player is a random ID kept in the player's browser, used only to count players.
-- No IP addresses or other personal data are stored; country is the two-letter code Cloudflare gives.
CREATE TABLE IF NOT EXISTS events (
  id       INTEGER PRIMARY KEY,
  at       INTEGER NOT NULL,          -- ms since 1970
  day      TEXT NOT NULL,             -- e.g. 2026-12-18; days change at midnight in Hong Kong and Taiwan (UTC+8)
  ev       TEXT NOT NULL,
  player   TEXT NOT NULL,
  lang     TEXT,                      -- zh | tw | en | ja
  level    TEXT,                      -- easy | normal | hard
  who      TEXT,                      -- the person picked on the title screen
  coat     TEXT,                      -- the cat's coat
  secs     INTEGER,                   -- play time (win, lose, quit)
  hits     INTEGER,
  fish     INTEGER,
  touch    INTEGER,                   -- 1 = touch screen
  wide     INTEGER,                   -- 1 = landscape
  country  TEXT
);
CREATE INDEX IF NOT EXISTS events_day ON events (day, ev);

-- Leaderboard: one per level (easy, normal, hard), this week and all time. Each player keeps their best time.
-- (The tables runs and daily from the first version, a daily challenge, are no longer used.)
CREATE TABLE IF NOT EXISTS games (
  token      TEXT PRIMARY KEY,
  player     TEXT NOT NULL,
  level      TEXT NOT NULL,
  started_at INTEGER NOT NULL,          -- ms since 1970
  used       INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS games_started ON games (started_at);

-- name and tag are shown on the board; tag is the 4-character code made from player with the secret TAG_SALT.
-- player is the random ID kept in the player's browser; it is never sent back out.
CREATE TABLE IF NOT EXISTS best (
  level      TEXT NOT NULL,
  player     TEXT NOT NULL,
  name       TEXT NOT NULL,
  tag        TEXT NOT NULL,
  ms         INTEGER NOT NULL,          -- the game time shown on the result screen
  hits       INTEGER NOT NULL,
  fish       INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (level, player)
);
CREATE INDEX IF NOT EXISTS best_rank ON best (level, ms);
CREATE INDEX IF NOT EXISTS best_player ON best (player);

-- the same, per week (weeks start on Monday, Hong Kong time)
CREATE TABLE IF NOT EXISTS week_best (
  level      TEXT NOT NULL,
  week       TEXT NOT NULL,             -- the Monday, e.g. 2026-12-14
  player     TEXT NOT NULL,
  name       TEXT NOT NULL,
  tag        TEXT NOT NULL,
  ms         INTEGER NOT NULL,
  hits       INTEGER NOT NULL,
  fish       INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (level, week, player)
);
CREATE INDEX IF NOT EXISTS week_best_rank ON week_best (level, week, ms);
CREATE INDEX IF NOT EXISTS week_best_player ON week_best (player);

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

-- Daily challenge leaderboard. Everyone gets the same route each day (the game picks it from the date).
-- Only each player's first game of the day is ranked: the first /lb/start of the day marks it.
CREATE TABLE IF NOT EXISTS runs (
  token      TEXT PRIMARY KEY,
  player     TEXT NOT NULL,
  day        TEXT NOT NULL,
  started_at INTEGER NOT NULL,          -- ms since 1970
  ranked     INTEGER NOT NULL,          -- 1 = the player's first game of the day
  used       INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS runs_player ON runs (player, day);
CREATE INDEX IF NOT EXISTS runs_started ON runs (started_at);

-- One row per player per day: the ranked game, if the player got home.
-- tag is the 4-character code shown after the name, made from player with the secret TAG_SALT.
CREATE TABLE IF NOT EXISTS daily (
  day        TEXT NOT NULL,
  player     TEXT NOT NULL,
  name       TEXT NOT NULL,
  tag        TEXT NOT NULL,
  ms         INTEGER NOT NULL,          -- the game time shown on the result screen
  hits       INTEGER NOT NULL,
  fish       INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (day, player)
);
CREATE INDEX IF NOT EXISTS daily_rank ON daily (day, ms);
CREATE INDEX IF NOT EXISTS daily_player ON daily (player);

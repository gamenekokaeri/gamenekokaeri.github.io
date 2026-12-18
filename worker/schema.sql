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

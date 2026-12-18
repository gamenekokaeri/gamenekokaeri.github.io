# worker/ — play stats and leaderboard (Cloudflare Worker + D1)

The game itself stays on GitHub Pages. Only the stats and the leaderboard run on Cloudflare: a Worker
(`src/index.js`) with a D1 (SQLite) database. Visits, pages and referrers come from
Cloudflare Web Analytics, which the game loads only on the public site (`src/stats.js`).

The game sends one small request at each of these moments (at most 3 a game, plus 1 when the page opens):

| Event | When |
|---|---|
| `open` | the title screen finished loading |
| `start` | the start button, or "again" on the result screen |
| `win` / `lose` | got home / ran out of time (with play time, hits, fish) |
| `quit` | left a game with the quit button |

Each event carries the language, level, person, cat coat, touch screen yes/no and portrait/landscape.
The Worker adds the country code that Cloudflare gives and the day (Hong Kong time).
Also stored: a random ID made by the player's browser, only to count players.
No IP addresses or other personal data are stored. Free plan limits (100,000 requests and
100,000 row writes a day) are far above what the game needs.

| File | What it is |
|---|---|
| `src/index.js` | The API and the stats page (paths are listed at the top of the file) |
| `schema.sql` | The tables; safe to run again |
| `wrangler.toml` | Cloudflare settings: Worker name, allowed pages (`ORIGINS`), database |
| `test-api.mjs` | Sends events and leaderboard games to the local Worker and checks the answers |
| `src/badwords.js` | Name filter (zh / ja / en swear words, slurs, links) |
| `.dev.vars` | Local-only secrets (git-ignored): `STATS_KEY="local-stats"` and `TAG_SALT="local-dev"` on two lines |

## Leaderboard
- **One per level** (easy, normal, hard), each with **this week** (from Monday, Hong Kong time) and **all time**.
  Each player keeps their fastest time per level.
- **Time**: the game time on the result screen. `POST /lb/start` when the map is shown notes the time on the
  server; a result cannot claim more time than has passed since then, or less than a believable game
  (`LEVELS` in `src/index.js`: 15 / 25 / 45 seconds), or more than the level's time limit.
- **Names**: 1–12 characters, no `#`, filtered by `src/badwords.js` (copied from gamechizu). The 4-character
  tag after the name comes from the player ID and the secret `TAG_SALT`, so nobody can copy someone's tag.
- **Board**: the top 50, in the game (trophy button on the title and result screens).
- The tables `runs` and `daily` are left from the first version (a daily challenge) and are no longer used.

## Deleting a name
Open the stats page, type `STATS_KEY`, then under 刪除排行榜上嘅名 type the 4 characters after the name
(and a level, or leave it as 全部難度 for every level).

## Setup (once)
```sh
cd worker
npm install
npm run db:local   # local database for testing
```
Create `.dev.vars` with the two lines shown in the table above.

## Testing locally
```sh
npm run dev        # Worker on http://localhost:8787 (local database, nothing goes to Cloudflare)
npm test           # in a second terminal (about 50 seconds)
```
To send from the game too, run `npm run dev` in the project folder and open the game with `?stats`,
e.g. `http://localhost:5173/?stats`. See the numbers at `http://localhost:8787/stats`.

## Going live (first time)
1. `npx wrangler whoami`: check that it shows the nekokaeri Cloudflare account (`npx wrangler login` if not).
2. `npx wrangler d1 create neko`: copy the `database_id` it prints into `wrangler.toml`.
3. `npm run db:remote`: create the table in the live database.
4. `npx wrangler secret put STATS_KEY`: type a long password of your own, for the stats page.
   Also `npx wrangler secret put TAG_SALT`: another long random text (see below).
5. `npm run deploy`: prints the address, e.g. `https://neko-api.nekokaeri.workers.dev`.
   If the subdomain is not `nekokaeri`, change `API` in `../src/stats.js` to match.
6. Commit and push: the game starts sending once GitHub Pages has the new build.

## Adding the leaderboard (after the stats were already live)
1. `npm run db:remote`: adds the leaderboard tables (the stats table is left as it is).
2. `npx wrangler secret put TAG_SALT`: type a long random text. Do not change it later, or every tag changes.
3. `npm run deploy`, then commit and push the game.

## Seeing the numbers
- **Play stats**: open `https://neko-api.nekokaeri.workers.dev/stats`, type `STATS_KEY`.
  Totals, by language, level, person, cat, country, touch screen, landscape, and by day.
- **Your own SQL**: Cloudflare dashboard → Storage & Databases → D1 → `neko` → Console, e.g.
  `SELECT lang, COUNT(*) FROM events WHERE ev = 'start' GROUP BY lang`.
- **Visits**: Cloudflare dashboard → Web Analytics → `gamenekokaeri.github.io`.

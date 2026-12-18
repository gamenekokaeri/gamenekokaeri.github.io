// nekokaeri play stats: a Cloudflare Worker with a D1 database. See ../README.md.
//   POST /e      {ev, player, lang, level, who, coat, secs, hits, fish, touch, wide}  -> 204
//                Sent by the game with navigator.sendBeacon as text/plain, so the browser needs no CORS preflight.
//   GET  /stats  a page that asks for STATS_KEY, then shows the numbers
//   POST /stats  {key, days}  -> {days, total, daily, by: {lang, level, who, coat, country, touch, wide}}
//   POST /stats/delete {key, tag, level?}  -> {deleted}   removes a name from the leaderboard (every level, or one)
// Leaderboard, one per level, this week and all time (bodies are JSON sent as text/plain, so no CORS preflight):
//   POST /lb/start   {player, level}                          -> {token}   when a game starts (map shown)
//   POST /lb/finish  {token, player, name, secs, hits, fish}  -> {level, secs, improved, best: {name, tag, secs}, week: {rank, total}, all: {rank, total}}
//   GET  /lb?level=easy|normal|hard&period=week|all[&limit=50] -> {level, period, rows: [{name, tag, secs, hits, fish}]}
// Errors come back as {error: "<code>"} with status 400 (401 for a wrong key, 404 for unknown paths).
import { badName } from './badwords.js';

const EVENTS = ['open', 'start', 'win', 'lose', 'quit'];
const PLAYER = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const WORD = /^[a-z0-9]{1,16}$/; // lang, level, who, coat: the game's own keys
const BY = ['lang', 'level', 'who', 'coat', 'country', 'touch', 'wide'];
// the fastest believable game (shortest way home at running speed) and the time limit, in seconds
const LEVELS = { easy: [15, 3600], normal: [25, 600], hard: [45, 300] };
const MAX_RUN_MS = 2 * 3600e3; // a game must be finished within 2 hours

export default {
  async fetch(req, env) {
    // only the game's own pages may send stats from a browser (ORIGINS in wrangler.toml)
    const origin = req.headers.get('Origin') || '';
    const allowed = (env.ORIGINS || '').split(',').map(s => s.trim()).includes(origin);
    const cors = allowed ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'Content-Type', Vary: 'Origin' } : {};
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const url = new URL(req.url);
    try {
      if (url.pathname === '/e' && req.method === 'POST') {
        if (!allowed) return json({ error: 'origin' }, 400, cors);
        const body = JSON.parse((await req.text()).slice(0, 2000) || 'null');
        const r = await record(body, req, env);
        return r.error ? json(r, 400, cors) : new Response(null, { status: 204, headers: cors });
      }
      if (url.pathname.startsWith('/lb')) {
        if (!allowed) return json({ error: 'origin' }, 400, cors);
        let r = { error: 'not_found', status: 404 };
        if (req.method === 'GET' && url.pathname === '/lb') r = await board(url, env);
        else if (req.method === 'POST') {
          const body = JSON.parse((await req.text()).slice(0, 2000) || 'null');
          if (!body || typeof body !== 'object') r = { error: 'bad_request' };
          else if (url.pathname === '/lb/start') r = await start(body, env);
          else if (url.pathname === '/lb/finish') r = await finish(body, env);
        }
        const { status, ...out } = r;
        return json(out, r.error ? status || 400 : 200, { ...cors, 'Cache-Control': 'no-store' });
      }
      if (url.pathname === '/stats/delete' && req.method === 'POST') {
        const body = await req.json().catch(() => null);
        const r = await remove(body, env);
        return json(r, r.error ? r.status || 400 : 200, { 'Cache-Control': 'no-store' });
      }
      if (url.pathname === '/stats' && req.method === 'GET') return new Response(PAGE, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
      if (url.pathname === '/stats' && req.method === 'POST') {
        const body = await req.json().catch(() => null);
        const r = await stats(body, env);
        return json(r, r.error ? r.status || 400 : 200, { 'Cache-Control': 'no-store' });
      }
      return json({ error: 'not_found' }, 404, cors);
    } catch (e) {
      if (e instanceof SyntaxError) return json({ error: 'bad_request' }, 400, cors);
      console.error(e);
      return json({ error: 'server' }, 500, cors);
    }
  },
};

function json(data, status, headers) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers } });
}

const dayOf = ms => new Date(ms + 8 * 3600e3).toISOString().slice(0, 10); // midnight in Hong Kong and Taiwan (UTC+8)
const mondayOf = ms => { const d = new Date(ms + 8 * 3600e3); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); return d.toISOString().slice(0, 10); }; // weeks start on Monday
const word = v => (typeof v === 'string' && WORD.test(v) ? v : null);
const count = (v, max) => (Number.isFinite(v) ? Math.max(0, Math.min(max, Math.round(v))) : null);
const flag = v => (typeof v === 'boolean' ? +v : null);

async function record(b, req, env) {
  if (!b || typeof b !== 'object') return { error: 'bad_request' };
  if (!EVENTS.includes(b.ev)) return { error: 'ev' };
  if (!PLAYER.test(b.player || '')) return { error: 'player' };
  const now = Date.now(), country = word(String(req.cf?.country || '').toLowerCase());
  await env.DB.prepare(`INSERT INTO events (at, day, ev, player, lang, level, who, coat, secs, hits, fish, touch, wide, country)
    VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14)`)
    .bind(now, dayOf(now), b.ev, b.player, word(b.lang), word(b.level), word(b.who), word(b.coat),
      count(b.secs, 36000), count(b.hits, 999), count(b.fish, 999), flag(b.touch), flag(b.wide), country)
    .run();
  return {};
}

// the same answer time for a right and a wrong key of the same length
async function sameKey(a, b) {
  const enc = new TextEncoder(), [x, y] = await Promise.all([a, b].map(s => crypto.subtle.digest('SHA-256', enc.encode(s))));
  return crypto.subtle.timingSafeEqual ? crypto.subtle.timingSafeEqual(x, y) : new Uint8Array(x).every((v, i) => v === new Uint8Array(y)[i]);
}

// numbers for each event: rows, players, average play time (secs) and wins
const SUMS = `SUM(ev = 'open') AS open, SUM(ev = 'start') AS start, SUM(ev = 'win') AS win, SUM(ev = 'lose') AS lose, SUM(ev = 'quit') AS quit,
  COUNT(DISTINCT player) AS players, ROUND(AVG(CASE WHEN ev = 'win' THEN secs END)) AS winSecs`;

async function stats(b, env) {
  if (!b || typeof b !== 'object') return { error: 'bad_request' };
  if (!env.STATS_KEY || !(await sameKey(String(b.key ?? ''), env.STATS_KEY))) return { error: 'key', status: 401 };
  const days = [1, 7, 30, 365].includes(b.days) ? b.days : 30;
  const since = dayOf(Date.now() - (days - 1) * 86400e3), db = env.DB;
  const [total, daily, ...by] = await db.batch([
    db.prepare(`SELECT ${SUMS} FROM events WHERE day >= ?1`).bind(since),
    db.prepare(`SELECT day, ${SUMS} FROM events WHERE day >= ?1 GROUP BY day ORDER BY day DESC`).bind(since),
    // BY is a fixed list, so the column names are safe to put into the query
    ...BY.map(k => db.prepare(`SELECT ${k} AS k, ${SUMS} FROM events WHERE day >= ?1 GROUP BY ${k} ORDER BY players DESC, start DESC`).bind(since)),
  ]);
  return { days, since, total: total.results[0], daily: daily.results, by: Object.fromEntries(BY.map((k, i) => [k, by[i].results])) };
}

// ───────── leaderboard: easy / normal / hard, this week and all time ─────────

// the code after the name: 4 hex characters from the player ID and a secret key, so it cannot be chosen
async function tagOf(player, env) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(env.TAG_SALT || 'local-dev'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(player)));
  return [...sig.slice(0, 2)].map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
}

// 1 to 12 characters, no control characters, no "#" (it would look like a tag), no bad words
function cleanName(s) {
  const name = String(s ?? '').normalize('NFKC').replace(/[\p{Cc}\p{Cf}]/gu, '').replace(/\s+/g, ' ').trim();
  const n = [...name].length;
  if (!n || n > 12) return { error: 'name_length' };
  if (name.includes('#')) return { error: 'name_chars' };
  if (badName(name)) return { error: 'name_bad' };
  return { name };
}

// A game starts (the map is shown): the server notes the time, so a result cannot claim more time than has passed.
async function start({ player, level }, env) {
  if (!PLAYER.test(player || '')) return { error: 'player' };
  if (!Object.hasOwn(LEVELS, level)) return { error: 'level' };
  const token = crypto.randomUUID(), now = Date.now();
  await env.DB.prepare('INSERT INTO games (token, player, level, started_at) VALUES (?1, ?2, ?3, ?4)').bind(token, player, level, now).run();
  // now and then, clear games that can no longer be finished
  if (Math.random() < 0.02) await env.DB.prepare('DELETE FROM games WHERE started_at < ?1').bind(now - MAX_RUN_MS).run();
  return { token };
}

// the player's place among everyone's best on that level, all time and this week (ties: the earlier time first)
const RANK = (t, more) => `SELECT COUNT(*) AS total, 1 + SUM(o.ms < me.ms OR (o.ms = me.ms AND o.created_at < me.created_at)) AS rank
  FROM ${t} o, (SELECT ms, created_at FROM ${t} WHERE level = ?1 AND player = ?2${more}) me WHERE o.level = ?1${more.replace('week', 'o.week')}`;

// A game is won. The game time is the one on the result screen; it cannot be more than the time since
// /lb/start allows, or less than a believable game on that level. Each player keeps their best.
async function finish({ token, player, name, secs, hits, fish }, env) {
  const run = await env.DB.prepare('SELECT * FROM games WHERE token = ?1').bind(String(token || '')).first();
  if (!run || run.player !== player) return { error: 'token' };
  if (run.used) return { error: 'used' };
  const now = Date.now(), [min, max] = LEVELS[run.level];
  if (now - run.started_at > MAX_RUN_MS) return { error: 'expired' };
  if (!Number.isFinite(secs) || secs < min || secs > max || secs * 1000 > now - run.started_at + 3000) return { error: 'time' };
  const nm = cleanName(name);
  if (nm.error) return nm;
  const tag = await tagOf(player, env), ms = Math.round(secs * 1000), week = mondayOf(now), h = count(hits, 99) ?? 0, f = count(fish, 99) ?? 0;
  const keep = (t, k, a) => env.DB.prepare(`INSERT INTO ${t} (${k}, player, name, tag, ms, hits, fish, created_at) VALUES (${a.map((_, i) => '?' + (i + 1)).join(', ')}, ?${a.length + 1}, ?${a.length + 2}, ?${a.length + 3}, ?${a.length + 4}, ?${a.length + 5}, ?${a.length + 6}, ?${a.length + 7})
    ON CONFLICT (${k}, player) DO UPDATE SET ms = excluded.ms, hits = excluded.hits, fish = excluded.fish, created_at = excluded.created_at WHERE excluded.ms < ${t}.ms`)
    .bind(...a, player, nm.name, tag, ms, h, f, now);
  const [, b1] = await env.DB.batch([
    env.DB.prepare('UPDATE games SET used = 1 WHERE token = ?1').bind(token),
    keep('best', 'level', [run.level]),
    keep('week_best', 'level, week', [run.level, week]),
    // the name always follows the latest one the player used
    env.DB.prepare('UPDATE best SET name = ?1 WHERE player = ?2 AND name <> ?1').bind(nm.name, player),
    env.DB.prepare('UPDATE week_best SET name = ?1 WHERE player = ?2 AND name <> ?1').bind(nm.name, player),
  ]);
  const best = await env.DB.prepare('SELECT ms FROM best WHERE level = ?1 AND player = ?2').bind(run.level, player).first();
  const [all, wk] = await Promise.all([env.DB.prepare(RANK('best', '')).bind(run.level, player).first(), env.DB.prepare(RANK('week_best', ' AND week = ?3')).bind(run.level, player, week).first()]);
  return { level: run.level, secs: ms / 1000, improved: b1.meta.changes === 1, best: { name: nm.name, tag, secs: best.ms / 1000 }, week: wk, all };
}

async function board(url, env) {
  const level = url.searchParams.get('level'), period = url.searchParams.get('period') || 'week';
  if (!Object.hasOwn(LEVELS, level)) return { error: 'level' };
  if (period !== 'week' && period !== 'all') return { error: 'period' };
  const limit = Math.min(Math.max(parseInt(url.searchParams.get('limit'), 10) || 50, 1), 100);
  const { results } = await (period === 'week'
    ? env.DB.prepare('SELECT name, tag, ms, hits, fish FROM week_best WHERE level = ?1 AND week = ?2 ORDER BY ms ASC, created_at ASC LIMIT ?3').bind(level, mondayOf(Date.now()), limit)
    : env.DB.prepare('SELECT name, tag, ms, hits, fish FROM best WHERE level = ?1 ORDER BY ms ASC, created_at ASC LIMIT ?2').bind(level, limit)).all();
  return { level, period, rows: results.map(r => ({ name: r.name, tag: r.tag, secs: r.ms / 1000, hits: r.hits, fish: r.fish })) };
}

// remove a name from the boards by its tag (every level, or one); for the site owner only (STATS_KEY)
async function remove(b, env) {
  if (!b || typeof b !== 'object') return { error: 'bad_request' };
  if (!env.STATS_KEY || !(await sameKey(String(b.key ?? ''), env.STATS_KEY))) return { error: 'key', status: 401 };
  if (typeof b.tag !== 'string' || !/^[0-9A-Fa-f]{4}$/.test(b.tag)) return { error: 'tag' };
  if (b.level && !Object.hasOwn(LEVELS, b.level)) return { error: 'level' };
  const sql = b.level ? ' WHERE tag = ?1 AND level = ?2' : ' WHERE tag = ?1', args = b.level ? [b.tag.toUpperCase(), b.level] : [b.tag.toUpperCase()];
  const [r] = await env.DB.batch(['best', 'week_best'].map(t => env.DB.prepare('DELETE FROM ' + t + sql).bind(...args)));
  return { deleted: r.meta.changes };
}

const PAGE = `<!DOCTYPE html>
<html lang="zh-Hant-HK"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>貓貓返屋企・統計</title>
<style>
body{font:16px/1.5 system-ui,sans-serif;margin:0;padding:16px;background:#1d1520;color:#f4e9dc}
h1{font-size:20px;margin:0 0 12px}h2{font-size:16px;margin:24px 0 6px;color:#f3b25e}
form{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}input,select,button{font:inherit;font-size:16px;padding:8px 10px;border-radius:8px;border:1px solid #6b5470;background:#2c2131;color:inherit}
button{background:#f3b25e;color:#2a1830;border:0;font-weight:700}
.wrap{overflow-x:auto}table{border-collapse:collapse;min-width:100%;font-variant-numeric:tabular-nums}
th,td{padding:4px 10px;text-align:right;border-bottom:1px solid #3a2d40;white-space:nowrap}th:first-child,td:first-child{text-align:left}
th{color:#c9b7c9;font-weight:600}#msg{color:#f08a7a}small{color:#a593a8}
</style></head><body>
<h1>貓貓返屋企・統計</h1>
<form id="f"><input id="key" type="password" placeholder="STATS_KEY" autocomplete="current-password" required>
<select id="days"><option value="1">今日</option><option value="7">7 日</option><option value="30" selected>30 日</option><option value="365">365 日</option></select>
<button>睇數</button></form>
<p id="msg"></p><div id="out"></div>
<h2>刪除排行榜上嘅名</h2>
<form id="del"><input id="tag" placeholder="名後面 4 個字，例如 3FA2" maxlength="4" required><select id="dlevel" aria-label="難度"><option value="">全部難度</option><option value="easy">簡單</option><option value="normal">普通</option><option value="hard">困難</option></select><button>刪除</button></form>
<p id="delmsg"></p>
<small>開頁＝載入完主畫面　開始＝撳「變貓」或「再行一次」　通關／超時／退出＝嗰局點完　平均通關＝通關嗰局用咗幾多秒<br>日子用香港時間計。</small>
<script>
const NAMES = { lang: '語言', level: '難度', who: '主角', coat: '貓', country: '地區', touch: '觸控螢幕', wide: '橫向' };
const COLS = [['open', '開頁'], ['start', '開始'], ['win', '通關'], ['lose', '超時'], ['quit', '退出'], ['players', '人數'], ['winSecs', '平均通關（秒）']];
const esc = s => String(s ?? '—').replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');
const table = (first, rows, key) => '<div class="wrap"><table><tr><th>' + first + '</th>' + COLS.map(c => '<th>' + c[1] + '</th>').join('') + '</tr>'
  + rows.map(r => '<tr><td>' + esc(key(r)) + '</td>' + COLS.map(c => '<td>' + esc(r[c[0]] ?? 0) + '</td>').join('') + '</tr>').join('') + '</table></div>';
const yes = v => v === 1 ? '係' : v === 0 ? '唔係' : v;
const WORDS = { zh: '中文（香港）', tw: '中文（台灣）', en: 'English', ja: '日本語', easy: '簡單', normal: '普通', hard: '困難',
  m: '男打工仔', f: '女打工仔', jk: '高中女生', jr: '初中男生', boy: '小學男生', girl: '小學女生', orange: '橘貓', tuxedo: '黑白貓', calico: '三色貓', grey: '灰虎斑', siamese: '暹羅貓' }; // 遊戲加咗新主角或者新貓，喺度加個名就得
const key = document.getElementById('key'); try { key.value = sessionStorage.getItem('k') || ''; } catch (e) { }
document.getElementById('f').onsubmit = async (e) => {
  e.preventDefault(); const msg = document.getElementById('msg'), out = document.getElementById('out'); msg.textContent = '讀緊…';
  const r = await fetch('/stats', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: key.value, days: +document.getElementById('days').value }) }).catch(() => null);
  const d = r && await r.json().catch(() => null);
  if (!d || d.error) { msg.textContent = d && d.error === 'key' ? '密碼唔啱' : '讀唔到，遲啲再試'; out.innerHTML = ''; return; }
  try { sessionStorage.setItem('k', key.value); } catch (e) { }
  msg.textContent = '';
  out.innerHTML = '<h2>總數（' + d.since + ' 起）</h2>' + table('', [d.total], () => '全部')
    + Object.keys(NAMES).map(k => '<h2>' + NAMES[k] + '</h2>' + table(NAMES[k], d.by[k], r => k === 'touch' || k === 'wide' ? yes(r.k) : WORDS[r.k] || r.k)).join('')
    + '<h2>每日</h2>' + table('日子', d.daily, r => r.day);
};
document.getElementById('del').onsubmit = async (e) => {
  e.preventDefault(); const tag = document.getElementById('tag').value.trim().toUpperCase(), level = document.getElementById('dlevel').value, msg = document.getElementById('delmsg');
  if (!confirm('刪除 #' + tag + ' 喺' + (level ? WORDS[level] : '所有難度') + '嘅排行榜紀錄？刪咗就冇得返轉頭。')) return;
  const r = await fetch('/stats/delete', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: key.value, tag, level }) }).catch(() => null);
  const d = r && await r.json().catch(() => null);
  msg.textContent = !d ? '刪唔到，遲啲再試' : d.error === 'key' ? '密碼唔啱（上面個格要填 STATS_KEY）' : d.error ? '標籤要係 4 個英文字母或者數字' : '刪咗 ' + d.deleted + ' 行';
};
</script></body></html>`;

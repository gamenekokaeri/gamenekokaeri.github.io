// nekokaeri play stats: a Cloudflare Worker with a D1 database. See ../README.md.
//   POST /e      {ev, player, lang, level, who, coat, secs, hits, fish, touch, wide}  -> 204
//                Sent by the game with navigator.sendBeacon as text/plain, so the browser needs no CORS preflight.
//   GET  /stats  a page that asks for STATS_KEY, then shows the numbers
//   POST /stats  {key, days}  -> {days, total, daily, by: {lang, level, who, coat, country, touch, wide}}
// Errors come back as {error: "<code>"} with status 400 (401 for a wrong key, 404 for unknown paths).

const EVENTS = ['open', 'start', 'win', 'lose', 'quit'];
const PLAYER = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const WORD = /^[a-z0-9]{1,16}$/; // lang, level, who, coat: the game's own keys
const BY = ['lang', 'level', 'who', 'coat', 'country', 'touch', 'wide'];

export default {
  async fetch(req, env) {
    // only the game's own pages may send stats from a browser (ORIGINS in wrangler.toml)
    const origin = req.headers.get('Origin') || '';
    const allowed = (env.ORIGINS || '').split(',').map(s => s.trim()).includes(origin);
    const cors = allowed ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type', Vary: 'Origin' } : {};
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const url = new URL(req.url);
    try {
      if (url.pathname === '/e' && req.method === 'POST') {
        if (!allowed) return json({ error: 'origin' }, 400, cors);
        const body = JSON.parse((await req.text()).slice(0, 2000) || 'null');
        const r = await record(body, req, env);
        return r.error ? json(r, 400, cors) : new Response(null, { status: 204, headers: cors });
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
</script></body></html>`;

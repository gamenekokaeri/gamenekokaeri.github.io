// Sends events to the local Worker (npm run dev) and checks the answers and the stats.
// Needs .dev.vars with STATS_KEY="local-stats" and TAG_SALT="local-dev". Takes about 50 seconds.
import { readFileSync } from 'node:fs';

const API = process.env.API || 'http://localhost:8787';
const ORIGIN = 'http://localhost:5173';
const KEY = (readFileSync(new URL('.dev.vars', import.meta.url), 'utf8').match(/STATS_KEY\s*=\s*"?([^"\n\r]+)/) || [])[1];
let fails = 0, n = 0;
const ok = (c, what) => { n++; if (!c) { fails++; console.log('FAIL', what); } };
const send = (body, origin = ORIGIN, type = 'text/plain') => fetch(API + '/e', { method: 'POST', headers: { Origin: origin, 'Content-Type': type }, body: typeof body === 'string' ? body : JSON.stringify(body) });
const stats = (body) => fetch(API + '/stats', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const id = () => crypto.randomUUID();

const before = await (await stats({ key: KEY, days: 1 })).json();
ok(before.total, 'stats with the right key');
const T = before.total || {};

const a = id(), b = id();
for (const [p, body] of [[a, { ev: 'open', lang: 'ja', level: 'normal', who: 'm' }], [a, { ev: 'start', lang: 'ja', level: 'easy', who: 'm', coat: 'tabby' }],
  [a, { ev: 'win', lang: 'ja', level: 'easy', who: 'm', coat: 'tabby', secs: 61.4, hits: 2, fish: 4, touch: true, wide: false }],
  [b, { ev: 'start', lang: 'tw', level: 'hard' }], [b, { ev: 'quit', lang: 'tw', level: 'hard', secs: 99999999, hits: -3 }]]) {
  const r = await send({ ...body, player: p });
  ok(r.status === 204, `${body.ev} is stored (${r.status})`);
}
ok((await send({ ev: 'win', player: a }, 'https://example.com')).status === 400, 'other sites are refused');
ok((await send({ ev: 'cheat', player: a })).status === 400, 'unknown event is refused');
ok((await send({ ev: 'win', player: 'me' })).status === 400, 'bad player id is refused');
ok((await send('not json')).status === 400, 'bad body is refused');
ok((await send({ ev: 'open', player: a, lang: "zh'; DROP TABLE events; --" })).status === 204, 'odd text is stored as nothing');
const pre = await fetch(API + '/e', { method: 'OPTIONS', headers: { Origin: ORIGIN } });
ok(pre.status === 204 && pre.headers.get('access-control-allow-origin') === ORIGIN, 'preflight for the game');

ok((await stats({ key: 'wrong', days: 1 })).status === 401, 'wrong key is refused');
ok((await fetch(API + '/stats')).headers.get('content-type').includes('text/html'), 'stats page');
ok((await fetch(API + '/nothing')).status === 404, 'unknown path');

const d = await (await stats({ key: KEY, days: 1 })).json();
ok(d.total.open - T.open === 2 && d.total.start - T.start === 2 && d.total.win - T.win === 1 && d.total.quit - T.quit === 1, 'totals went up');
ok(d.total.players - T.players === 2, 'two new players');
const row = (k, v) => d.by[k].find(r => r.k === v) || {};
ok(row('lang', 'ja').win >= 1 && row('lang', 'tw').quit >= 1, 'by language');
ok(d.by.lang.some(r => r.k === null), 'odd language text became nothing');
ok(row('level', 'easy').winSecs >= 1, 'average time of wins');
ok(row('touch', 1).win >= 1, 'touch screens');
ok(d.daily.length >= 1 && d.daily[0].day === d.since, 'today is in the daily list');


// ───── leaderboard ─────
const lb = (path, body, origin = ORIGIN) => fetch(API + path, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'text/plain' }, body: JSON.stringify(body) }).then(async r => ({ status: r.status, ...(await r.json()) }));
const get = (q) => fetch(API + '/lb?' + q, { headers: { Origin: ORIGIN } }).then(r => r.json());
const [p1, p2, p3] = [id(), id(), id()];
const start = (p, level = 'normal') => lb('/lb/start', { player: p, level });
const s1 = await start(p1), s1b = await start(p1), s2 = await start(p2), s3 = await start(p3), e1 = await start(p1, 'easy'), h1 = await start(p1, 'hard');
ok(s1.token && s1b.token && s1.token !== s1b.token, 'every game gets a token');
ok((await start(p1, 'daily')).error === 'level', 'unknown level');
ok((await start('x')).error === 'player', 'bad player id');
ok((await start(p1, 'normal')).status === 200 && (await lb('/lb/start', { player: p1, level: 'normal' }, 'https://example.com')).error === 'origin', 'other sites cannot start');
ok((await lb('/lb/finish', { token: s1.token, player: p1, name: 'Mimi', secs: 40 })).error === 'time', 'more time than has passed');
ok((await lb('/lb/finish', { token: e1.token, player: p1, name: 'Mimi', secs: 10 })).error === 'time', 'faster than believable');
console.log('waiting 47 s for believable game times…');
await new Promise(r => setTimeout(r, 47000));
ok((await lb('/lb/finish', { token: h1.token, player: p1, name: 'Mimi', secs: 301 })).error === 'time', 'over the time limit');
ok((await lb('/lb/finish', { token: s1.token, player: p2, name: 'Mimi', secs: 30 })).error === 'token', 'someone else\'s token');
ok((await lb('/lb/finish', { token: s2.token, player: p2, name: 'fuck you', secs: 30 })).error === 'name_bad', 'bad name');
ok((await lb('/lb/finish', { token: s2.token, player: p2, name: 'a#b', secs: 30 })).error === 'name_chars', 'name with #');
ok((await lb('/lb/finish', { token: s2.token, player: p2, name: '一二三四五六七八九十一二三', secs: 30 })).error === 'name_length', 'name too long');
const f1 = await lb('/lb/finish', { token: s1.token, player: p1, name: ' 小  咪 ', secs: 40.2, hits: 1, fish: 4 });
ok(f1.improved && f1.best.name === '小 咪' && /^[0-9A-F]{4}$/.test(f1.best.tag) && f1.best.secs === 40.2 && f1.week.rank && f1.all.rank, 'first time is on the board');
ok((await lb('/lb/finish', { token: s1.token, player: p1, name: 'Mimi', secs: 30 })).error === 'used', 'a game is sent once');
const f1b = await lb('/lb/finish', { token: s1b.token, player: p1, name: '小 咪', secs: 45 });
ok(!f1b.improved && f1b.best.secs === 40.2, 'a slower game keeps the best');
const f2 = await lb('/lb/finish', { token: s2.token, player: p2, name: 'Tama', secs: 39.9 });
ok(f2.improved && f2.all.rank === f1.all.rank && f2.all.total === f1.all.total + 1 && f2.week.rank === f1.week.rank, 'faster time ranks higher');
const f3 = await lb('/lb/finish', { token: s3.token, player: p3, name: 'Kuro', secs: 46 });
ok(f3.all.rank === f2.all.rank + 2, 'slower time ranks lower');
const fe = await lb('/lb/finish', { token: e1.token, player: p1, name: 'Mimi', secs: 20 });
ok(fe.level === 'easy' && fe.improved && fe.best.name === 'Mimi', 'easy has its own board');
const week = await get('level=normal&period=week'), all = await get('level=normal&period=all'), easy = await get('level=easy&period=all');
for (const [b, what] of [[week, 'week'], [all, 'all time']]) {
  const i1 = b.rows.findIndex(r => r.name === 'Tama'), i2 = b.rows.findIndex(r => r.tag === f1.best.tag), i3 = b.rows.findIndex(r => r.name === 'Kuro');
  ok(i1 >= 0 && i1 < i2 && i2 < i3 && !('player' in b.rows[0]), 'board order, ' + what);
}
ok(all.rows.find(r => r.tag === f1.best.tag).name === 'Mimi', 'the name follows the latest one');
ok(all.rows.some(r => r.name === 'Mimi' && r.hits === 1 && r.fish === 4), 'hits and fish of the best game');
ok(easy.rows.some(r => r.tag === f1.best.tag && r.secs === 20) && !easy.rows.some(r => r.name === 'Tama'), 'easy board');
ok((await get('level=daily')).error === 'level' && (await get('level=easy&period=day')).error === 'period', 'bad board');
const del = (body) => fetch(API + '/stats/delete', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json());
ok((await del({ key: 'wrong', tag: f3.best.tag })).error === 'key', 'delete needs the key');
ok((await del({ key: KEY, tag: f1.best.tag, level: 'easy' })).deleted === 1, 'owner deletes a name on one level');
ok((await get('level=normal&period=all')).rows.some(r => r.tag === f1.best.tag), 'other levels stay');
for (const f of [f1, f2, f3]) await del({ key: KEY, tag: f.best.tag });
const after = await get('level=normal&period=all');
ok(!after.rows.some(r => [f1, f2, f3].some(f => f.best.tag === r.tag)), 'test names removed');

console.log(fails ? `${fails} of ${n} checks failed` : `all ${n} checks passed`);
process.exit(fails ? 1 : 0);

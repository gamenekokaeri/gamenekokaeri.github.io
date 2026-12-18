// Sends events to the local Worker (npm run dev) and checks the answers and the stats.
// Needs .dev.vars with STATS_KEY="local-stats" and TAG_SALT="local-dev". Takes about 35 seconds.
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


// ───── daily challenge leaderboard ─────
const lb = (path, body, origin = ORIGIN) => fetch(API + path, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'text/plain' }, body: JSON.stringify(body) }).then(async r => ({ status: r.status, ...(await r.json()) }));
const today = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
const [p1, p2, p3] = [id(), id(), id()];
const s1 = await lb('/lb/start', { player: p1, day: today });
ok(s1.token && s1.ranked === true && s1.day === today, 'first daily game is ranked');
const s1b = await lb('/lb/start', { player: p1, day: today });
ok(s1b.token && s1b.ranked === false, 'second daily game is practice');
const s2 = await lb('/lb/start', { player: p2, day: today }), s3 = await lb('/lb/start', { player: p3, day: today });
ok((await lb('/lb/start', { player: id(), day: '2000-01-01' })).ranked === false, 'a game from another day is practice');
ok((await lb('/lb/start', { player: 'x', day: today })).error === 'player', 'bad player id');
ok((await lb('/lb/start', { player: p1, day: today }, 'https://example.com')).error === 'origin', 'other sites cannot start');
ok((await lb('/lb/finish', { token: s1.token, player: p1, name: 'Mimi', secs: 40 })).error === 'time', 'too fast for the time since start');
ok((await lb('/lb/finish', { token: s1.token, player: p1, name: 'Mimi', secs: 5 })).error === 'time', 'faster than believable');
console.log('waiting 31 s for believable game times…');
await new Promise(r => setTimeout(r, 31000));
ok((await lb('/lb/finish', { token: s1.token, player: p2, name: 'Mimi', secs: 30.5 })).error === 'token', 'someone else\'s token');
ok((await lb('/lb/finish', { token: s1b.token, player: p1, name: 'Mimi', secs: 30.5 })).error === 'practice', 'practice is not ranked');
ok((await lb('/lb/finish', { token: s2.token, player: p2, name: 'fuck you', secs: 30.5 })).error === 'name_bad', 'bad name');
ok((await lb('/lb/finish', { token: s2.token, player: p2, name: 'a#b', secs: 30.5 })).error === 'name_chars', 'name with #');
ok((await lb('/lb/finish', { token: s2.token, player: p2, name: '一二三四五六七八九十一二三', secs: 30.5 })).error === 'name_length', 'name too long');
const f1 = await lb('/lb/finish', { token: s1.token, player: p1, name: ' 小  咪 ', secs: 31.2, hits: 1, fish: 4 });
ok(f1.rank && f1.best.name === '小 咪' && /^[0-9A-F]{4}$/.test(f1.best.tag) && f1.best.secs === 31.2, 'ranked game is on the board');
ok((await lb('/lb/finish', { token: s1.token, player: p1, name: 'Mimi', secs: 30.5 })).error === 'used', 'a game is sent once');
const f2 = await lb('/lb/finish', { token: s2.token, player: p2, name: 'Tama', secs: 30.6 });
ok(f2.rank === f1.rank && f2.total === f1.total + 1, 'faster time ranks higher');
const f3 = await lb('/lb/finish', { token: s3.token, player: p3, name: 'Kuro', secs: 33 });
ok(f3.rank === f2.rank + 2, 'slower time ranks lower');
const bd = await fetch(API + '/lb?day=' + today, { headers: { Origin: ORIGIN } });
const brd = await bd.json();
ok(bd.headers.get('access-control-allow-origin') === ORIGIN, 'board can be read by the game');
const i1 = brd.rows.findIndex(r => r.name === 'Tama'), i2 = brd.rows.findIndex(r => r.name === '小 咪'), i3 = brd.rows.findIndex(r => r.name === 'Kuro');
ok(i1 >= 0 && i1 < i2 && i2 < i3 && !('player' in brd.rows[0]), 'board order, no player ids');
ok((await (await fetch(API + '/lb?day=nope', { headers: { Origin: ORIGIN } })).json()).error === 'day', 'bad day');
const del = (body) => fetch(API + '/stats/delete', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json());
ok((await del({ key: 'wrong', tag: f3.best.tag })).error === 'key', 'delete needs the key');
ok((await del({ key: KEY, tag: f3.best.tag, day: today })).deleted >= 1, 'owner deletes a name');
for (const f of [f1, f2]) await del({ key: KEY, tag: f.best.tag });
const after = await (await fetch(API + '/lb?day=' + today, { headers: { Origin: ORIGIN } })).json();
ok(!after.rows.some(r => ['Tama', '小 咪', 'Kuro'].includes(r.name)), 'test names removed');

console.log(fails ? `${fails} of ${n} checks failed` : `all ${n} checks passed`);
process.exit(fails ? 1 : 0);

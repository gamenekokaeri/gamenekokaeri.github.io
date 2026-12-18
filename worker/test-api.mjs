// Sends events to the local Worker (npm run dev) and checks the answers and the stats.
// Needs STATS_KEY in .dev.vars, e.g. STATS_KEY="local-stats".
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

console.log(fails ? `${fails} of ${n} checks failed` : `all ${n} checks passed`);
process.exit(fails ? 1 : 0);

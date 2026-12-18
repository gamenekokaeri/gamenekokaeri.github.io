// 每日挑戰嘅排行榜：worker/ 嘅 /lb（Cloudflare Worker + D1）。
// 每日所有人行同一條路（main.js 嘅 newGame 用 seeded(dayOf()) 揀），每個人每日只計第一局。
// 名同 4 個字嘅標籤會公開；分人用 stats.js 嗰個隨機編號，永遠唔會顯示。冇網絡都照玩得，只係冇排行榜。
import { tr } from './lang.js';
import { API, ON, player } from './stats.js';

const $ = (id) => document.getElementById(id);
const store = { get: (k) => { try { return localStorage.getItem('neko-' + k) || ''; } catch { return ''; } }, set: (k, v) => { try { localStorage.setItem('neko-' + k, v); } catch { } } };
export const dayOf = (ms = Date.now()) => new Date(ms + 8 * 3600e3).toISOString().slice(0, 10); // 香港、台灣嘅午夜換日（UTC+8）
export const time = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`; // 排行榜要分到十分一秒
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');

// 由文字整出固定嘅隨機數（mulberry32）：同一日、同一句就一定係同一串數
export function seeded(text) {
  let a = 2166136261; for (const c of text) a = Math.imul(a ^ c.codePointAt(0), 16777619);
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

const post = (path, body) => fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(body) }).then((r) => r.json());
let run = null, seq = 0, L = { state: 'off' }; // run = 今局嘅 { token, ranked } 嘅 Promise；L = 結果卡上面顯示緊乜

// 每日挑戰開始（見到地圖嗰陣）：伺服器記低時間，同埋判斷係咪今日第一局
export function lbStart(day) {
  ++seq; L = { state: 'off' }; run = null;
  if (!ON) return;
  run = post('/lb/start', { player, day }).then((j) => (j.token ? j : null)).catch(() => null);
}
export const lbStop = () => { ++seq; run = null; L = { state: 'off' }; $('lb').hidden = true; }; // 唔係每日挑戰

// 結果畫面：贏咗而且係今日第一局，就送成績（未有名就先問）
export function lbResult(win, g) {
  const me = ++seq; if (!run) { show(); return; }
  L = { state: 'wait' }; show();
  run.then((r) => {
    if (me !== seq) return;
    if (!r) L = { state: 'off' };
    else if (!r.ranked) L = { state: 'practice' };
    else if (!win) L = { state: 'lost' };
    else { L = { state: 'form', g, r }; if (store.get('name')) return submit(store.get('name')); }
    show();
  });
}
function submit(name) {
  const me = seq, { g, r } = L; L = { state: 'send', g, r }; show();
  post('/lb/finish', { token: r.token, player, name, ...g }).then((j) => {
    if (me !== seq) return;
    if (j.error?.startsWith('name')) { L = { state: 'form', g, r, name, err: j.error === 'name_bad' ? 'lbBad' : 'lbLen' }; show(); return; }
    if (j.error) { L = { state: j.error === 'expired' ? 'expired' : 'off' }; show(); return; }
    store.set('name', name); store.set('tag', j.best.tag); forget(); L = { state: 'done', ...j }; show();
  }).catch(() => { if (me === seq) { L = { state: 'off' }; show(); } });
}

function show() {
  const el = $('lb'), note = (k, v) => `<p>${esc(tr(k, v))}</p>`;
  el.hidden = false; el.className = L.state;
  if (L.state === 'wait' || L.state === 'send') el.innerHTML = note('lbSending');
  else if (L.state === 'form') el.innerHTML = `<form><input name="n" maxlength="12" autocomplete="nickname" enterkeyhint="send" aria-label="${esc(tr('lbName'))}" placeholder="${esc(tr('lbName'))}" value="${esc(L.name || '')}"><button class="btn">${esc(tr('lbJoin'))}</button></form>${L.err ? `<p class="err">${esc(tr(L.err))}</p>` : note('lbPublic')}`;
  else if (L.state === 'done') el.innerHTML = `<p><b>${esc(tr('lbRank', { rank: L.rank, total: L.total }))}</b> <button type="button" class="link" data-a="rename">${esc(tr('lbRename'))}</button></p>`;
  else if (L.state === 'rename') el.innerHTML = `<form><input name="n" maxlength="12" autocomplete="nickname" aria-label="${esc(tr('lbName'))}" value="${esc(store.get('name'))}"><button class="btn">${esc(tr('lbSave'))}</button></form>${L.err ? `<p class="err">${esc(tr(L.err))}</p>` : ''}${note('lbLater')}`;
  else el.innerHTML = note({ practice: 'lbPractice', lost: 'lbLost', expired: 'lbExpired' }[L.state] || 'lbOff');
}
const nameOk = (n) => n && [...n].length <= 12 && !/[#＃]/.test(n);
$('lb').addEventListener('submit', (e) => {
  e.preventDefault(); const n = e.target.n.value.normalize('NFKC').replace(/\s+/g, ' ').trim();
  if (!nameOk(n)) { L = { ...L, name: n, err: 'lbLen' }; show(); return; }
  if (L.state === 'rename') { store.set('name', n); L = L.prev; show(); return; } // 今局已經送咗，新名下次先用
  submit(n);
});
$('lb').addEventListener('click', (e) => { if (e.target.closest('[data-a="rename"]')) { L = { state: 'rename', prev: L }; show(); $('lb').querySelector('input').focus(); } });

// ───────── 排行榜（主畫面同結果畫面都開得）：今日同昨日嘅頭 50 名 ─────────
let back = 0; const cache = {};
export function openBoard(d = 0) {
  back = d; const day = dayOf(Date.now() - d * 86400e3);
  for (const b of $('b-days').children) b.setAttribute('aria-pressed', +b.dataset.d === d);
  $('b-sub').textContent = tr('lbSub', { day });
  if (!$('board').open) $('board').showModal();
  if (!ON) { $('b-list').innerHTML = `<p>${esc(tr('lbOff'))}</p>`; return; }
  const draw = (rows) => {
    if (back !== d || !$('board').open) return;
    if (!Array.isArray(rows)) { $('b-list').innerHTML = `<p>${esc(tr(rows === 'wait' ? 'lbLoading' : 'lbOff'))}</p>`; return; }
    if (!rows.length) { $('b-list').innerHTML = `<p>${esc(tr('lbEmpty'))}</p>`; return; }
    const tag = store.get('tag');
    $('b-list').innerHTML = `<ol>${rows.map((r, i) => `<li${r.tag === tag ? ' class="me"' : ''}><span class="rk">${i + 1}</span><span class="nm">${esc(r.name)} <small>#${esc(r.tag)}</small></span><span class="tm">${time(r.secs)}</span></li>`).join('')}</ol>`;
  };
  draw('wait');
  const c = cache[day]; if (c && Date.now() - c.at < 20e3) return draw(c.rows); // 20 秒內就用返啱啱讀嗰份
  fetch(`${API}/lb?day=${day}&limit=50`).then((r) => r.json()).then((j) => { if (!j.rows) throw 0; cache[day] = { at: Date.now(), rows: j.rows }; draw(j.rows); }).catch(() => draw('off'));
}
export const forget = () => { for (const k in cache) delete cache[k]; }; // 交咗成績之後，排行榜要重新讀
$('b-days').addEventListener('click', (e) => { const b = e.target.closest('[data-d]'); if (b) openBoard(+b.dataset.d); });
$('b-close').onclick = () => $('board').close();
$('board').addEventListener('click', (e) => { if (e.target === $('board')) $('board').close(); }); // 撳框外面都關到

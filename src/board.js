// 排行榜：worker/ 嘅 /lb（Cloudflare Worker + D1）。簡單、普通、困難各一個，分本週（由星期一開始，香港時間）同歷來。
// 每個人每個難度只留最快嗰次。名同 4 個字嘅標籤會公開；分人用 stats.js 嗰個隨機編號，永遠唔會顯示。
// 冇網絡都照玩得，只係冇排行榜。
import { tr } from './lang.js';
import { API, ON, player } from './stats.js';

const $ = (id) => document.getElementById(id);
const store = { get: (k) => { try { return localStorage.getItem('neko-' + k) || ''; } catch { return ''; } }, set: (k, v) => { try { localStorage.setItem('neko-' + k, v); } catch { } } };
export const time = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`; // 排行榜要分到十分一秒
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const post = (path, body) => fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(body) }).then((r) => r.json());
let run = null, seq = 0, L = { state: 'off' }; // run = 今局 token 嘅 Promise；L = 結果卡上面顯示緊乜

// 每局開始（見到地圖嗰陣）：伺服器記低時間，交成績時用嚟對
export function lbStart(level) {
  ++seq; L = { state: 'off' }; run = null;
  if (ON) run = post('/lb/start', { player, level }).then((j) => j.token || null).catch(() => null);
}

// 結果畫面：返到屋企就送成績（未有名就先問）；輸咗就唔顯示
export function lbResult(win, g) {
  const me = ++seq;
  if (!win) { $('lb').hidden = true; return; }
  if (!run) { L = { state: 'off' }; show(); return; }
  L = { state: 'wait' }; show();
  run.then((token) => {
    if (me !== seq) return;
    if (!token) { L = { state: 'off' }; show(); return; }
    L = { state: 'form', g, token };
    if (store.get('name')) submit(store.get('name')); else show();
  });
}
function submit(name) {
  const me = seq, { g, token } = L; L = { state: 'send', g, token }; show();
  post('/lb/finish', { token, player, name, ...g }).then((j) => {
    if (me !== seq) return;
    if (j.error?.startsWith('name')) { L = { state: 'form', g, token, name, err: j.error === 'name_bad' ? 'lbBad' : 'lbLen' }; show(); return; }
    if (j.error) throw 0;
    store.set('name', name); store.set('tag', j.best.tag); forget(); L = { state: 'done', ...j }; show();
  }).catch(() => { if (me === seq) { L = { state: 'off' }; show(); } });
}

function show() {
  const el = $('lb'), note = (k) => `<p>${esc(tr(k))}</p>`, err = L.err ? `<p class="err">${esc(tr(L.err))}</p>` : '';
  const form = (v, btn, after) => `<form><input name="n" maxlength="12" autocomplete="nickname" enterkeyhint="send" aria-label="${esc(tr('lbName'))}" placeholder="${esc(tr('lbName'))}" value="${esc(v)}"><button class="btn">${esc(tr(btn))}</button></form>${err || note(after)}`;
  el.hidden = false; el.className = L.state;
  if (L.state === 'wait' || L.state === 'send') el.innerHTML = note('lbSending');
  else if (L.state === 'form') el.innerHTML = form(L.name || '', 'lbJoin', 'lbPublic');
  else if (L.state === 'rename') el.innerHTML = form(store.get('name'), 'lbSave', 'lbLater');
  else if (L.state === 'done') el.innerHTML = `<p>${L.improved ? `<b class="new">${esc(tr('lbNew'))}</b> ` : ''}<b>${esc(tr('lbRank', { level: tr(L.level), week: L.week.rank, all: L.all.rank }))}</b> <button type="button" class="link" data-a="rename">${esc(tr('lbRename'))}</button></p>`;
  else el.innerHTML = note('lbOff');
}
const nameOk = (n) => n && [...n].length <= 12 && !/[#＃]/.test(n);
$('lb').addEventListener('submit', (e) => {
  e.preventDefault(); const n = e.target.n.value.normalize('NFKC').replace(/\s+/g, ' ').trim();
  if (!nameOk(n)) { L = { ...L, name: n, err: 'lbLen' }; show(); return; }
  if (L.state === 'rename') { store.set('name', n); L = L.prev; show(); return; } // 今局已經送咗，新名下次先用
  submit(n);
});
$('lb').addEventListener('click', (e) => {
  const a = e.target.closest('[data-a]')?.dataset.a;
  if (a === 'rename') { L = { state: 'rename', prev: L }; show(); $('lb').querySelector('input').focus(); }
});

// ───────── 排行榜視窗（主畫面同結果畫面都開得）：揀難度同本週／歷來，頭 50 名 ─────────
let view = { level: 'normal', period: 'week' }, ask = 0; const cache = {};
const crown = (n) => `<svg class="crown c${n}" viewBox="0 0 20 17" aria-hidden="true"><path d="M3 15.5L1.2 5.2L6.2 8.8L10 1.5L13.8 8.8L18.8 5.2L17 15.5Z"/></svg>`;

export function openBoard(level = view.level, period = view.period) {
  view = { level, period }; const me = ++ask;
  for (const b of $('b-levels').children) b.setAttribute('aria-pressed', b.dataset.l === level);
  for (const b of $('b-period').children) b.setAttribute('aria-pressed', b.dataset.p === period);
  if (!$('board').open) $('board').showModal();
  const draw = (rows) => {
    if (me !== ask || !$('board').open) return;
    if (!Array.isArray(rows)) { $('b-list').innerHTML = `<p>${esc(tr(rows === 'wait' ? 'lbLoading' : 'lbOff'))}</p>`; return; }
    if (!rows.length) { $('b-list').innerHTML = `<p>${esc(tr('lbEmpty'))}</p>`; return; }
    const tag = store.get('tag');
    const head = `<div class="head" aria-hidden="true"><span class="rk"></span><span class="nm"></span><span class="n">${esc(tr('hits'))}</span><span class="n">${esc(tr('fish'))}</span><span class="tm">${esc(tr('time'))}</span></div>`;
    $('b-list').innerHTML = head + `<ol>${rows.map((r, i) => `<li${r.tag === tag ? ' class="me"' : ''}><span class="rk">${i + 1}</span><span class="nm">${i < 3 ? crown(i + 1) : ''}<span>${esc(r.name)}</span><small>#${esc(r.tag)}</small></span><span class="n" aria-label="${esc(tr('hits') + ' ' + tr('hitsN', { n: r.hits ?? 0 }))}">${r.hits ?? '—'}</span><span class="n" aria-label="${esc(tr('fish') + ' ' + tr('ateN', { n: r.fish ?? 0 }))}">${r.fish ?? '—'}</span><span class="tm">${time(r.secs)}</span></li>`).join('')}</ol>`; // 排名照用時間計，受傷同魚乾只係顯示
  };
  if (!ON) return draw('off');
  const k = level + '/' + period, c = cache[k];
  if (c && Date.now() - c.at < 20e3) return draw(c.rows); // 20 秒內就用返啱啱讀嗰份
  draw('wait');
  fetch(`${API}/lb?level=${level}&period=${period}&limit=50`).then((r) => r.json()).then((j) => { if (!j.rows) throw 0; cache[k] = { at: Date.now(), rows: j.rows }; draw(j.rows); }).catch(() => draw('off'));
}
const forget = () => { for (const k in cache) delete cache[k]; }; // 交咗成績之後，排行榜要重新讀
$('b-levels').addEventListener('click', (e) => { const b = e.target.closest('[data-l]'); if (b) openBoard(b.dataset.l, view.period); });
$('b-period').addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (b) openBoard(view.level, b.dataset.p); });
$('b-close').onclick = () => $('board').close();
$('board').addEventListener('click', (e) => { if (e.target === $('board')) $('board').close(); }); // 撳框外面都關到

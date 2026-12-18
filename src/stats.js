// 遊玩統計：送去 worker/（Cloudflare Worker + D1），流量就用 Cloudflare Web Analytics。排行榜喺 board.js。
// 淨係正式網站先會送；喺自己部機試，網址加 ?stats（要先喺 worker/ 行 npm run dev）。
// 唔會送任何個人資料，只有瀏覽器自己整嘅隨機編號（用嚟數有幾多人玩，排行榜都係用佢分人）。
import { lang } from './lang.js';

const LIVE = location.hostname === 'gamenekokaeri.github.io';
export const API = LIVE ? 'https://neko-api.nekokaeri.workers.dev' : 'http://localhost:8787'; // 改咗 workers.dev 子網域要跟住改
export const ON = LIVE || /[?&]stats\b/.test(location.search);
const BEACON = '195cfea7886842dd8c6e77293b5c0d1f'; // Cloudflare Web Analytics（公開嘅，唔係密碼）

function newId() { const h = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join(''); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`; }
function playerId() {
  let id = '';
  try { id = localStorage.getItem('neko-id') || ''; } catch { }
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)) { id = newId(); try { localStorage.setItem('neko-id', id); } catch { } } // 存唔到（例如私密瀏覽）就每次開頁算一個人
  return id;
}
export const player = ON ? playerId() : ''; // 排行榜（board.js）都用同一個編號

// ev：open | start | win | lose | quit
export function track(ev, d = {}) {
  if (!ON) return;
  const body = JSON.stringify({ ev, player, lang, touch: matchMedia('(pointer: coarse)').matches, wide: innerWidth > innerHeight, ...d });
  try { if (navigator.sendBeacon?.(API + '/e', new Blob([body], { type: 'text/plain' }))) return; } catch { }
  fetch(API + '/e', { method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'text/plain' } }).catch(() => { });
}

if (LIVE) { const s = document.createElement('script'); s.defer = true; s.src = 'https://static.cloudflareinsights.com/beacon.min.js'; s.dataset.cfBeacon = JSON.stringify({ token: BEACON }); document.head.append(s); }

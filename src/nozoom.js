// iPhone Safari 會無視 viewport 嘅 user-scalable=no，連撳兩下或者兩隻手指同時撳掣，成頁就會放大。
// 呢度擋住啲手勢；萬一都係放大咗，就自動縮返，縮唔返都畀人用兩隻手指自己縮。
const vv = window.visualViewport, root = document.documentElement, meta = document.querySelector('meta[name=viewport]'), base = meta.content, opt = { passive: false };
const zoomed = () => !!vv && vv.scale > 1.01, stop = (e) => { if (!zoomed() && e.cancelable) e.preventDefault(); };
let last = 0, fingers = 0, timer = 0;

for (const n of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(n, stop, opt); // Safari 專用
document.addEventListener('touchstart', (e) => { fingers = e.touches.length; if (e.target.closest?.('canvas,#pad,#jump,#meow')) stop(e); }, opt); // 呢幾樣用 pointerdown，唔使等 click，可以成個擋住
document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) stop(e); }, opt);
for (const n of ['touchend', 'touchcancel']) document.addEventListener(n, (e) => { // 連撳兩下
  fingers = e.touches.length; const t = performance.now(); if (n === 'touchend' && t - last < 350 && !e.target.closest?.('button,select,a,label,textarea')) stop(e); last = t; check();
}, opt);
document.addEventListener('dblclick', stop, opt);

function check() { clearTimeout(timer); timer = setTimeout(() => { // 等手指離開咗先郁個 viewport，改一改佢 Safari 就會重新計大細
  root.classList.toggle('zoomed', zoomed()); if (!zoomed() || fingers) return; meta.content = base + ', minimum-scale=1'; setTimeout(() => { meta.content = base; root.classList.toggle('zoomed', zoomed()); }, 120);
}, 250); }
vv?.addEventListener('resize', check); addEventListener('pageshow', check);

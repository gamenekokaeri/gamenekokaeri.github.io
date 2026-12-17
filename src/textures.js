import * as THREE from 'three';
import { makeRng } from './util.js';

// 全部貼圖都係開遊戲時用 canvas 畫出嚟，冇外部圖片檔。
// 灰階貼圖會乘上頂點顏色，所以同一張貼圖可以做唔同顏色嘅牆。

const mk = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };

function tex(c, srgb = true, repeat = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

function noise(ctx, w, h, amt, rng) {
  const d = ctx.getImageData(0, 0, w, h), a = d.data;
  for (let i = 0; i < a.length; i += 4) { const n = (rng() - .5) * amt; a[i] += n; a[i + 1] += n; a[i + 2] += n; }
  ctx.putImageData(d, 0, 0);
}
function blotch(ctx, w, h, n, r0, r1, rng, dark = 'rgba(0,0,0,.06)', light = 'rgba(255,255,255,.05)') {
  for (let i = 0; i < n; i++) {
    const x = rng() * w, y = rng() * h, r = rng.range(r0, r1), c = rng.chance(.5) ? dark : light;
    for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
      if (x + ox + r < 0 || x + ox - r > w || y + oy + r < 0 || y + oy - r > h) continue;
      const g = ctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    }
  }
}
// 由灰階高度圖計法線貼圖
function normalFrom(c, k) {
  const w = c.width, h = c.height, s = c.getContext('2d').getImageData(0, 0, w, h).data, [o, x] = mk(w, h), d = x.createImageData(w, h), a = d.data;
  const H = (i, j) => s[(((j + h) % h) * w + ((i + w) % w)) * 4] / 255;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const dx = (H(i - 1, j) - H(i + 1, j)) * k, dy = (H(i, j + 1) - H(i, j - 1)) * k, l = 1 / Math.hypot(dx, dy, 1), p = (j * w + i) * 4;
    a[p] = (dx * l * .5 + .5) * 255; a[p + 1] = (dy * l * .5 + .5) * 255; a[p + 2] = (l * .5 + .5) * 255; a[p + 3] = 255;
  }
  x.putImageData(d, 0, 0); return tex(o, false);
}

export function makeMaterials(atlas, env) {
  const rng = makeRng(7), T = {};

  { // 柏油路：石粒 + 裂縫 + 補丁
    const S = 1024, [c, x] = mk(S); x.fillStyle = '#9a9a9a'; x.fillRect(0, 0, S, S);
    blotch(x, S, S, 60, 60, 220, rng, 'rgba(0,0,0,.10)', 'rgba(255,255,255,.08)');
    for (let i = 0; i < 26000; i++) { const g = rng.int(70, 205), r = rng.range(.7, 2.4); x.fillStyle = `rgb(${g},${g},${g})`; x.globalAlpha = .75; x.beginPath(); x.arc(rng() * S, rng() * S, r, 0, 7); x.fill(); }
    x.globalAlpha = 1; x.strokeStyle = 'rgba(30,30,30,.75)';
    for (let k = 0; k < 5; k++) { let px = rng.range(150, S - 150), py = rng.range(150, S - 150), a = rng() * 6.3; x.lineWidth = rng.range(1, 2.4); x.beginPath(); x.moveTo(px, py); for (let i = 0; i < 26; i++) { a += rng.range(-.6, .6); px += Math.cos(a) * 12; py += Math.sin(a) * 12; x.lineTo(px, py); } x.stroke(); }
    noise(x, S, S, 22, rng);
    T.asphalt = tex(c); T.asphaltN = normalFrom(c, 2.2);
  }
  { // 商店街地磚
    const S = 512, [c, x] = mk(S), n = 8, s = S / n; x.fillStyle = '#6f6f6f'; x.fillRect(0, 0, S, S);
    for (let j = 0; j < n * 2; j++) for (let i = -1; i < n; i++) { const g = rng.int(168, 226); x.fillStyle = `rgb(${g},${g},${g})`; const o = (j % 2) * s / 2; x.fillRect(i * s + o + 1.5, j * s / 2 + 1.5, s - 3, s / 2 - 3); }
    blotch(x, S, S, 20, 30, 120, rng, 'rgba(0,0,0,.16)'); noise(x, S, S, 20, rng);
    T.pave = tex(c); T.paveN = normalFrom(c, 1.6);
  }
  { // 批盪牆
    const S = 512, [c, x] = mk(S); x.fillStyle = '#e6e6e6'; x.fillRect(0, 0, S, S); blotch(x, S, S, 50, 30, 150, rng);
    for (let i = 0; i < 14; i++) { const X = rng() * S, g = x.createLinearGradient(0, 0, 0, S); g.addColorStop(0, 'rgba(60,50,40,0)'); g.addColorStop(rng.range(.3, .8), 'rgba(60,50,40,.07)'); g.addColorStop(1, 'rgba(60,50,40,0)'); x.fillStyle = g; x.fillRect(X, 0, rng.range(3, 16), S); }
    noise(x, S, S, 26, rng); T.plaster = tex(c); T.plasterN = normalFrom(c, 1.0);
  }
  { // 橫板外牆
    const S = 256, [c, x] = mk(S), n = 8; for (let j = 0; j < n; j++) { const g = rng.int(206, 232), y = j * S / n; x.fillStyle = `rgb(${g},${g},${g})`; x.fillRect(0, y, S, S / n); x.fillStyle = 'rgba(0,0,0,.38)'; x.fillRect(0, y + S / n - 3, S, 3); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(0, y, S, 2); }
    noise(x, S, S, 16, rng); T.siding = tex(c);
  }
  { // 日式磚牆（ブロック塀）
    const S = 512, [c, x] = mk(S); x.fillStyle = '#8a8a8a'; x.fillRect(0, 0, S, S); const bw = S / 4, bh = S / 8;
    for (let j = 0; j < 8; j++) for (let i = -1; i < 4; i++) { const g = rng.int(176, 214), o = (j % 2) * bw / 2; x.fillStyle = `rgb(${g},${g},${g})`; x.fillRect(i * bw + o + 2, j * bh + 2, bw - 4, bh - 4); }
    blotch(x, S, S, 30, 20, 90, rng, 'rgba(20,25,10,.16)'); noise(x, S, S, 34, rng);
    T.block = tex(c); T.blockN = normalFrom(c, 1.8);
  }
  { // 瓦頂
    const S = 256, [c, x] = mk(S), n = 6, s = S / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const g = rng.int(150, 205), gr = x.createLinearGradient(i * s, 0, i * s + s, 0); gr.addColorStop(0, `rgb(${g * .55},${g * .55},${g * .55})`); gr.addColorStop(.45, `rgb(${g * 1.15},${g * 1.15},${g * 1.15})`); gr.addColorStop(1, `rgb(${g * .7},${g * .7},${g * .7})`); x.fillStyle = gr; x.fillRect(i * s, j * s, s, s); x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(i * s, j * s + s - 4, s, 4); }
    T.roof = tex(c);
  }
  { // 木
    const S = 256, [c, x] = mk(S); for (let i = 0; i < 4; i++) { const g = rng.int(176, 222); x.fillStyle = `rgb(${g},${g},${g})`; x.fillRect(i * 64, 0, 64, S); for (let k = 0; k < 14; k++) { x.strokeStyle = `rgba(0,0,0,${rng.range(.05, .2)})`; x.beginPath(); const X = i * 64 + rng() * 64; x.moveTo(X, 0); x.bezierCurveTo(X + rng.range(-6, 6), 80, X + rng.range(-6, 6), 170, X, S); x.stroke(); } x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(i * 64, 0, 2, S); }
    noise(x, S, S, 14, rng); T.wood = tex(c);
  }
  { // 外牆磁磚
    const S = 256, [c, x] = mk(S); x.fillStyle = '#8e8e8e'; x.fillRect(0, 0, S, S); for (let j = 0; j < 16; j++) for (let i = -1; i < 6; i++) { const g = rng.int(182, 232); x.fillStyle = `rgb(${g},${g},${g})`; x.fillRect(i * 42.67 + (j % 2) * 21 + 1, j * 16 + 1, 40.5, 14); } T.tile = tex(c);
  }
  { // 泥地／草地
    const S = 512, [c, x] = mk(S); x.fillStyle = '#b8b8b8'; x.fillRect(0, 0, S, S); blotch(x, S, S, 80, 20, 110, rng, 'rgba(0,0,0,.16)', 'rgba(255,255,255,.12)'); for (let i = 0; i < 5000; i++) { const g = rng.int(90, 235); x.fillStyle = `rgb(${g},${g},${g})`; x.fillRect(rng() * S, rng() * S, rng.range(1, 3), rng.range(1, 5)); } noise(x, S, S, 30, rng); T.soil = tex(c);
  }
  { // 布紋（路人衫褲）
    const S = 64, [c, x] = mk(S); x.fillStyle = '#e2e2e2'; x.fillRect(0, 0, S, S); for (let i = 0; i < S; i += 4) { x.fillStyle = 'rgba(0,0,0,.10)'; x.fillRect(0, i, S, 1.5); x.fillRect(i, 0, 1.5, S); } noise(x, S, S, 30, rng); T.cloth = tex(c); T.cloth.repeat.set(5, 7);
  }

  const L = (o) => new THREE.MeshLambertMaterial({ vertexColors: true, ...o });
  const St = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, envMap: env, envMapIntensity: .35, ...o });
  return {
    textures: T,
    flat: L({}), plaster: St({ map: T.plaster, normalMap: T.plasterN }), siding: L({ map: T.siding }), block: St({ map: T.block, normalMap: T.blockN }),
    roof: L({ map: T.roof }), wood: L({ map: T.wood }), tile: St({ map: T.tile, roughness: .5, envMapIntensity: .5 }), soil: L({ map: T.soil }),
    asphalt: St({ map: T.asphalt, normalMap: T.asphaltN, roughness: .86, envMapIntensity: .5 }),
    pave: St({ map: T.pave, normalMap: T.paveN, roughness: .72, envMapIntensity: .55 }),
    paint: St({ roughness: .28, metalness: .1, envMapIntensity: 1.1 }),
    metal: St({ roughness: .38, metalness: .75, envMapIntensity: 1.0 }),
    glass: St({ roughness: .06, metalness: .55, envMapIntensity: 1.5 }),
    sign: L({ map: atlas.texture, alphaTest: .45 }),
    signGlow: new THREE.MeshBasicMaterial({ map: atlas.texture, vertexColors: true, alphaTest: .45 }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
    leaf: L({ side: THREE.DoubleSide }),
  };
}

// ───────── 招牌圖集：所有招牌、海報、門、窗都畫喺一張 2048 貼圖 ─────────
export const SIGN_FONT = '"Dela Gothic One","Hiragino Sans","Noto Sans JP","Noto Sans CJK JP",sans-serif';
export const SIGN_TEXT = 'ラーメン一番星魚うおまさパンこむぎ八百屋やおはち喫茶ミモザくすり花すずらんたこ焼きまる古本月あかり和菓子福堂居酒屋とんぼクリーニングゆめんすし酒麺薬茶寿司質大売出し氷新米止まれ夕やけ商店街営業中本日のおすすめ珈琲定食夏祭り猫銭湯松竹工事';

export function makeAtlas() {
  const S = 2048, [c, x] = mk(S), uv = {}, rng = makeRng(99);
  let px = 0, py = 0, row = 0;
  const slot = (id, w, h, draw) => {
    if (px + w + 4 > S) { px = 0; py += row + 4; row = 0; }
    if (py + h > S) throw new Error('atlas full at ' + id);
    x.save(); x.translate(px, py); x.beginPath(); x.rect(0, 0, w, h); x.clip(); draw(w, h); x.restore();
    const e = .75; uv[id] = [(px + e) / S, 1 - (py + h - e) / S, (px + w - e) / S, 1 - (py + e) / S];
    px += w + 4; row = Math.max(row, h);
  };
  const fit = (s, w, size) => { x.font = `${size}px ${SIGN_FONT}`; const m = x.measureText(s).width; if (m > w) x.font = `${size * w / m}px ${SIGN_FONT}`; };
  const text = (s, X, Y, w, size, color, outline) => { x.textAlign = 'center'; x.textBaseline = 'middle'; fit(s, w, size); if (outline) { x.strokeStyle = outline; x.lineWidth = size * .16; x.lineJoin = 'round'; x.strokeText(s, X, Y); } x.fillStyle = color; x.fillText(s, X, Y); };
  const vtext = (s, w, h, color, pad = 14) => { const n = s.length, st = (h - pad * 2) / n; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = color; x.font = `${Math.min(st * .92, w * .78)}px ${SIGN_FONT}`;[...s].forEach((ch, i) => { const cx = w / 2, cy = pad + st * (i + .5); if (ch === 'ー') { x.save(); x.translate(cx, cy); x.rotate(Math.PI / 2); x.scale(1, -1); x.fillText(ch, 0, 0); x.restore(); } else x.fillText(ch, cx, cy); }); };
  const grime = (w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,240,200,.10)'); g.addColorStop(1, 'rgba(40,20,10,.22)'); x.fillStyle = g; x.fillRect(0, 0, w, h); };

  // 橫招牌
  [['ramen', 'ラーメン一番星', '#b3261c', '#ffe9b8'], ['fish', '魚うおまさ', '#14507a', '#ffffff'], ['bread', 'パンこむぎ', '#f2dfb4', '#7a3f16'], ['veg', '八百屋やおはち', '#1f6b3a', '#fff3c4'],
   ['cafe', '喫茶ミモザ', '#3b2a22', '#f5c451'], ['drug', 'くすり', '#ffffff', '#d2322b'], ['flower', '花すずらん', '#e9b7c6', '#4b2340'], ['tako', 'たこ焼きまる', '#e2571e', '#fff6dc'],
   ['books', '古本月あかり', '#253a5e', '#f0e2bf'], ['wagashi', '和菓子福堂', '#5c3a55', '#fbe7d3'], ['izakaya', '居酒屋とんぼ', '#1f1a1a', '#ff9d47'], ['clean', 'クリーニング', '#e8f1f5', '#1a6fa8']]
    .forEach(([id, s, bg, fg]) => slot('s_' + id, 508, 112, (w, h) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); x.strokeStyle = fg; x.globalAlpha = .5; x.lineWidth = 4; x.strokeRect(9, 9, w - 18, h - 18); x.globalAlpha = 1; text(s, w / 2, h / 2 + 3, w - 60, 72, fg); grime(w, h); }));
  slot('arch', 1016, 132, (w, h) => { x.fillStyle = '#c8371f'; x.fillRect(0, 0, w, h); x.fillStyle = '#f7e6b8'; x.fillRect(0, 8, w, 5); x.fillRect(0, h - 13, w, 5);[...'夕やけ商店街'].forEach((ch, i) => { const X = 110 + i * 159; x.fillStyle = '#fff4d2'; x.beginPath(); x.arc(X, h / 2, 50, 0, 7); x.fill(); text(ch, X, h / 2 + 3, 80, 66, '#b02a16'); }); });
  slot('sento', 508, 132, (w, h) => { x.fillStyle = '#1c3f66'; x.fillRect(0, 0, w, h); text('松竹湯', w / 2, h / 2 + 4, w - 80, 92, '#fdf3d8'); grime(w, h); });

  // 直招牌
  [['酒', '#f6efe0', '#9b1c1c'], ['麺', '#c22d1b', '#fff2cc'], ['くすり', '#1b8a4b', '#ffffff'], ['本', '#264a86', '#ffffff'], ['花', '#f4d4dd', '#a3325c'], ['質', '#f1c232', '#3a1d0a'], ['お茶', '#2f6b3b', '#fdf6dc'], ['寿司', '#fffaf0', '#143a5c'], ['珈琲', '#4a2f20', '#f7dba0']]
    .forEach(([s, bg, fg], i) => slot('v' + i, 96, 320, (w, h) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); x.strokeStyle = fg; x.lineWidth = 3; x.strokeRect(6, 6, w - 12, h - 12); vtext(s, w, h, fg, s.length < 2 ? 90 : 30); grime(w, h); }));
  // のぼり旗
  [['大売出し', '#d8321f', '#fff7d8'], ['新米', '#f3ead2', '#b3261c'], ['氷', '#eaf6fb', '#c8281e'], ['たこ焼き', '#f08a1c', '#3a1408'], ['営業中', '#1f5c8f', '#ffffff']]
    .forEach(([s, bg, fg], i) => slot('n' + i, 96, 320, (w, h) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg; x.globalAlpha = .25; x.fillRect(0, h - 40, w, 18); x.globalAlpha = 1; vtext(s, w, h, fg, s.length < 2 ? 100 : 16); }));
  // 暖簾
  [['ゆ', '#1f3f7a', '#ffffff'], ['らーめん', '#b3261c', '#ffe9b8'], ['すし', '#20344f', '#f6ecd4'], ['とんぼ', '#3d2a4f', '#ffcf8a']]
    .forEach(([s, bg, fg], i) => slot('noren' + i, 380, 150, (w, h) => { x.clearRect(0, 0, w, h); const n = 4; for (let k = 0; k < n; k++) { x.fillStyle = bg; x.beginPath(); x.moveTo(k * w / n + 2, 0); x.lineTo((k + 1) * w / n - 2, 0); x.lineTo((k + 1) * w / n - 4, h - rng.int(2, 9)); x.lineTo(k * w / n + 4, h - rng.int(2, 9)); x.fill(); } x.save(); x.globalCompositeOperation = 'source-atop'; text(s, w / 2, h / 2, w - 60, 96, fg); x.restore(); }));

  // 自動販賣機
  ['#c9251d', '#1c5fa8', '#e9e6dc'].forEach((bg, i) => slot('vend' + i, 224, 400, (w, h) => {
    x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = '#f7fbff'; x.fillRect(14, 16, w - 28, 218); const cs = ['#d63b2a', '#2f7fc4', '#f2b632', '#3e9b55', '#7a4a2a', '#f3f3f3', '#8e3f8e', '#e87722'];
    for (let r = 0; r < 3; r++) { for (let k = 0; k < 7; k++) { const X = 22 + k * 26.5, Y = 26 + r * 70; x.fillStyle = rng.pick(cs); x.beginPath(); x.roundRect(X, Y + (r === 2 ? 8 : 0), 18, r === 2 ? 38 : 46, 5); x.fill(); x.fillStyle = 'rgba(255,255,255,.55)'; x.fillRect(X + 3, Y + 14, 12, 12); x.fillStyle = rng.chance(.4) ? '#c8281e' : '#2060a0'; x.fillRect(X + 1, Y + 52, 16, 6); } x.fillStyle = '#b9c3cc'; x.fillRect(14, 26 + r * 70 + 62, w - 28, 3); }
    x.fillStyle = '#20242a'; x.fillRect(150, 246, 54, 30); x.fillStyle = '#5bd08a'; x.fillRect(156, 252, 34, 10); x.fillStyle = '#c7ccd2'; x.fillRect(172, 284, 26, 34); x.fillStyle = '#15181c'; x.beginPath(); x.roundRect(24, 326, w - 48, 48, 8); x.fill(); x.fillStyle = 'rgba(255,255,255,.14)'; x.fillRect(30, 331, w - 60, 12);
  }));
  // 店內背景（暖光層架）
  for (let i = 0; i < 4; i++) slot('in' + i, 420, 240, (w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ffdf9e'); g.addColorStop(1, '#c9823f'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    const cs = [['#c8412b', '#f0c24b', '#7aa14a', '#e8e0cf', '#8a4f2c'], ['#e8eef0', '#7fb2c8', '#d6604a', '#f2d9a0'], ['#8a3f2c', '#c98f4e', '#f3e3bf', '#5a6f46'], ['#d0577a', '#f2c7cf', '#5f9a52', '#f6e7a8']][i];
    for (let r = 0; r < 4; r++) { const y = 24 + r * 54; for (let X = 8; X < w - 14;) { const W = rng.range(10, 30), H = rng.range(18, 40); x.fillStyle = rng.pick(cs); x.fillRect(X, y + 42 - H, W, H); x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(X + W - 3, y + 42 - H, 3, H); X += W + rng.range(1, 6); } x.fillStyle = '#6b4325'; x.fillRect(0, y + 42, w, 6); }
    for (let k = 0; k < 4; k++) { const X = 50 + k * 106, gg = x.createRadialGradient(X, 6, 0, X, 6, 90); gg.addColorStop(0, 'rgba(255,250,220,.9)'); gg.addColorStop(1, 'rgba(255,230,170,0)'); x.fillStyle = gg; x.fillRect(X - 90, 0, 180, 96); }
  });
  // 有燈嘅窗
  for (let i = 0; i < 4; i++) slot('lit' + i, 128, 150, (w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ffe3a1'); g.addColorStop(1, '#f2ac55'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = ['rgba(255,255,255,.35)', 'rgba(196,96,60,.4)', 'rgba(120,150,90,.35)', 'rgba(255,245,220,.5)'][i];
    if (i < 3) { x.beginPath(); x.moveTo(0, 0); x.lineTo(44, 0); x.quadraticCurveTo(36, h * .6, 18, h); x.lineTo(0, h); x.fill(); x.beginPath(); x.moveTo(w, 0); x.lineTo(w - 44, 0); x.quadraticCurveTo(w - 36, h * .6, w - 18, h); x.lineTo(w, h); x.fill(); } else for (let k = 0; k < 4; k++) for (let j = 0; j < 5; j++) x.fillRect(4 + k * 31, 4 + j * 29, 27, 25);
    if (i === 1) { x.fillStyle = 'rgba(70,35,15,.75)'; x.beginPath(); x.ellipse(74, h - 18, 15, 20, 0, 0, 7); x.fill(); x.beginPath(); x.arc(74, h - 42, 10, 0, 7); x.fill(); x.beginPath(); x.moveTo(65, h - 47); x.lineTo(65, h - 60); x.lineTo(73, h - 51); x.moveTo(83, h - 47); x.lineTo(83, h - 60); x.lineTo(75, h - 51); x.fill(); }
  });
  // 門
  ['#5b3a24', '#2f4a43', '#7b2d24'].forEach((bg, i) => slot('door' + i, 128, 270, (w, h) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(0,0,0,.25)'; for (let k = 0; k < 5; k++) x.fillRect(10 + k * 24, 10, 3, h - 20); x.fillStyle = '#ffd88c'; x.fillRect(46, 26, 36, 110); x.fillStyle = bg; x.fillRect(62, 26, 4, 110); x.fillRect(46, 78, 36, 4); x.fillStyle = '#d9b45c'; x.fillRect(104, 136, 8, 34); }));
  // 捲閘
  slot('shutter', 256, 220, (w, h) => { for (let y = 0; y < h; y += 11) { const g = x.createLinearGradient(0, y, 0, y + 11); g.addColorStop(0, '#b9bcb6'); g.addColorStop(.6, '#8c918c'); g.addColorStop(1, '#5e625f'); x.fillStyle = g; x.fillRect(0, y, w, 11); } x.fillStyle = '#f5f0df'; x.fillRect(150, 92, 62, 44); text('休', 181, 115, 40, 34, '#333'); });
  // 手寫餐牌
  [['#23342b', '#fff6dc', '本日のおすすめ'], ['#f5ecd6', '#7a2a18', '定食'], ['#2b2320', '#ffcf7a', '珈琲'], ['#fff7de', '#1d4f7a', '営業中']].forEach(([bg, fg, s], i) => slot('menu' + i, 180, 270, (w, h) => { x.fillStyle = '#7a4e2a'; x.fillRect(0, 0, w, h); x.fillStyle = bg; x.fillRect(12, 12, w - 24, h - 24); text(s, w / 2, 50, w - 44, 46, fg); x.fillStyle = fg; for (let k = 0; k < 6; k++) { x.globalAlpha = .75; x.fillRect(28, 92 + k * 24, rng.range(60, 88), 6); x.fillRect(w - 58, 92 + k * 24, 28, 6); } x.globalAlpha = 1; }));
  // 海報
  slot('poster0', 128, 180, (w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#20305f'); g.addColorStop(1, '#d8522f'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = '#ffd778'; x.beginPath(); x.arc(64, 74, 30, 0, 7); x.fill(); text('夏祭り', 64, 142, 108, 40, '#fff6dc'); });
  slot('poster1', 128, 180, (w, h) => { x.fillStyle = '#fbf6e8'; x.fillRect(0, 0, w, h); x.fillStyle = '#2d2a2a'; x.beginPath(); x.ellipse(64, 108, 30, 34, 0, 0, 7); x.fill(); x.beginPath(); x.arc(64, 70, 24, 0, 7); x.fill(); x.beginPath(); x.moveTo(43, 60); x.lineTo(42, 34); x.lineTo(60, 48); x.moveTo(85, 60); x.lineTo(86, 34); x.lineTo(68, 48); x.fill(); x.fillStyle = '#f2c53d'; x.beginPath(); x.arc(55, 68, 5, 0, 7); x.arc(73, 68, 5, 0, 7); x.fill(); text('猫', 64, 18, 60, 26, '#b3261c'); text('さがし', 64, 160, 100, 24, '#222'); });
  // 路面標記
  slot('tomare', 200, 330, (w, h) => { x.clearRect(0, 0, w, h);[...'止まれ'].forEach((ch, i) => { x.save(); x.translate(w / 2, 55 + i * 110); x.scale(1.5, 1); x.fillStyle = '#e9e6da'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `104px ${SIGN_FONT}`; x.fillText(ch, 0, 4); x.restore(); }); x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 900; i++) { x.globalAlpha = rng() * .9; x.beginPath(); x.arc(rng() * w, rng() * h, rng.range(.5, 2.2), 0, 7); x.fill(); } });
  slot('manhole', 160, 160, (w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#5f5a55'; x.beginPath(); x.arc(80, 80, 78, 0, 7); x.fill(); x.strokeStyle = '#8f8880'; x.lineWidth = 4; for (const r of [70, 48, 26]) { x.beginPath(); x.arc(80, 80, r, 0, 7); x.stroke(); } for (let a = 0; a < 12; a++) { x.save(); x.translate(80, 80); x.rotate(a * Math.PI / 6); x.fillStyle = '#8f8880'; x.beginPath(); x.ellipse(0, -59, 7, 9, 0, 0, 7); x.fill(); x.restore(); } });
  slot('drain', 120, 60, (w, h) => { x.fillStyle = '#4b4b4d'; x.fillRect(0, 0, w, h); x.fillStyle = '#141416'; for (let k = 0; k < 10; k++) x.fillRect(8 + k * 11, 6, 6, h - 12); });

  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return { texture: t, uv, canvas: c };
}

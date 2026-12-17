import * as THREE from 'three';
import { Builder } from './builder.js';
import { Colliders, makeRng } from './util.js';
import { P, tree, foliage, car } from './props.js';

const WALLS = ['#efe4d0', '#e7d7bd', '#d9c7a8', '#cfd6d4', '#f1ebe0', '#c9b08e', '#b98f6c', '#dfcfc4', '#a7b3ae'];
const ROOFS = ['#4b5a6b', '#5d5a58', '#58606a', '#6b625a', '#3f5d66', '#4d5f58']; // 紅色留返畀屋企
const SHOPS = ['ramen', 'fish', 'bread', 'veg', 'cafe', 'drug', 'flower', 'tako', 'books', 'wagashi', 'izakaya', 'clean'];
const EDGE_HOUSE = ['pots', 'pots', 'bicycle', 'trash', 'bin', 'carton', 'bucket', 'cone', 'openCarton', 'vending', 'crates'];
const EDGE_SHOP = ['board', 'nobori', 'crates', 'bicycle', 'carton', 'bench', 'pots', 'vending', 'board', 'nobori', 'openCarton'];

export function buildCity(scene, mats, atlas, map) { // map = maps.js の地図。街の物はすべて root に入れ、地図を替えるときは dispose() でまとめて片付ける
  const root = new THREE.Object3D(); scene.add(root);
  const { roadsX, roadsZ, closed } = map, NX = roadsX.length - 1, NZ = roadsZ.length - 1, shops = roadsX.filter(r => r.shop); // NX × NZ = 街区の数
  const colliders = new Colliders(), b = new Builder(colliders, atlas), rng = makeRng(map.seed);
  const wires = [], keepClear = [], info = { landmarks: [], koi: [], goal: null };

  // ───── 地面 ─────
  const { x0: X0, x1: X1, z0: Z0, z1: Z1 } = map.bounds;
  for (let x = X0 - 12; x < X1 + 12; x += 13) for (let z = Z0 - 12; z < Z1 + 12; z += 13) b.at(x, 0, z, 0, () => b.quad('asphalt', [0, 0, 13, 13, 0, 13, 13, 0, 0, 0, 0, 0], [x / 5, -(z + 13) / 5, (x + 13) / 5, -(z + 13) / 5, (x + 13) / 5, -z / 5, x / 5, -z / 5], '#b9b1ab'));
  for (const S of shops) for (let z = Z0; z < Z1; z += 12.5) b.at(S.c, .006, z, 0, () => b.quad('pave', [-4, 0, 12.5, 4, 0, 12.5, 4, 0, 0, -4, 0, 0], [0, -(z + 12.5) / 2.4, 8 / 2.4, -(z + 12.5) / 2.4, 8 / 2.4, -z / 2.4, 0, -z / 2.4], '#e6b898'));

  // ───── 細部零件 ─────
  const win = (x, y, z, w, h, dark) => {
    const fr = dark ? '#4a4038' : '#e6e2d8';
    b.box('flat', x, y - .06, z + .02, w + .14, h + .12, .06, fr, { skip: 'b' }); b.box('flat', x, y - .1, z + .07, w + .2, .05, .14, fr);
    if (rng.chance(.42)) b.pic('signGlow', 'lit' + rng.int(0, 3), x, y, z + .055, w, h, '#f5e6d2');
    else b.quad('glass', [x - w / 2, y, z + .055, x + w / 2, y, z + .055, x + w / 2, y + h, z + .055, x - w / 2, y + h, z + .055], [0, 0, 1, 0, 1, 1, 0, 1], '#51616e');
    b.box('flat', x, y, z + .06, .05, h, .03, fr, { skip: 'btl' }); if (h > 1.2) b.box('flat', x, y + h * .5, z + .06, w, .04, .03, fr, { skip: 'b' });
  };
  const lantern = (x, y, z, r, c) => { b.ball('glow', x, y, z, r, c, { sy: 1.2 }); b.cyl('flat', x, y + r * 1.1, z, r * .5, r * .5, .04, '#1c1512', { n: 8 }); b.cyl('flat', x, y - r * 1.25, z, r * .5, r * .5, .04, '#1c1512', { n: 8 }); };
  // 舖頭側面：窗、喉管、冷氣、海報，唔好得一塊白牆
  const sides = (bw, bd, zf, H, fl) => { for (const s of [-1, 1]) b.at(s * bw / 2, 0, zf - bd / 2, s * Math.PI / 2, () => { for (let f = 0; f < fl; f++) for (const x of [-bd * .25, bd * .2]) win(x, 3.9 + f * 2.7, 0, 1, 1, f % 2 === 0); win(bd * .05, 1.2, 0, .8, .8, true); b.cyl('flat', -bd * .42, 0, .07, .05, .05, H, '#a79c8c', { n: 7 }); b.cyl('flat', bd * .4, 0, .06, .035, .035, H * .6, '#8c8f90', { n: 6 }); b.box('flat', bd * .32, 1.1, .08, .34, .48, .16, '#c9c7bd'); b.pic('sign', 'poster' + rng.int(0, 1), -bd * .22, .8, .012, .46, .65); b.box('block', 0, 0, .02, bd, .3, .05, '#8f897e', { ao: true }); }); };
  // 山形屋頂，cz = 屋身中心
  const gable = (w, d, y, h, o, c, cz, wall, wmat) => {
    const W = w / 2 + o, D = d / 2 + o, ye = y - o * h / (d / 2), yr = y + h, L = Math.hypot(D, yr - ye);
    b.at(0, 0, cz, 0, () => {
      b.quad('roof', [-W, ye, D, W, ye, D, W, yr, 0, -W, yr, 0], [0, 0, 2 * W / 1.8, 0, 2 * W / 1.8, L / 1.8, 0, L / 1.8], c); b.quad('roof', [W, ye, -D, -W, ye, -D, -W, yr, 0, W, yr, 0], [0, 0, 2 * W / 1.8, 0, 2 * W / 1.8, L / 1.8, 0, L / 1.8], c);
      const q = .1, so = '#8d7457'; b.quad('flat', [W, ye - q, D, -W, ye - q, D, -W, yr - q, 0, W, yr - q, 0], [0, 0, 1, 0, 1, 1, 0, 1], so, [.8, .8, .6, .6]); b.quad('flat', [-W, ye - q, -D, W, ye - q, -D, W, yr - q, 0, -W, yr - q, 0], [0, 0, 1, 0, 1, 1, 0, 1], so, [.8, .8, .6, .6]);
      b.quad('flat', [-W, ye - q, D, W, ye - q, D, W, ye, D, -W, ye, D], [0, 0, 1, 0, 1, 1, 0, 1], '#cfc4b2'); b.quad('flat', [W, ye - q, -D, -W, ye - q, -D, -W, ye, -D, W, ye, -D], [0, 0, 1, 0, 1, 1, 0, 1], '#cfc4b2');
      for (const s of [1, -1]) { const X = s * W, f = (a, e) => s > 0 ? [X, a[0], a[1], X, e[0], e[1], X, e[0] + q, e[1], X, a[0] + q, a[1]] : [X, e[0], e[1], X, a[0], a[1], X, a[0] + q, a[1], X, e[0] + q, e[1]]; b.quad('flat', f([ye - q, D], [yr - q, 0]), [0, 0, 1, 0, 1, 1, 0, 1], '#cfc4b2'); b.quad('flat', f([yr - q, 0], [ye - q, -D]), [0, 0, 1, 0, 1, 1, 0, 1], '#cfc4b2'); }
      b.box('roof', 0, yr - .06, 0, 2 * W + .05, .16, .26, c);
      const x = w / 2; b.tri(wmat, [x, y, d / 2, x, y, -d / 2, x, yr, 0], wall); b.tri(wmat, [-x, y, -d / 2, -x, y, d / 2, -x, yr, 0], wall);
    });
  };

  // ───── 建築物（本地座標：正面 z=0 向 +z，屋身向 -z 伸延）─────
  function house(w, d, opt = {}) {
    const wall = opt.wall || rng.pick(WALLS), mat = rng.pick(['plaster', 'siding', 'plaster']), wall2 = rng.chance(.5) ? wall : rng.pick(WALLS), roof = opt.roof || rng.pick(ROOFS);
    const bw = w - .9, set = opt.set || 1.7, bd = d - set - .3, zf = -set, h1 = 2.7, H = 5.3, cz = zf - bd / 2, gx = opt.gate ?? rng.pick([-1, 1]) * bw * .24, dark = rng.chance(.4);
    b.box(mat, 0, 0, cz, bw, h1, bd, wall, { ao: true }); b.box(mat === 'siding' ? 'plaster' : mat, 0, h1, cz, bw, H - h1, bd, wall2); b.box('flat', 0, h1 - .06, cz, bw + .08, .12, bd + .08, '#8a7c6a'); b.box('block', 0, 0, cz, bw + .06, .35, bd + .06, '#9b968c', { ao: true });
    gable(bw, bd, H, opt.rh || rng.range(1.2, 1.8), .5, roof, cz, wall2, 'plaster'); b.solid(0, cz, bw, bd);
    // 正面
    b.box('flat', gx, 0, zf + .28, 1.5, .14, .6, '#a39c90', { ao: true }); b.pic('sign', 'door' + (opt.door ?? rng.int(0, 2)), gx, .14, zf + .04, 1.04, 2.15); b.box('wood', gx, 2.4, zf + .4, 1.7, .09, .85, '#6d4c34', { bottom: true }); b.ball('glow', gx + .75, 1.95, zf + .1, .09, '#ffd991'); b.solid(gx, zf + .28, 1.5, .6, false);
    const wx = -Math.sign(gx) * bw * .22; win(wx, .85, zf, Math.min(1.9, bw * .34), 1.25, dark);
    for (const s of [-1, 1]) win(s * bw * .25, h1 + .75, zf, Math.min(1.5, bw * .26), 1.15, dark);
    if (rng.chance(.6)) { const q = bw * .25; b.box('flat', q, h1 + .2, zf + .4, bw * .42, .08, .8, '#d7d2c6', { bottom: true }); for (let i = 0; i < 9; i++) b.box('flat', q - bw * .2 + i * bw * .05, h1 + .28, zf + .77, .04, .75, .04, '#d7d2c6'); b.box('flat', q, h1 + 1, zf + .77, bw * .42, .05, .06, '#d7d2c6'); for (let i = 0; i < 3; i++) b.box('flat', q - .55 + i * .5, h1 + .5, zf + .72, .38, .62, .02, rng.pick(['#f4f1ea', '#8fb3cf', '#e4a2a0', '#f2da9a'])); }
    for (const s of [-1, 1]) b.at(s * bw / 2, 0, cz, s * Math.PI / 2, () => { win(-bd * .2, .95, 0, 1.1, 1, dark); win(bd * .22, h1 + .85, 0, 1.1, 1, dark); });
    if (!opt.home && rng.chance(.7)) b.at(wx + .2, 0, zf + .28, 0, () => P.ac(b));
    b.cyl('flat', -bw / 2 + .1, 0, zf + .06, .04, .04, H - .2, '#b8ad9c', { n: 6 });
    // 圍牆
    if (!opt.noFence) {
      const fh = opt.home ? .8 : rng.pick([.95, 1.2, 1.35]), hedge = !opt.home && rng.chance(.3), top = hedge ? Infinity : fh + .06, g = .62, seg = (a, e) => { if (e - a < .15) return; const x = (a + e) / 2, l = e - a; if (hedge) { b.box('block', x, 0, -.12, l, .35, .16, '#a8a294', { ao: true }); for (let t = a + .25; t < e; t += .42) foliage(b, t, .72, -.14, .34, rng.pick(['#4f7d3a', '#46713a', '#5c8840'])); } else { b.box('block', x, 0, -.12, l, fh, .14, rng.pick(['#c2bcae', '#b5afa4', '#cbbfa8']), { ao: true }); b.box('flat', x, fh, -.12, l + .02, .06, .2, '#9d978b'); } b.solid(x, -.12, l, .18, true, top); };
      seg(-w / 2 + .3, gx - g); seg(gx + g, w / 2 - .3); for (const s of [-1, 1]) b.box('block', gx + s * g, 0, -.12, .22, fh + .25, .22, '#a59d90', { ao: true }), b.solid(gx + s * g, -.12, .22, .22, true, top);
      if (opt.home) b.at(-1.5, 0, zf + .35, 0, () => P.pots(b, rng)); else if (rng.chance(.5)) b.at(-Math.sign(gx) * w * .3, 0, -.9, 0, () => tree(b, rng, rng.range(2.6, 4.2), rng.pick(['#5d8a3c', '#6f9448', '#b9773a'])));
    }
    return { gx, zf };
  }

  function shop(w, d, kind) {
    const wall = rng.pick(WALLS), H1 = 3.0, floors = rng.int(1, 2), H = H1 + floors * 2.7, bw = w - .25, bd = d - .5, rec = 1.35, zf = -.12;
    const aw = { ramen: ['#b3261c', '#f3e3c3'], fish: ['#1d5c8c', '#f2f5f5'], bread: ['#c9843c', '#fbf0d8'], veg: ['#2e7d46', '#f4f0dc'], cafe: ['#5b3a2a', '#e8d2a6'], drug: ['#2c8f83', '#f5f8f5'], flower: ['#d0708f', '#fbeef0'], tako: ['#e2571e', '#fbe9c6'], books: ['#2d4a78', '#ece3cc'], wagashi: ['#6d4766', '#f3e2d6'], izakaya: ['#33261f', '#c94b2a'], clean: ['#3f8fc0', '#f4f8fa'] }[kind];
    b.box('plaster', 0, 0, zf - rec - (bd - rec) / 2, bw, H1, bd - rec, wall, { ao: true });
    for (const s of [-1, 1]) b.box('tile', s * (bw / 2 - .16), 0, zf - rec / 2, .32, H1, rec, rng.pick(['#8c5a40', '#6f7f86', '#c9b79a']), { ao: true });
    b.box(rng.chance(.5) ? 'tile' : 'plaster', 0, H1, zf - bd / 2, bw, H - H1, bd, wall, { bottom: true }); b.box('flat', 0, H, zf - bd / 2, bw + .12, .3, bd + .12, '#8b8378');
    const iw = bw - .64; b.box('wood', 0, 0, zf - rec / 2, iw, .1, rec, '#8a6a4a'); b.pic('signGlow', 'in' + (SHOPS.indexOf(kind) % 4), 0, .1, zf - rec + .02, iw, H1 - .2, '#e6d3b8');
    b.box('glow', 0, H1 - .12, zf - .6, iw * .8, .05, .14, '#fff0cf', { bottom: true }); b.solid(0, zf - bd / 2 - .12, bw, bd);
    // 前枱
    if (kind === 'veg' || kind === 'flower') for (let i = 0; i < Math.floor(iw / 1.8); i++) b.at(-iw / 2 + .95 + i * 1.8, .02, .32, 0, () => kind === 'veg' ? P.veg(b, rng) : P.pots(b, rng));
    else if (kind === 'fish') b.at(0, 0, .3, 0, () => P.fish(b, rng));
    else { b.box('wood', -iw * .22, .1, zf - .14, iw * .5, .95, .3, aw[0], { ao: true }); b.box('wood', -iw * .22, 1.05, zf - .12, iw * .54, .05, .42, '#caa06a'); for (const x of [iw * .12, iw * .3, iw * .48]) b.box('wood', x, .1, zf - .05, .06, H1 - .7, .06, '#5a3c28'); b.box('wood', iw * .3, .1, zf - .05, iw * .4, .5, .04, '#6e4a30'); }
    const nr = { ramen: 1, tako: 1, wagashi: 2, izakaya: 3 }[kind]; if (nr !== undefined) { b.pic('sign', 'noren' + nr, iw * .28, 1.85, zf + .04, 1.6, .64); b.at(iw * .28, 0, zf + .04, Math.PI, () => b.pic('sign', 'noren' + nr, 0, 1.85, 0, 1.6, .64)); }
    // 簷篷
    const n = Math.round(bw / .42), sw = bw / n, y1 = 2.95, y0 = 2.5, out = 1.0; for (let i = 0; i < n; i++) { const a = -bw / 2 + i * sw, e = a + sw, c = aw[i % 2]; b.quad('flat', [a, y0, out, e, y0, out, e, y1, 0, a, y1, 0], [0, 0, 1, 0, 1, 1, 0, 1], c); b.quad('flat', [e, y0, out, a, y0, out, a, y1, 0, e, y1, 0], [0, 0, 1, 0, 1, 1, 0, 1], c, [.75, .75, .5, .5]); b.quad('flat', [a, y0 - .2, out, e, y0 - .2, out, e, y0, out, a, y0, out], [0, 0, 1, 0, 1, 1, 0, 1], c); b.quad('flat', [e, y0 - .2, out, a, y0 - .2, out, a, y0, out, e, y0, out], [0, 0, 1, 0, 1, 1, 0, 1], c, [.7, .7, .7, .7]); }
    b.perch(0, .48, bw, .9, 2.78, { mat: 'wood' }); // 簷篷上面係貓路：由汽水機或者疊高嘅膠箱跳上去
    const sh = Math.min(.95, bw * .16); b.box('flat', 0, 3.02, .06, sh * 4.54 + .1, sh + .1, .12, '#3a322c'); b.pic('signGlow', 's_' + kind, 0, 3.07, .125, sh * 4.54, sh, '#e9dcc8');
    for (let f = 0; f < floors; f++) for (const s of [-1, 1]) win(s * bw * .24, H1 + f * 2.7 + (f ? .8 : 1.25), zf, bw * .28, 1.05, rng.chance(.5));
    sides(bw, bd, zf, H, floors);
    const v = 'v' + rng.int(0, 8), vy = H1 + 1.05, X = -bw / 2 + .1; b.box('flat', X, vy, .5, .1, 1.7, .52, '#e8e0d0', { bottom: true }); for (const s of [-1, 1]) b.at(X, 0, .5, s * Math.PI / 2, () => b.pic('signGlow', v, 0, vy + .03, .056, .49, 1.63, '#e4d8c6'));
    if (kind === 'izakaya' || kind === 'ramen') for (let i = 0; i < 3; i++) lantern(-iw * .4 + i * .5, 2.1, .25, .17, '#e8452a');
  }

  function shutterShop(w, d) {
    const wall = rng.pick(WALLS), bw = w - .25, bd = d - .5, H = 5.6; b.box('plaster', 0, 0, -bd / 2 - .1, bw, H, bd, wall, { ao: true }); b.box('flat', 0, H, -bd / 2 - .1, bw + .1, .2, bd + .1, '#80786c'); b.solid(0, -bd / 2 - .1, bw, bd);
    sides(bw, bd, -.1, H, 1);
    const n = Math.max(1, Math.round(bw / 3)), sw = (bw - .5) / n; for (let i = 0; i < n; i++) b.pic('sign', 'shutter', -bw / 2 + .25 + sw * (i + .5), .05, -.06, sw - .15, 2.5); b.box('flat', 0, 2.65, .1, bw, .12, .5, '#8e9498', { bottom: true }); b.perch(0, .12, bw, .42, 2.78, { mat: 'metal' }); for (const s of [-1, 1]) win(s * bw * .24, 3.6, -.1, bw * .26, 1.1, true); b.pic('sign', 'poster0', bw * .3, .9, -.05, .52, .73); b.pic('sign', 'poster1', -bw * .28, .55, -.05, .4, .56);
  }

  function apartment(w, d) {
    const wall = rng.pick(['#d9cdb8', '#b7a590', '#c4c9c7', '#a98268', '#e4dccb']), fl = rng.int(3, 4), bw = w - .3, bd = d - 1.6, zf = -1.1, H = fl * 2.75; b.box('tile', 0, 0, zf - bd / 2, bw, 2.75, bd, '#8d7560', { ao: true }); b.box('tile', 0, 2.75, zf - bd / 2, bw, H - 2.75, bd, wall); b.box('flat', 0, H, zf - bd / 2, bw + .15, .45, bd + .15, '#9a9388'); b.box('flat', bw * .2, H + .45, zf - bd / 2, 1.6, 1.4, 1.6, '#c9c6bd'); b.solid(0, zf - bd / 2, bw, bd);
    b.box('flat', 0, .02, zf / 2, bw, .06, -zf, '#a8a196');
    for (let f = 1; f < fl; f++) { const y = f * 2.75; b.box('flat', 0, y - .1, zf + .5, bw, .14, 1, '#cfc7b8', { bottom: true }); b.box('tile', 0, y + .04, zf + .97, bw, .95, .07, wall); b.box('flat', 0, y + 1, zf + .97, bw, .06, .1, '#8b8378'); for (let i = 0; i < 3; i++) { const x = -bw / 3 + i * bw / 3; win(x, y + .1, zf, bw * .2, 1.9, true); if (rng.chance(.5)) for (let k = 0; k < 3; k++) b.box('flat', x - .4 + k * .4, y + 1.05, zf + .85, .32, .7, .02, rng.pick(['#f4f1ea', '#86a9c4', '#d98f86', '#f0d891', '#7d9a77'])); } }
    b.box('glow', 0, .1, zf + .01, 1.9, 2.1, .03, '#e9b877'); b.box('flat', 0, .1, zf + .04, .06, 2.1, .04, '#40362e'); for (const s of [-1, 1]) b.box('flat', s * .95, .1, zf + .04, .08, 2.15, .06, '#40362e'); b.box('flat', 0, 2.25, zf + .5, 2.5, .16, 1, '#5b4c3f', { bottom: true });
    for (const s of [-1, 1]) { win(s * bw * .33, 1, zf, bw * .2, 1.1, true); b.box('block', s * bw * .33, 0, zf + .75, bw * .24, .4, .4, '#8d7b68', { ao: true }); for (let i = 0; i < 4; i++) foliage(b, s * bw * .33 - .6 + i * .4, .55, zf + .75, .28, '#4f7d3a'); b.solid(s * bw * .33, zf + .75, bw * .24, .4); }
  }

  // 欄：喺街區一邊排一列建築，dir = 向西(-1)／向東(1)
  function column(x, z0, z1, d, dir, kinds) {
    const n = kinds.length, w = (z1 - z0) / n;
    kinds.forEach((k, i) => { const z = z0 + w * (i + .5); b.at(x, 0, z, dir * Math.PI / 2, () => { if (k === 'house') house(w, d); else if (k === 'apt') apartment(w, d); else if (k === 'shutter') shutterShop(w, d); else if (k === 'home') home(w, d); else if (k === 'sentoB') sento(w, d); else shop(w, d, k); }); });
  }

  function home(w, d) {
    const { gx, zf } = house(w, d, { wall: '#f6ead0', roof: '#ff5230', gate: 1.1, door: 2, set: 2.4, rh: 2, home: true });
    // 貓門、腳氈、飯碗、門燈
    b.box('flat', gx + .3, .16, zf + .06, .3, .3, .03, '#f5efe0'); b.box('glow', gx + .3, .19, zf + .08, .22, .23, .01, '#ffcf7d'); b.box('soil', gx, .141, zf + .3, 1, .02, .42, '#b5533a'); b.cyl('paint', gx - .95, 0, zf + .4, .11, .13, .06, '#3f7fb5', { n: 14 }); b.ball('flat', gx - .95, .055, zf + .4, .09, '#8a5230', { sy: .4 });
    for (const s of [-1, 1]) lantern(gx + s * .62, 1.45, -.12, .16, '#ffc35a');
    const g = b.world(gx, 0, zf + .75), gt = b.world(gx, 0, .6), dr = b.world(gx, 0, zf); info.goal = { x: g.x, z: g.z, r: 1.15, gate: gt, door: dr };
    // 鯉魚旗：成個街區最高嘅路標，喺遠處都見到
    const px = w / 2 - .9; b.at(px, 0, -1.2, 0, () => { b.cyl('metal', 0, 0, 0, .06, .035, 11.5, '#eeeae0', { n: 8 }); b.ball('glow', 0, 11.6, 0, .17, '#ffd25e'); b.solidC(0, 0, .09); for (let i = 0; i < 3; i++) info.koi.push({ p: b.world(0, 10.7 - i * 1.5, 0), i }); });
    info.landmarks.push({ id: 'home', p: b.world(0, 8, -d / 2) }); const c = b.world(0, 0, 0); keepClear.push([c.x, c.z, w * .55]);
  }

  function sento(w, d) {
    const bw = w - .8, bd = d - 2, zf = -1.4, cz = zf - bd / 2; b.box('wood', 0, 0, cz, bw, 3.6, bd, '#7c573a', { ao: true }); b.box('plaster', 0, 2.5, cz, bw + .03, 1.1, bd + .03, '#f1e7d2'); gable(bw, bd, 3.6, 2.4, .8, '#46525e', cz, '#f1e7d2', 'plaster'); b.solid(0, cz, bw, bd);
    b.at(0, 0, zf + 1, 0, () => { b.box('wood', -1.5, 0, 0, .2, 2.7, .2, '#6b4830'); b.box('wood', 1.5, 0, 0, .2, 2.7, .2, '#6b4830'); b.solid(-1.5, 0, .2, .2); b.solid(1.5, 0, .2, .2); gable(3.4, 2, 2.75, .95, .25, '#46525e', -.3, '#f1e7d2', 'plaster'); b.pic('signGlow', 'sento', 0, 2.85, .74, 1.9, .5, '#e8dcc4'); b.pic('sign', 'noren0', 0, 1.75, .02, 2.6, .95); });
    b.box('glow', 0, .1, zf + .01, 2.4, 2.3, .03, '#efb469'); for (const x of [-1.2, -.4, .4, 1.2]) b.box('wood', x, .1, zf + .04, .08, 2.3, .06, '#5a3c28'); for (const s of [-1, 1]) win(s * bw * .34, 1.1, zf, bw * .18, 1.2, true);
    b.at(-bw * .32, 0, -d + 1.6, 0, () => { b.cyl('tile', 0, 0, 0, .75, .48, 17, '#b5492f', { n: 18, ao: true }); b.cyl('flat', 0, 16.6, 0, .54, .54, .5, '#efe6d6', { n: 18 }); b.cyl('flat', 0, 12.4, 0, .6, .59, .5, '#efe6d6', { n: 18 }); b.solidC(0, 0, .8); }); info.landmarks.push({ id: 'sento', p: b.world(0, 8, -d / 2), gate: b.world(0, 0, .5) });
  }

  // ───── 特別街區 ─────
  function shrine(x0, x1, z0, z1) {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; b.at(cx, 0, cz, 0, () => b.box('soil', 0, 0, 0, x1 - x0, .03, z1 - z0, '#c8b896'));
    // 向東入口
    b.at(x1, 0, cz, Math.PI / 2, () => {
      const D = x1 - x0; b.box('block', 0, .02, -D * .33, 2.2, .04, D * .66, '#b9b3a6');
      const torii = (z, s) => b.at(0, 0, z, 0, () => { const r = '#d2391f'; for (const q of [-1, 1]) { b.cyl('paint', q * 1.55 * s, 0, 0, .17 * s, .14 * s, 3.4 * s, r, { n: 14, ao: true }); b.cyl('flat', q * 1.55 * s, 0, 0, .21 * s, .2 * s, .4 * s, '#26201d', { n: 14 }); b.solidC(q * 1.55 * s, 0, .2 * s); } b.box('paint', 0, 2.65 * s, 0, 3.7 * s, .22 * s, .16 * s, r, { bottom: true }); b.box('paint', 0, 3.35 * s, 0, 4.4 * s, .24 * s, .26 * s, r, { bottom: true }); b.box('flat', 0, 3.59 * s, 0, 4.7 * s, .12 * s, .34 * s, '#26201d', { bottom: true }); b.box('flat', 0, 2.87 * s, .02, .4 * s, .48 * s, .16 * s, '#26201d'); });
      torii(-.6, 1.15); torii(-4, .9); torii(-5.6, .9); torii(-7.2, .9);
      b.at(0, 0, -D + 5.6, 0, () => { b.box('block', 0, 0, -1.8, 6, .5, 4.6, '#a8a194', { ao: true }); b.box('wood', 0, .5, -2, 4.6, 2.6, 3.6, '#8c4a2c', { ao: true }); gable(4.6, 3.6, 3.1, 2.1, 1, '#3f6a5c', -2, '#e8dcc4', 'plaster'); b.box('glow', 0, .6, -.19, 1.7, 1.7, .02, '#f0b25e'); for (const x of [-.85, -.28, .28, .85]) b.box('wood', x, .6, -.17, .06, 1.7, .04, '#5a2c1a'); b.box('wood', 0, .5, .15, 1.2, .5, .4, '#6b4128'); b.ball('paint', 0, 2.5, .2, .16, '#e0a93a'); b.cyl('flat', 0, 1.1, .2, .035, .035, 1.35, '#e9dcc0'); b.solid(0, -1.8, 6, 4.6); });
      for (const z of [-2.4, -8.6]) for (const s of [-1, 1]) b.at(s * 2.1, 0, z, 0, () => { b.box('block', 0, 0, 0, .5, .2, .5, '#a49d90', { ao: true }); b.cyl('block', 0, .2, 0, .13, .11, .75, '#b0a99b', { n: 8 }); b.box('block', 0, .95, 0, .42, .1, .42, '#a49d90'); b.box('glow', 0, 1.05, 0, .26, .26, .26, '#ffc56a'); b.box('block', 0, 1.31, 0, .56, .1, .56, '#98917f'); b.box('block', 0, 1.41, 0, .26, .14, .26, '#98917f'); b.solidC(0, 0, .26); });
      for (const [x, z, h] of [[-6, -2, 7], [6.2, -3, 6.4], [-6.5, -8, 8], [6.6, -9, 7.4], [-5.6, -14, 8.2], [6, -15, 8], [4.4, -5.6, 5]]) b.at(x, 0, z, 0, () => tree(b, rng, h, rng.pick(['#47703a', '#3f6636', '#587f3e'])));
      const W = z1 - z0; for (const s of [-1, 1]) { const l = W / 2 - 2.3, x = s * (2.3 + l / 2); b.box('block', x, 0, -.12, l, .75, .3, '#b1aa9c', { ao: true }); b.box('flat', x, .75, -.12, l, .07, .4, '#9c9587'); b.solid(x, -.12, l, .32, true, .82); }
    });
    for (const [x, z, w, d] of [[cx, z0 + .1, x1 - x0, .16], [cx, z1 - .1, x1 - x0, .16]]) b.at(x, 0, z, 0, () => { b.box('block', 0, 0, 0, w, 1.2, d, '#b1aa9c', { ao: true }); b.solid(0, 0, w, .2, true, 1.2); });
    b.at(x0 + .1, 0, cz, 0, () => { b.box('block', 0, 0, 0, .16, 1.2, z1 - z0, '#b1aa9c', { ao: true }); b.solid(0, 0, .2, z1 - z0, true, 1.2); });
    info.landmarks.push({ id: 'shrine', p: new THREE.Vector3(cx, 6, cz), gate: new THREE.Vector3(x1 + .5, 0, cz) });
  }

  function park(x0, x1, z0, z1) {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, W = x1 - x0, D = z1 - z0; b.at(cx, 0, cz, 0, () => {
      b.box('soil', 0, 0, 0, W, .03, D, '#8fa35e'); b.box('soil', 0, .005, 0, W * .62, .035, D * .62, '#d9c08e'); b.box('soil', -W / 2 + 2, .006, 0, 5, .036, 2.4, '#d9c08e'); b.box('soil', 0, .006, D / 2 - 2, 2.4, .036, 5, '#d9c08e');
      for (const [x, z, l, r] of [[-W / 2 + .3, -D / 4 - .8, D / 2 - 1.6, 1], [-W / 2 + .3, D / 4 + .8, D / 2 - 1.6, 1], [W / 2 - .3, 0, D, 1], [0, -D / 2 + .3, W, 0], [-W / 4 - .8, D / 2 - .3, W / 2 - 1.6, 0], [W / 4 + .8, D / 2 - .3, W / 2 - 1.6, 0]]) { for (let t = -l / 2 + .3; t < l / 2; t += .5) foliage(b, x + (r ? 0 : t), .42, z + (r ? t : 0), .4, rng.pick(['#4f7d3a', '#588740', '#446f35'])); b.solid(x, z, r ? .55 : l, r ? l : .55); }
      // 滑梯
      b.at(-2.5, .03, -2.5, .5, () => { b.box('paint', 0, 1.5, 0, 1, .08, 1, '#2f76b8', { bottom: true }); for (const x of [-.45, .45]) for (const z of [-.45, .45]) { b.cyl('paint', x, 0, z, .04, .04, 2.2, '#e0b02e'); b.solidC(x, z, .06); } b.geo('paint', new THREE.BoxGeometry(.6, .05, 2.9), 0, .86, 1.75, '#e2502c', { rx: .52 }); for (const s of [-1, 1]) b.geo('paint', new THREE.BoxGeometry(.05, .2, 2.9), s * .3, .95, 1.75, '#e0b02e', { rx: .52 }); for (let i = 0; i < 5; i++) b.box('metal', 0, .25 + i * .28, -.5, .7, .04, .05, '#ddd'); const e = b.world(0, 0, 3.35); b.perch(0, 0, .8, .8, 1.6, { mat: 'metal', slide: { x: e.x, z: e.z } }); });
      // 鞦韆
      b.at(3, .03, 2.5, 0, () => { for (const x of [-1.6, 1.6]) for (const s of [-1, 1]) { b.geo('paint', new THREE.CylinderGeometry(.035, .035, 2.3, 8), x, 1.08, s * .38, '#3e8a5c', { rx: s * -.34 }); b.solidC(x, s * .75, .06); } b.geo('paint', new THREE.CylinderGeometry(.035, .035, 3.3, 8), 0, 2.15, 0, '#3e8a5c', { rz: Math.PI / 2 }); for (const x of [-.7, .7]) { b.box('wood', x, .42, 0, .5, .04, .2, '#a06d3c', { bottom: true }); for (const s of [-1, 1]) b.cyl('metal', x + s * .22, .45, 0, .008, .008, 1.7, '#aaa', { n: 4 }); } });
      for (const [x, z, h] of [[-W / 2 + 2, -D / 2 + 2, 6], [W / 2 - 2, -D / 2 + 2.4, 7], [W / 2 - 2, D / 2 - 2.2, 6], [-W / 2 + 2.4, D / 2 - 2.6, 5.4], [1.5, -D / 2 + 2, 6.4]]) b.at(x, .03, z, 0, () => tree(b, rng, h, rng.pick(['#6b9a45', '#e0a03c', '#c9652f', '#5d8a3c'])));
      b.at(4.5, .03, -3, -.6, () => P.bench(b)); b.at(-4, .03, 4, 1.57, () => P.bench(b));
    }); info.landmarks.push({ id: 'park', p: new THREE.Vector3(cx, 5, cz), gate: new THREE.Vector3(cx, 0, z1 + .5) });
  }

  function parking(x0, x1, z0, z1, sL, sR) { // sL / sR = 西 / 東の道が商店街か。建物を商店街の側に置く
    const cx = (x0 + x1) / 2, n = 3, cs = ['#f0eee8', '#a9342a', '#3c5a78', '#d8d2c4', '#2d2f33', '#7fa08c', '#e0b94f'];
    // 半邊停車場，半邊樓
    const open = sL ? 1 : sR ? -1 : cx < 0 ? -1 : 1, xm = cx, zA = z0 + .2, zB = z1 - .2; column(open < 0 ? x1 : x0, z0, z1, (x1 - x0) / 2 - .5, -open, !(open < 0 ? sR : sL) ? ['apt', 'house'] : ['izakaya', 'shutter', 'tako']);
    const ex = open < 0 ? x0 : x1; for (let i = 0; i <= n * 2; i++) { const z = zA + .6 + i * (zB - zA - 1.2) / (n * 2); b.at(ex - open * 2.7, .008, z, 0, () => b.box('flat', 0, 0, 0, 4.4, .004, .1, '#dcd8cc')); if (i < n * 2 && i !== 2) b.at(ex - open * 2.8, 0, z + (zB - zA - 1.2) / (n * 4), open * Math.PI / 2 * rng.pick([1, -1]), () => { if (rng.chance(.85)) car(b, rng.pick(cs), rng.pick(['van', 'sedan'])); }); }
    b.at(xm, 0, (z0 + z1) / 2, 0, () => { b.box('block', 0, 0, 0, .15, 1.1, z1 - z0 - .4, '#b5afa2', { ao: true }); b.solid(0, 0, .2, z1 - z0 - .4, true, 1.1); });
    b.at(ex - open * .4, 0, z0 + .7, open * Math.PI / 2, () => P.vending(b, rng));
  }

  // ───── 放街區 ─────
  let si = 0; const nextShop = () => SHOPS[si++ % SHOPS.length];
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const x0 = roadsX[i].c + roadsX[i].w / 2, x1 = roadsX[i + 1].c - roadsX[i + 1].w / 2, z0 = roadsZ[j].c + roadsZ[j].w / 2, z1 = roadsZ[j + 1].c - roadsZ[j + 1].w / 2, k = map.blocks[j][i], W = x1 - x0, D = z1 - z0;
    // 路緣 + 去水渠
    b.at((x0 + x1) / 2, 0, (z0 + z1) / 2, 0, () => {
      b.box('block', 0, 0, 0, W, .012, D, '#a29c92'); for (const s of [-1, 1]) { b.box('flat', s * (W / 2 + .14), 0, 0, .28, .016, D + .56, '#a09b94'); b.box('flat', 0, 0, s * (D / 2 + .14), W, .016, .28, '#a09b94'); }
      for (let t = -D / 2 + 1; t < D / 2; t += 3.4) for (const s of [-1, 1]) b.decal('drain', s * (W / 2 + .14), .019, t, .26, .5);
    });
    if (k === 'shrine') { shrine(x0, x1, z0, z1); continue; }
    if (k === 'park') { park(x0, x1, z0, z1); continue; }
    if (k === 'parking') { parking(x0, x1, z0, z1, roadsX[i].shop, roadsX[i + 1].shop); continue; }
    const alley = rng.range(.95, 1.2), d = (W - alley) / 2, H = 'house', sL = roadsX[i].shop, sR = roadsX[i + 1].shop, three = () => [nextShop(), rng.chance(.3) ? 'shutter' : nextShop(), nextShop()];
    const L = k === 'homeW' ? ['home', H] : sL ? three() : rng.pick([[H, H], [H, 'apt'], [H, H]]), R = k === 'home' ? ['home', H] : k === 'sento' ? ['sentoB', nextShop()] : sR ? three() : rng.pick([[H, H], ['apt', H], [H, H]]);
    column(x0, z0, z1, d, -1, L); column(x1, z0, z1, d, 1, R);
    // 貓路：屋同屋之間嘅窄巷
    b.at((x0 + x1) / 2, 0, (z0 + z1) / 2, 0, () => { for (let t = -D / 2 + 2.5; t < D / 2 - 2; t += rng.range(3, 5)) b.at(rng.pick([-1, 1]) * alley * .33, 0, t, rng.pick([0, 1.57]), () => rng.pick([P.bucket, P.bucket, P.openCarton])(b, rng)); });
  }

  // ───── 外圍一圈樓，包住成個街區 ─────
  const ring = (n, f) => { for (let i = 0; i < n; i++) f(i); }, RK = () => rng.pick(['house', 'house', 'apt', 'house']);
  const put = (x, z, ry, w, k) => b.at(x, 0, z, ry, () => k === 'apt' ? apartment(w, 9) : k === 'house' ? house(w, 8.5) : shop(w, 8.5, k));
  const RZ = Math.round((Z1 - Z0) / 9.6), RX = Math.round((X1 - X0) / 9.6); // 1 棟の幅は約 9.6m
  ring(RZ, (i) => { const w = (Z1 - Z0) / RZ, z = Z0 + w * (i + .5); put(X0, z, Math.PI / 2, w, RK()); put(X1, z, -Math.PI / 2, w, RK()); });
  ring(RX, (i) => { const w = (X1 - X0) / RX, x = X0 + w * (i + .5), s = shops.some(q => Math.abs(x - q.c) < 6); put(x, Z0, 0, w, s ? nextShop() : RK()); put(x, Z1, Math.PI, w, s ? nextShop() : RK()); });
  colliders.box(X0 - 12, X0 - 2, Z0 - 12, Z1 + 12); colliders.box(X1 + 2, X1 + 12, Z0 - 12, Z1 + 12); colliders.box(X0 - 12, X1 + 12, Z0 - 12, Z0 - 2); colliders.box(X0 - 12, X1 + 12, Z1 + 2, Z1 + 12);

  // ───── 電線杆 + 電線 ─────
  const pole = (x, z, sx, lamp) => b.at(x, 0, z, 0, () => { b.cyl('block', 0, 0, 0, .16, .11, 8.6, '#aaa396', { n: 12, ao: true }); b.cyl('flat', 0, .5, 0, .163, .158, 1.1, '#e2b21f', { n: 12 }); for (let i = 0; i < 3; i++) b.cyl('flat', 0, .6 + i * .36, 0, .166, .163, .16, '#26241f', { n: 12 }); b.box('flat', 0, 7.6, 0, 1.7, .09, .09, '#77736a'); b.box('flat', 0, 8.2, 0, 1.3, .09, .09, '#77736a'); b.cyl('flat', sx * .34, 6.2, 0, .22, .22, .75, '#8d9190', { n: 12 }); if (lamp) { b.box('flat', sx * .5, 4.7, 0, 1, .05, .05, '#77736a'); b.box('glow', sx * .95, 4.62, 0, .5, .08, .18, '#fff2cf', { bottom: true }); } b.pic('sign', 'poster' + rng.int(0, 1), 0, 1.65, .165, .25, .34); b.solidC(0, 0, .17); });
  const wire = (a, c, y, off) => { let p = null; for (let i = 0; i <= 10; i++) { const t = i / 10, q = [a[0] + (c[0] - a[0]) * t + off[0], y - Math.sin(t * Math.PI) * .55, a[1] + (c[1] - a[1]) * t + off[1]]; if (p) wires.push(...p, ...q); p = q; } };
  roadsX.forEach((r, i) => { const side = i % 2 ? 1 : -1, x = r.c + side * (r.w / 2 - .34); let prev = null; for (let z = Z0 + 6; z < Z1; z += 17.4) { if (roadsZ.some(q => Math.abs(q.c - z) < q.w / 2 + .3)) z += 4; pole(x, z, -side, true); if (prev) for (const o of [-.75, -.3, .3, .75]) wire([x, prev], [x, z], Math.abs(o) > .5 ? 7.7 : 8.3, [o, 0]); prev = z; keepClear.push([x, z, .5]); } });
  roadsZ.forEach((r, i) => { const side = i % 2 ? 1 : -1, z = r.c + side * (r.w / 2 - .34); let prev = null; for (const x of map.poles) { pole(x, z, 0, false); if (prev !== null) for (const o of [-.4, .4]) wire([prev, z], [x, z], 7.2, [0, o]); prev = x; keepClear.push([x, z, .5]); } });

  // ───── 商店街：牌坊 + 燈籠 ─────
  for (const S of shops) for (const z of map.arches) b.at(S.c, 0, z, 0, () => { for (const s of [-1, 1]) { b.cyl('paint', s * 3.75, 0, 0, .15, .13, 5.4, '#2f6f5e', { n: 14, ao: true }); b.solidC(s * 3.75, 0, .17); b.ball('glow', s * 3.75, 5.6, 0, .24, '#ffe2a3'); } b.box('paint', 0, 4.3, 0, 7.8, 1.1, .22, '#a52a17', { bottom: true }); for (const r of [0, Math.PI]) b.at(0, 0, 0, r, () => b.pic('signGlow', 'arch', 0, 4.36, .12, 7.5, .98, '#f3e6d2')); b.box('paint', 0, 5.4, 0, 7.9, .1, .4, '#2f6f5e', { bottom: true }); });
  const LC = ['#f2683c', '#ffd27a', '#f7ecd2', '#e8452a']; for (const S of shops) for (let z = Z0 + 5, k = 0; z < Z1 - 3; z += 6.2, k++) { if (map.arches.some(a => Math.abs(z - a) < 1.6)) continue; let p = null; for (let i = 0; i <= 8; i++) { const t = i / 8, q = [S.c - 4 + 8 * t, 4.5 - Math.sin(t * Math.PI) * .6, z]; if (p) wires.push(...p, ...q); p = q; if (i > 0 && i < 8) b.at(q[0], q[1], q[2], 0, () => lantern(0, -.2, 0, .13, LC[(i + k) % 4])); } }

  // ───── 路面標記 ─────
  roadsX.forEach((r, i) => roadsZ.forEach((q, j) => { if (r.shop) return; const a = j > 0 && rng.chance(.5); if (a) b.at(r.c - r.w * .22, 0, q.c - q.w / 2 - 2.4, Math.PI, () => b.decal('tomare', 0, .012, 0, 1.5, 2.5)); if (a) b.at(r.c - r.w * .22, 0, q.c - q.w / 2 - .7, 0, () => b.box('flat', 0, 0, 0, 2.2, .012, .28, '#dcd8cc')); if (rng.chance(.6)) b.at(r.c + rng.range(-1, 1), 0, q.c + rng.range(4, 9), 0, () => b.decal('manhole', 0, .011, 0, .66, .66)); }));
  for (const S of shops) for (const q of roadsZ.slice(1, -1)) for (let k = 0; k < 8; k++) b.at(S.c - 3.5 + k, 0, q.c + q.w / 2 + 1.2, 0, () => b.box('flat', 0, .006, 0, .5, .006, 2.2, '#e4e0d4'));

  // ───── 沿路雜物 ─────
  keepClear.push(...map.clear);
  const clear = (x, z, r) => !keepClear.some(k => (k[0] - x) ** 2 + (k[1] - z) ** 2 < (k[2] + r) ** 2);
  const drop = (name, x, z, ry) => { if (!clear(x, z, .5)) return false; b.at(x, 0, z, ry, () => P[name](b, rng)); keepClear.push([x, z, .65]); return true; };
  const strip = (ax, r, q0, q1, shopSide) => { // 一段路
    const len = q1 - q0; for (const s of [-1, 1]) for (let t = q0 + rng.range(.8, 2.4); t < q1 - .8; t += shopSide ? rng.range(1.9, 3.8) : rng.range(1.7, 4.2)) {
      const name = rng.pick(shopSide ? EDGE_SHOP : EDGE_HOUSE), off = r.c + s * (r.w / 2 - (shopSide ? 1.15 : .46)), face = ax === 'x' ? (s > 0 ? -Math.PI / 2 : Math.PI / 2) : (s > 0 ? Math.PI : 0), turn = name === 'bicycle' ? Math.PI / 2 + rng.range(-.12, .12) : 0; drop(name, ax === 'x' ? off : t, ax === 'x' ? t : off, face + turn); }
    // 路中心都有雜物，逼玩家左閃右避（一定留一邊俾人行）
    if (rng.chance(.92) && len > 10) { const s = rng.pick([-1, 1]), t0 = rng.range(q0 + 3, q1 - 5), n = rng.int(3, 5); for (let i = 0; i < n; i++) { const o = r.c + s * rng.range(.1, r.w / 2 - 1), t = t0 + i * rng.range(.6, 1.1); drop(rng.pick(['carton', 'cone', 'crates', 'openCarton', 'cone', 'trash']), ax === 'x' ? o : t, ax === 'x' ? t : o, rng() * 6.3); } }
  };
  roadsX.forEach((r, i) => { for (let j = 0; j < NZ; j++) { const a = roadsZ[j].c + roadsZ[j].w / 2, e = roadsZ[j + 1].c - roadsZ[j + 1].w / 2; if (closed.some(c => c[0] === i && c[1] === j)) { for (const z of [a + .6, e - .6]) for (const o of [-1.3, .75]) b.at(r.c + o, 0, z, 0, () => P.barricade(b)); b.at(r.c - .3, 0, (a + e) / 2, 0, () => { b.box('soil', 0, .005, 0, 2.6, .02, 5, '#8a6a48'); b.geo('soil', new THREE.ConeGeometry(1, .7, 14), .5, .33, -1, '#8a6a48'); b.solidC(.5, -1, .7); }); for (let k = 0; k < 5; k++) drop('cone', r.c + rng.range(-1.7, 1.7), a + 2 + k * 3, 0); continue; } strip('x', r, a, e, r.shop); } });
  roadsZ.forEach((r) => { for (let i = 0; i < NX; i++) strip('z', r, roadsX[i].c + roadsX[i].w / 2, roadsX[i + 1].c - roadsX[i + 1].w / 2, false); });
  // 路邊泊車（可以鑽車底避開路人）
  for (const [x, z, ry, c, k] of map.cars) b.at(x, 0, z, ry, () => car(b, c, k));
  for (const [x, z] of map.posts) b.at(x, 0, z, x < 0 ? Math.PI / 2 : -Math.PI / 2, () => P.postbox(b));

  // 圍住街區嘅遠處民居：淨係俯瞰時見到，所以只用最簡單嘅盒
  b.at(0, -.06, 0, 0, () => { const [x, z] = [map.far[0] + 110, map.far[1] + 120]; b.quad('flat', [-x, 0, z, x, 0, z, x, 0, -z, -x, 0, -z], [0, 0, 1, 0, 1, 1, 0, 1], '#8d8078'); });
  b.single = true; for (let x = -map.far[0]; x < map.far[0] + 2; x += 12.5) for (let z = -map.far[1]; z < map.far[1]; z += 12) { if (x > X0 - 17 && x < X1 + 14 && z > Z0 - 16 && z < Z1 + 14) continue; if (rng.chance(.16)) continue; b.at(x + rng.range(0, 2), 0, z + rng.range(0, 2), rng.pick([0, Math.PI / 2]), () => { const h = rng.range(4, 7), w = rng.range(7, 9.5), d = rng.range(6, 8.5), c = rng.pick(ROOFS); b.box('flat', 0, 0, 0, w, h, d, rng.pick(WALLS)); b.quad('roof', [-w / 2 - .4, h - .2, d / 2 + .5, w / 2 + .4, h - .2, d / 2 + .5, w / 2 + .4, h + 1.6, 0, -w / 2 - .4, h + 1.6, 0], [0, 0, 5, 0, 5, 3, 0, 3], c); b.quad('roof', [w / 2 + .4, h - .2, -d / 2 - .5, -w / 2 - .4, h - .2, -d / 2 - .5, -w / 2 - .4, h + 1.6, 0, w / 2 + .4, h + 1.6, 0], [0, 0, 5, 0, 5, 3, 0, 3], c); }); } b.single = false;

  const stats = b.build(root, mats);
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3)); const wireMesh = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: '#2a2530', transparent: true, opacity: .8 })); root.add(wireMesh);

  // 鯉魚旗（會飄）
  const koi = info.koi.map(({ p, i }) => {
    const L = 2.6 - i * .45, R = .34 - i * .05, g = new THREE.CylinderGeometry(R * .62, R, L, 12, 14, true); g.rotateZ(Math.PI / 2); g.translate(-L / 2 - .1, 0, 0); const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'), base = ['#26303c', '#c9301f', '#2b6cab'][i]; x.fillStyle = base; x.fillRect(0, 0, 256, 64); x.fillStyle = '#f7efe0'; for (let k = 0; k < 7; k++) for (let m = 0; m < 3; m++) { x.beginPath(); x.arc(60 + k * 26, 8 + m * 22 + (k % 2) * 11, 8, 0, 7); x.fill(); } x.fillStyle = base; for (let k = 0; k < 7; k++) for (let m = 0; m < 3; m++) { x.beginPath(); x.arc(56 + k * 26, 8 + m * 22 + (k % 2) * 11, 8, 0, 7); x.fill(); } x.fillStyle = '#fff'; x.fillRect(0, 0, 14, 64); for (const y of [16, 48]) { x.beginPath(); x.arc(30, y, 9, 0, 7); x.fill(); } x.fillStyle = '#111'; for (const y of [16, 48]) { x.beginPath(); x.arc(30, y, 5, 0, 7); x.fill(); }
    const pos = g.attributes.position, uv = g.attributes.uv; for (let k = 0; k < pos.count; k++) uv.setXY(k, (-pos.getX(k) - .1) / L, (Math.atan2(pos.getZ(k), pos.getY(k)) / Math.PI * .5 + .5)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapT = THREE.RepeatWrapping; const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide, emissive: '#553322', emissiveMap: t })); m.position.copy(p); m.castShadow = true; m.userData = { base: pos.array.slice(), L, i }; root.add(m); return m;
  });
  const update = (time) => { for (const m of koi) { const a = m.geometry.attributes.position, o = m.userData.base; for (let k = 0; k < a.count; k++) { const u = (-o[k * 3] - .1) / m.userData.L; a.setY(k, o[k * 3 + 1] + Math.sin(u * 5 - time * 4 + m.userData.i) * .16 * u); a.setZ(k, o[k * 3 + 2] + Math.sin(u * 4 - time * 3.1 + m.userData.i * 2) * .22 * u); } a.needsUpdate = true; m.geometry.computeVertexNormals(); } };
  const dispose = () => { scene.remove(root); root.traverse(o => o.geometry?.dispose()); wireMesh.material.dispose(); for (const m of koi) { m.material.map.dispose(); m.material.dispose(); } }; // 建物の材質は次の地図でも使うので残す
  return { map, dispose, colliders, info, stats, update, wires: wireMesh };
}

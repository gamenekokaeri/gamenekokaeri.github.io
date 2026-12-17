import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// 街上嘅雜物。每個函數都喺本地原點畫一件嘢，同時登記碰撞。
// 想畀貓跳得上：solid() 加高度同 { perch: 'pad' }；太矮唔使企上去、淨係跳過就得嘅：solidC() 加高度。
// 想加新雜物：照抄一個函數，再加入 city.js 嘅 EDGE_HOUSE / EDGE_SHOP 名單。

const raw = new THREE.IcosahedronGeometry(1, 4); raw.deleteAttribute('normal'); raw.deleteAttribute('uv');
const ico = mergeVertices(raw);
function raw4() { return ico; }
const icoS = mergeVertices((() => { const g = new THREE.IcosahedronGeometry(1, 2); g.deleteAttribute('normal'); g.deleteAttribute('uv'); return g; })());
for (const ico of [icoS, raw4()]) { // 將樹葉球整到凹凸不平
  const p = ico.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + .12 * Math.sin(v.x * 6 + v.y * 3) * Math.cos(v.z * 6 - v.y * 5) + .09 * Math.sin(v.y * 15 + v.x * 11) * Math.sin(v.z * 14 + v.x * 4); v.multiplyScalar(k); p.setXYZ(i, v.x, v.y, v.z); }
  ico.computeVertexNormals();
}
export function foliage(b, x, y, z, r, color, squash = .85) {
  const g = r > .45 ? ico : icoS, p = g.attributes.position; // 細棵嘅用簡化版
  b.geo('leaf', g, x, y, z, color, { sx: r, sy: r * squash, sz: r, ry: x * 3 + z, shade: (i) => { const l = Math.hypot(p.getX(i), p.getY(i), p.getZ(i)); return (.5 + .42 * (p.getY(i) * .5 + .5)) * (1 + (l - 1) * 3.2); } });
}
export function tree(b, rng, h = 5, color = '#5d8a3c', trunk = '#5a4230') {
  b.cyl('wood', 0, 0, 0, .2, .12, h * .6, trunk, { ao: true });
  b.solidC(0, 0, .22);
  const n = rng.int(5, 7);
  for (let i = 0; i < n; i++) { const a = i / n * 6.3 + rng(), r = i ? h * .2 : 0; foliage(b, Math.cos(a) * r, h * (.6 + rng() * .28), Math.sin(a) * r, h * rng.range(.17, .25), color); }
}

export const P = {
  carton(b, rng) { // 紙箱
    const n = rng.int(1, 3); let y = 0, w = rng.range(.42, .6), d = rng.range(.36, .5);
    for (let i = 0; i < n; i++) { const h = rng.range(.26, .4); b.at(rng.range(-.04, .04), y, 0, i ? rng.range(-.25, .25) : 0, () => { b.box('flat', 0, 0, 0, w, h, d, rng.pick(['#c39a63', '#b98c55', '#cda873']), { ao: i === 0 }); b.box('flat', 0, h, 0, .06, .004, d, '#e0cfa4'); b.box('flat', 0, h * .4, d / 2, w * .3, h * .22, .004, '#7c5a34'); }); y += h; w *= .86; d *= .86; }
    b.solid(0, 0, .55, .5, true, y, { perch: 'pad', mat: 'carton' });
  },
  openCarton(b, rng) { // 打開咗嘅紙箱，貓會鍾意
    const w = .55, d = .45, h = .3, c = '#c39a63'; b.box('flat', 0, 0, -d / 2, w, h, .02, c, { ao: true }); b.box('flat', 0, 0, d / 2, w, h, .02, c, { ao: true }); b.box('flat', -w / 2, 0, 0, .02, h, d, c, { ao: true }); b.box('flat', w / 2, 0, 0, .02, h, d, c, { ao: true });
    b.box('flat', 0, .01, 0, w, .01, d, '#8f6c3f'); b.geo('flat', new THREE.BoxGeometry(w, .015, .2), 0, h - .04, d / 2 + .08, '#cda873', { rx: .7 }); b.geo('flat', new THREE.BoxGeometry(.2, .015, d), w / 2 + .08, h - .04, 0, '#cda873', { rz: -.6 }); b.solid(0, 0, w + .05, d + .05, true, h, { perch: 'pad', nest: true });
  },
  crates(b, rng) { // 啤酒膠箱
    const c = rng.pick(['#d8a21c', '#b9291e', '#2c5f9e']), n = rng.int(1, 4);
    for (let i = 0; i < n; i++) { const y = i * .3; b.box('flat', 0, y, 0, .46, .05, .36, c, { ao: !i }); b.box('flat', 0, y + .12, 0, .46, .05, .36, c); b.box('flat', 0, y + .24, 0, .46, .05, .36, c); for (const X of [-.2, 0, .2]) for (const Z of [-.16, .16]) b.box('flat', X, y, Z, .06, .28, .04, c); b.box('flat', 0, y + .02, 0, .4, .2, .3, '#2a1a10'); }
    for (let i = 0; i < 6; i++) b.cyl('paint', -.15 + (i % 3) * .15, n * .3 - .12, -.08 + Math.floor(i / 3) * .16, .03, .018, .2, '#4a2a12', { n: 6 });
    b.solid(0, 0, .46, .36, true, n * .3 + .02, { perch: 'pad', mat: 'wood' });
  },
  trash(b, rng) { // 垃圾袋
    const n = rng.int(2, 4), cs = ['#e7e9ea', '#dfe6ea', '#2f3436', '#cfd9de'];
    for (let i = 0; i < n; i++) { const x = (i - n / 2 + .5) * .38, z = rng.range(-.08, .1), r = rng.range(.2, .27), c = rng.pick(cs); b.ball('paint', x, r * .78, z, r, c, { sy: .82, ry: i, ao: true }); b.cyl('paint', x, r * 1.45, z, .03, .07, .1, c, { n: 7 }); b.solidC(x, z, r * .9, true, r * 1.6); }
  },
  bin(b, rng) { // 垃圾桶
    const c = rng.pick(['#3b6ea5', '#4f8a5b', '#7d8387']); b.cyl('paint', 0, 0, 0, .19, .23, .55, c, { n: 14, ao: true }); b.cyl('paint', 0, .55, 0, .25, .22, .06, c, { n: 14 }); b.box('paint', 0, .6, 0, .14, .04, .03, c); b.solidC(0, 0, .24, true, .61); b.perch(0, 0, .4, .4, .62, { mat: 'wood' });
  },
  cone(b) { b.box('flat', 0, 0, 0, .34, .035, .34, '#2b2b2b'); b.cyl('paint', 0, .03, 0, .13, .025, .62, '#e8501f', { n: 14, ao: true }); b.cyl('paint', 0, .24, 0, .099, .08, .12, '#f5f2ea', { n: 14 }); b.cyl('paint', 0, .44, 0, .065, .05, .07, '#f5f2ea', { n: 14 }); b.solidC(0, 0, .16, true, .65); },
  board(b, rng) { // A 字餐牌
    const id = 'menu' + rng.int(0, 3); for (const s of [1, -1]) b.at(0, 0, 0, s > 0 ? 0 : Math.PI, () => { const g = new THREE.BoxGeometry(.5, .78, .03); b.geo('wood', g, 0, .38, .14, '#8a5a33', { rx: -.2 }); const r = b.atlas.uv[id]; b.quad('sign', [-.23, .03, .245, .23, .03, .245, .23, .74, .1, -.23, .74, .1], [r[0], r[1], r[2], r[1], r[2], r[3], r[0], r[3]], '#ffffff'); }); b.solid(0, 0, .52, .46);
  },
  nobori(b, rng) { // 旗
    const id = 'n' + rng.int(0, 4); b.cyl('flat', 0, 0, 0, .2, .17, .1, '#4a5560', { n: 12 }); b.cyl('metal', 0, .1, 0, .013, .013, 2.5, '#e8e8e8', { n: 6 }); b.box('metal', .24, 2.5, 0, .5, .015, .015, '#e8e8e8');
    b.pic('sign', id, .26, .7, .008, .5, 1.8); b.at(0, 0, 0, Math.PI, () => b.pic('sign', id, -.26, .7, .008, .5, 1.8)); b.solidC(0, 0, .19);
  },
  pots(b, rng) { // 盆栽
    const n = rng.int(2, 4); for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * .36, r = rng.range(.1, .16), h = r * 1.7; b.cyl('flat', x, 0, 0, r * .75, r, h, rng.pick(['#b5603a', '#8c4a2e', '#d9d2c2', '#4d6472']), { n: 12, ao: true }); b.cyl('soil', x, h - .02, 0, r * .9, r * .9, .02, '#4a3626', { n: 10 }); const c = rng.pick(['#4f7d3a', '#6b9a45', '#3d6630']); foliage(b, x, h + r * .9, 0, r * 1.35, c); if (rng.chance(.5)) for (let k = 0; k < 7; k++) b.ball('flat', x + rng.range(-r, r), h + r * rng.range(1, 2), rng.range(-r, r) * 1.1, .035, rng.pick(['#e8607a', '#f4d35e', '#ffffff', '#b267c9'])); b.solidC(x, 0, r, true, Math.min(.7, h + r * 1.9)); }
  },
  bicycle(b, rng) { // 泊低嘅單車（貓可以喺車身底鑽過，只有兩個轆擋路）
    const c = rng.pick(['#3f6fa8', '#b8352b', '#d9dcdc', '#4b7a55', '#2d2d30']); bikeGeo(b, c); b.solid(0, -.52, .12, .6); b.solid(0, .52, .12, .6); b.solid(0, 0, .5, 1.7, false);
  },
  veg(b, rng) { // 生果菜架
    for (let i = 0; i < 2; i++) { const x = -.42 + i * .84; b.box('wood', x, 0, 0, .78, .32, .6, '#a87a48', { ao: true }); const c = rng.pick(['#d8412f', '#f0a02c', '#7fae3e', '#8d4a9e', '#f1cf4a', '#e9e3cf']); for (let k = 0; k < 15; k++) b.ball('paint', x - .3 + (k % 5) * .15, .36 + (k % 2) * .03, -.2 + Math.floor(k / 5) * .2, .078, c); b.box('flat', x, .46, .24, .2, .12, .01, '#fff6d8'); }
    b.solid(0, 0, 1.64, .6, true, .42, { perch: 'pad', mat: 'wood' });
  },
  fish(b, rng) { // 魚箱
    for (let i = 0; i < 3; i++) { const x = -.55 + i * .55; b.box('flat', x, 0, 0, .5, .2 + (i % 2) * .2, .4, '#eef3f5', { ao: true }); const y = .2 + (i % 2) * .2; b.box('flat', x, y, 0, .44, .012, .34, '#cfe4ee'); for (let k = 0; k < 3; k++) { b.ball('metal', x - .13 + k * .13, y + .03, 0, .045, '#9fb4c2', { sz: 3.1, sy: .7 }); } } b.solid(0, 0, 1.62, .42, true, .4, { perch: 'pad', mat: 'carton' });
  },
  vending(b, rng) {
    const i = rng.int(0, 2), c = ['#c9251d', '#1c5fa8', '#e9e6dc'][i]; b.box('paint', 0, .05, 0, 1.02, 1.8, .68, c, { ao: true }); b.box('flat', 0, 0, 0, .94, .05, .6, '#222'); b.pic('signGlow', 'vend' + i, 0, .08, .345, .98, 1.74, '#e8e8e8'); b.solid(0, 0, 1.04, .7, true, 1.85, { perch: 'pad', mat: 'metal' });
    b.at(.82, 0, .05, 0, () => { b.box('paint', 0, 0, 0, .36, .7, .4, '#5b666e', { ao: true }); b.cyl('flat', -.07, .6, .2, .05, .05, .02, '#111', { rx: Math.PI / 2, center: true }); b.cyl('flat', .07, .6, .2, .05, .05, .02, '#111', { rx: Math.PI / 2, center: true }); b.solid(0, 0, .36, .4, true, .7, { perch: 'pad', mat: 'metal' }); });
  },
  postbox(b) { b.cyl('paint', 0, 0, 0, .24, .24, .12, '#5a5a5a', { n: 18 }); b.cyl('paint', 0, .12, 0, .2, .2, 1.05, '#d1261b', { n: 20, ao: true }); b.cyl('paint', 0, 1.15, 0, .24, .24, .07, '#d1261b', { n: 20 }); b.ball('paint', 0, 1.2, 0, .22, '#d1261b', { sy: .5 }); b.box('flat', 0, .98, .19, .2, .035, .04, '#1a1a1a'); b.box('flat', 0, .68, .195, .16, .16, .02, '#f2ead8'); b.solidC(0, 0, .26); },
  bench(b) { for (const z of [-.14, 0, .14]) b.box('wood', 0, .42, z, 1.4, .04, .11, '#a06d3c', { bottom: true }); for (const x of [-.55, .55]) b.box('metal', x, 0, 0, .06, .42, .36, '#4a4a4c'); b.solid(-.55, 0, .1, .38); b.solid(.55, 0, .1, .38); b.solid(0, 0, 1.4, .4, false); b.perch(0, 0, 1.4, .4, .46, { mat: 'wood' }); },
  bucket(b, rng) { b.cyl('paint', 0, 0, 0, .12, .15, .25, rng.pick(['#4d93c2', '#d7dbdc', '#e0b23a']), { n: 12, ao: true }); b.cyl('flat', 0, .235, 0, .135, .135, .01, '#31505e', { n: 12 }); b.solidC(0, 0, .15, true, .26); },
  ac(b) { b.box('flat', 0, .06, 0, .8, .58, .3, '#e4e2da', { ao: true }); b.cyl('flat', -.12, .35, .155, .22, .22, .012, '#8d9090', { rx: Math.PI / 2, center: true, n: 16 }); b.cyl('flat', -.12, .35, .163, .05, .05, .012, '#555', { rx: Math.PI / 2, center: true }); b.solid(0, 0, .8, .3, true, .64, { perch: 'pad', mat: 'metal' }); },
  barricade(b) { for (const x of [-.85, .85]) { b.box('paint', x, 0, 0, .05, .95, .05, '#e0a21a'); b.box('paint', x, 0, 0, .05, .04, .5, '#e0a21a'); b.solid(x, 0, .1, .12); } for (const y of [.52, .8]) for (let i = 0; i < 8; i++) b.box('paint', -.77 + i * .22, y, 0, .22, .13, .03, i % 2 ? '#1f1f1f' : '#f2b91f', { bottom: true }); b.ball('glow', 0, 1, 0, .05, '#ffb340'); b.solid(0, 0, 1.8, .3, false); },
};

export function bikeGeo(b, c) { // 單車模型，車頭向 +z
  const dark = '#1d1d1f', T = new THREE.TorusGeometry(.32, .022, 6, 22), R = new THREE.TorusGeometry(.295, .01, 4, 20);
  for (const z of [-.52, .52]) { b.geo('flat', T, 0, .34, z, dark, { ry: Math.PI / 2 }); b.geo('metal', R, 0, .34, z, '#cfd2d4', { ry: Math.PI / 2 }); for (let i = 0; i < 6; i++) b.geo('metal', new THREE.CylinderGeometry(.004, .004, .6, 3), 0, .34, z, '#c4c7c9', { rx: i * Math.PI / 6 }); }
  const bar = (y0, z0, y1, z1, r, m = 'paint', k = c) => { const l = Math.hypot(y1 - y0, z1 - z0); b.geo(m, new THREE.CylinderGeometry(r, r, l, 7), 0, (y0 + y1) / 2, (z0 + z1) / 2, k, { rx: Math.atan2(z1 - z0, y1 - y0) }); };
  bar(.34, .52, .95, .34, .02); bar(.3, 0, .8, .36, .022); bar(.3, 0, .82, -.2, .02); bar(.34, -.52, .3, 0, .015); bar(.34, -.52, .74, -.17, .013);
  b.box('flat', 0, .82, -.22, .15, .06, .26, dark); b.geo('metal', new THREE.CylinderGeometry(.012, .012, .56, 6), 0, .98, .3, '#c4c7c9', { rz: Math.PI / 2 });
  b.geo('metal', new THREE.CylinderGeometry(.09, .09, .015, 14), .04, .3, 0, '#888', { rz: Math.PI / 2 });
  for (const y of [.74, .84, .94]) b.box('metal', 0, y, .5, .34, .012, .26, '#b9bdbf'); for (const x of [-.17, 0, .17]) { b.box('metal', x, .74, .63, .01, .22, .01, '#b9bdbf'); b.box('metal', x, .74, .37, .01, .22, .01, '#b9bdbf'); }
  b.box('metal', 0, .7, -.5, .16, .015, .36, '#b9bdbf');
}

const prof = (pts) => new THREE.Shape(pts.map(p => new THREE.Vector2(...p)));
export function car(b, color, kind = 'van') { // 車頭向 +z；車底高 0.32m，貓可以鑽入去
  const dims = kind === 'van' ? { L: 3.3, W: 1.46 } : { L: 3.7, W: 1.6 };
  const body = kind === 'van' ? [[-1.62, .36], [1.55, .36], [1.64, .5], [1.62, .92], [1.4, 1.06], [1.02, 1.76], [.85, 1.83], [-1.52, 1.83], [-1.62, 1.7]] : [[-1.8, .36], [1.74, .36], [1.82, .55], [1.74, .78], [.95, .92], [.42, 1.36], [.25, 1.42], [-1.0, 1.42], [-1.62, .98], [-1.82, .9]];
  const win = kind === 'van' ? [[-1.5, 1.08], [1.22, 1.08], [.92, 1.66], [-1.5, 1.66]] : [[-1.32, .95], [.72, .95], [.3, 1.32], [-.95, 1.32]];
  const ex = (pts, w, m, c, bev) => { const g = new THREE.ExtrudeGeometry(prof(pts), { depth: w, bevelEnabled: bev > 0, bevelSize: bev, bevelThickness: bev, bevelSegments: 2, curveSegments: 4 }); g.translate(0, 0, -w / 2); b.geo(m, g, 0, 0, 0, c, { ry: -Math.PI / 2 }); };
  ex(body, dims.W - .12, 'paint', color, .05); ex(win, dims.W + .004, 'glass', '#26303a', 0);
  const [f0, f1] = kind === 'van' ? [[1.42, 1.1], [1.08, 1.72]] : [[.98, .95], [.5, 1.35]];
  const hw = dims.W / 2 - .12; b.quad('glass', [-hw, f0[1], f0[0] + .055, hw, f0[1], f0[0] + .055, hw * .94, f1[1], f1[0] + .055, -hw * .94, f1[1], f1[0] + .055], [0, 0, 1, 0, 1, 1, 0, 1], '#2b3742');
  const H = dims.L / 2; for (const s of [-1, 1]) { b.box('glow', s * (dims.W / 2 - .2), .64, H - .02, .2, .13, .1, '#fff0c8'); b.box('glow', s * (dims.W / 2 - .12), .66, -H + .02, .1, .22, .1, '#a3160e'); }
  b.box('flat', 0, .42, H + .04, .34, .16, .02, '#f4e03c'); b.box('flat', 0, .34, 0, dims.W - .2, .06, dims.L - .3, '#17181a', { bottom: true });
  const W = new THREE.CylinderGeometry(.29, .29, .17, 18); for (const x of [-1, 1]) for (const z of [-1, 1]) { const X = x * (dims.W / 2 - .12), Z = z * H * .64; b.geo('flat', W, X, .29, Z, '#1b1b1d', { rz: Math.PI / 2 }); b.geo('metal', new THREE.CylinderGeometry(.17, .17, .18, 12), X, .29, Z, '#b7babd', { rz: Math.PI / 2 }); b.solid(X, Z, .2, .5, true, .58, { perch: null }); }
  b.solid(0, 0, dims.W + .1, dims.L + .1, false); for (const [z0, z1, y] of kind === 'van' ? [[1.02, 1.62, 1.04], [-1.6, .9, 1.86]] : [[.92, 1.78, .88], [-1.02, .3, 1.45], [-1.82, -1.38, 1]]) b.perch(0, (z0 + z1) / 2, dims.W - .1, z1 - z0, y, { mat: 'metal' }); // 車頭、車頂、車尾都企得
  const a = b.world(-dims.W / 2, 0, -H), c = b.world(dims.W / 2, 0, H); b.colliders.crouch.push([Math.min(a.x, c.x) - .1, Math.max(a.x, c.x) + .1, Math.min(a.z, c.z) - .1, Math.max(a.z, c.z) + .1]);
}

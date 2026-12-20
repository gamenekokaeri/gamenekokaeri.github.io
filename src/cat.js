import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// 用程式砌嘅貓（坐姿，毛色睇 COATS）。主角嘅人形喺 human.js。
// 想換真 3D 模型：用 GLTFLoader 載入，再喺 makeCat() 回傳同樣嘅 { group, body, update } 就得。

const C = (h) => new THREE.Color(h);
// 將多件幾何合成一件，color 可以係色碼或者 (x,y,z)=>Color、null は元の頂点色をそのまま使う
export function merge(parts) {
  return mergeGeometries(parts.map(([g, color, o = {}]) => {
    g = g.index ? g.toNonIndexed() : g.clone(); const M = new THREE.Matrix4().compose(new THREE.Vector3(...(o.p || [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r || [0, 0, 0]))), new THREE.Vector3(...(o.s || [1, 1, 1]))); g.applyMatrix4(M);
    const p = g.attributes.position, c = new Float32Array(p.count * 3), k = typeof color === 'string' ? C(color) : null; if (color) for (let i = 0; i < p.count; i++) { const q = k || color(p.getX(i), p.getY(i), p.getZ(i)); c[i * 3] = q.r; c[i * 3 + 1] = q.g; c[i * 3 + 2] = q.b; }
    if (color) g.setAttribute('color', new THREE.BufferAttribute(c, 3)); for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(n)) g.deleteAttribute(n); return g;
  }));
}
// ───── 距離関数（SDF）による造形：部品どうしを滑らかに融合してからメッシュ化する ─────
export const mix = (a, b, t) => a + (b - a) * t, sat = (v) => Math.max(0, Math.min(1, v)), ss = (a, b, v) => { const t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; }; // 滑らかな和
export const smax = (a, b, k) => -smin(-a, -b, k);
export const ell = (x, y, z, rx, ry, rz) => { const a = Math.hypot(x / rx, y / ry, z / rz), b = Math.hypot(x / rx / rx, y / ry / ry, z / rz / rz); return b < 1e-6 ? -Math.min(rx, ry, rz) : a * (a - 1) / b; }; // 楕円体
export const cap = (x, y, z, a, b, r0, r1) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], t = sat(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz)); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) - mix(r0, r1, t); }; // 先細りカプセル

// f = 距離関数、lo〜hi = 範囲、h = 格子の細かさ、color = 色コードか (x,y,z)=>Color、bump = 法線だけに効く細かい凹凸
export function sculpt(f, lo, hi, h, color, bump) {
  const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / h) + 1), [nx, ny, nz] = n, sx = 1, sy = nx, sz = nx * ny, v = new Float32Array(nx * ny * nz), Q = 4, R = h * Q * 1.5;
  // 表面から遠いブロックは中心の値で埋めて計算を省く
  for (let k = 0; k < nz; k += Q) for (let j = 0; j < ny; j += Q) for (let i = 0; i < nx; i += Q) {
    const d = f(lo[0] + (i + 1.5) * h, lo[1] + (j + 1.5) * h, lo[2] + (k + 1.5) * h), near = Math.abs(d) < R;
    for (let c = k; c < Math.min(nz, k + Q); c++) for (let b = j; b < Math.min(ny, j + Q); b++) for (let a = i; a < Math.min(nx, i + Q); a++) v[a + b * sy + c * sz] = near ? f(lo[0] + a * h, lo[1] + b * h, lo[2] + c * h) : d;
  }
  const id = new Int32Array(v.length).fill(-1), pos = [], idx = [], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], g = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = i + j * sy + k * sz; let m = 0; for (let q = 0; q < 8; q++) { g[q] = v[o + (q & 1) + (q >> 1 & 1) * sy + (q >> 2) * sz]; if (g[q] < 0) m++; } if (!m || m === 8) continue;
    let x = 0, y = 0, z = 0, c = 0; for (const [a, b] of E) if (g[a] < 0 !== g[b] < 0) { const t = g[a] / (g[a] - g[b]); x += mix(a & 1, b & 1, t); y += mix(a >> 1 & 1, b >> 1 & 1, t); z += mix(a >> 2, b >> 2, t); c++; }
    id[o] = pos.length / 3; pos.push(lo[0] + (i + x / c) * h, lo[1] + (j + y / c) * h, lo[2] + (k + z / c) * h);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = i + j * sy + k * sz, s = v[o] < 0; if (s !== v[o + sx] < 0) quad(id[o - sy - sz], id[o - sz], id[o], id[o - sy], !s); if (s !== v[o + sy] < 0) quad(id[o - sx - sz], id[o - sx], id[o], id[o - sz], !s); if (s !== v[o + sz] < 0) quad(id[o - sx - sy], id[o - sy], id[o], id[o - sx], !s);
  }
  const N = pos.length / 3, nor = new Float32Array(N * 3), c = new Float32Array(N * 3), e = h * .5, F = bump ? (x, y, z) => f(x, y, z) + bump(x, y, z) : f, k = typeof color === 'string' ? C(color) : null;
  for (let i = 0; i < N; i++) { const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], a = F(x + e, y, z) - F(x - e, y, z), b = F(x, y + e, z) - F(x, y - e, z), d = F(x, y, z + e) - F(x, y, z - e), l = Math.hypot(a, b, d) || 1; nor[i * 3] = a / l; nor[i * 3 + 1] = b / l; nor[i * 3 + 2] = d / l; const q = k || color(x, y, z); c[i * 3] = q.r; c[i * 3 + 1] = q.g; c[i * 3 + 2] = q.b; }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); G.setAttribute('color', new THREE.BufferAttribute(c, 3)); G.setIndex(idx); return G;
}

// 溶解 + 邊光材質：uCut 係世界高度，上下邊界會發金光
export function magicMaterial(opt = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75, ...opt.mat }), u = { uCut: { value: opt.cut ?? -9 }, uDir: { value: opt.dir ?? 1 }, uRim: { value: C(opt.rim || '#ffb36b') }, uRimK: { value: opt.rimK ?? .6 }, uTime: { value: 0 }, uFur: { value: opt.fur ?? 1 } };
  m.onBeforeRender = () => { u.uTime.value = performance.now() / 1000; };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; attribute float aBreath; uniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed+=normal*aBreath*sin(uTime*1.7)*.006;').replace('#include <project_vertex>', '#include <project_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; uniform float uCut,uDir,uRimK,uFur; uniform vec3 uRim;\nfloat hh(vec3 p){return fract(sin(dot(p,vec3(12.98,78.2,37.7)))*43758.5);} float nn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);}')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nfloat cutE=(vWp.y+(nn(vWp*22.)-.5)*.16-uCut)*uDir; if(cutE<0.) discard;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=mix(1.,.80+.34*nn(vWp*vec3(420.,130.,420.))*(.6+.8*nn(vWp*60.)),uFur);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(3.2,1.7,.5)*(1.-smoothstep(0.,.07,cutE)); float rimF=pow(1.-clamp(dot(normalize(normal),normalize(vViewPosition)),0.,1.),2.6); totalEmissiveRadiance+=uRim*rimF*uRimK;');
    if (opt.toon) s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.rgb = floor(gl_FragColor.rgb * 5.0 + 0.5) / 5.0;'); // 卡通分段平色
  };
  m.userData.u = u; return m;
}

// 卡通描邊：反轉外殼（BackSide）沿法線推開，同主體共用溶解開關
export function outlineMaterial(u, color = '#241a14', thick = .0032) {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uCut: u.uCut, uDir: u.uDir });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normal * ' + thick.toFixed(4) + ';').replace('#include <project_vertex>', '#include <project_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; uniform float uCut,uDir;\nfloat oh(vec3 p){return fract(sin(dot(p,vec3(12.98,78.2,37.7)))*43758.5);} float on(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(oh(i),oh(i+vec3(1,0,0)),f.x),mix(oh(i+vec3(0,1,0)),oh(i+vec3(1,1,0)),f.x),f.y),mix(mix(oh(i+vec3(0,0,1)),oh(i+vec3(1,0,1)),f.x),mix(oh(i+vec3(0,1,1)),oh(i+vec3(1,1,1)),f.x),f.y),f.z);}')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nfloat cutE=(vWp.y+(on(vWp*22.)-.5)*.16-uCut)*uDir; if(cutE<0.) discard;');
  };
  return m;
}

const tmp = new THREE.Color(), PINK = C('#f0a79c'), BLUSH = C('#f28fa6');
// ───── 毛色：加一款貓就加一行 ─────
// base = 底色、dark = 斑紋、pale = 胸口同腳、str = 斑紋深淺、eye = 眼（內、中、外）、line = 眼線同嘴、arm = 第一視角左右手嘅毛色、toe = 手指；patch = 三色貓嘅色塊、point = 暹羅貓嘅深色面同腳
const coat = (o) => ({ ...o, ...Object.fromEntries(['base', 'dark', 'pale', 'line'].map(k => [k, C(o[k])])) });
const COATS = {
  orange: coat({ base: '#e08a3a', dark: '#a9531c', pale: '#fff2dc', line: '#5a2d16', str: 1, nose: '#ef8b96', eye: ['#f7e27a', '#8fbf4d', '#3d6b2c'], arm: ['#e08a3a', '#e08a3a'], toe: '#fffaf0' }),
  tuxedo: coat({ base: '#2b282c', dark: '#1a181b', pale: '#fbf6ee', line: '#120f10', str: .5, nose: '#ef8b96', eye: ['#ffe98a', '#e3b437', '#8a5a16'], arm: ['#2b282c', '#2b282c'], toe: '#fffaf0' }),
  calico: coat({ base: '#fbf3e6', dark: '#fbf3e6', pale: '#fffaf2', line: '#4a2d20', str: 0, nose: '#f08d9a', eye: ['#f9e58a', '#c9a640', '#6f5518'], arm: ['#e08f42', '#fbf3e6'], toe: '#fffaf0', patch: [C('#df8a3c'), C('#2f2a2b')] }),
  grey: coat({ base: '#a5a09a', dark: '#4b4745', pale: '#f7f3ec', line: '#2c2624', str: 1, nose: '#ec8f97', eye: ['#e9f29a', '#86b84e', '#34652f'], arm: ['#a5a09a', '#a5a09a'], toe: '#fffaf0' }),
  siamese: coat({ base: '#f0e2cb', dark: '#49342b', pale: '#f0e2cb', line: '#231713', str: 0, nose: '#9a6b6b', eye: ['#d5f1ff', '#5fb0e6', '#235a9c'], arm: ['#4b403e', '#4b403e'], toe: '#5a4d4a', point: true }),
};
export const CATS = Object.keys(COATS);
const blob = (x, y, z) => Math.sin(x * 41 + 1.1 + Math.sin(y * 23) * .8) + Math.sin(y * 31 + x * 14 + .6) + Math.sin(z * 33 - 1.2 + Math.sin(x * 19)); // 三色貓嘅色塊分佈
const fur = (c, hue) => (x, y, z) => { const st = Math.sin(y * 92 + Math.abs(x) * 26 + Math.sin(z * 40) * .7); return tmp.set(hue).lerp(c.dark, st > .45 ? Math.min(1, (st - .45) * 2.6) * .8 * c.str : 0).clone(); };
const S = (r, w = 18, h = 14) => new THREE.SphereGeometry(r, w, h);

// ───── 猫の造形（座った姿勢、正面 = +z）─────
const HEAD = [0, .288, .052], HEAD_SCALE = 1.38; // 卡通化：圓碌碌大頭
const squash = (y) => y < .06 ? y : .06 + (y - .06) / .76; // 足先はそのままで胴だけ短くする
function catBody(x, y0, z) {
  const a = Math.abs(x), y = squash(y0);
  let d = smin(ell(x, y - .092, z + .05, .094, .094, .1), cap(x, y, z, [0, .13, -.035], [0, .25, .012], .086, .062), .07); // 腰〜背中
  d = smin(d, ell(x, y - .2, z - .034, .06, .085, .05), .05); d = smin(d, cap(x, y, z, [0, .25, .02], [0, .335, .045], .058, .05), .05); // 胸、首
  d = smin(d, ell(a - .07, y - .074, z + .008, .048, .066, .078), .04); // もも
  let leg = cap(a, y, z, [.044, .18, .05], [.04, .035, .09], .032, .024), paw = ell(a - .041, y - .019, z - .102, .03, .023, .035), hind = cap(a, y, z, [.08, .02, .02], [.086, .019, .09], .024, .025);
  for (const t of [-.0095, 0, .0095]) { const f = .1245 - Math.abs(t) * .4; paw = smin(paw, ell(a - .041 - t, y - .015, z - f, .0085, .0135, .012), .005); hind = smin(hind, ell(a - .087 - t, y - .015, z - f + .012, .0085, .0135, .012), .005); } // 指
  d = smin(d, leg, .024); d = smin(d, paw, .014); d = smin(d, hind, .018); return smax(d, -y, .004);
}
const EYE = [.0365, .001, .0622];
function catHead(x, y, z) {
  const a = Math.abs(x); let d = smin(ell(x, y - .010, z + .004, .085, .070, .068), ell(a - .037, y + .016, z - .008, .047, .039, .045), .042); // 更圓更大嘅頭
  d = smin(d, ell(x, y + .016, z - .046, .024, .017, .020), .018); // 細細口鼻
  d = smax(d, -ell(a - .0355, y - .001, z - .0815, .023, .025, .022), .01); // 眼窩：淺淺凹入，等對眼貼面唔會凸出頭形
  return smin(d, ell(a - .010, y + .027, z - .057, .014, .0105, .012), .009); // 細下巴
}
const earCone = (x, y, z, r, o) => (Math.hypot(x, (z - o) / .5) - r * (1 - Math.pow(sat(y / .066), 1.25) * .93)) * .55;
const catEar = (x, y, z) => smax(smax(smax(earCone(x, y, z, .034, 0), y - .062, .006), -.012 - y, .004), -earCone(x, y - .001, z, .026, .0095), .002);

const stripe = (v, w = .35) => ss(w, w + .4, Math.sin(v));
const bodyColor = (c) => (x, y0, z) => { // しま模様：背中は横じま、ももは弧、胸と足先は白
  const y = squash(y0), a = Math.abs(x), hx = Math.hypot(y + .02, z - .06), thigh = ss(.068, .08, a) * (1 - ss(.13, .15, y)), s = mix(stripe(y * 125 + a * 34 + Math.sin(z * 38) * .9), stripe(hx * 150 + 1), thigh);
  if (c.point) return tmp.copy(c.base).lerp(c.dark, sat(Math.max((1 - ss(.03, .085, y)) * ss(.02, .07, z), .22 * (1 - ss(-.1, .0, z)) * ss(.1, .2, y))) * .92).clone(); // 暹羅貓：腳深色，背脊微微深
  tmp.copy(c.base).lerp(c.dark, s * .82 * c.str); if (c.patch) { const n = blob(x, y, z), up = ss(.05, .1, y + (a - .05) * .3); tmp.lerp(c.patch[0], ss(.35, .5, n) * up).lerp(c.patch[1], ss(.45, .6, -n) * up); } const bib = ss(-.014, .014, Math.sin(y * 210 + z * 60) * .004 + z - .018 - a * .62 + (y - .2) * .12) * (1 - ss(.052, .075, a) * ss(.1, .14, y)), sock = 1 - ss(.028, .04, y - Math.max(0, z - .05) * .12), front = ss(.05, .066, z) * (1 - ss(.15, .2, y));
  return tmp.clone().lerp(c.pale, sat(Math.max(bib, sock * ss(.0, .03, z), front)));
};
const headColor = (c) => (x, y, z) => { // 額の「M」、ほおのしま、目のふち、白い口もと
  const a = Math.abs(x), top = ss(.026, .036, y) * ss(-.045, .0, z + y * .3), m = Math.max(stripe(a * 360 + 1.5 - y * 30, .3) * (1 - ss(.034, .042, a)), 0) * top;
  const cheek = stripe((y + a * .28) * 250 + 1.4, .35) * ss(.064, .07, a) * (1 - ss(.015, .025, y)), back = stripe(a * 230 + 1.5 + y * 20, .3) * (1 - ss(-.03, .0, z)) * ss(-.03, .0, y);
  tmp.copy(c.base).lerp(c.dark, sat(Math.max(m, cheek, back)) * .85 * c.str);
  if (c.patch) { const top = ss(-.006, .006, y - .004 + Math.sin(x * 70) * .006); tmp.lerp(c.patch[0], ss(.006, .012, x + Math.sin(y * 60) * .006) * top).lerp(c.patch[1], ss(.01, .016, -x + Math.sin(y * 70) * .005) * top); } // 左右唔同色
  if (c.point) tmp.lerp(c.dark, (1 - ss(.55, 1.15, Math.hypot(x / .058, (y + .006) / .052))) * ss(-.0, .04, z) * .95); // 深色面
  const brow = (1 - ss(.013, .024, Math.hypot((a - .030) / .017, (y - .034) / .011))) * ss(.02, .04, z); // 眼上白斑（動畫面斑）
  const w = c.point ? 0 : Math.max(ss(.004, .016, -.004 - y - a * .28 + (z - .03) * .35), (1 - ss(.005, .011, a + (y - .02) * .12)) * ss(.03, .045, z) * (1 - ss(.03, .042, y)), 1 - ss(.0, .008, Math.hypot(a - .0105, y + .023) - .015), brow) * ss(.0, .02, z); tmp.lerp(c.pale, sat(w));
  const blush = Math.hypot((a - .052) / .015, (y + .0235) / .0095); tmp.lerp(BLUSH, (1 - ss(.35, 1.1, blush)) * (c.point ? 0 : .78) * ss(.0, .02, z)); // ほおの赤み
  const e = Math.hypot((a - EYE[0]) / .0195, (y - EYE[1]) / .0215), sh = ss(.03, .045, z); return tmp.clone().lerp(c.line, (1 - ss(.93, 1.04, e)) * sh * .3);
};
const earColor = (c, side) => (x, y, z) => tmp.copy(c.patch ? c.patch[side > 0 ? 0 : 1] : c.base).lerp(c.dark, c.point ? .95 : c.patch ? 0 : ss(.035, .06, y) * .7).lerp(PINK, 1 - ss(-.0005, .0015, earCone(x, y - .001, z, .026, .0095))).clone();
let shape; const coats = {}; // 造形は重いので一度だけ作り、毛色だけ塗りかえて使い回す
const paint = (g, f) => { const p = g.attributes.position, a = new Float32Array(p.count * 3), o = new THREE.BufferGeometry(); for (let i = 0; i < p.count; i++) f(p.getX(i), p.getY(i), p.getZ(i), i).toArray(a, i * 3); o.setAttribute('position', p); o.setAttribute('normal', g.attributes.normal); o.setAttribute('color', new THREE.BufferAttribute(a, 3)); o.setIndex(g.index); return o; };
function catShape() {
  // しっぽ：体に沿って巻き、先へ行くほど細くする
  const curve = new THREE.CatmullRomCurve3([[0, 0, .03], [.03, -.006, -.045], [.1, -.012, -.055], [.155, -.012, .005], [.17, -.01, .09], [.15, .0, .165], [.122, .022, .2]].map(p => new THREE.Vector3(...p))), tail = new THREE.TubeGeometry(curve, 56, .0245, 14), p = tail.attributes.position, o = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { const t = Math.floor(i / 15) / 56, k = (.86 + .2 * Math.sin(t * Math.PI)) * Math.sqrt(sat((1.004 - t) / .07)); curve.getPointAt(t, o); p.setXYZ(i, mix(o.x, p.getX(i), k), mix(o.y, p.getY(i), k), mix(o.z, p.getZ(i), k)); }
  return { body: sculpt(catBody, [-.135, -.012, -.17], [.135, .39, .155], .0064, '#ffffff'), head: sculpt(catHead, [-.104, -.074, -.084], [.104, .092, .094], .0037, '#ffffff'), ear: sculpt(catEar, [-.042, -.018, -.026], [.042, .07, .03], .0038, '#ffffff'), tail };
}
const tailColor = (c) => (x, y, z, i) => { const t = Math.floor(i / 15) / 56; tmp.copy(c.base).lerp(c.dark, c.point ? ss(.0, .3, t) * .95 : stripe(t * 52, .1) * .85 * c.str); if (c.patch) tmp.lerp(c.patch[0], ss(.08, .12, t)).lerp(c.patch[1], ss(.5, .54, t)); else if (!c.point) tmp.lerp(c.pale, ss(.86, .9, t)); return tmp; };
function eyeTex() { // 動畫眼：粗黑眼線、藍色虹膜、大黑瞳孔、兩粒圓反光
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#17120f'; x.fillRect(0, 0, 128, 128); // 眼線底色
  const ir = x.createRadialGradient(64, 74, 10, 64, 64, 57);
  ir.addColorStop(0, '#a8daf7'); ir.addColorStop(.35, '#5fa8e0'); ir.addColorStop(.72, '#33659f'); ir.addColorStop(1, '#1b3355');
  x.fillStyle = ir; x.beginPath(); x.arc(64, 66, 56, 0, 7); x.fill();
  // 虹膜下方反光帶
  x.save(); x.beginPath(); x.arc(64, 66, 56, 0, 7); x.clip();
  const lo = x.createLinearGradient(0, 74, 0, 120); lo.addColorStop(0, 'rgba(190,230,255,0)'); lo.addColorStop(1, 'rgba(190,230,255,.55)');
  x.fillStyle = lo; x.fillRect(20, 74, 88, 50); x.restore();
  x.fillStyle = '#0d0b0a'; x.beginPath(); x.ellipse(64, 62, 30, 35, 0, 0, 7); x.fill(); // 大瞳孔
  x.fillStyle = '#17120f'; x.beginPath(); x.ellipse(64, 2, 64, 30, 0, 0, 7); x.fill(); // 上眼線加粗
  x.fillStyle = '#fff'; x.beginPath(); x.arc(43, 38, 19, 0, 7); x.fill(); // 大反光（左上）
  x.beginPath(); x.arc(91, 92, 9, 0, 7); x.fill(); // 細反光（右下）
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function noseGeo() { // 細細圓潤嘅倒三角鼻
  const s = new THREE.Shape(); s.moveTo(-.0046, .002); s.quadraticCurveTo(0, .0036, .0046, .002); s.quadraticCurveTo(.005, .0004, .0024, -.0024); s.quadraticCurveTo(0, -.004, -.0024, -.0024); s.quadraticCurveTo(-.005, .0004, -.0046, .002);
  const g = new THREE.ExtrudeGeometry(s, { depth: .0018, bevelEnabled: true, bevelThickness: .0009, bevelSize: .0007, bevelSegments: 2, curveSegments: 8 }); g.translate(0, 0, -.0009); return g;
}
function faceGeo(c) { // 鼻、鼻窿、人中同細細「ω」嘴
  const line = c.line.getStyle(), V = (x, y, z) => new THREE.Vector3(x, y, z), parts = [
    [noseGeo(), c.nose, { p: [0, -.0118, .0716], r: [-.12, 0, 0] }],
    ...[-1, 1].map(s => [S(1, 8, 6), line, { p: [s * .0019, -.0126, .0736], s: [.0008, .0006, .00035], r: [-.12, 0, 0] }]),
    [new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, -.0162, .0722), V(0, -.0198, .0724), V(0, -.0228, .0722)]), 8, .0006, 4), line],
    ...[-1, 1].map(s => [new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, -.0228, .0722), V(s * .0038, -.0252, .0718), V(s * .0075, -.0258, .0715), V(s * .0105, -.0255, .0712), V(s * .0125, -.0246, .0710)]), 12, .0006, 4), line]),
  ]; return merge(parts);
}
function catParts(k) {
  if (coats[k]) return coats[k]; const c = COATS[k], g = shape ||= catShape(), tuft = (x, l, r) => [new THREE.ConeGeometry(.0036, l, 5), c.point ? '#c9b49c' : '#fff3df', { p: [x, l * .42, .009], r: [.12, 0, r], s: [1, 1, .5] }];
  return coats[k] = {
    body: paint(g.body, bodyColor(c)), head: paint(g.head, headColor(c)), ears: [-1, 1].map(s => paint(g.ear, earColor(c, s))), tail: paint(g.tail, tailColor(c)), eye: eyeTex(),
    tufts: [-1, 1].map(s => merge([tuft(-s * .012, .034, s * -.12), tuft(-s * .005, .03, 0), tuft(-s * .017, .024, s * .1)])),
    face: faceGeo(c),
  };
}

export function makeCat(opt = {}, kind = CATS[0]) {
  const group = new THREE.Group(), mat = magicMaterial({ fur: 0, rimK: .3, ...opt }); let parts = catParts(kind); const bodyM = new THREE.Mesh(parts.body, mat);
  // 頭
  const head = new THREE.Group(); head.position.set(...HEAD); head.scale.setScalar(HEAD_SCALE); const headM = new THREE.Mesh(parts.head, mat); head.add(headM);
  // 鼻同嘴：獨立光滑材質，先用 group 包住，溶解時跟其他細節一齊隱藏
  const faceMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .3, metalness: 0 }), faceM = new THREE.Mesh(parts.face, faceMat), faceG = new THREE.Group(); faceG.add(faceM); head.add(faceG);
  const tufts = [], ears = [-1, 1].map((s, i) => { const e = new THREE.Mesh(parts.ears[i], mat); e.add(tufts[i] = new THREE.Mesh(parts.tufts[i], mat)); e.position.set(s * .047, .05, -.004); e.rotation.set(-.06, s * .3, s * -.36); head.add(e); return e; });
  // 目
  const eyes = [], em = new THREE.MeshStandardMaterial({ map: parts.eye, emissive: '#ffffff', emissiveMap: parts.eye, emissiveIntensity: .12, roughness: .55, metalness: 0 }); { const eg = new THREE.SphereGeometry(1, 18, 14, 0, Math.PI, 0, Math.PI), uv = eg.attributes.uv, p = eg.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) * .5 + .5, p.getY(i) * .5 + .5); for (const s of [-1, 1]) { const e = new THREE.Mesh(eg, em); e.position.set(s * EYE[0], EYE[1], EYE[2]); e.scale.set(.0175, .0195, .0022); e.rotation.set(-.06, s * .08, 0); head.add(e); eyes.push(e); } }
  { const v = []; for (const s of [-1, 1]) for (let i = -1; i < 2; i++) v.push(s * .022, -.02 + i * .004, .07, s * .105, -.016 + i * .017, .055); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); head.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#fff8ea', transparent: true, opacity: .75 }))); }
  const tail = new THREE.Group(), tailM = new THREE.Mesh(parts.tail, mat); tail.position.set(0, .035, -.14); tail.add(tailM);
  group.add(bodyM, head, tail); group.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const sample = () => { head.updateMatrix(); return [parts.body.clone(), parts.head.clone().applyMatrix4(head.matrix), ...ears.map((e, i) => { e.updateMatrix(); return parts.ears[i].clone().applyMatrix4(e.matrix).applyMatrix4(head.matrix); })]; };
  let blink = 2, flick = 3, side = 0;
  return { group, head, tail, mat, sample, coat(k) { parts = catParts(k); bodyM.geometry = parts.body; headM.geometry = parts.head; faceM.geometry = parts.face; tailM.geometry = parts.tail; ears.forEach((e, i) => { e.geometry = parts.ears[i]; tufts[i].geometry = parts.tufts[i]; }); em.map = em.emissiveMap = parts.eye; }, update(t, dt) {
    tail.rotation.y = Math.sin(t * 1.5) * .12; tail.rotation.x = Math.sin(t * 2.1) * .03; head.rotation.z = Math.sin(t * .7) * .06; bodyM.scale.y = 1 + Math.sin(t * 2.4) * .008;
    blink -= dt; const b = blink < .14 ? .12 : 1; if (blink < 0) blink = 2 + Math.random() * 3; for (const e of eyes) e.scale.y = .0195 * b;
    flick -= dt; if (flick < 0) { flick = 2.5 + Math.random() * 4; side = Math.random() < .5 ? 0 : 1; } ears.forEach((e, i) => { const s = i ? 1 : -1, q = i === side && flick < .3 ? Math.sin(flick / .3 * Math.PI * 4) * .2 : 0; e.rotation.z = s * -.36 + q; }); // ときどき耳をぴくっと動かす
  } };
}

// 第一視角嘅兩隻前腳
export function makePaws() {
  const g = new THREE.Group(), arr = [], toe = [[-.0185, -.024], [-.0068, -.034], [.0068, -.034], [.0185, -.024]], made = {}, mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const build = (k) => made[k] ||= COATS[k].arm.map(hue => { const c = COATS[k]; return merge([[new THREE.CapsuleGeometry(.021, .2, 6, 14), (x, y, z) => { const q = fur(c, hue)(x, z * 1.3, y); return c.point ? q.lerp(c.base, ss(.035, .12, z)) : q; }, { r: [1.32, 0, 0], p: [0, .024, .115] }], [S(1), c.point ? '#453a38' : '#f3e2c8', { p: [0, .006, -.004], s: [.028, .019, .031] }], ...toe.map(([x, z]) => [S(1), c.toe, { p: [x, .0015, z], s: [.0078, .012, .014] }])]); });
  for (const s of [-1, 1]) { const m = new THREE.Mesh(build(CATS[0])[s < 0 ? 0 : 1], mat); m.userData.s = s; g.add(m); arr.push(m); }
  return { group: g, spread: .05, coat(k) { build(k).forEach((q, i) => { arr[i].geometry = q; }); }, update(phase, k) { for (const m of arr) { const s = m.userData.s, f = phase + (s > 0 ? Math.PI : 0); m.position.set(s * this.spread, -.272 + Math.max(0, Math.cos(f)) * .032 * k, -.37 - Math.sin(f) * .06 * k); m.rotation.x = Math.max(0, Math.cos(f)) * .45 * k; } } };
}

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// 用程式砌嘅橘貓（坐姿）同埋開場嘅上班族背影。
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
  };
  m.userData.u = u; return m;
}

const ORANGE = C('#e08a3a'), DARK = C('#a9531c'), CREAM = C('#fff2dc'), tmp = new THREE.Color();
const fur = (white) => (x, y, z) => { const st = Math.sin(y * 92 + Math.abs(x) * 26 + Math.sin(z * 40) * .7); tmp.copy(ORANGE).lerp(DARK, st > .45 ? Math.min(1, (st - .45) * 2.6) * .8 : 0); const w = white ? white(x, y, z) : 0; return tmp.clone().lerp(CREAM, Math.min(1, Math.max(0, w))); };
const S = (r, w = 18, h = 14) => new THREE.SphereGeometry(r, w, h);

// ───── 猫の造形（座った姿勢、正面 = +z）─────
const HEAD = [0, .286, .052], HEAD_SCALE = 1.3, PINK = C('#f0a79c'), LINE = C('#5a2d16'); // 子猫らしく頭を大きく
const squash = (y) => y < .06 ? y : .06 + (y - .06) / .76; // 足先はそのままで胴だけ短くする
function catBody(x, y0, z) {
  const a = Math.abs(x), y = squash(y0);
  let d = smin(ell(x, y - .092, z + .05, .094, .094, .1), cap(x, y, z, [0, .13, -.035], [0, .25, .012], .086, .062), .07); // 腰〜背中
  d = smin(d, ell(x, y - .2, z - .034, .06, .085, .05), .05); d = smin(d, cap(x, y, z, [0, .25, .02], [0, .335, .045], .058, .05), .05); // 胸、首
  d = smin(d, ell(a - .07, y - .074, z + .008, .048, .066, .078), .04); // もも
  let leg = cap(a, y, z, [.04, .18, .05], [.036, .035, .09], .028, .0205), paw = ell(a - .037, y - .019, z - .102, .0255, .0205, .03), hind = cap(a, y, z, [.08, .02, .02], [.086, .019, .09], .0225, .0235);
  for (const t of [-.0095, 0, .0095]) { const f = .1245 - Math.abs(t) * .4; paw = smin(paw, ell(a - .037 - t, y - .015, z - f, .0078, .0125, .011), .005); hind = smin(hind, ell(a - .087 - t, y - .015, z - f + .012, .0078, .0125, .011), .005); } // 指
  d = smin(d, leg, .03); d = smin(d, paw, .016); d = smin(d, hind, .018); return smax(d, -y, .004);
}
const EYE = [.0355, .001, .0515];
function catHead(x, y, z) {
  const a = Math.abs(x); let d = smin(ell(x, y - .012, z + .004, .077, .062, .065), ell(a - .036, y + .019, z - .012, .043, .034, .042), .035); // 頭、ふっくらしたほお
  d = smin(d, ell(x, y + .016, z - .048, .026, .02, .022), .02); // 鼻すじ、あご
  return smin(d, ell(a - .0105, y + .023, z - .0605, .0155, .0122, .0135), .009); // 口もと
}
const earCone = (x, y, z, r, o) => (Math.hypot(x, (z - o) / .5) - r * (1 - Math.pow(sat(y / .066), 1.25) * .93)) * .55;
const catEar = (x, y, z) => smax(smax(smax(earCone(x, y, z, .034, 0), y - .062, .006), -.012 - y, .004), -earCone(x, y - .001, z, .026, .0095), .002);

const stripe = (v, w = .35) => ss(w, w + .4, Math.sin(v));
function bodyColor(x, y0, z) { // 茶トラ：背中は横じま、ももは弧、胸と足先は白
  const y = squash(y0), a = Math.abs(x), hx = Math.hypot(y + .02, z - .06), thigh = ss(.068, .08, a) * (1 - ss(.13, .15, y)), s = mix(stripe(y * 125 + a * 34 + Math.sin(z * 38) * .9), stripe(hx * 150 + 1), thigh);
  tmp.copy(ORANGE).lerp(DARK, s * .82); const bib = ss(-.014, .014, Math.sin(y * 210 + z * 60) * .004 + z - .018 - a * .62 + (y - .2) * .12) * (1 - ss(.052, .075, a) * ss(.1, .14, y)), sock = 1 - ss(.028, .04, y - Math.max(0, z - .05) * .12), front = ss(.05, .066, z) * (1 - ss(.15, .2, y));
  return tmp.clone().lerp(CREAM, sat(Math.max(bib, sock * ss(.0, .03, z), front)));
}
function headColor(x, y, z) { // 額の「M」、ほおのしま、目のふち、白い口もと
  const a = Math.abs(x), top = ss(.026, .036, y) * ss(-.045, .0, z + y * .3), m = Math.max(stripe(a * 360 + 1.5 - y * 30, .3) * (1 - ss(.034, .042, a)), 0) * top;
  const cheek = stripe((y + a * .28) * 250 + 1.4, .35) * ss(.064, .07, a) * (1 - ss(.015, .025, y)), back = stripe(a * 230 + 1.5 + y * 20, .3) * (1 - ss(-.03, .0, z)) * ss(-.03, .0, y);
  tmp.copy(ORANGE).lerp(DARK, sat(Math.max(m, cheek, back)) * .85);
  const w = Math.max(ss(.004, .016, -.004 - y - a * .28 + (z - .03) * .35), (1 - ss(.005, .011, a + (y - .02) * .12)) * ss(.03, .045, z) * (1 - ss(.03, .042, y)), 1 - ss(.0, .008, Math.hypot(a - .0105, y + .023) - .015)) * ss(.0, .02, z); tmp.lerp(CREAM, sat(w));
  const blush = Math.hypot((a - .052) / .0135, (y + .0235) / .0085); tmp.lerp(PINK, (1 - ss(.35, 1.1, blush)) * .6 * ss(.0, .02, z)); // ほおの赤み
  const e = Math.hypot((a - EYE[0]) / .0225, (y - EYE[1]) / .0235), sh = ss(.03, .045, z); return tmp.clone().lerp(LINE, (1 - ss(.93, 1.04, e)) * sh * .8);
}
const earColor = (x, y, z) => tmp.copy(ORANGE).lerp(DARK, ss(.035, .06, y) * .7).lerp(PINK, 1 - ss(-.0005, .0015, earCone(x, y - .001, z, .026, .0095))).clone();
let catGeo; // 造形は重いので一度だけ作って使い回す
const catParts = () => catGeo ||= { body: sculpt(catBody, [-.135, -.012, -.17], [.135, .39, .155], .0064, bodyColor), head: sculpt(catHead, [-.088, -.062, -.084], [.088, .086, .096], .0037, headColor), ear: sculpt(catEar, [-.042, -.018, -.026], [.042, .07, .03], .0038, earColor) };

export function makeCat(opt = {}) {
  const group = new THREE.Group(), mat = magicMaterial({ fur: .25, ...opt }), parts = catParts(), bodyM = new THREE.Mesh(parts.body, mat);
  // 頭
  const head = new THREE.Group(); head.position.set(...HEAD); head.scale.setScalar(HEAD_SCALE); head.add(new THREE.Mesh(parts.head, mat));
  const tuft = (x, l, r) => [new THREE.ConeGeometry(.0036, l, 5), '#fff3df', { p: [x, l * .42, .009], r: [.12, 0, r], s: [1, 1, .5] }];
  head.add(new THREE.Mesh(merge([
    [S(1), '#dd7a74', { p: [0, -.0115, .0725], s: [.0062, .0042, .0042] }], [S(1, 8, 6), '#dd7a74', { p: [0, -.0145, .0725], s: [.0026, .003, .003] }], // 鼻
    [S(1, 8, 6), LINE.getStyle(), { p: [0, -.0195, .073], s: [.0008, .0034, .002] }], ...[-1, 1].map(s => [new THREE.TorusGeometry(.0062, .0009, 5, 14, 2.6), LINE.getStyle(), { p: [s * .0062, -.0215, .0738], r: [.1, s * .25, -2.87] }]), // 口
  ]), mat));
  const ears = [-1, 1].map(s => { const e = new THREE.Mesh(parts.ear, mat); e.add(new THREE.Mesh(merge([tuft(-s * .012, .034, s * -.12), tuft(-s * .005, .03, 0), tuft(-s * .017, .024, s * .1)]), mat)); e.position.set(s * .047, .05, -.004); e.rotation.set(-.06, s * .3, s * -.36); head.add(e); return e; });
  // 目
  const eyes = []; { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 72, 6, 64, 64, 64); g.addColorStop(0, '#f7e27a'); g.addColorStop(.55, '#8fbf4d'); g.addColorStop(.86, '#3d6b2c'); g.addColorStop(1, '#14170f'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); x.fillStyle = '#0b0a0a'; x.beginPath(); x.ellipse(64, 64, 40, 47, 0, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(47, 42, 15, 0, 7); x.fill(); x.globalAlpha = .7; x.beginPath(); x.arc(81, 86, 8, 0, 7); x.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const em = new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .45, roughness: .1 }); const eg = new THREE.SphereGeometry(1, 18, 14, 0, Math.PI, 0, Math.PI), uv = eg.attributes.uv, p = eg.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) * .5 + .5, p.getY(i) * .5 + .5); for (const s of [-1, 1]) { const e = new THREE.Mesh(eg, em); e.position.set(s * EYE[0], EYE[1], EYE[2]); e.scale.set(.0205, .0225, .0155); e.rotation.set(-.04, s * .4, 0); head.add(e); eyes.push(e); } }
  { const v = []; for (const s of [-1, 1]) for (let i = -1; i < 2; i++) v.push(s * .022, -.02 + i * .004, .07, s * .105, -.016 + i * .017, .055); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); head.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#fff8ea', transparent: true, opacity: .75 }))); }
  // しっぽ：体に沿って巻き、先へ行くほど細くする
  const tail = new THREE.Group(); tail.position.set(0, .035, -.14); const curve = new THREE.CatmullRomCurve3([[0, 0, .03], [.03, -.006, -.045], [.1, -.012, -.055], [.155, -.012, .005], [.17, -.01, .09], [.15, .0, .165], [.122, .022, .2]].map(p => new THREE.Vector3(...p))), tg = new THREE.TubeGeometry(curve, 56, .022, 14);
  { const p = tg.attributes.position, n = new Float32Array(p.count * 3), N = 15, o = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { const t = Math.floor(i / N) / 56, k = (.86 + .2 * Math.sin(t * Math.PI)) * Math.sqrt(sat((1.004 - t) / .07)); curve.getPointAt(t, o); p.setXYZ(i, mix(o.x, p.getX(i), k), mix(o.y, p.getY(i), k), mix(o.z, p.getZ(i), k)); tmp.copy(ORANGE).lerp(DARK, stripe(t * 52, .1) * .85).lerp(CREAM, ss(.86, .9, t)); n[i * 3] = tmp.r; n[i * 3 + 1] = tmp.g; n[i * 3 + 2] = tmp.b; } tg.setAttribute('color', new THREE.BufferAttribute(n, 3)); } tail.add(new THREE.Mesh(tg, mat));
  group.add(bodyM, head, tail); group.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const sample = () => { head.updateMatrix(); return [parts.body.clone(), parts.head.clone().applyMatrix4(head.matrix), ...ears.map(e => { e.updateMatrix(); return parts.ear.clone().applyMatrix4(e.matrix).applyMatrix4(head.matrix); })]; };
  let blink = 2, flick = 3, side = 0;
  return { group, head, tail, mat, sample, update(t, dt) {
    tail.rotation.y = Math.sin(t * 1.5) * .12; tail.rotation.x = Math.sin(t * 2.1) * .03; head.rotation.z = Math.sin(t * .7) * .06; bodyM.scale.y = 1 + Math.sin(t * 2.4) * .008;
    blink -= dt; const b = blink < .14 ? .12 : 1; if (blink < 0) blink = 2 + Math.random() * 3; for (const e of eyes) e.scale.y = .0225 * b;
    flick -= dt; if (flick < 0) { flick = 2.5 + Math.random() * 4; side = Math.random() < .5 ? 0 : 1; } ears.forEach((e, i) => { const s = i ? 1 : -1, q = i === side && flick < .3 ? Math.sin(flick / .3 * Math.PI * 4) * .2 : 0; e.rotation.z = s * -.36 + q; }); // ときどき耳をぴくっと動かす
  } };
}

// 第一視角嘅兩隻前腳
export function makePaws() {
  const g = new THREE.Group(), arr = [], toe = [[-.0185, -.024], [-.0068, -.034], [.0068, -.034], [.0185, -.024]];
  for (const s of [-1, 1]) { const m = new THREE.Mesh(merge([[new THREE.CapsuleGeometry(.019, .2, 6, 14), (x, y, z) => fur()(x, z * 1.3, y), { r: [1.32, 0, 0], p: [0, .024, .115] }], [S(1), '#f3e2c8', { p: [0, .006, -.004], s: [.0265, .018, .03] }], ...toe.map(([x, z]) => [S(1), '#fffaf0', { p: [x, .0015, z], s: [.0072, .0115, .0135] }])]), new THREE.MeshLambertMaterial({ vertexColors: true })); m.userData.s = s; g.add(m); arr.push(m); }
  return { group: g, spread: .05, update(phase, k) { for (const m of arr) { const s = m.userData.s, f = phase + (s > 0 ? Math.PI : 0); m.position.set(s * this.spread, -.272 + Math.max(0, Math.cos(f)) * .032 * k, -.37 - Math.sin(f) * .06 * k); m.rotation.x = Math.max(0, Math.cos(f)) * .45 * k; } } };
}

// ───── 開場：カメラに背を向けて月を見上げる、仕事帰りの会社員（正面 = +z）─────
function jacket(x, y, z) {
  const a = Math.abs(x), b = z + ss(1.2, 1.5, y) * -.018 + .012; // 少し猫背
  let d = smin(ell(x, y - 1.25, b, .162, .22, .108), ell(x, y - .84, z, .172, .27, .128), .12); d = smin(d, cap(a, y, b, [.03, 1.445, 0], [.165, 1.4, 0], .05, .05), .06); d = smin(d, ell(x, y - 1.44, z + .012, .085, .055, .078), .04);
  let arm = smin(cap(a, y, z, [.188, 1.385, -.002], [.232, 1.12, -.022], .054, .046), cap(a, y, z, [.232, 1.12, -.022], [.25, .85, .035], .046, .037), .03); arm = smax(arm, .865 - y - (z - .03) * .2, .006);
  d = smax(d, .725 - y, .008); d = smax(d, -(Math.max(Math.abs(x) - .004 - (.88 - y) * .05, z + .02, y - .88)), .006); return smin(d, arm, .028); // すそ、背中の切れ込み（ベント）
}
const jacketFold = (x, y, z) => { const a = Math.abs(x), el = Math.exp(-(((y - 1.12) / .07) ** 2)) * ss(.17, .2, a), wa = Math.exp(-(((y - 1.06) / .09) ** 2)) * (1 - ss(.13, .18, a)), sh = Math.exp(-(((y - 1.3) / .07) ** 2)) * ss(.08, .16, a); return .0045 * el * Math.sin(y * 150 + z * 60) + .003 * wa * Math.sin(y * 85 + a * 45) + .003 * sh * Math.sin((y - a) * 95) - .0035 * Math.exp(-((x / .004) ** 2)) * (z < 0 ? 1 : 0); };
// 片足に重心をかけ、もう片方のひざを軽く曲げる
const LEGS = [[[-.083, .84, 0], [-.092, .47, .004], [-.098, .05, -.012]], [[.083, .84, 0], [.108, .475, .045], [.125, .05, .01]]];
function trousers(x, y, z) { let d = ell(x, y - .87, z, .145, .12, .108); for (const [h, k, f] of LEGS) d = smin(d, smin(cap(x, y, z, h, k, .088, .066), cap(x, y, z, k, f, .066, .058), .03), .025); return smax(d, .048 - y + z * .12, .006); }
const trouserFold = (x, y, z) => .004 * Math.exp(-(((y - .13) / .07) ** 2)) * Math.sin(y * 120 + z * 40 + x * 30) + .0035 * Math.exp(-(((y - .47) / .06) ** 2)) * Math.sin(y * 130 + z * 50) + .003 * Math.exp(-(((y - .76) / .05) ** 2)) * Math.sin((y + Math.abs(x)) * 110);
function shoe(x, y, z) { const d = smin(smin(ell(x, y - .036, z - .085, .046, .036, .078), ell(x, y - .045, z + .028, .039, .048, .056), .05), cap(x, y, z, [0, .036, -.03], [0, .032, .1], .037, .038), .03); return smax(d, -y, .003); }
function headSkin(x, y, z) { const a = Math.abs(x); let d = smin(ell(x, y - 1.635, z - .022, .076, .102, .092), ell(x, y - 1.578, z - .046, .05, .05, .055), .04); d = smin(d, cap(x, y, z, [0, 1.475, -.004], [0, 1.57, .012], .046, .048), .03); d = smin(d, cap(x, y, z, [0, 1.645, .108], [0, 1.612, .126], .008, .012), .012); return smin(d, smax(ell(a - .081, y - 1.625, z - .012, .012, .031, .02), -ell(a - .092, y - 1.63, z - .02, .008, .018, .01), .004), .006); }
const TUFTS = [[.004, 1.728, -.05, .026, 1.748, -.082], [.03, 1.68, -.07, .052, 1.655, -.1], [-.03, 1.67, -.07, -.05, 1.64, -.098], [-.03, 1.6, -.065, -.034, 1.563, -.074], [.005, 1.595, -.07, .006, 1.555, -.078], [.036, 1.6, -.062, .042, 1.565, -.068]];
function hairCap(x, y, z) { const a = Math.abs(x); let d = smin(ell(x, y - 1.668, z - .008, .087, .09, .1), ell(x, y - 1.612, z + .03, .07, .062, .052), .04); d = smax(d, -ell(x, y - 1.6, z - .13, .2, .1, .085), .012); d = smax(d, -ell(a - .088, y - 1.612, z - .018, .022, .04, .028), .008); for (const t of TUFTS) d = smin(d, cap(x, y, z, t.slice(0, 3), t.slice(3), .026, .005), .03); return d; } // もみあげ、耳まわり、寝ぐせ
const strands = (x, y, z) => { const w = Math.atan2(x, -z + .02); return .0016 * Math.sin(w * 24 + Math.sin(y * 45) * 1.4) + .0007 * Math.sin(w * 57 + y * 40); };
function hand(x, y, z, grip) { // 手首が原点、指は -y へ
  let d = smin(ell(x, y + .045, z, .017, .042, .036), cap(x, y, z, [0, .03, 0], [0, -.02, 0], .024, .023), .02);
  for (let i = 0; i < 4; i++) { const q = -.026 + i * .0175, l = [.058, .068, .064, .048][3 - i], m = grip ? [-.016, -.1, q] : [-.004, -.078 - l * .42, q * .95]; d = smin(d, cap(x, y, z, [0, -.075, q], m, .0098, .009), .006); d = smin(d, cap(x, y, z, m, grip ? [-.036, -.082, q] : [-.016, -.08 - l * .95, q * .9], .009, .0075), .004); }
  return smin(d, cap(x, y, z, [-.004, -.03, .03], grip ? [-.03, -.08, .03] : [-.014, -.075, .046], .0125, .009), .01);
}

const onto = (f, x, y) => { let z = .2; while (z > 0 && f(x, y, z) > 0) z -= .001; return z; }; // 正面から見た表面の奥行き
function panel(f, y0, y1, xc, w, off) { // 服の表面に沿わせた布（えり元、ネクタイ、合わせ目）。xc(t) = 中心、w(t) = 幅
  const g = new THREE.PlaneGeometry(1, 1, 6, 18), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getY(i) + .5, y = mix(y0, y1, t), x = xc(t) + p.getX(i) * w(t); p.setXYZ(i, x, y, onto(f, x, y) + off); } g.computeVertexNormals(); return g;
}
function face(lip) { // 目、まゆ、口：顔の表面の位置を調べて貼りつける
  const at = (x, y) => onto(headSkin, x, y), E = (x, y, r, c, o = 0) => [new THREE.SphereGeometry(1, 14, 10), c, { p: [x, y, at(x, y) + o], s: r }], my = 1.581;
  return [...[-1, 1].flatMap(s => [E(s * .031, 1.641, [.0088, .0128, .005], '#2a1a16'), E(s * .031 + .003, 1.646, [.0028, .0036, .002], '#ffffff', .0045), [new THREE.CapsuleGeometry(.0024, .017, 3, 8), '#33221c', { p: [s * .033, 1.6685, at(.033, 1.6685) + .0005], r: [0, s * .35, Math.PI / 2 - s * .12] }], [new THREE.SphereGeometry(1, 12, 8), '#eba78d', { p: [s * .044, 1.605, at(.044, 1.605) - .0006], r: [0, s * .62, 0], s: [.0105, .0062, .0016] }]]), [new THREE.TorusGeometry(.0155, .0024, 6, 16, 1.9), lip, { p: [0, my + .011, at(0, my) + .0005], r: [.12, 0, -Math.PI / 2 - .95] }]];
}
// ───── 女性：長い髪、ジャケット、ひざ丈スカート（正面 = +z）─────
function blazer(x, y, z) {
  const a = Math.abs(x), b = z + ss(1.2, 1.5, y) * -.014 + .01; let d = smin(ell(x, y - 1.27, b, .138, .2, .098), ell(x, y - .9, z, .148, .2, .118), .1); d = smin(d, cap(a, y, b, [.03, 1.44, 0], [.142, 1.395, 0], .045, .043), .05); d = smin(d, ell(a - .055, y - 1.265, z - .06, .06, .062, .05), .04); d = smin(d, ell(x, y - 1.44, z + .012, .078, .05, .07), .04);
  let arm = smin(cap(a, y, z, [.168, 1.375, -.002], [.22, 1.12, -.02], .045, .038), cap(a, y, z, [.22, 1.12, -.02], [.25, .85, .035], .038, .031), .03); arm = smax(arm, .865 - y - (z - .03) * .2, .006); d = smax(d, .83 - y, .008); return smin(d, arm, .024);
}
const skirtR = (y) => mix(.182, .15, ss(.48, 1, y));
const skirt = (x, y, z) => { const r = skirtR(y); return smax(smax((Math.hypot(x, z / .78) - r) * .85, y - 1.0, .01), .475 - y, .006); };
const skirtFold = (x, y, z) => .0042 * Math.sin(Math.atan2(x, z) * 15) * (1 - ss(.55, .9, y));
const STANCE = [[[-.066, .6, 0], [-.07, .47, .006], [-.066, .075, -.02]], [[.066, .6, .01], [.078, .47, .03], [.084, .075, .012]]];
function bareLegs(x, y, z) { let d = 9; for (const [h, k, f] of STANCE) d = Math.min(d, smin(smin(cap(x, y, z, h, k, .06, .046), cap(x, y, z, k, f, .046, .027), .03), ell(x - k[0], y - .34, z - mix(k[2], f[2], .35) + .016, .038, .1, .042), .04)); return d; }
function pump(x, y, z) { let d = smin(ell(x, y - .032, z - .075, .036, .026, .062), ell(x, y - .058, z + .03, .029, .032, .042), .05); d = smax(d, -ell(x, y - .085, z - .012, .024, .034, .062), .006); return smax(Math.min(d, cap(x, y, z, [0, .05, -.048], [0, .0, -.05], .014, .0095)), -y, .003); }
function longHair(x, y, z) {
  const a = Math.abs(x); let d = smin(ell(x, y - 1.668, z - .006, .09, .092, .106), ell(x, y - 1.6, z + .035, .082, .09, .062), .05); d = smin(d, cap(x * .6, y, z * 1.05, [0, 1.6, -.045], [0, 1.315, -.085], .05, .05) , .05); // 頭、背中へ流れる髪
  d = smin(d, cap(a, y, z, [.078, 1.65, .03], [.087, 1.43, .035], .021, .011), .03); d = smax(d, -ell(x, y - 1.585, z - .13, .07, .098, .1), .014); d = smax(d, -ell(x, y - 1.47, z - .05, .062, .07, .09), .02); // 横の髪、顔まわり
  return smin(d, cap(x, y, z, [.02, 1.728, .085], [-.052, 1.688, .1], .016, .01), .02); // 前髪
}
const humans = {}; // 一度作った形は使い回す
export function makeHuman(who = 'm') { return humans[who] ||= breathe(who === 'f' ? woman() : man()); }
function woman() {
  const wine = '#8f3348', skin = '#eabd98', stocking = '#c08a70', bagC = '#c98a4b', edge = '#7d4d24', cloth = (c, k = 1) => (x, y, z) => tmp.set(c).multiplyScalar(k + .05 * Math.sin(x * 420) * Math.sin(y * 60)).clone(), hx = .25, hy = .868, bx = hx - .01;
  const g = merge([
    [sculpt(blazer, [-.31, .8, -.16], [.31, 1.52, .16], .0155, cloth(wine), jacketFold), null], [sculpt(skirt, [-.2, .45, -.16], [.2, 1.02, .16], .0165, cloth('#2d2c40'), skirtFold), null], [sculpt(bareLegs, [-.14, .04, -.09], [.15, .68, .1], .0115, stocking), null],
    ...STANCE.map(([, , f], i) => [sculpt(pump, [-.05, -.012, -.085], [.05, .11, .15], .0085, '#5b1f2c'), null, { p: [f[0], 0, f[2]], r: [0, i ? .22 : -.08, 0] }]),
    [sculpt(headSkin, [-.105, 1.4, -.1], [.105, 1.76, .155], .0095, skin), null], [sculpt(longHair, [-.135, 1.23, -.17], [.135, 1.8, .14], .0098, (x, y) => tmp.set('#2c1812').lerp(C('#6e4129'), ss(1.3, 1.78, y) * .7).clone(), strands), null], ...face('#c8505a'),
    ...[-1, 1].map(s => [sculpt((x, y, z) => hand(x * s, y, z, s > 0), [-.06, -.16, -.055], [.06, .045, .07], .0068, skin), null, { p: [s * hx, hy, .035], s: [.9, .94, .9] }]),
    // ブラウスのえり、そで口、ボタン、小ぶりのバッグ
    [new THREE.CylinderGeometry(.055, .082, .07, 24, 1, true), '#fff4e2', { p: [0, 1.478, -.004], r: [.2, 0, 0] }], [panel(blazer, 1.27, 1.475, () => 0, t => .002 + t * .098, .003), '#fff4e2'], ...[-1, 1].map(s => [panel(blazer, 1.25, 1.472, t => s * (.004 + t * .062), t => .012 + .03 * Math.sin(Math.min(1, t * 1.15) * Math.PI * .8), .006), '#782838']), [panel(blazer, .84, 1.25, () => .004, () => .0035, .002), '#5f1e2c'], ...[-1, 1].map(s => [new THREE.CylinderGeometry(.029, .029, .028, 16), '#fff4e2', { p: [s * hx, .855, .034], r: [-.2, 0, 0] }]), ...[1.08, 1.0].map(y => [new THREE.SphereGeometry(.0075, 8, 6), '#e6c27a', { p: [-.014, y, onto(blazer, -.014, y) + .003] }]),
    [new RoundedBoxGeometry(.085, .18, .26, 3, .022), bagC, { p: [bx, .615, .035] }], [new RoundedBoxGeometry(.092, .075, .266, 3, .018), edge, { p: [bx, .672, .035] }], [new THREE.BoxGeometry(.1, .024, .03), '#e6c27a', { p: [bx, .64, .035] }], [new THREE.TorusGeometry(.066, .0072, 8, 20, Math.PI), edge, { p: [bx, .706, .035], r: [0, Math.PI / 2, 0] }],
  ]); return g.scale(.95, .95, .95);
}
function man() {
  const suit = '#2b3350', skin = '#e3b08a', tan = '#6a3f25', edge = '#3f2415', cloth = (k) => (x, y, z) => tmp.set(suit).multiplyScalar(k + .05 * Math.sin(x * 420) * Math.sin(y * 60)).clone(), B = (w, h, d) => new THREE.BoxGeometry(w, h, d), bag = new RoundedBoxGeometry(.095, .27, .39, 3, .018), hx = .25, hy = .868;
  const g = merge([
    [sculpt(jacket, [-.32, .69, -.17], [.32, 1.53, .17], .0165, cloth(1), jacketFold), null], [sculpt(trousers, [-.2, .02, -.15], [.22, 1.0, .16], .0175, cloth(.72), trouserFold), null],
    ...LEGS.map(([, , f], i) => [sculpt(shoe, [-.065, -.012, -.105], [.065, .115, .19], .0105, (x, y) => tmp.set(y < .018 ? '#0d0908' : '#2a1913').clone()), null, { p: [f[0], 0, f[2]], r: [0, i ? .3 : -.1, 0] }]),
    [sculpt(headSkin, [-.105, 1.4, -.1], [.105, 1.76, .155], .0095, skin), null], [sculpt(hairCap, [-.125, 1.53, -.135], [.125, 1.8, .13], .0092, (x, y) => tmp.set('#1b1614').lerp(C('#3d2c22'), ss(1.6, 1.78, y) * .5).clone(), strands), null],
    ...face('#b4655a'), ...[-1, 1].map(s => [sculpt((x, y, z) => hand(x * s, y, z, s > 0), [-.06, -.16, -.055], [.06, .045, .07], .0068, skin), null, { p: [s * hx, hy, .035] }]),
    // ワイシャツと上着のえり、そで口
    [new THREE.CylinderGeometry(.06, .082, .09, 24, 1, true), '#f2eee4', { p: [0, 1.483, -.008], r: [.16, 0, 0] }], [new THREE.CylinderGeometry(.068, .098, .075, 28, 1, true, .6, Math.PI * 2 - 1.2), '#27304c', { p: [0, 1.472, -.012], r: [.16, 0, 0] }], [new THREE.TorusGeometry(.0655, .0042, 6, 28, Math.PI * 2 - 1.2), '#27304c', { p: [0, 1.509, -.006], r: [Math.PI / 2 + .16, 0, Math.PI / 2 + .6] }], ...[-1, 1].map(s => [new THREE.CylinderGeometry(.0335, .0335, .03, 16), '#f2eee4', { p: [s * hx, .853, .034], r: [-.2, 0, 0] }]),
    // 胸もとのシャツ、ネクタイ、下えり、合わせ目、ボタン
    [panel(jacket, 1.2, 1.475, () => 0, t => .002 + t * .112, .003), '#f2eee4'], [panel(jacket, 1.205, 1.455, () => 0, t => .006 + .03 * (1 - t) * ss(0, .12, t) + .012, .0065), '#a3402f'], [panel(jacket, 1.45, 1.478, () => 0, () => .026, .009), '#8c3426'], ...[-1, 1].map(s => [panel(jacket, 1.17, 1.472, t => s * (.004 + t * .07), t => .012 + .036 * Math.sin(Math.min(1, t * 1.15) * Math.PI * .8), .008), '#232a44']), [panel(jacket, .75, 1.17, () => .004, () => .004, .002), '#161b2e'], ...[1.12, 1.02].map(y => [new THREE.SphereGeometry(.0085, 8, 6), '#11141f', { p: [-.016, y, onto(jacket, -.016, y) + .003] }]),
    // 通勤かばん
    [bag, tan, { p: [hx - .02, .6, .035] }], [B(.1, .012, .395), edge, { p: [hx - .02, .665, .035] }], ...[-1, 1].flatMap(s => [[B(.102, .2, .028), edge, { p: [hx - .02, .635, .035 + s * .115] }], [B(.108, .03, .034), '#c9a45c', { p: [hx - .02, .655, .035 + s * .115] }], [new THREE.CylinderGeometry(.007, .007, .05, 8), edge, { p: [hx - .02, .752, .035 + s * .062] }]]), [new THREE.CapsuleGeometry(.0095, .115, 4, 10), edge, { p: [hx - .02, .778, .035], r: [Math.PI / 2, 0, 0] }],
  ]); return g;
}
function breathe(g) {
  const p = g.attributes.position, b = new Float32Array(p.count); for (let i = 0; i < p.count; i++) { const y = p.getY(i); b[i] = Math.abs(p.getX(i)) < .19 ? ss(1.02, 1.25, y) * (1 - ss(1.38, 1.46, y)) : 0; } g.setAttribute('aBreath', new THREE.BufferAttribute(b, 1)); return g; // 呼吸で胸と背中だけがわずかに動く
}

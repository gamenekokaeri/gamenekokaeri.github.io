import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// 用程式砌嘅橘貓（坐姿）同埋開場嘅上班族背影。
// 想換真 3D 模型：用 GLTFLoader 載入，再喺 makeCat() 回傳同樣嘅 { group, body, update } 就得。

const C = (h) => new THREE.Color(h);
// 將多件幾何合成一件，color 可以係色碼或者 (x,y,z)=>Color
export function merge(parts) {
  return mergeGeometries(parts.map(([g, color, o = {}]) => {
    g = g.index ? g.toNonIndexed() : g.clone(); const M = new THREE.Matrix4().compose(new THREE.Vector3(...(o.p || [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r || [0, 0, 0]))), new THREE.Vector3(...(o.s || [1, 1, 1]))); g.applyMatrix4(M);
    const p = g.attributes.position, c = new Float32Array(p.count * 3), k = typeof color === 'string' ? C(color) : null; for (let i = 0; i < p.count; i++) { const q = k || color(p.getX(i), p.getY(i), p.getZ(i)); c[i * 3] = q.r; c[i * 3 + 1] = q.g; c[i * 3 + 2] = q.b; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(n)) g.deleteAttribute(n); return g;
  }));
}
// 沿 y 軸疊橢圓圈，做有機形狀
function loft(rows, seg = 22) {
  const curve = (k) => new THREE.CatmullRomCurve3(rows.map(r => new THREE.Vector3(r[k], r[k + 1], 0))), a = curve(0), b = curve(2), N = rows.length * 4, pos = [], idx = [];
  for (let i = 0; i <= N; i++) { const t = i / N, p = a.getPoint(t), q = b.getPoint(t); for (let j = 0; j < seg; j++) { const h = j / seg * Math.PI * 2; pos.push(Math.sin(h) * q.x, p.x, p.y + Math.cos(h) * q.y); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < seg; j++) { const A = i * seg + j, B = i * seg + (j + 1) % seg; idx.push(A, B, B + seg, A, B + seg, A + seg); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

// 溶解 + 邊光材質：uCut 係世界高度，上下邊界會發金光
export function magicMaterial(opt = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75, ...opt.mat }), u = { uCut: { value: opt.cut ?? -9 }, uDir: { value: opt.dir ?? 1 }, uRim: { value: C(opt.rim || '#ffb36b') }, uRimK: { value: opt.rimK ?? .6 } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <project_vertex>', '#include <project_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; uniform float uCut,uDir,uRimK; uniform vec3 uRim;\nfloat hh(vec3 p){return fract(sin(dot(p,vec3(12.98,78.2,37.7)))*43758.5);} float nn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);}')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nfloat cutE=(vWp.y+(nn(vWp*22.)-.5)*.16-uCut)*uDir; if(cutE<0.) discard;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=.80+.34*nn(vWp*vec3(420.,130.,420.))*(.6+.8*nn(vWp*60.));')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(3.2,1.7,.5)*(1.-smoothstep(0.,.07,cutE)); float rimF=pow(1.-clamp(dot(normalize(normal),normalize(vViewPosition)),0.,1.),2.6); totalEmissiveRadiance+=uRim*rimF*uRimK;');
  };
  m.userData.u = u; return m;
}

const ORANGE = C('#e08a3a'), DARK = C('#a9531c'), CREAM = C('#fff2dc'), tmp = new THREE.Color();
const fur = (white) => (x, y, z) => { const st = Math.sin(y * 92 + Math.abs(x) * 26 + Math.sin(z * 40) * .7); tmp.copy(ORANGE).lerp(DARK, st > .45 ? Math.min(1, (st - .45) * 2.6) * .8 : 0); const w = white ? white(x, y, z) : 0; return tmp.clone().lerp(CREAM, Math.min(1, Math.max(0, w))); };
const S = (r, w = 18, h = 14) => new THREE.SphereGeometry(r, w, h);

export function makeCat(opt = {}) {
  const group = new THREE.Group(), mat = magicMaterial(opt);
  const chest = (x, y, z) => (z - .02) * 30 - Math.abs(x) * 17 + .55, body = merge([
    [loft([[0, -.02, .085, .115], [.02, -.02, .112, .15], [.085, -.015, .112, .142], [.16, .002, .094, .112], [.225, .022, .076, .086], [.28, .036, .062, .066], [.315, .046, .045, .05]]), fur(chest)],
    ...[-1, 1].flatMap(s => [
      [S(1), fur(), { p: [s * .078, .065, .015], s: [.05, .068, .095] }], [S(1), '#fff2dc', { p: [s * .082, .018, .108], s: [.026, .02, .045] }],
      [new THREE.CylinderGeometry(.03, .022, .2, 12), '#fff2dc', { p: [s * .035, .112, .09], r: [-.12, 0, s * .05] }], [S(1), '#fff2dc', { p: [s * .038, .205, .078], s: [.034, .05, .03] }], [S(1), '#fff2dc', { p: [s * .031, .018, .112], s: [.026, .021, .036] }],
    ]),
  ]);
  const bodyM = new THREE.Mesh(body, mat);
  // 頭
  const head = new THREE.Group(); head.position.set(0, .345, .062);
  const face = (x, y, z) => (z - .03) * 24 - (y + .006) * 46 - Math.abs(x) * 12, ear = new THREE.ConeGeometry(.034, .066, 4, 3); ear.rotateY(Math.PI / 4); ear.scale(1, 1, .52);
  const hg = merge([[S(1, 24, 18), fur(face), { s: [.079, .067, .071] }], ...[-1, 1].flatMap(s => [[S(1), fur(face), { p: [s * .036, -.018, .03], s: [.038, .032, .036] }], [S(1), '#fff6e8', { p: [s * .0145, -.02, .062], s: [.021, .0165, .018] }], [ear, '#d98235', { p: [s * .046, .072, -.004], r: [-.08, s * -.22, s * -.3] }], [ear, '#f2a79a', { p: [s * .0455, .068, .008], r: [-.08, s * -.22, s * -.3], s: [.66, .74, .6] }]]), [S(1), '#f3dcc0', { p: [0, -.036, .052], s: [.018, .011, .018] }], [S(1), '#e0807a', { p: [0, -.0095, .0785], s: [.0075, .0052, .005] }]]);
  head.add(new THREE.Mesh(hg, mat));
  // 眼
  const eyes = []; { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 72, 6, 64, 64, 64); g.addColorStop(0, '#f7e27a'); g.addColorStop(.55, '#8fbf4d'); g.addColorStop(.86, '#3d6b2c'); g.addColorStop(1, '#14170f'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); x.fillStyle = '#0b0a0a'; x.beginPath(); x.ellipse(64, 64, 25, 43, 0, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(48, 42, 12, 0, 7); x.fill(); x.globalAlpha = .7; x.beginPath(); x.arc(80, 86, 6, 0, 7); x.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const em = new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .45, roughness: .1 }); const eg = new THREE.SphereGeometry(1, 18, 14, 0, Math.PI, 0, Math.PI), uv = eg.attributes.uv, p = eg.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) * .5 + .5, p.getY(i) * .5 + .5); for (const s of [-1, 1]) { const e = new THREE.Mesh(eg, em); e.position.set(s * .0325, .0095, .0525); e.scale.set(.0195, .0205, .0155); e.rotation.set(-.1, s * .36, 0); head.add(e); eyes.push(e); } }
  { const v = []; for (const s of [-1, 1]) for (let i = -1; i < 2; i++) v.push(s * .022, -.02 + i * .004, .07, s * .105, -.016 + i * .017, .055); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); head.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#fff8ea', transparent: true, opacity: .75 }))); }
  // 尾
  const tail = new THREE.Group(); tail.position.set(0, .035, -.14); const curve = new THREE.CatmullRomCurve3([[0, 0, .02], [.02, .0, -.06], [.1, -.005, -.085], [.175, .0, -.02], [.2, .02, .06], [.2, .06, .12]].map(p => new THREE.Vector3(...p))), tg = new THREE.TubeGeometry(curve, 40, .021, 12); { const p = tg.attributes.position, n = new Float32Array(p.count * 3), N = 13; for (let i = 0; i < p.count; i++) { const t = Math.floor(i / N) / 40, c = t > .88 ? CREAM : Math.sin(t * 46) > .35 ? DARK : ORANGE; n[i * 3] = c.r; n[i * 3 + 1] = c.g; n[i * 3 + 2] = c.b; } tg.setAttribute('color', new THREE.BufferAttribute(n, 3)); } tail.add(new THREE.Mesh(tg, mat)); tail.add(new THREE.Mesh(merge([[S(.021), '#fff2dc', { p: [.2, .06, .12] }]]), mat));
  group.add(bodyM, head, tail); group.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  let blink = 2;
  return { group, head, tail, mat, sample: () => [body, hg.clone().translate(0, .345, .062)], update(t, dt) { tail.rotation.y = Math.sin(t * 1.5) * .16; tail.rotation.x = Math.sin(t * 2.1) * .05; head.rotation.z = Math.sin(t * .7) * .06; bodyM.scale.y = 1 + Math.sin(t * 2.4) * .008; blink -= dt; const b = blink < .14 ? .12 : 1; if (blink < 0) blink = 2 + Math.random() * 3; for (const e of eyes) e.scale.y = .0205 * b; } };
}

// 第一視角嘅兩隻前腳
export function makePaws() {
  const g = new THREE.Group(), arr = [], toe = [[-.0185, -.024], [-.0068, -.034], [.0068, -.034], [.0185, -.024]];
  for (const s of [-1, 1]) { const m = new THREE.Mesh(merge([[new THREE.CapsuleGeometry(.019, .2, 6, 14), (x, y, z) => fur()(x, z * 1.3, y), { r: [1.32, 0, 0], p: [0, .024, .115] }], [S(1), '#f3e2c8', { p: [0, .006, -.004], s: [.0265, .018, .03] }], ...toe.map(([x, z]) => [S(1), '#fffaf0', { p: [x, .0015, z], s: [.0072, .0115, .0135] }])]), new THREE.MeshLambertMaterial({ vertexColors: true })); m.userData.s = s; g.add(m); arr.push(m); }
  return { group: g, update(phase, k) { for (const m of arr) { const s = m.userData.s, f = phase + (s > 0 ? Math.PI : 0); m.position.set(s * .05, -.272 + Math.max(0, Math.cos(f)) * .032 * k, -.37 - Math.sin(f) * .06 * k); m.rotation.x = Math.max(0, Math.cos(f)) * .45 * k; } } };
}

// 開場：背住鏡頭望月亮嘅上班族
export function makeHuman() {
  const suit = '#2b3350', hair = '#1b1614', skin = '#e3b08a', L = (r0, r1, l) => new THREE.CylinderGeometry(r0, r1, l, 14);
  return merge([
    ...[-1, 1].flatMap(s => [[L(.088, .062, .82), suit, { p: [s * .09, .49, 0] }], [S(1), '#1a1412', { p: [s * .095, .045, .035], s: [.052, .045, .14] }], [L(.056, .042, .6), suit, { p: [s * .232, 1.12, .01], r: [0, 0, s * .12] }], [S(.06), suit, { p: [s * .196, 1.4, .01], s: [1.05, .95, 1.1] }], [S(.042), skin, { p: [s * .272, .8, .02] }]]),
    [loft([[.78, 0, .165, .115], [.9, 0, .172, .12], [1.08, 0, .16, .105], [1.3, 0, .2, .122], [1.41, 0, .205, .105], [1.46, 0, .12, .075], [1.5, 0, .055, .055]]), suit], [L(.05, .055, .12), skin, { p: [0, 1.5, 0] }], [S(1), skin, { p: [0, 1.63, .01], s: [.092, .118, .105] }],
    [S(1, 20, 16), hair, { p: [0, 1.662, -.012], s: [.107, .112, .115] }], [L(.062, .062, .025), '#f2eee4', { p: [0, 1.475, 0] }],
    [new THREE.BoxGeometry(.1, .28, .4), '#5a3520', { p: [.3, .62, .02] }], [new THREE.TorusGeometry(.06, .011, 6, 14), '#3a2012', { p: [.3, .79, .02], r: [0, Math.PI / 2, 0] }],
  ]);
}

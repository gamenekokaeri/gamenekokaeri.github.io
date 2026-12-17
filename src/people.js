import * as THREE from 'three';
import { CFG } from './config.js';
import { Builder, col } from './builder.js';
import { bikeGeo } from './props.js';
import { angDiff, clamp, damp } from './util.js';
import { merge } from './cat.js';
import { SLOTS } from './talk.js';

// 路人用 InstancedMesh：每種身體部件一個 draw call，幾十個人都唔會拖慢手機。
const L1 = .45, L2 = .43, FOOT = .075;

// ───── 部件模型（原點 = 關節，向 -y 伸延）─────
function limb(r0, r1, len, seg = 10, hem = 0) {
  const pts = [[r1 * .96, -len]]; if (hem) pts.push([r1 + hem, -len], [r1 + hem * .7, -len + .05]); for (let i = 0; i <= 3; i++) { const t = i / 3; pts.push([r1 + (r0 - r1) * t + Math.sin(t * Math.PI) * r0 * .1, -len + len * (.1 + .9 * t)]); } pts.push([r0 * .86, r0 * .4], [r0 * .5, r0 * .72], [0, r0 * .82]);
  const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg); g.computeVertexNormals(); return g;
}
function shoeUpper() {
  const g = new THREE.SphereGeometry(1, 14, 8), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = Math.max(0, z); p.setXYZ(i, x * .05 * (1 + .1 * z), Math.max(y, -.2) * (.085 - .048 * f) + .04 - FOOT, z * .142 + .045); }
  g.computeVertexNormals(); return g;
}
function faceGeo() { // 簡單五官：眼、眉、鼻
  const S = (r, p, s) => { const g = new THREE.SphereGeometry(r, r > .05 ? 14 : 7, r > .05 ? 10 : 5); g.scale(...s); g.translate(...p); return g; }, W = '#ffffff', K = '#1a1210';
  return merge([[S(.105, [0, 0, 0], [.9, 1.12, 1]), W], ...[-1, 1].flatMap(s => [[S(.0125, [s * .034, .005, .096], [1, 1.25, .5]), K], [S(.016, [s * .035, .032, .0925], [1.1, .22, .5]), '#4a342c'], [S(.02, [s * .094, -.005, 0], [.5, 1, .8]), W]]), [S(.0125, [0, -.022, .104], [.9, 1.1, 1]), '#f2d8cc'], [S(.018, [0, -.056, .092], [1.1, .22, .5]), '#a8574c']]);
}
function shoeSole() {
  const g = new THREE.CylinderGeometry(1, 1, 1, 18), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const z = p.getZ(i); p.setXYZ(i, p.getX(i) * .054 * (1 + .12 * z), (p.getY(i) + .5) * .026 - FOOT, z * .151 + .045); }
  g.computeVertexNormals(); return g;
}
const GEO = () => {
  const torso = new THREE.CylinderGeometry(.185, .15, .52, 14, 3); torso.scale(1, 1, .62); torso.translate(0, .26, 0);
  const sh = new THREE.SphereGeometry(.19, 14, 8); sh.scale(1, .42, .62);
  const pelvis = new THREE.CylinderGeometry(.15, .155, .2, 14); pelvis.scale(1.05, 1, .72);
  const head = faceGeo();
  const hair = new THREE.SphereGeometry(.119, 16, 10, 0, Math.PI * 2, 0, Math.PI * .56); hair.scale(.94, 1.1, 1.02); hair.rotateX(-.42);
  const skirt = new THREE.CylinderGeometry(.16, .27, .46, 18, 1, true); skirt.scale(1, 1, .78); skirt.translate(0, -.2, 0);
  const bag = new THREE.BoxGeometry(.09, .27, .36); bag.translate(0, -.2, 0);
  const coat = new THREE.CylinderGeometry(.165, .215, .42, 16, 1, true); coat.scale(1, 1, .74); coat.translate(0, -.16, 0);
  return { thigh: limb(.088, .066, L1), shin: limb(.068, .056, L2 - .01, 14, .012), bare: limb(.055, .036, L2, 12), shoe: shoeUpper(), sole: shoeSole(), pelvis, torso, sh, head, hair, skirt, coat, arm: limb(.052, .038, .56, 9), hand: new THREE.SphereGeometry(.042, 8, 6), bag };
};
const COUNT = { thigh: 2, shin: 2, bare: 2, shoe: 2, sole: 2, arm: 2, hand: 2, pelvis: 1, torso: 1, sh: 1, head: 1, hair: 1, skirt: 1, coat: 1, bag: 1 };

const SKIN = ['#e9b994', '#dca47c', '#f0c8a6', '#c98f68'], HAIR = ['#1d1817', '#2a201c', '#4a3122', '#8a8680', '#6b4226'];
const pick = (a) => a[Math.floor(Math.random() * a.length)], rnd = (a, b) => a + (b - a) * Math.random();
const OUTFITS = [
  () => ({ pants: pick(['#34405c', '#5a5c66', '#33343c', '#6a6258']), top: pick(['#34405c', '#5a5c66', '#f0ede6', '#c7d3e0']), shoe: '#1b1513', sole: '#0f0c0b', bag: '#2b1c14', coat: Math.random() < .5 }),   // 上班族
  () => ({ pants: pick(['#3c5678', '#6d7f94', '#b79f78', '#50563f']), top: pick(['#c9553b', '#e3c15a', '#6f9e8f', '#e8e2d4', '#7d5a86']), shoe: pick(['#f0ede6', '#c33a2c', '#3566a3', '#e2a52e']), sole: '#f4f0e6' }), // 波鞋友
  () => ({ skirt: pick(['#27304a', '#7a3542', '#4e5d4a', '#c7a15a']), top: pick(['#f2eee4', '#d9a0a6', '#a9bfca', '#e6cf98']), shoe: pick(['#2a1a14', '#8d3b34', '#e8ddc8']), sole: '#2a1c16', sock: pick(['#f2efe8', '#1f2330', null]), bag: pick(['#b0683c', '#e9dcc3', '#4a2b33']) }), // 裙裝
];

function heartTex() { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.beginPath(); x.moveTo(32, 56); x.bezierCurveTo(-8, 30, 8, 4, 32, 20); x.bezierCurveTo(56, 4, 72, 30, 32, 56); x.fillStyle = '#ff6f86'; x.fill(); x.lineWidth = 4; x.strokeStyle = '#fff3dc'; x.stroke(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

export class People {
  constructor(scene, mats, colliders, audio, map) {
    this.audio = audio; this.list = []; this.dogs = []; this.posts = []; this.group = new THREE.Group(); scene.add(this.group);
    const n = CFG.people.bikes + SLOTS + Math.max(...Object.values(CFG.levels).map(l => l.people)), g = GEO(); this.inst = {};
    const cloth = new THREE.MeshLambertMaterial({ map: mats.textures.cloth, side: THREE.DoubleSide }), skin = new THREE.MeshLambertMaterial({}), face = new THREE.MeshLambertMaterial({ vertexColors: true }), shoe = new THREE.MeshStandardMaterial({ roughness: .42, envMap: mats.paint.envMap, envMapIntensity: .6 });
    for (const k in g) { const m = new THREE.InstancedMesh(g[k], ['shoe', 'sole', 'bag'].includes(k) ? shoe : k === 'head' ? face : ['bare', 'hair', 'hand'].includes(k) ? skin : cloth, n * COUNT[k]); m.frustumCulled = false; m.castShadow = !['hair', 'hand', 'sole', 'sh', 'pelvis', 'bag'].includes(k); m.receiveShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, col('#ffffff')); this.inst[k] = m; this.group.add(m); }
    { const tmp = new THREE.Group(), b = new Builder({ box() {}, circle() {}, crouch: [] }, { uv: {} }); bikeGeo(b, '#3f6fa8'); b.build(tmp, mats); this.bikes = tmp.children.map(m => { const i = new THREE.InstancedMesh(m.geometry, m.material, CFG.people.bikes); i.frustumCulled = false; i.castShadow = true; this.group.add(i); return i; }); }
    this.hearts = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)), new THREE.PointsMaterial({ map: heartTex(), size: .34, transparent: true, alphaTest: .05, depthWrite: false })); this.hearts.frustumCulled = false; this.group.add(this.hearts);
    this.setMap(map, colliders);
    this.M = new THREE.Matrix4(); this.R = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.E = new THREE.Euler(); this.V = new THREE.Vector3(); this.S = new THREE.Vector3();
    for (let i = 0; i < n; i++) this.list.push(this.make(i, i < CFG.people.bikes)); this.cast([]); this.setLevel(CFG.levels.normal);
  }
  setMap(map, colliders) { // 歩く道のつながりを作る
    const X = map.roadsX, Z = map.roadsZ; this.map = map; this.col = colliders; this.edges = []; for (let i = 0; i < X.length; i++) for (let j = 0; j < Z.length; j++) { if (j < Z.length - 1 && this.open(i, j, i, j + 1)) this.edges.push([i, j, i, j + 1, X[i].shop ? 3 : 1]); if (i < X.length - 1) this.edges.push([i, j, i + 1, j, 1]); }
  }
  setLevel(l) { // 自転車、話しかけられる人、通行人の順。使わない人は末尾なので、描画数を減らすだけで消える
    const n = CFG.people.bikes + SLOTS + l.people; for (const p of this.list) { p.idle = p.i >= n; if (p.idle) p.off = true; p.v = p.v0 * l.speed; p.aware = p.heed < l.aware; } this.fanLeft = l.fans; this.fanWait = CFG.fan.first; this.carry = l.carry; for (const k in this.inst) this.inst[k].count = n * COUNT[k];
  }
  open(i, j, i2, j2) { return i !== i2 || !this.map.closed.some(c => c[0] === i && Math.min(j, j2) === c[1]); }
  make(i, bike) {
    const kid = !bike && i % 9 === 8, o = OUTFITS[bike || kid ? 1 : i % 5 < 2 ? 0 : i % 5 < 4 ? 1 : 2]();
    const p = { i, bike, o, s: kid ? rnd(.66, .78) : rnd(.93, 1.06), phase: rnd(0, 6), v0: bike ? CFG.people.bikeSpeed * rnd(.9, 1.15) : rnd(...CFG.people.speed) * (kid ? 1.15 : 1), heed: Math.random(), x: 0, z: 0, yaw: 0, stuck: 0, side: 0, scan: Math.random() * .25, turned: 0, jam: 0, jx: 0, jz: 0, jt: 0, fan: null, low: 0, hug: 0, pause: 0, calm: 0, still: 0, feet: [{ x: 0, z: 0, swing: false }, { x: 0, z: 0, swing: false }], bell: 0, step: 0 };
    this.dress(i, o); return p;
  }
  dress(i, o) {
    const set = (k, a, c) => { const m = this.inst[k]; for (let q = 0; q < COUNT[k]; q++) m.setColorAt(i * COUNT[k] + q, col(c)); void a; }, skin = o.skin || pick(SKIN);
    set('thigh', 0, o.pants || skin); set('shin', 0, o.pants || skin); set('bare', 0, o.sock || skin); set('shoe', 0, o.shoe); set('sole', 0, o.sole); set('pelvis', 0, o.pants || o.skirt); set('torso', 0, o.top); set('sh', 0, o.top); set('arm', 0, o.top); set('hand', 0, skin); set('head', 0, skin); set('hair', 0, o.hair || pick(HAIR)); set('skirt', 0, o.skirt || '#000000'); set('coat', 0, o.wrap || o.top); set('bag', 0, o.bag || '#000000'); for (const k in this.inst) if (this.inst[k].instanceColor) this.inst[k].instanceColor.needsUpdate = true;
  }
  cast(a) { // 企喺街度等傾偈嘅人（talk.js）。a = [{ x, z, yaw, c: { o, s } }]
    for (let i = 0; i < SLOTS; i++) { const p = this.list[CFG.people.bikes + i], n = a[i]; p.npc = n || true; p.off = !n; if (!n) continue; n.p = p; Object.assign(p, { x: n.x, z: n.z, yaw: n.yaw, s: n.c.s, o: n.c.o, phase: 1.6, still: 1, low: 0, hug: 0, calm: 0, fan: null }); this.dress(p.i, p.o); }
  }
  node(i, j) { return [this.map.roadsX[i].c, this.map.roadsZ[j].c]; }
  width(a) { return a[0] === a[2] ? this.map.roadsX[a[0]].w : this.map.roadsZ[a[1]].w; }
  spawn(p, px, pz, fx, fz, initial) { // 喺玩家附近但視線以外嘅地方出現
    const { spawnMin, spawnMax } = CFG.people; let best = null, score = -1e9;
    for (let t = 0; t < 14; t++) {
      let e; do e = pick(this.edges); while (Math.random() > e[4] / 3); const [ax, az] = this.node(e[0], e[1]), [bx, bz] = this.node(e[2], e[3]), k = rnd(.12, .88), x = ax + (bx - ax) * k, z = az + (bz - az) * k, d = Math.hypot(x - px, z - pz);
      if (d > spawnMax || d < (initial ? 5 : spawnMin)) continue;
      const dot = ((x - px) * fx + (z - pz) * fz) / d, s = (initial ? 0 : -dot * 10 + d * .2) + Math.random() * 4; if (s > score) { score = s; best = [e, x, z]; }
    }
    if (this.fan === p) this.fan = null; p.fan = null; p.low = p.hug = 0; if (!best) { p.off = true; return; }
    p.off = false; const [e, x, z] = best, f = Math.random() < .5; p.e = f ? [e[0], e[1], e[2], e[3]] : [e[2], e[3], e[0], e[1]]; this.lane(p); const d = this.dir(p); p.x = x - d[1] * p.lane; p.z = z + d[0] * p.lane; p.yaw = Math.atan2(d[0], d[1]); p.stuck = 0; p.side = p.hold = p.jam = p.jt = p.turned = 0; p.jx = p.x; p.jz = p.z; p.calm = p.still = 0;
  }
  dir(p) { const [a, b] = this.node(p.e[0], p.e[1]), [c, d] = this.node(p.e[2], p.e[3]), l = Math.hypot(c - a, d - b); return [(c - a) / l, (d - b) / l]; }
  lane(p) { const m = Math.max(.3, this.width(p.e) / 2 - (p.bike ? 1.7 : 1.35)); p.lane = rnd(-m, m); }
  next(p) { const [a, b, i, j] = p.e, c = []; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const I = i + di, J = j + dj; if (I < 0 || I >= this.map.roadsX.length || J < 0 || J >= this.map.roadsZ.length || (I === a && J === b) || !this.open(i, j, I, J)) continue; const st = (I - i === i - a && J - j === j - b) ? 3 : 1; for (let k = 0; k < st; k++) c.push([i, j, I, J]); } p.e = pick(c); this.lane(p); }
  // ───── 前を見て道を選ぶ：先にある物にぶつかる前に、空いている側へ寄る ─────
  run(p, lat, remain, L, far) { // 今の位置 lat から L へ寄りながら進むと、何 m 先まで通れるか
    const [dx, dz] = this._d, [nx, nz] = this._n, R = (p.bike ? .34 : .26) + .05, q = this._q ||= { x: 0, z: 0 }, T = .28;
    for (let d = 0; d < far;) { const k = clamp((L - lat) * 1.1, -.8, .8), l = Math.hypot(1, k); d += T / l; lat += k * T / l; const x = nx - dz * lat - dx * (remain - d), z = nz + dx * lat - dz * (remain - d); q.x = x; q.z = z; if (this.col.resolve(q, R, false)) return d; for (const s of this.still) if (s !== p && Math.abs(s.x - x) < .6 && Math.abs(s.z - z) < .6) return d; }
    return far;
  }
  plan(p, lat, remain) { // p.side = いつもの位置（lane）からどれだけ寄るか
    const far = Math.min(p.bike ? 7 : 3.5, remain), m = this.width(p.e) / 2 - .4, now = p.lane + p.side; if (p.side && this.run(p, lat, remain, p.lane, far) >= far) { p.side = 0; return; } if (this.run(p, lat, remain, now, far) >= far) return;
    let best = now, top = -1e9, free = 0; for (let L = -m; L <= m; L += .2) { const f = this.run(p, lat, remain, L, far), s = f * 2 - Math.abs(L - lat) * .5 - Math.abs(L - p.lane) * .2; if (s > top) { top = s; best = L; free = f; } }
    p.side = best - p.lane; if (free < .9 && p.turned <= 0) this.back(p); // どこも通れなければ引き返す
  }
  back(p) { p.e = [p.e[2], p.e[3], p.e[0], p.e[1]]; p.lane = -p.lane; p.side = p.hold = 0; p.turned = 4; }
  detour(p, lat, c, r) { // 立入禁止の円に当たったら横へよけて通り、道幅が足りなければ引き返す
    const m = this.width(p.e) / 2 - .5, s = lat < c ? -1 : 1, t = [c + s * r, c - s * r].find(v => Math.abs(v) <= m); if (t !== undefined) { p.side = t - p.lane; p.hold = 1.5; } else { p.e = [p.e[2], p.e[3], p.e[0], p.e[1]]; this.lane(p); p.side = 0; }
  }
  meow(x, z, r, sec, ratio) { // 声の届く範囲の人を立ち止まらせる（自転車は止まらない）
    let n = 0; for (const p of this.list) if (!p.off && !p.bike && !p.npc && !p.fan && Math.hypot(p.x - x, p.z - z) < r && Math.random() < ratio) { p.calm = sec + rnd(0, .4); n++; } return n;
  }
  // ───── 猫好きの人：気づく → 近づく → なでる／抱っこ。同時に 1 人だけ ─────
  clear(ax, az, bx, bz) { const l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l / .25); for (let i = 1; i < n; i++) if (this.col.resolve({ x: ax + (bx - ax) * i / n, z: az + (bz - az) * i / n }, .2, false)) return false; return true; }
  adore(cat, r, fx, fz, dot) { // 条件に合う人を 1 人選んで始める
    const c = this.list.filter(p => { const ax = p.x - cat.x, az = p.z - cat.z, d = Math.hypot(ax, az); return !p.off && !p.bike && !p.npc && p.s > .85 && !p.o.skirt && d > 1 && d < r && (ax * fx + az * fz) / d > dot && this.clear(p.x, p.z, cat.x, cat.z); }); if (!c.length) return false;
    const p = pick(c); this.fan = p; p.fan = { s: 'love', t: 0, stuck: 0, mode: Math.random() < this.carry ? 'carry' : 'pet' }; p.calm = 0; this.fanLeft--; this.onLove?.(p); return true;
  }
  call(cat, fx, fz) { if (!this.fan && this.fanLeft > 0 && !cat.y && !this.quiet(cat) && Math.random() < CFG.fan.call) this.adore(cat, CFG.meowRange, fx, fz, -1); } // 「喵」で呼び寄せる
  quiet(cat) { return Math.hypot(cat.x - this.home.x, cat.z - this.home.z) < 12; } // 屋企の近くでは声をかけない
  letGo() { const p = this.fan; this.fan = null; this.fanWait = CFG.fan.rest; if (p) { p.fan = null; p.side = 0; p.hold = 0; p.stuck = 0; } }
  fanStep(p, dt, cat) { // true = このフレームは普通に歩かない
    const f = p.fan, F = CFG.fan, dx = cat.x - p.x, dz = cat.z - p.z, d = Math.hypot(dx, dz) || 1; f.t += dt; p.low = damp(p.low, f.s === 'pet' ? 1 : 0, 6, dt); p.hug = damp(p.hug, f.s === 'carry' ? 1 : 0, 8, dt); if (f.s === 'carry') return false;
    p.yaw += angDiff(p.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 7); p.still = damp(p.still, f.s === 'come' ? 0 : 1, 9, dt); if (f.s === 'pet') return true;
    if (cat.r < 0 || cat.y > 1 || cat.high || d > F.see + 2.5 || this.col.isCrouch(cat.x, cat.z)) { this.letGo(); return true; } // 塀の上、車の下、遠くへ逃げたらあきらめる
    if (f.s === 'love') { if (f.t > F.love) { f.s = 'come'; f.t = 0; } return true; }
    const q = { x: p.x + dx / d * F.speed * dt, z: p.z + dz / d * F.speed * dt }; this.col.resolve(q, .26, false); const mv = Math.hypot(q.x - p.x, q.z - p.z); p.x = q.x; p.z = q.z; p.phase += mv / (1.42 * p.s) * Math.PI * 2; f.stuck = mv < F.speed * dt * .4 ? f.stuck + dt : 0;
    if (d < (f.mode === 'pet' ? F.kneel : F.reach)) { if (this.onGrab?.(p, f.mode)) { f.s = f.mode; f.t = 0; } else this.letGo(); } else if (f.t > F.give || f.stuck > .6) this.letGo(); return true;
  }
  reset(px, pz, fx, fz) { this.fan = null; for (const p of this.list) if (!p.idle && !p.npc) this.spawn(p, px, pz, fx, fz, true); }

  // cat = {x,z,r}；撞到會 call onHit(dx,dz,person)。avoid = [x,z,r]：過場時唔准人行入嚟
  update(dt, cat, fx, fz, onHit, avoid) {
    const L = this.list, tmp = this._t ||= { x: 0, z: 0 }; this.fanWait -= dt; if (!this.fan && this.fanWait <= 0 && this.fanLeft > 0 && cat.r > 0 && !avoid && !cat.y && !cat.jump && !this.dogs.some(d => d.state === 'alert' || d.state === 'chase') && !this.quiet(cat) && Math.random() < CFG.fan.rate * dt) this.adore(cat, CFG.fan.see, fx, fz, .5);
    this.still = L.filter(p => !p.off && !p.idle && (p.npc || p.calm > 0 || (p.fan && p.fan.s !== 'carry'))).concat(this.posts); // 立ち止まっている人もよける
    for (const p of L) {
      if (p.idle) continue;
      if (p.npc) { if (p.off) continue; const d = Math.hypot(p.x - cat.x, p.z - cat.z), n = p.npc; p.low = damp(p.low, n.talk ? 1 : 0, 5, dt); p.yaw += angDiff(p.yaw, n.talk || (d < 4.5 && !n.done) ? Math.atan2(cat.x - p.x, cat.z - p.z) : n.yaw) * Math.min(1, dt * 4); continue; }
      if (p.off || Math.hypot(p.x - cat.x, p.z - cat.z) > CFG.people.despawn) { this.spawn(p, cat.x, cat.z, fx, fz); if (p.off) continue; }
      if (p.fan) { if (this.fanStep(p, dt, cat)) continue; } else if (p.low > .01 || p.hug > .01) { p.low = damp(p.low, 0, 6, dt); p.hug = damp(p.hug, 0, 8, dt); }
      p.still = damp(p.still, p.calm > 0 ? 1 : 0, 9, dt); if (p.calm > 0) { p.calm -= dt; p.yaw += angDiff(p.yaw, Math.atan2(cat.x - p.x, cat.z - p.z)) * Math.min(1, dt * 5); continue; } // 立ち止まって猫を見る
      const [dx, dz] = this.dir(p), [nx, nz] = this.node(p.e[2], p.e[3]), remain = (nx - p.x) * dx + (nz - p.z) * dz;
      if (remain < Math.abs(p.lane) + .5) { this.next(p); continue; }
      const ox = -dz, oz = dx, lat = (p.x - nx) * ox + (p.z - nz) * oz; p.turned -= dt; if (!p.hold && (p.scan -= dt) <= 0) { p.scan = .2; this._d = [dx, dz]; this._n = [nx, nz]; const e = p.e; this.plan(p, lat, remain); if (p.e !== e) continue; } const want = clamp((p.lane + p.side - lat) * 1.1, -.8, .8); let hx = dx + ox * want, hz = dz + oz * want, v = p.fan ? CFG.fan.walk : p.v;
      const cx = cat.x - p.x, cz = cat.z - p.z, cd = Math.hypot(cx, cz), ahead = (cx * dx + cz * dz) / (cd || 1);
      if (p.aware && !p.fan && !p.bike && cd < 2.2 && ahead > .3) { const s = Math.sign(cx * ox + cz * oz) || 1; hx -= ox * s * .9; hz -= oz * s * .9; v *= .6; }
      if (p.bike && remain < 3) v *= .6;
      for (const q of L) { if (q === p || q.off) continue; const ax = p.x - q.x, az = p.z - q.z, d = ax * ax + az * az; if (d < .64 && d > 1e-4) { const k = (.8 - Math.sqrt(d)) * 1.6 / Math.sqrt(d); hx += ax * k; hz += az * k; } }
      for (const q of this.dogs) { const ax = p.x - q.x, az = p.z - q.z, d = Math.hypot(ax, az); if (d < .9 && d > .01) { const k = (.9 - d) * 2.2 / d; hx += ax * k; hz += az * k; } } // 犬をよける
      const hl = Math.hypot(hx, hz) || 1; hx /= hl; hz /= hl; tmp.x = p.x + hx * v * dt; tmp.z = p.z + hz * v * dt; this.col.resolve(tmp, p.bike ? .34 : .26, false); if (avoid) { const ax = tmp.x - avoid[0], az = tmp.z - avoid[1], d = Math.hypot(ax, az) || 1; if (d < avoid[2]) { tmp.x = avoid[0] + ax / d * avoid[2]; tmp.z = avoid[1] + az / d * avoid[2]; if (ax * dx + az * dz < 0) this.detour(p, lat, (avoid[0] - nx) * ox + (avoid[1] - nz) * oz, avoid[2] + .25); } }
      p.hold = Math.max(0, (p.hold || 0) - dt); if ((p.jt += dt) > 1) { p.jam = Math.hypot(tmp.x - p.jx, tmp.z - p.jz) < v * .3 ? p.jam + 1 : 0; p.jx = tmp.x; p.jz = tmp.z; p.jt = 0; if (p.jam === 1) { this.back(p); continue; } if (p.jam > 1 && !p.fan && (cd > 9 || cx * fx + cz * fz > 0)) { this.spawn(p, cat.x, cat.z, fx, fz); continue; } } // それでも動けないときは引き返し、見えない所なら別の場所へ移す
      const mv = Math.hypot(tmp.x - p.x, tmp.z - p.z); p.x = tmp.x; p.z = tmp.z; p.yaw += angDiff(p.yaw, Math.atan2(hx, hz)) * Math.min(1, dt * 6); p.phase += p.bike ? mv * 1.9 : mv / (1.42 * p.s) * Math.PI * 2;
      if (p.bike) { p.bell -= dt; if (cd < 9 && ahead > .75 && p.bell <= 0) { p.bell = 4; this.audio?.bell(clamp(1 - cd / 10, .2, 1), p.x, p.z); this.onBell?.(p); } const bx = p.x + Math.sin(p.yaw) * .5, bz = p.z + Math.cos(p.yaw) * .5, ex = cat.x - bx, ez = cat.z - bz, d = Math.hypot(ex, ez); if (cat.y > 1 || cat.high) { /* 塀や箱の上では当たらない */ } else if (d < cat.r + .2) onHit(ex / (d || 1), ez / (d || 1), p); else if (cd < cat.r + .3) onHit(cx / (cd || 1), cz / (cd || 1), p); }
    }
    // 逐隻腳計：擺動緊嘅腳會踢到貓，企定嘅腳只會擋路
    if (!(cat.y > 1 || cat.high)) for (const p of L) { if (p.off || p.bike || Math.abs(p.x - cat.x) > 1 || Math.abs(p.z - cat.z) > 1) continue; { const ax = cat.x - p.x, az = cat.z - p.z, d = Math.hypot(ax, az); if (d < cat.r + .13 * p.s) { if (p.calm > 0 || p.fan || p.npc) { const R = cat.r + .13 * p.s; cat.x = p.x + ax / (d || 1) * R; cat.z = p.z + az / (d || 1) * R; } else onHit(ax / (d || 1), az / (d || 1), p); continue; } } // 正正喺行路線上：一定會撞到
      if (!p.fan && !p.npc && !cat.jump) for (const f of p.feet) { const ax = cat.x - f.x, az = cat.z - f.z, R = cat.r + .1 * p.s, d = Math.hypot(ax, az); if (d < R) { if (f.swing) onHit(ax / (d || 1), az / (d || 1), p); else { cat.x = f.x + ax / (d || 1) * R; cat.z = f.z + az / (d || 1) * R; } } } }
    this.pose(cat);
  }

  put(k, idx, R, x, y, z, rx, s = 1, rz = 0) { this.M.compose(this.V.set(x, y, z), this.Q.setFromEuler(this.E.set(rx, 0, rz)), this.S.set(s, s, s)).premultiply(R); this.inst[k].setMatrixAt(idx, this.M); }
  pose(cat) {
    const R = this.R, hp = this.hearts.geometry.attributes.position; let bi = 0, hn = 0;
    for (const p of this.list) {
      if (p.idle) continue;
      const i = p.i, o = p.o; if (p.off) { R.makeScale(0, 0, 0); for (const k in this.inst) for (let q = 0; q < COUNT[k]; q++) this.inst[k].setMatrixAt(i * COUNT[k] + q, R); if (p.bike) { for (const m of this.bikes) m.setMatrixAt(bi, R); bi++; } continue; }
      R.compose(this.V.set(p.x, 0, p.z), this.Q.setFromEuler(this.E.set(0, p.yaw, 0)), this.S.set(p.s, p.s, p.s));
      const sn = Math.sin(p.yaw), cs = Math.cos(p.yaw), legs = []; let hip = 0, hz = 0;
      if (p.bike) { for (const m of this.bikes) m.setMatrixAt(bi, R); bi++; hip = .93; hz = -.22; for (let q = 0; q < 2; q++) { const a = p.phase + q * Math.PI, fy = .34 + Math.sin(a) * .16 + .06 - hip, fz = .02 + Math.cos(a) * .16 - hz - .04, d = Math.min(L1 + L2 - .01, Math.hypot(fy, fz)), base = Math.atan2(fz, -fy), ka = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)), kb = Math.acos(clamp((L2 * L2 + d * d - L1 * L1) / (2 * L2 * d), -1, 1)); legs.push([base + ka, ka + kb, 0]); } }
      else if (p.low > .02) { hip = .95 - .44 * p.low; for (let q = 0; q < 2; q++) legs.push([.06 * p.low, .07 + 1.5 * p.low, 0]); } // ひざをつく
      else { const A = (.24 + p.v * .14) * (1 - p.still); for (let q = 0; q < 2; q++) { const f = p.phase + q * Math.PI, c = Math.cos(f), a = A * Math.sin(f) + .04, k = .07 + .85 * (1 - p.still) * Math.pow(Math.max(0, c), 1.4); legs.push([a, k, c]); hip = Math.max(hip, L1 * Math.cos(a) + L2 * Math.cos(a - k) + FOOT); } }
      for (let q = 0; q < 2; q++) {
        const [a, k, c] = legs[q], x = (q ? -1 : 1) * .085, ky = hip - L1 * Math.cos(a), kz = hz + L1 * Math.sin(a), ay = ky - L2 * Math.cos(a - k), az = kz + L2 * Math.sin(a - k), n = i * 2 + q, bare = !!o.skirt;
        this.put('thigh', n, R, x, hip, hz, -a, 1); this.put('shin', n, R, x, ky, kz, -(a - k), bare ? 0 : 1); this.put('bare', n, R, x, ky, kz, -(a - k), bare ? 1 : 0); const fp = p.bike ? 0 : clamp(-(a - k) * .62 - (a > .1 && c < .3 ? a * .6 : 0), -.5, .8); this.put('shoe', n, R, x, ay, az, fp); this.put('sole', n, R, x, ay, az, fp);
        const f = p.feet[q]; f.x = p.x + (x * cs + (az + .04) * sn) * p.s; f.z = p.z + (-x * sn + (az + .04) * cs) * p.s; const sw = c > .15 && !(p.calm > 0); if (f.swing && !sw) { const d = Math.hypot(f.x - cat.x, f.z - cat.z); if (d < 5) this.audio?.step(1 - d / 5, f.x, f.z); } f.swing = sw;
        const lean = p.bike ? .42 : .03 + p.low * .5, ax = (q ? -1 : 1) * .205, sy = hip + .06 + .49 * Math.cos(lean), sz = hz + .49 * Math.sin(lean), aa = p.bike ? 1.12 : -Math.sin(p.phase + q * Math.PI) * (o.bag && q ? .12 : .5) * (1 - p.still) * (1 - p.hug) + p.hug * 1.2 + (q ? 0 : p.low * (.95 + Math.sin((p.fan?.t || 0) * 7) * .13)), hx = ax * (1.12 - .72 * p.hug - (q ? 0 : .6 * p.low)); this.put('arm', n, R, ax, sy, sz, -aa, 1, (q ? -1 : 1) * (.06 - .3 * p.hug - (q ? 0 : .25 * p.low))); this.put('hand', n, R, hx, sy - .58 * Math.cos(aa), sz + .58 * Math.sin(aa), 0);
        if (q && !p.bike) this.put('bag', i, R, ax * 1.2, sy - .56 * Math.cos(aa), sz + .56 * Math.sin(aa), 0, o.bag && p.hug < .3 ? 1 : 0);
      }
      if (p.bike) this.put('bag', i, R, 0, 0, 0, 0, 0);
      const lean = p.bike ? .42 : .03 + p.low * .5, T = .06, cl = Math.cos(lean), sl = Math.sin(lean); this.put('pelvis', i, R, 0, hip + .02, hz, 0); this.put('torso', i, R, 0, hip + T, hz, lean); this.put('sh', i, R, 0, hip + T + .52 * cl, hz + .52 * sl, lean); this.put('head', i, R, 0, hip + T + .71 * cl, hz + .71 * sl + .02, p.still * .4); this.put('hair', i, R, 0, hip + T + .725 * cl, hz + .71 * sl + .01, p.still * .4); if (p.npc?.gear) { p.npc.gear.matrix.compose(this.V.set(0, hip + T + .71 * cl, hz + .71 * sl + .02), this.Q.setFromEuler(this.E.set(p.still * .4, 0, 0)), this.S.set(1, 1, 1)).premultiply(R); p.npc.gear.matrixWorldNeedsUpdate = true; } if (p.calm > 0 || p.fan) hp.setXYZ(hn++, p.x + sn * p.low * .62, (hip + T + 1.0 - .04 * p.low) * p.s + Math.sin((p.fan ? p.fan.t * 2 : p.calm) * 5) * .03, p.z + cs * p.low * .62); this.put('skirt', i, R, 0, hip + .02, hz, 0, o.skirt ? 1 : 0); this.put('coat', i, R, 0, hip + .02, hz, 0, o.coat ? 1 : 0);
    }
    this.hearts.geometry.setDrawRange(0, hn); hp.needsUpdate = true;
    for (const k in this.inst) this.inst[k].instanceMatrix.needsUpdate = true; for (const m of this.bikes) m.instanceMatrix.needsUpdate = true;
  }
}

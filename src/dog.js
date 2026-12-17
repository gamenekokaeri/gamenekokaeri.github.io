import * as THREE from 'three';
import { CFG } from './config.js';
import { merge, sculpt, smin, smax, ell, cap, mix, ss, sat } from './cat.js';
import { angDiff, clamp, damp } from './util.js';

// ───── 柴犬の造形（正面 = +z、肩の高さ 約 36cm）─────
const C = (h) => new THREE.Color(h), TAN = C('#d48a43'), CREAM = C('#fff0d8'), DEEP = C('#b0682c'), K = '#1d1512', tmp = new THREE.Color(), S = (p, s, c) => [new THREE.SphereGeometry(1, 12, 9), c, { p, s }];
const HEAD = [0, .435, .225], FRONT = [.058, .235, .125], HIND = [.06, .25, -.15], TAIL = [0, .325, -.2];
function body(x, y, z) {
  let d = smin(cap(x, y, z, [0, .275, -.15], [0, .285, .1], .082, .092), ell(x, y - .255, z - .12, .083, .1, .085), .05);
  d = smin(d, ell(x, y - .275, z + .15, .082, .086, .085), .05); return smin(d, cap(x, y, z, [0, .31, .14], [0, .42, .215], .078, .062), .05);
}
const bodyC = (x, y, z) => tmp.copy(TAN).lerp(DEEP, ss(.33, .38, y) * (1 - ss(.08, .16, z)) * .45).lerp(CREAM, Math.max(1 - ss(.2, .245, y), ss(.02, .05, z - .12 - Math.abs(x) * .5) * (1 - ss(.37, .41, y)))).clone();
function head(x, y, z) {
  const a = Math.abs(x); let d = smin(ell(x, y - .008, z, .08, .07, .075), ell(a - .04, y + .022, z - .02, .042, .04, .045), .03); // 頭、ほお
  d = smin(d, cap(x, y, z, [0, -.02, .05], [0, -.026, .1], .036, .026), .025); const t = sat((y - .045) / .07), ear = smax((Math.hypot(a - .05 - t * .006, (z + .008) / .5) - .034 * (1 - Math.pow(t, 1.2) * .9)) * .6, y - .112, .006); return smin(d, ear, .01); // 鼻先、三角の耳
}
function headC(x, y, z) {
  const a = Math.abs(x), face = ss(-.006, .012, -.004 - y + (z - .03) * .22) * ss(-.01, .02, z), brow = 1 - ss(.7, 1.2, Math.hypot((a - .03) / .013, (y - .038) / .009)); tmp.copy(TAN).lerp(DEEP, ss(.03, .1, y) * .35).lerp(CREAM, Math.max(face, brow * ss(.02, .04, z)));
  return tmp.lerp(C('#e8a58f'), (1 - ss(.5, 1, Math.hypot((a - .052) / .017, (y - .07) / .026))) * ss(.0, .008, z) * .8).clone();
}
const legC = (x, y) => tmp.copy(TAN).lerp(CREAM, 1 - ss(-.13, -.08, y)).clone();
let geo; // 全部の犬で共有する
function parts() {
  if (geo) return geo;
  const curl = new THREE.CatmullRomCurve3([[0, 0, 0], [0, .06, -.05], [0, .13, -.03], [.012, .15, .035], [.02, .1, .07], [.02, .06, .04]].map(p => new THREE.Vector3(...p))), tail = new THREE.TubeGeometry(curl, 26, .03, 10), p = tail.attributes.position, c = new Float32Array(p.count * 3), o = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { const t = Math.floor(i / 11) / 26, k = Math.sin(Math.PI * mix(.22, 1, t)) * .75 + .3; curl.getPointAt(t, o); p.setXYZ(i, mix(o.x, p.getX(i), k), mix(o.y, p.getY(i), k), mix(o.z, p.getZ(i), k)); tmp.copy(TAN).lerp(CREAM, ss(.35, .75, t)); c.set([tmp.r, tmp.g, tmp.b], i * 3); } tail.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return geo = {
    body: merge([[sculpt(body, [-.14, .12, -.28], [.14, .52, .32], .0135, bodyC), null], [new THREE.TorusGeometry(.079, .0115, 8, 24), '#c9301f', { p: [0, .37, .186], r: [Math.PI / 2 - .6, 0, 0] }], S([0, .318, .262], [.015, .015, .015], '#ffd25e')]),
    head: merge([[sculpt(head, [-.095, -.075, -.085], [.095, .125, .145], .0065, headC), null], S([0, -.012, .124], [.0135, .0105, .0095], K), ...[-1, 1].flatMap(s => [S([s * .031, .012, .066], [.0105, .0125, .008], K), S([s * .031 - .003, .0165, .0735], [.0034, .0034, .002], '#ffffff'), [new THREE.TorusGeometry(.012, .0016, 5, 10, 2.4), '#5a2d16', { p: [s * .0118, -.034, .12], r: [.25, s * .3, -2.75] }]]), S([0, -.046, .112], [.0105, .0035, .02], '#f08a86')]),
    front: sculpt((x, y, z) => smin(cap(x, y, z, [0, .0, 0], [0, -.2, .004], .038, .0215), ell(x, y + .217, z - .012, .026, .019, .034), .02), [-.05, -.245, -.05], [.05, .05, .06], .011, legC),
    hind: sculpt((x, y, z) => smin(smin(ell(x, y + .03, z, .042, .075, .06), cap(x, y, z, [0, -.08, -.01], [0, -.215, -.012], .03, .0205), .03), ell(x, y + .232, z - .004, .026, .019, .034), .02), [-.06, -.27, -.08], [.06, .06, .08], .011, legC), tail,
  };
}

function mark(text, color) { const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d'); x.font = '900 84px "Chiron GoRound TC",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 12; x.lineJoin = 'round'; x.strokeStyle = '#fff3dc'; x.strokeText(text, 48, 50); x.fillStyle = color; x.fillText(text, 48, 50); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }); }

const R = .2; // 犬の半径
export class Dogs {
  constructor(scene, colliders, audio) {
    this.col = colliders; this.audio = audio; this.list = []; this.trail = []; this.group = new THREE.Group(); scene.add(this.group); const g = parts(), m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }), bang = mark('!', '#d8412a'), zzz = mark('z', '#6f8fc0'), n = Math.max(...Object.values(CFG.levels).map(l => l.dogs));
    this.pool = Array.from({ length: n }, () => {
      const root = new THREE.Group(), rig = new THREE.Group(), M = (k, p) => { const q = new THREE.Mesh(g[k], m); q.position.set(...p); q.castShadow = true; rig.add(q); return q; }; root.add(rig);
      const d = { root, rig, body: M('body', [0, 0, 0]), head: M('head', HEAD), tail: M('tail', TAIL), legs: [[-1, 'front', FRONT], [1, 'front', FRONT], [-1, 'hind', HIND], [1, 'hind', HIND]].map(([s, k, p]) => M(k, [s * p[0], p[1], p[2]])), bang: new THREE.Sprite(bang), zzz: new THREE.Sprite(zzz) }; d.bang.scale.setScalar(.26); d.bang.position.y = .78; d.zzz.scale.setScalar(.13); root.add(d.bang, d.zzz); root.visible = false; this.group.add(root); return d;
    });
  }
  place(n, start, goal, spots, route) { // 出発点と屋企から離れた道の上に置く。1 匹目は帰り道の近く
    const way = route.filter((_, i) => i % 4 === 0);
    this.list = []; this.trail = []; for (const d of this.pool) d.root.visible = false;
    for (let i = 0; i < n; i++) for (let t = 0; t < 2000; t++) { const [x, z] = spots[Math.floor(Math.random() * spots.length)]; if (Math.hypot(x - start.x, z - start.z) < 20 || Math.hypot(x - goal.x, z - goal.z) < 10 || this.list.some(d => Math.hypot(d.x - x, d.z - z) < 18) || (i === 0 && t < 1800 && !way.some(p => Math.hypot(p[0] - x, p[1] - z) < 2))) continue; const d = this.pool[i]; Object.assign(d, { x, z, hx: x, hz: z, yaw: Math.random() * 6.28, v: 0, ph: 0, rest: 0, voice: Math.random() * 3, path: [], to: null, sleepy: Math.random() < .5, lie: 0, nod: 0 }); this.set(d, d.sleepy ? 'sleep' : 'walk'); d.lie = d.sleepy ? 1 : 0; d.root.visible = true; this.list.push(d); break; }
    this.pose(0, 0);
  }
  set(d, s) { d.state = s; d.t = 0; d.stuck = 0; if (s === 'chase') { d.k = this.trail.length; if (!d.path.length) d.path = [[d.x, d.z]]; } }
  calmDown() { for (const d of this.list) { d.x = d.hx; d.z = d.hz; d.path = []; d.rest = 8; d.v = 0; this.set(d, d.sleepy ? 'sleep' : 'walk'); } this.trail = []; } // 猫が倒れたあとは全員持ち場へ戻す
  clear(ax, az, bx, bz, r) { const l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l / .2); for (let i = 1; i < n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n; if (this.col.resolve({ x, z }, r, true) || (r > .1 && this.col.isCrouch(x, z))) return false; } return true; }
  hear(x, z) { for (const d of this.list) if (['sleep', 'walk', 'back'].includes(d.state) && d.rest <= 0 && Math.hypot(d.x - x, d.z - z) < CFG.dog.hear) this.set(d, 'alert'); } // 「喵」で気づく
  go(d, tx, tz, v, dt) { // (tx, tz) へ進む。車の下には入れない
    const dx = tx - d.x, dz = tz - d.z, l = Math.hypot(dx, dz) || 1; d.v = damp(d.v, v, 6, dt); d.yaw += angDiff(d.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 9); const s = Math.min(l, d.v * dt), q = { x: d.x + dx / l * s, z: d.z + dz / l * s }; this.col.resolve(q, R, true);
    const ok = (!this.col.isCrouch(q.x, q.z) || this.col.isCrouch(d.x, d.z)) && Math.hypot(q.x - d.x, q.z - d.z) < s + .1 && !this.col.resolve({ x: q.x, z: q.z }, .14, true), m = ok ? Math.hypot(q.x - d.x, q.z - d.z) : 0; if (ok) { d.x = q.x; d.z = q.z; } d.stuck = m < d.v * dt * .35 ? d.stuck + dt : Math.max(0, d.stuck - dt); d.ph += m * 11; return l;
  }
  stop(d, dt) { d.v = damp(d.v, 0, 10, dt); }
  bark(d, cd, gap) { if (d.voice <= 0) { d.voice = gap; d.nod = 1; this.audio.bark(clamp(1.15 - cd / 16, .15, 1), d.x, d.z, [1, .88, 1.12, .94][this.list.indexOf(d) % 4], gap); } }

  // 追いついたら onCatch(dx, dz) を呼ぶ
  update(dt, t, cat, safe, speed, onCatch) {
    const D = CFG.dog, T = this.trail, high = cat.high || cat.y > 1, hid = high || this.col.isCrouch(cat.x, cat.z), e = T[T.length - 1]; if (!high && (!e || Math.hypot(e[0] - cat.x, e[1] - cat.z) > .3)) T.push([cat.x, cat.z]);
    for (const d of this.list) {
      const cx = cat.x - d.x, cz = cat.z - d.z, cd = Math.hypot(cx, cz); d.t += dt; d.rest -= dt; d.voice -= dt; const face = () => { d.yaw += angDiff(d.yaw, Math.atan2(cx, cz)) * Math.min(1, dt * 7); };
      if (d.state === 'sleep' || d.state === 'walk' || d.state === 'back') {
        if (d.rest <= 0 && !safe && !hid && cd < (d.state === 'sleep' ? D.wake : D.see) && this.clear(d.x, d.z, cat.x, cat.z, .05)) { this.set(d, 'alert'); d.voice = 0; continue; }
        if (cd < 9 && d.voice <= 0) { d.voice = 2.6; this.audio.pant((1 - cd / 9) * (d.state === 'sleep' ? .5 : 1), d.x, d.z); }
        if (d.state === 'sleep') this.stop(d, dt);
        else if (d.state === 'walk') { if (d.to && this.go(d, d.to[0], d.to[1], .8, dt) > .15 && d.stuck < .6) continue; this.stop(d, dt); d.to = null; d.wait = (d.wait || 0) - dt; if (d.wait < 0) { d.wait = 1 + Math.random() * 3; const a = Math.random() * 6.28, r = 1 + Math.random() * 2, x = d.hx + Math.cos(a) * r, z = d.hz + Math.sin(a) * r; if (this.clear(d.x, d.z, x, z, R + .03)) { d.to = [x, z]; d.stuck = 0; } } }
        else { const p = d.path[d.path.length - 1]; if (!p) { if (Math.hypot(d.x - d.hx, d.z - d.hz) > 3.5) { d.hx = d.x; d.hz = d.z; } this.set(d, d.sleepy ? 'sleep' : 'walk'); continue; } if (this.go(d, p[0], p[1], 1.5, dt) < .25) d.path.pop(); else if (d.stuck > 1.5) { d.path.pop(); d.stuck = 0; } } // 来た道を戻る
      } else if (d.state === 'alert') { this.stop(d, dt); face(); this.bark(d, cd, .42); if (d.t > D.notice) this.set(d, 'chase'); }
      else if (d.state === 'chase') {
        const p = d.path[d.path.length - 1]; if (!p || Math.hypot(p[0] - d.x, p[1] - d.z) > .5) d.path.push([d.x, d.z]);
        if (cat.nest) { this.quit(d); continue; } if (hid && cd < 3.2) { this.set(d, 'guard'); continue; } // 紙箱に隠れた猫は見失う
        if (Math.hypot(d.x - d.hx, d.z - d.hz) > D.range || cd > 11 || d.t > 16 || d.stuck > 1.1) { this.quit(d); continue; }
        this.bark(d, cd, 1.5); if (safe && cd < .9) { this.stop(d, dt); face(); continue; } // 無敵中の猫には近づきすぎない
        let q = [cat.x, cat.z]; if (!hid && this.clear(d.x, d.z, cat.x, cat.z, R - .02)) d.k = T.length; else { if (d.k >= T.length) { d.k = T.length - 1; while (d.k > 0 && d.k > T.length - 60 && !this.clear(d.x, d.z, T[d.k][0], T[d.k][1], R - .04)) d.k--; } while (d.k < T.length - 1 && Math.hypot(T[d.k][0] - d.x, T[d.k][1] - d.z) < .35) d.k++; q = T[d.k] || q; } // 見えないときは猫の足あとをたどる
        this.go(d, q[0], q[1], speed, dt); if (!hid && Math.hypot(cat.x - d.x, cat.z - d.z) < D.reach) { if (onCatch(cx / (cd || 1), cz / (cd || 1))) { this.set(d, 'happy'); d.rest = 10; } }
      } else if (d.state === 'guard') { if (cat.nest) { this.quit(d); continue; } face(); this.bark(d, cd, .7); if (cd > 1.3 && d.t < 1.2 && d.stuck < .2) this.go(d, cat.x, cat.z, 2, dt); else this.stop(d, dt); if (!hid && cd < D.see) this.set(d, 'chase'); else if (d.t > D.guard || cd > D.see) this.quit(d); } // 塀の下や車の外で吠えて待つ
      else if (d.state === 'happy') { this.stop(d, dt); face(); if (d.t > 2.5) this.set(d, 'back'); }
    }
    if (T.length > 400 && !this.list.some(d => d.state === 'chase')) T.splice(0, 300);
    this.pose(dt, t);
  }
  quit(d) { d.rest = 8; this.set(d, 'back'); }
  chaser(cat) { let b = null, m = 1e9; for (const d of this.list) if (d.state === 'alert' || d.state === 'chase') { const l = Math.hypot(d.x - cat.x, d.z - cat.z); if (l < m) { m = l; b = d; } } return b && { x: b.x, z: b.z, d: m }; } // いちばん近い追っ手
  pose(dt, t) {
    for (const d of this.list) {
      d.lie = damp(d.lie, d.state === 'sleep' ? 1 : 0, 6, dt); d.nod = damp(d.nod, 0, 9, dt); const run = sat((d.v - 1.6) / 1.4), amp = sat(d.v / .6) * mix(.38, .75, run), L = d.lie, sit = d.state === 'happy' || d.state === 'guard' ? 1 : 0, wag = d.state === 'sleep' ? 0 : Math.sin(t * (sit ? 16 : 7)) * (sit ? .4 : .15);
      d.root.position.set(d.x, 0, d.z); d.root.rotation.y = d.yaw; d.rig.position.y = -L * .165 + Math.abs(Math.sin(d.ph / 2)) * .03 * run; d.rig.rotation.x = Math.sin(d.ph) * .07 * run - d.nod * .06;
      d.legs.forEach((q, i) => { const f = i < 2, o = run > .5 ? (f ? 0 : Math.PI * .8) + (i % 2) * .5 : (i === 0 || i === 3 ? 0 : Math.PI); q.rotation.x = mix(Math.sin(d.ph + o) * amp, f ? -1.45 : 1.45, L); q.position.y = (f ? FRONT : HIND)[1] - L * .035; });
      d.head.rotation.set(-d.nod * .45 + L * .5 + Math.sin(t * 2 + d.hx) * .03, 0, L * .12); d.head.position.set(0, HEAD[1] - L * .045, HEAD[2] + L * .02); d.tail.rotation.set(0, 0, wag); d.bang.visible = d.state === 'alert' || d.state === 'chase'; d.zzz.visible = L > .8; if (d.zzz.visible) { const u = (t * .5 + d.hx) % 1; d.zzz.position.set(.1 + u * .08, .42 + u * .22, .2); }
    }
  }
}

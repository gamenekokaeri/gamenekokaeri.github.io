import * as THREE from 'three';
import { CFG } from './config.js';
import { merge } from './cat.js';

// 煮干し：歩いて行ける場所と、そこから 1 回で跳び乗れる場所だけを調べ、毎回ちがう位置に置く。食べると体力が 1 つ戻る。
const CELL = .3, Y = .24, BEAM = 1.7; // Y = 浮かぶ高さ、BEAM = 光の柱の高さ（m）

function fishGeo() { // 体長 約 38cm（遠くからも見えるよう大きめ）、頭 = +x
  const S = (p, s, c) => [new THREE.SphereGeometry(1, 14, 10), c, { p, s }], body = (x, y) => new THREE.Color(y > .004 ? '#8a6a3c' : '#e6bd72').lerp(new THREE.Color('#b5803c'), Math.max(0, -x * 6));
  const fin = (p, r, s) => [new THREE.ConeGeometry(.02, .045, 4), '#a8763a', { p, r: [0, 0, r], s }];
  const g = merge([S([0, 0, 0], [.066, .021, .012], body), S([.045, .001, 0], [.028, .019, .0125], '#cfa05a'), fin([-.072, .013, 0], -2.2, [1, 1, .22]), fin([-.072, -.013, 0], -.94, [1, 1, .22]), fin([-.002, .022, 0], .5, [.7, .6, .18]), ...[-1, 1].flatMap(s => [S([.053, .004, s * .0105], [.0062, .0062, .003], '#fff6e0'), S([.054, .004, s * .0128], [.0034, .0034, .0018], '#1a1210')])]); return g.scale(2.35, 2.35, 2.35);
}
function glowTex() { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,214,130,.5)'); g.addColorStop(.35, 'rgba(255,196,90,.26)'); g.addColorStop(1, 'rgba(255,180,70,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }
function beamTex() { const c = document.createElement('canvas'); c.width = 4; c.height = 64; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, 'rgba(255,208,110,0)'); g.addColorStop(1, 'rgba(255,208,110,.24)'); x.fillStyle = g; x.fillRect(0, 0, 4, 64); return new THREE.CanvasTexture(c); }

export class Fish {
  constructor(scene, colliders, map) {
    this.list = []; this.group = new THREE.Group(); scene.add(this.group); const n = Math.max(...Object.values(CFG.levels).map(l => l.fish));
    this.mesh = new THREE.InstancedMesh(fishGeo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .45, emissive: '#7a4a14', emissiveIntensity: .4 }), n); this.mesh.frustumCulled = false; this.mesh.castShadow = true;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); this.glow = new THREE.Points(g, new THREE.PointsMaterial({ map: glowTex(), size: 1.1, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); this.glow.frustumCulled = false;
    this.beam = new THREE.InstancedMesh(new THREE.CylinderGeometry(.2, .13, 1, 16, 1, true).translate(0, .5, 0), new THREE.MeshBasicMaterial({ map: beamTex(), transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false }), n); this.beam.frustumCulled = false; // 光の柱
    this.group.add(this.mesh, this.glow, this.beam); this.M = new THREE.Matrix4(); this.setMap(map, colliders);
  }
  setMap(map, colliders) { this.map = map; this.col = colliders; this.next = null; this.spots = this.search(); }
  free(x, z, r) { return !this.col.resolve({ x, z }, r, true); }
  search() { // 仮の出発点から塗りつぶしで広げ、猫が本当に行ける場所を 車の下・奥まった場所・道ばた に分ける
    const { x0, x1, z0, z1 } = this.map.bounds, nx = Math.ceil((x1 - x0) / CELL), nz = Math.ceil((z1 - z0) / CELL), seen = new Uint8Array(nx * nz), reach = new Uint8Array(nx * nz), out = { car: [], deep: [], road: [], high: [] }, q = [];
    const push = (i, j) => { if (i < 0 || j < 0 || i >= nx || j >= nz || seen[i + j * nx]) return; seen[i + j * nx] = 1; if (this.free(x0 + i * CELL, z0 + j * CELL, CFG.cat.radius + .01)) { q.push(i, j); reach[i + j * nx] = 1; } };
    push(Math.round((this.map.start.x - x0) / CELL), Math.round((this.map.start.z - z0) / CELL));
    for (let k = 0; k < q.length; k += 2) {
      const i = q[k], j = q[k + 1], x = x0 + i * CELL, z = z0 + j * CELL; push(i + 1, j); push(i - 1, j); push(i, j + 1); push(i, j - 1);
      const d = Math.min(...this.map.roadsX.map(r => Math.abs(x - r.c) - r.w / 2), ...this.map.roadsZ.map(r => Math.abs(z - r.c) - r.w / 2)); // 道の端からの距離（負 = 道の上）
      if (this.col.isCrouch(x, z)) out.car.push([x, z]); else if (d > 3 && this.free(x, z, .28)) out.deep.push([x, z]); else if (d < -.5 && this.free(x, z, .35)) out.road.push([x, z]);
    }
    for (const w of this.col.perches) { // 塀・箱・車の前など、地面から 1 回で乗れる場所
      if (w.nest || w.slide || w.top < .25 || w.top > 1.45) continue; const ax = w.x1 - w.x0 > w.z1 - w.z0; for (const k of w.perch === 'wall' ? [.2, .5, .8] : [.5]) {
        const x = ax ? w.x0 + (w.x1 - w.x0) * k : (w.x0 + w.x1) / 2, z = ax ? (w.z0 + w.z1) / 2 : w.z0 + (w.z1 - w.z0) * k, ok = [0, 1, 2, 3].some(a => { const dx = [1, -1, 0, 0][a], dz = [0, 0, 1, -1][a], h = (dx ? w.x1 - w.x0 : w.z1 - w.z0) / 2; return [.25, .4, .55].some(g => { const X = x + dx * (h + g), Z = z + dz * (h + g), i = Math.round((X - x0) / CELL), j = Math.round((Z - z0) / CELL); return i >= 0 && j >= 0 && i < nx && j < nz && reach[i + j * nx] && this.col.findPerch(x0 + i * CELL, z0 + j * CELL, -dx, -dz, CFG.cat.jumpRange)?.wall === w; }); }); if (ok) out.high.push([x, z, w.top]);
      }
    }
    return out;
  }
  route(start, goal) { // 出発点から屋企までの最短の道すじ（屋企からの探索は最初の 1 回だけ）
    const { x0, x1, z0, z1 } = this.map.bounds, nx = Math.ceil((x1 - x0) / CELL), nz = Math.ceil((z1 - z0) / CELL), id = (p) => Math.round((p.x - x0) / CELL) + Math.round((p.z - z0) / CELL) * nx, out = [];
    if (!this.next) {
      const next = this.next = new Int32Array(nx * nz).fill(-1), q = [id(goal)]; next[q[0]] = q[0];
      for (let k = 0; k < q.length; k++) { const c = q[k], i = c % nx, j = (c - i) / nx; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = i + a, v = j + b, n = u + v * nx; if (u < 0 || v < 0 || u >= nx || v >= nz || next[n] >= 0 || !this.free(x0 + u * CELL, z0 + v * CELL, CFG.cat.radius + .01)) continue; next[n] = c; q.push(n); } }
    }
    for (let c = id(start); this.next[c] >= 0; c = this.next[c]) { const i = c % nx; out.push([x0 + i * CELL, z0 + (c - i) / nx * CELL]); if (this.next[c] === c) break; }
    return out;
  }
  place(n, start, goal) { // 半分は屋企への道すじの近くに等間隔で（跳ばなくても取れる）、残りは高い所・奥まった場所・車の下・道ばた
    this.list = []; const far = (x, z, gap) => Math.hypot(x - start.x, z - start.z) > 9 && Math.hypot(x - goal.x, z - goal.z) > 7 && this.list.every(f => Math.hypot(f.x - x, f.z - z) > gap);
    const way = this.route(start, goal), half = Math.ceil(n / 2), add = (x, z, car, y = 0) => this.list.push({ x, z, y, p: Math.random() * 6, h: car ? .01 : BEAM, eaten: false }); // 車の下では光の柱を出さない
    for (let i = 0; i < half && way.length; i++) for (let t = 0; t < 60; t++) { const w = way[Math.floor((.08 + .84 * (i + Math.random()) / half) * way.length)], a = this.spots.road.filter(([x, z]) => Math.hypot(x - w[0], z - w[1]) < 1.8), s = a[Math.floor(Math.random() * a.length)]; if (s && far(s[0], s[1], 6)) { add(s[0], s[1], false); break; } }
    for (let i = 0; i < n * 2 && this.list.length < n; i++) { const k = ['high', 'deep', 'car', 'high', 'road', 'deep'][i % 6], a = this.spots[k]; for (let t = 0; t < 90 && a.length; t++) { const [x, z, y] = a[Math.floor(Math.random() * a.length)]; if (far(x, z, t < 60 ? 15 : 6)) { add(x, z, k === 'car', y); break; } } }
    this.mesh.count = this.beam.count = this.list.length; this.glow.geometry.setDrawRange(0, this.list.length);
  }
  eat(cat) { const f = this.list.find(f => !f.eaten && Math.abs(f.y - cat.y) < .4 && Math.hypot(f.x - cat.x, f.z - cat.z) < CFG.eatRange); if (f) f.eaten = true; return !!f; }
  update(t) {
    const p = this.glow.geometry.attributes.position; this.list.forEach((f, i) => { const y = f.eaten ? -50 : f.y + Y + Math.sin(t * 2.2 + f.p) * .014; this.M.makeRotationY(t * 1.3 + f.p).setPosition(f.x, y, f.z); this.mesh.setMatrixAt(i, this.M); p.setXYZ(i, f.x, y, f.z); this.M.makeScale(1, f.h, 1).setPosition(f.x, f.eaten ? -50 : f.y + .02, f.z); this.beam.setMatrixAt(i, this.M); }); this.mesh.instanceMatrix.needsUpdate = this.beam.instanceMatrix.needsUpdate = true; p.needsUpdate = true;
  }
}

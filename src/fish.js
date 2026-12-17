import * as THREE from 'three';
import { CFG } from './config.js';
import { ROADS_X, ROADS_Z, BOUNDS } from './city.js';
import { merge } from './cat.js';

// 煮干し：歩いて行ける場所だけを調べ、毎回ちがう位置に置く。食べると体力が 1 つ戻る。
const CELL = .3, Y = .15;

function fishGeo() { // 体長 約 21cm、頭 = +x
  const S = (p, s, c) => [new THREE.SphereGeometry(1, 14, 10), c, { p, s }], body = (x, y) => new THREE.Color(y > .004 ? '#8a6a3c' : '#e6bd72').lerp(new THREE.Color('#b5803c'), Math.max(0, -x * 6));
  const fin = (p, r, s) => [new THREE.ConeGeometry(.02, .045, 4), '#a8763a', { p, r: [0, 0, r], s }];
  const g = merge([S([0, 0, 0], [.066, .021, .012], body), S([.045, .001, 0], [.028, .019, .0125], '#cfa05a'), fin([-.072, .013, 0], -2.2, [1, 1, .22]), fin([-.072, -.013, 0], -.94, [1, 1, .22]), fin([-.002, .022, 0], .5, [.7, .6, .18]), ...[-1, 1].flatMap(s => [S([.053, .004, s * .0105], [.0062, .0062, .003], '#fff6e0'), S([.054, .004, s * .0128], [.0034, .0034, .0018], '#1a1210')])]); return g.scale(1.3, 1.3, 1.3);
}
function glowTex() { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,214,130,.5)'); g.addColorStop(.35, 'rgba(255,196,90,.26)'); g.addColorStop(1, 'rgba(255,180,70,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }

export class Fish {
  constructor(scene, colliders) {
    this.col = colliders; this.list = []; this.group = new THREE.Group(); scene.add(this.group); const n = Math.max(...Object.values(CFG.levels).map(l => l.fish));
    this.mesh = new THREE.InstancedMesh(fishGeo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .45, emissive: '#7a4a14', emissiveIntensity: .4 }), n); this.mesh.frustumCulled = false; this.mesh.castShadow = true;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); this.glow = new THREE.Points(g, new THREE.PointsMaterial({ map: glowTex(), size: .75, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); this.glow.frustumCulled = false;
    this.group.add(this.mesh, this.glow); this.M = new THREE.Matrix4(); this.spots = this.search();
  }
  free(x, z, r) { return !this.col.resolve({ x, z }, r, true); }
  search() { // 仮の出発点から塗りつぶしで広げ、猫が本当に行ける場所を 車の下・奥まった場所・道ばた に分ける
    const { x0, x1, z0, z1 } = BOUNDS, nx = Math.ceil((x1 - x0) / CELL), nz = Math.ceil((z1 - z0) / CELL), seen = new Uint8Array(nx * nz), out = { car: [], deep: [], road: [] }, q = [];
    const push = (i, j) => { if (i < 0 || j < 0 || i >= nx || j >= nz || seen[i + j * nx]) return; seen[i + j * nx] = 1; if (this.free(x0 + i * CELL, z0 + j * CELL, CFG.cat.radius + .01)) q.push(i, j); };
    push(Math.round((CFG.start.x - x0) / CELL), Math.round((CFG.start.z - z0) / CELL));
    for (let k = 0; k < q.length; k += 2) {
      const i = q[k], j = q[k + 1], x = x0 + i * CELL, z = z0 + j * CELL; push(i + 1, j); push(i - 1, j); push(i, j + 1); push(i, j - 1);
      const d = Math.min(...ROADS_X.map(r => Math.abs(x - r.c) - r.w / 2), ...ROADS_Z.map(r => Math.abs(z - r.c) - r.w / 2)); // 道の端からの距離（負 = 道の上）
      if (this.col.isCrouch(x, z)) out.car.push([x, z]); else if (d > 3 && this.free(x, z, .28)) out.deep.push([x, z]); else if (d < -.5 && this.free(x, z, .35)) out.road.push([x, z]);
    }
    return out;
  }
  route(start, goal) { // 出発点から屋企までの最短の道すじ（屋企からの探索は最初の 1 回だけ）
    const { x0, x1, z0, z1 } = BOUNDS, nx = Math.ceil((x1 - x0) / CELL), nz = Math.ceil((z1 - z0) / CELL), id = (p) => Math.round((p.x - x0) / CELL) + Math.round((p.z - z0) / CELL) * nx, out = [];
    if (!this.next) {
      const next = this.next = new Int32Array(nx * nz).fill(-1), q = [id(goal)]; next[q[0]] = q[0];
      for (let k = 0; k < q.length; k++) { const c = q[k], i = c % nx, j = (c - i) / nx; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = i + a, v = j + b, n = u + v * nx; if (u < 0 || v < 0 || u >= nx || v >= nz || next[n] >= 0 || !this.free(x0 + u * CELL, z0 + v * CELL, CFG.cat.radius + .01)) continue; next[n] = c; q.push(n); } }
    }
    for (let c = id(start); this.next[c] >= 0; c = this.next[c]) { const i = c % nx; out.push([x0 + i * CELL, z0 + (c - i) / nx * CELL]); if (this.next[c] === c) break; }
    return out;
  }
  place(n, start, goal) { // 半分は奥まった場所、残りは車の下と道ばた
    this.list = []; const far = (x, z, gap) => Math.hypot(x - start.x, z - start.z) > 9 && Math.hypot(x - goal.x, z - goal.z) > 7 && this.list.every(f => Math.hypot(f.x - x, f.z - z) > gap);
    for (let i = 0; i < n; i++) { const a = this.spots[['deep', 'road', 'deep', 'car'][i % 4]]; for (let t = 0; t < 90; t++) { const [x, z] = a[Math.floor(Math.random() * a.length)]; if (far(x, z, t < 60 ? 15 : 6)) { this.list.push({ x, z, p: Math.random() * 6, eaten: false }); break; } } }
    this.mesh.count = this.list.length; this.glow.geometry.setDrawRange(0, this.list.length);
  }
  eat(cat) { if (cat.y > .3) return false; const f = this.list.find(f => !f.eaten && Math.hypot(f.x - cat.x, f.z - cat.z) < CFG.eatRange); if (f) f.eaten = true; return !!f; }
  update(t) {
    const p = this.glow.geometry.attributes.position; this.list.forEach((f, i) => { const y = f.eaten ? -50 : Y + Math.sin(t * 2.2 + f.p) * .014; this.M.makeRotationY(t * 1.3 + f.p).setPosition(f.x, y, f.z); this.mesh.setMatrixAt(i, this.M); p.setXYZ(i, f.x, y, f.z); }); this.mesh.instanceMatrix.needsUpdate = true; p.needsUpdate = true;
  }
}

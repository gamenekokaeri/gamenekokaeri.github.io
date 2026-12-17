import { CFG } from './config.js';

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

// 固定種子亂數：每次開遊戲，街區都係同一個樣
export function makeRng(seed) {
  let s = seed >>> 0;
  const r = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.range = (a, b) => a + (b - a) * r();
  r.int = (a, b) => Math.floor(r.range(a, b + 1));
  r.pick = (arr) => arr[Math.floor(r() * arr.length)];
  r.chance = (p) => r() < p;
  return r;
}

// 靜態碰撞：方形同圓形，用格仔索引加速
export class Colliders {
  constructor(cell = 3) { this.cell = cell; this.grid = new Map(); this.crouch = []; this.perches = []; }
  key(i, j) { return i * 4096 + j; }
  insert(o, x0, x1, z0, z1) {
    const c = this.cell;
    for (let i = Math.floor(x0 / c); i <= Math.floor(x1 / c); i++)
      for (let j = Math.floor(z0 / c); j <= Math.floor(z1 / c); j++) {
        const k = this.key(i, j); let a = this.grid.get(k); if (!a) this.grid.set(k, a = []); a.push(o);
      }
  }
  // cat:false = 貓可以鑽過，只係擋人
  // top = 物の高さ（省略 = 越えられない）。o で性質を付ける：perch = 乗れる場所の種類（wall = 細長い塀、pad = 箱や車の上。塀は自動）、air = 下を通り抜けられる台、mat = 着地の音、nest = 中に入れる箱、slide = すべり台の下の端
  box(x0, x1, z0, z1, cat = true, top = Infinity, o = {}) { const c = { x0, x1, z0, z1, cat, top, perch: top < Infinity && Math.max(x1 - x0, z1 - z0) > .5 ? 'wall' : null, ...o }; this.insert(c, x0 - .5, x1 + .5, z0 - .5, z1 + .5); if (c.perch) this.perches.push(c); }
  circle(x, z, r, cat = true, top = Infinity) { this.insert({ x, z, r, cat, top }, x - r - .5, x + r + .5, z - r - .5, z + r + .5); }
  resolve(p, r, isCat, y = 0) { // y より低い物は無視する
    let hit = false;
    for (let it = 0; it < 2; it++) {
      const a = this.grid.get(this.key(Math.floor(p.x / this.cell), Math.floor(p.z / this.cell)));
      if (!a) return hit;
      for (const o of a) {
        if (o.air || (isCat && (!o.cat || o.top <= y + .02))) continue;
        if (o.r !== undefined) {
          const dx = p.x - o.x, dz = p.z - o.z, R = o.r + r, d2 = dx * dx + dz * dz;
          if (d2 < R * R) { const d = Math.sqrt(d2) || 1e-4; p.x = o.x + dx / d * R; p.z = o.z + dz / d * R; hit = true; }
        } else {
          const cx = clamp(p.x, o.x0, o.x1), cz = clamp(p.z, o.z0, o.z1), dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
          if (d2 >= r * r) continue;
          hit = true;
          if (d2 > 1e-8) { const d = Math.sqrt(d2); p.x = cx + dx / d * r; p.z = cz + dz / d * r; }
          else { // 已經喺入面：由最近嘅一邊推返出去
            const l = p.x - o.x0, R = o.x1 - p.x, t = p.z - o.z0, b = o.z1 - p.z, m = Math.min(l, R, t, b);
            if (m === l) p.x = o.x0 - r; else if (m === R) p.x = o.x1 + r; else if (m === t) p.z = o.z0 - r; else p.z = o.z1 + r;
          }
        }
      }
    }
    return hit;
  }
  perchAt(x, z, m, ok) { // その位置にある、乗れる場所（短い門柱は除く）
    for (const o of this.grid.get(this.key(Math.floor(x / this.cell), Math.floor(z / this.cell))) || []) if (o.perch && x > o.x0 - m && x < o.x1 + m && z > o.z0 - m && z < o.z1 + m && ok(o)) return o;
    return null;
  }
  under(x, z) { return this.isCrouch(x, z) || !!this.perchAt(x, z, 0, o => o.air && o.top < 1); } // 車やベンチの下
  blocked(x, z, y) { return this.resolve({ x, z }, .06, true, y); } // y より高い物（家、木など）があるか
  spot(w, X, Z) { // 乗ったときの着地点
    if (w.nest) return { wall: w, y: .02, x: (w.x0 + w.x1) / 2, z: (w.z0 + w.z1) / 2 }; const mx = Math.min(.14, (w.x1 - w.x0) / 2), mz = Math.min(.14, (w.z1 - w.z0) / 2), a = w.perch === 'wall' && (w.x1 - w.x0 > w.z1 - w.z0 ? 'x' : 'z');
    return { wall: w, y: w.top, x: a === 'z' ? (w.x0 + w.x1) / 2 : clamp(X, w.x0 + mx, w.x1 - mx), z: a === 'x' ? (w.z0 + w.z1) / 2 : clamp(Z, w.z0 + mz, w.z1 - mz) };
  }
  findPerch(x, z, fx, fz, range, { skip, y = 0, only } = {}) { // (fx, fz) の方向にある乗れる場所を探す。高すぎる物は、下を通れるなら無視し、通れないなら行き止まり
    const up = y + CFG.cat.jumpUp, ok = (o) => o !== skip && (!only || o.perch === only) && !(o.air && (o.top > up || (!y && x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1)));
    for (let d = .1; d <= range; d += .08) { const X = x + fx * d, Z = z + fz * d, w = this.perchAt(X, Z, .04, ok); if (w) return w.top > up ? null : this.spot(w, X, Z); if (this.blocked(X, Z, up)) return null; }
    return null;
  }
  findGround(x, z, fx, fz, y, from = 0) { // 高い所から (fx, fz) の方向へ降りられる場所を探す。from = 足場の端までの距離
    for (let d = .1; d <= 1.25; d += .05) { const X = x + fx * (from + d), Z = z + fz * (from + d); if (this.blocked(X, Z, y + .7)) return null; if (d >= (from ? .2 : .45) && !this.resolve({ x: X, z: Z }, .17, true) && !this.under(X, Z)) return { wall: null, y: 0, x: X, z: Z }; }
    return null;
  }
  findHop(x, z, fx, fz, want, r) { // 前へ小さく跳ぶ：植木鉢やコーンなど低い物は越える。want に近い着地点を選ぶ
    const H = [.3, .5, .72]; let k = 0, best = { x, z, h: H[0] }, e = want; for (let d = .1; d <= 1.75; d += .1) { const X = x + fx * d, Z = z + fz * d; if (this.under(X, Z)) break; while (k < 3 && this.resolve({ x: X, z: Z }, .1, true, H[k])) k++; if (k === 3) break; const q = Math.abs(d - want); if (q < e && !this.resolve({ x: X, z: Z }, r, true)) { e = q; best = { x: X, z: Z, h: H[k] + .06 }; } }
    return { ...best, wall: null, y: 0, hop: true };
  }
  isCrouch(x, z) { for (const c of this.crouch) if (x > c[0] && x < c[1] && z > c[2] && z < c[3]) return true; return false; }
}

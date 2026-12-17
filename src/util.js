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
  constructor(cell = 3) { this.cell = cell; this.grid = new Map(); this.crouch = []; }
  key(i, j) { return i * 4096 + j; }
  insert(o, x0, x1, z0, z1) {
    const c = this.cell;
    for (let i = Math.floor(x0 / c); i <= Math.floor(x1 / c); i++)
      for (let j = Math.floor(z0 / c); j <= Math.floor(z1 / c); j++) {
        const k = this.key(i, j); let a = this.grid.get(k); if (!a) this.grid.set(k, a = []); a.push(o);
      }
  }
  // cat:false = 貓可以鑽過，只係擋人
  // top = 猫が乗れる高さ（塀だけに付ける。省略 = 乗れない）
  box(x0, x1, z0, z1, cat = true, top = Infinity) { this.insert({ x0, x1, z0, z1, cat, top }, x0 - .5, x1 + .5, z0 - .5, z1 + .5); }
  circle(x, z, r, cat = true) { this.insert({ x, z, r, cat }, x - r - .5, x + r + .5, z - r - .5, z + r + .5); }
  resolve(p, r, isCat, y = 0) { // y より低い塀は無視する
    let hit = false;
    for (let it = 0; it < 2; it++) {
      const a = this.grid.get(this.key(Math.floor(p.x / this.cell), Math.floor(p.z / this.cell)));
      if (!a) return hit;
      for (const o of a) {
        if (isCat && (!o.cat || o.top <= y + .02)) continue;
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
  wallAt(x, z, m, skip) { // その位置にある塀（短い門柱は除く）
    for (const o of this.grid.get(this.key(Math.floor(x / this.cell), Math.floor(z / this.cell))) || []) if (o.top < Infinity && o !== skip && x > o.x0 - m && x < o.x1 + m && z > o.z0 - m && z < o.z1 + m && Math.max(o.x1 - o.x0, o.z1 - o.z0) > .5) return o;
    return null;
  }
  blocked(x, z) { return this.resolve({ x, z }, .06, true, 99); } // 乗れない物（家、木、荷物など）があるか
  findWall(x, z, fx, fz, range, skip) { // (fx, fz) の方向にある塀と、その上の着地点を探す
    for (let d = .1; d <= range; d += .08) {
      const X = x + fx * d, Z = z + fz * d, w = this.wallAt(X, Z, .04, skip); if (!w) { if (this.blocked(X, Z)) return null; continue; }
      const alongX = w.x1 - w.x0 > w.z1 - w.z0; return { wall: w, y: w.top, x: alongX ? clamp(X, w.x0 + .12, w.x1 - .12) : (w.x0 + w.x1) / 2, z: alongX ? (w.z0 + w.z1) / 2 : clamp(Z, w.z0 + .12, w.z1 - .12) };
    }
    return null;
  }
  findGround(x, z, fx, fz) { // 塀から (fx, fz) の方向へ降りられる場所を探す
    for (let d = .1; d <= 1.25; d += .05) { const X = x + fx * d, Z = z + fz * d; if (this.blocked(X, Z)) return null; if (d >= .45 && !this.resolve({ x: X, z: Z }, .17, true)) return { wall: null, y: 0, x: X, z: Z }; }
    return null;
  }
  isCrouch(x, z) { for (const c of this.crouch) if (x > c[0] && x < c[1] && z > c[2] && z < c[3]) return true; return false; }
}

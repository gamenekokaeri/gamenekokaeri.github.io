import * as THREE from 'three';

// 將成個街區嘅靜態模型按「材質 × 區域」合併，減少 draw call（手機流暢度嘅關鍵）。
const CHUNK = 26;
const colorCache = new Map();
export const col = (hex) => { let c = colorCache.get(hex); if (!c) colorCache.set(hex, c = new THREE.Color(hex)); return c; };

export class Builder {
  constructor(colliders, atlas) {
    this.colliders = colliders; this.atlas = atlas;
    this.buckets = new Map();
    this.m = new THREE.Matrix4();
    this.stack = [];
    this.v = [0, 1, 2, 3].map(() => new THREE.Vector3());
    this.n = new THREE.Vector3(); this.e = new THREE.Vector3();
    this.uvScale = { asphalt: 1 / 5, pave: 1 / 2.4, plaster: 1 / 3, siding: 1 / 1.6, block: 1 / 1.6, roof: 1 / 1.8, wood: 1 / 1.2, tile: 1 / 1.2, soil: 1 / 4 };
  }
  // 喺指定位置／方向之下畫嘢，fn 入面用本地座標
  at(x, y, z, ry, fn) {
    this.stack.push(this.m.clone());
    const t = new THREE.Matrix4().makeRotationY(ry || 0).setPosition(x, y, z);
    this.m.multiply(t);
    fn(this);
    this.m.copy(this.stack.pop());
  }
  world(x, y, z) { return new THREE.Vector3(x, y, z).applyMatrix4(this.m); }
  bucket(mat) {
    const e = this.m.elements, k = this.single ? mat + '|far' : mat + '|' + Math.floor(e[12] / CHUNK) + '|' + Math.floor(e[14] / CHUNK);
    let b = this.buckets.get(k); // single：全部夾埋做一件（遠景用）
    if (!b) this.buckets.set(k, b = { mat, pos: [], nor: [], uv: [], col: [], idx: [] });
    return b;
  }
  // 四點要逆時針；cs = 每點亮度（假 AO）
  quad(mat, p, uv, color, cs) {
    const b = this.bucket(mat), v = this.v, i0 = b.pos.length / 3, c = col(color);
    for (let i = 0; i < 4; i++) v[i].set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]).applyMatrix4(this.m);
    this.n.subVectors(v[1], v[0]).cross(this.e.subVectors(v[2], v[0])).normalize();
    for (let i = 0; i < 4; i++) {
      const s = cs ? cs[i] : 1;
      b.pos.push(v[i].x, v[i].y, v[i].z); b.nor.push(this.n.x, this.n.y, this.n.z);
      b.uv.push(uv[i * 2], uv[i * 2 + 1]); b.col.push(c.r * s, c.g * s, c.b * s);
    }
    b.idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
  }
  tri(mat, p, color) { this.quad(mat, [...p, p[6], p[7], p[8]], [p[0], p[1], p[3], p[4], p[6], p[7], p[6], p[7]].map(a => a / 3), color); }

  // x,z = 中心；y = 底部
  box(mat, x, y, z, w, h, d, color, o = {}) {
    const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, s = this.uvScale[mat] || 1, skip = o.skip || '';
    const side = (y0, y1, a0, a1) => {
      const cs = [a0, a0, a1, a1], f = (P, u0, u1) => this.quad(mat, P, [u0 * s, y0 * s, u1 * s, y0 * s, u1 * s, y1 * s, u0 * s, y1 * s], color, cs);
      if (!skip.includes('f')) f([x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1], x0, x1);
      if (!skip.includes('b')) f([x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0], -x1, -x0);
      if (!skip.includes('r')) f([x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y1, z1], -z1, -z0);
      if (!skip.includes('l')) f([x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0], z0, z1);
    };
    if (o.ao && h > .7) { side(y, y + .5, .5, 1); side(y + .5, y + h, 1, 1); }
    else side(y, y + h, o.ao ? .62 : 1, 1);
    const Y = y + h;
    if (!skip.includes('t')) this.quad(mat, [x0, Y, z1, x1, Y, z1, x1, Y, z0, x0, Y, z0], [x0 * s, -z1 * s, x1 * s, -z1 * s, x1 * s, -z0 * s, x0 * s, -z0 * s], o.top || color);
    if (o.bottom) this.quad(mat, [x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1], [x0 * s, z0 * s, x1 * s, z0 * s, x1 * s, z1 * s, x0 * s, z1 * s], color, [.6, .6, .6, .6]);
  }
  // 正面（+z）貼招牌圖
  pic(mat, id, x, y, z, w, h, tint = '#ffffff') {
    const r = this.atlas.uv[id]; if (!r) throw new Error('atlas: ' + id);
    this.quad(mat, [x - w / 2, y, z, x + w / 2, y, z, x + w / 2, y + h, z, x - w / 2, y + h, z], [r[0], r[1], r[2], r[1], r[2], r[3], r[0], r[3]], tint);
  }
  // 貼喺地面嘅圖（字頂向 -z）
  decal(id, x, y, z, w, d, tint = '#ffffff') {
    const r = this.atlas.uv[id];
    this.quad('sign', [x - w / 2, y, z + d / 2, x + w / 2, y, z + d / 2, x + w / 2, y, z - d / 2, x - w / 2, y, z - d / 2], [r[0], r[1], r[2], r[1], r[2], r[3], r[0], r[3]], tint);
  }
  geo(mat, g, x, y, z, color, o = {}) {
    const b = this.bucket(mat), i0 = b.pos.length / 3, c = col(color);
    const L = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0)), new THREE.Vector3(o.sx ?? o.s ?? 1, o.sy ?? o.s ?? 1, o.sz ?? o.s ?? 1));
    const M = new THREE.Matrix4().multiplyMatrices(this.m, L), N = new THREE.Matrix3().getNormalMatrix(M), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, v = this.v[0];
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(M); b.pos.push(v.x, v.y, v.z);
      const a = o.ao ? .55 + .45 * Math.min(1, Math.max(0, v.y / .3)) : 1;
      v.fromBufferAttribute(n, i).applyMatrix3(N).normalize(); b.nor.push(v.x, v.y, v.z);
      b.uv.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0);
      const sh = o.shade ? o.shade(i) : 1; b.col.push(c.r * a * sh, c.g * a * sh, c.b * a * sh);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) b.idx.push(i0 + g.index.getX(i)); else for (let i = 0; i < p.count; i++) b.idx.push(i0 + i);
  }
  cyl(mat, x, y, z, r0, r1, h, color, o = {}) {
    const n = o.n || 10, k = `c${r0}|${r1}|${h}|${n}`; this.gc ||= new Map();
    let g = this.gc.get(k); if (!g) { g = new THREE.CylinderGeometry(r1, r0, h, n); this.gc.set(k, g); }
    this.geo(mat, g, x, o.center ? y : y + h / 2, z, color, o);
  }
  ball(mat, x, y, z, r, color, o = {}) { this.gs ||= new THREE.SphereGeometry(1, 12, 9); this.geo(mat, this.gs, x, y, z, color, { ...o, sx: r * (o.sx || 1), sy: r * (o.sy || 1), sz: r * (o.sz || 1) }); }

  // 本地方形 → 世界座標碰撞框（只支援 90° 倍數旋轉，其他角度會用外框）
  solid(x, z, w, d, cat = true, top = Infinity, o) {
    const a = this.world(x - w / 2, 0, z - d / 2), b = this.world(x + w / 2, 0, z + d / 2), c = this.world(x - w / 2, 0, z + d / 2), e = this.world(x + w / 2, 0, z - d / 2);
    this.colliders.box(Math.min(a.x, b.x, c.x, e.x), Math.max(a.x, b.x, c.x, e.x), Math.min(a.z, b.z, c.z, e.z), Math.max(a.z, b.z, c.z, e.z), cat, top, o);
  }
  perch(x, z, w, d, top, o) { this.solid(x, z, w, d, false, top, { perch: 'pad', air: true, ...o }); } // 唔擋路，淨係畀貓跳上去企嘅面（車頂、長凳、簷篷）
  solidC(x, z, r, cat = true, top) { const p = this.world(x, 0, z); this.colliders.circle(p.x, p.z, r, cat, top); } // top = 高度，矮嘅嘢貓可以跳過

  build(scene, mats) {
    let tris = 0;
    for (const b of this.buckets.values()) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
      g.setIndex(b.idx); tris += b.idx.length / 3;
      const m = new THREE.Mesh(g, mats[b.mat]);
      const glow = b.mat === 'glow' || b.mat === 'signGlow';
      m.castShadow = !this.noShadow && !glow && b.mat !== 'asphalt' && b.mat !== 'pave' && b.mat !== 'soil'; m.receiveShadow = !glow;
      m.matrixAutoUpdate = false; scene.add(m);
    }
    const n = this.buckets.size; this.buckets.clear();
    return { meshes: n, tris };
  }
}

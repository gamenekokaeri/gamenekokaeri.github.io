import * as THREE from 'three';
import { CFG } from './config.js';
import { CATS, makeCat, merge } from './cat.js';
import { line } from './lines.js';
import { clamp } from './util.js';

// ───────── 對白：企喺街度等你傾偈嘅人、路人嘅說話、主角心聲 ─────────
// at = 企喺邊：shrine / sento / park 門口、shops = 商店街、數字 = 返屋企條路行到幾多成
// o = 衫褲鞋襪（同 people.js 嘅 OUTFITS 一樣）、s = 身高比例、voice = 講嘢聲嘅高低
// a / b = 兩個選擇嘅結果：[lines.js 嘅名, 效果, 機會率]。效果嘅內容喺 main.js 嘅 reward()
const CAST = {
  miko: { at: 'shrine', s: .97, voice: 1.25, o: { pants: '#c5331f', top: '#f7f3ea', coat: true, wrap: '#c5331f', shoe: '#f4efe4', sole: '#8a3a2a', hair: '#1a1514', skin: '#f0c8a6' }, a: [['miko_a1', 'luck', .4], ['miko_a2', 'sniff', .35], ['miko_a3', 'fish', .25]], b: [['miko_b1', 'guide', 1]] },
  granny: { at: 'sento', s: .88, voice: .95, o: { pants: '#5b4a5c', top: '#a8677f', coat: true, wrap: '#efe6d2', shoe: '#3a2a24', sole: '#1c1412', hair: '#c9c4bc', skin: '#e9b994' }, a: [['granny_a1', 'hp', 1]], b: [['granny_b1', 'sniff', 1]] },
  kid: { at: 'park', s: .7, voice: 1.75, o: { pants: '#3566a3', top: '#f2b632', shoe: '#c33a2c', sole: '#f4f0e6', hair: '#2a201c', skin: '#f0c8a6' }, a: [['kid_a1', 'fish', .6], ['kid_a2', 'sniff', .4]], b: [['kid_b1', 'luck', 1]] },
  fishman: { at: 'shops', s: 1.05, voice: .72, o: { pants: '#2d3a5c', top: '#f4f1ea', coat: true, wrap: '#27528a', shoe: '#eeeae0', sole: '#d8d2c4', hair: '#1d1817', skin: '#dca47c' }, a: [['fishman_a1', 'fish', 1]], b: [['fishman_b1', 'fish2', .5], ['fishman_b2', 'dog', .5]] },
  boss: { at: .3, cat: true, voice: .6, a: [['boss_a1', 'guide', 1]], b: [['boss_b1', 'sniff', 1]] },
  uncle: { at: .52, s: 1.02, voice: .8, o: { pants: '#4a4c58', top: '#dfe4ea', shoe: '#1b1513', sole: '#0f0c0b', bag: '#2b1c14', hair: '#3a2c24', skin: '#ee9f86' }, a: [['uncle_a1', 'fish', 1]], b: [['uncle_b1', 'guide', 1]] },
  mrs: { at: .74, s: .95, voice: 1.12, o: { pants: '#7a6a58', top: '#e6c9a0', coat: true, wrap: '#6f9e8f', shoe: '#8d5b44', sole: '#2a1c16', hair: '#4a3122', skin: '#f0c8a6' }, a: [['mrs_a1', 'guide', 1]], b: [['mrs_b1', 'hp', 1]] },
};
export const SLOTS = Object.values(CAST).filter(c => !c.cat).length; // 要預留幾多個人嘅位
const $ = (id) => document.getElementById(id), pick = (a) => a[Math.floor(Math.random() * a.length)], rnd = (a, b) => a + (b - a) * Math.random(), gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

function canvasTex(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const bubbleTex = () => canvasTex(128, 128, x => { x.shadowColor = 'rgba(40,16,30,.45)'; x.shadowBlur = 8; x.fillStyle = '#fff3dc'; x.beginPath(); x.roundRect(12, 16, 104, 72, 34); x.fill(); x.beginPath(); x.moveTo(50, 84); x.lineTo(64, 112); x.lineTo(80, 84); x.fill(); x.shadowBlur = 0; x.fillStyle = '#d8412a'; for (const i of [-1, 0, 1]) { x.beginPath(); x.arc(64 + i * 25, 52, 8.5, 0, 7); x.fill(); } });
const scentTex = () => canvasTex(128, 128, x => { const g = x.createRadialGradient(64, 64, 10, 64, 64, 62); g.addColorStop(0, 'rgba(255,206,110,.85)'); g.addColorStop(1, 'rgba(255,170,60,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); x.translate(20, 37); x.scale(2.75, 2.75); x.fillStyle = '#fff6dc'; x.strokeStyle = '#8a4a1c'; x.lineWidth = 1.4; const p = new Path2D('M1 3c3 1 5 3 6.5 5C10 4 14 2 19 2c6 0 10 4 12 8-2 4-6 8-12 8-5 0-9-2-11.500-6C6 14 4 16 1 17c1.500-5 1.500-9 0-14Z'); x.fill(p); x.stroke(p); x.fillStyle = '#8a4a1c'; x.beginPath(); x.arc(24, 8, 1.7, 0, 7); x.fill(); });

// 頭上面嘅嘢（原點 = 頭中心，+z = 塊面），令每個人一眼認得出
const ball = (p, s, c) => [new THREE.SphereGeometry(1, 18, 12), c, { p, s }], ring = (r, t, p, rot, s, c) => [new THREE.TorusGeometry(r, t, 8, 28), c, { p, r: rot, s }], block = (w, h, d, p, rot, c) => [new THREE.BoxGeometry(w, h, d), c, { p, r: rot }];
const GEAR = {
  miko: () => [ball([0, -.13, -.082], [.094, .23, .04], '#1a1514'), ...[-1, 1].flatMap(s => [ball([s * .096, -.075, .03], [.017, .125, .026], '#1a1514'), ball([s * .04, -.2, -.126], [.042, .024, .012], '#d8412a')]), ball([0, -.2, -.13], [.016, .018, .014], '#ffd25e'), ball([0, .07, .098], [.085, .03, .022], '#1a1514')],
  granny: () => [ball([0, .115, -.085], [.052, .05, .05], '#c9c4bc'), ball([0, -.01, -.045], [.105, .1, .075], '#c9c4bc'), ...[-1, 1].map(s => ring(.026, .0035, [s * .036, .002, .107], [0, 0, 0], [1, .86, 1], '#4a2f22')), block(.02, .004, .004, [0, .006, .109], [0, 0, 0], '#4a2f22')],
  kid: () => [[new THREE.SphereGeometry(.127, 20, 10, 0, 7, 0, Math.PI * .5), '#d8412a', { p: [0, .03, -.004], s: [.94, .98, 1] }], ball([0, .034, .115], [.078, .009, .062], '#b5331f'), ball([0, .155, -.004], [.012, .008, .012], '#fff3dc')],
  fishman: () => [ring(.112, .013, [0, .055, .002], [Math.PI / 2 - .12, 0, 0], [.95, 1.06, 1.5], '#f7f3ea'), ball([.02, .066, .122], [.024, .012, .012], '#27528a'), ball([-.02, .07, .122], [.024, .012, .012], '#27528a')],
  uncle: () => [ring(.112, .012, [0, .05, .002], [Math.PI / 2 - .1, 0, 0], [.95, 1.06, 1.4], '#b5303a'), block(.012, .15, .034, [.112, -.03, .02], [0, 0, .12], '#b5303a'), ...[-1, 1].map(s => ball([s * .056, -.03, .08], [.02, .013, .012], '#e8705f'))],
  mrs: () => [ball([0, -.045, -.05], [.108, .135, .07], '#4a3122'), ...[-1, 1].flatMap(s => [ball([s * .094, -.03, .012], [.02, .1, .045], '#4a3122'), ball([s * .1, -.075, .045], [.008, .008, .008], '#ffd25e')]), ball([-.03, .075, .096], [.065, .03, .022], '#4a3122')],
};

export class Talk {
  constructor(scene, env) { // env = main.js 嘅狀態同功能
    this.env = env; this.list = []; this.near = null; this.group = new THREE.Group(); scene.add(this.group); this.boss = makeCat({ rimK: .35, cut: 9, dir: -1 }, 'tuxedo'); this.group.add(this.boss.group); this.boss.group.visible = false;
    const gm = new THREE.MeshLambertMaterial({ vertexColors: true }); this.gear = Object.fromEntries(Object.entries(GEAR).map(([k, f]) => { const m = new THREE.Mesh(merge(f()), gm); m.matrixAutoUpdate = false; m.castShadow = true; m.visible = false; this.group.add(m); return [k, m]; }));
    const mat = new THREE.SpriteMaterial({ map: bubbleTex(), transparent: true, depthWrite: false, fog: false, toneMapped: false }); this.marks = Object.keys(CAST).map(() => { const s = new THREE.Sprite(mat); s.visible = false; s.renderOrder = 9; this.group.add(s); return s; });
    this.scent = new THREE.Sprite(new THREE.SpriteMaterial({ map: scentTex(), transparent: true, depthWrite: false, depthTest: false, fog: false, toneMapped: false })); this.scent.visible = false; this.scent.renderOrder = 10; this.group.add(this.scent);
    this.says = [0, 1].map(() => { const e = document.createElement('p'); e.className = 'say'; $('says').append(e); return { e, p: null, t: 0 }; }); this.v = new THREE.Vector3(); this.reset();
  }
  reset() { this.queue = []; this.told = new Set(); this.quiet = 4; this.scentT = 0; this.target = null; this.near = null; for (const s of this.says) this.shut(s); }

  // ───── 企位：每局重新揀 ─────
  sides() { // 路邊（唔係路中心，亦唔係十字路口）行得到嘅位置，連同面向路中心嘅方向
    const { map } = this.env.city; if (this.map === map) return this.all; this.map = map; this.all = [];
    for (const [x, z] of this.env.fish.spots.road) {
      const a = map.roadsX.find(r => Math.abs(x - r.c) < r.w / 2), b = map.roadsZ.find(r => Math.abs(z - r.c) < r.w / 2 + 1.2); if (a && !b) { const o = x - a.c; if (Math.abs(o) > a.w / 2 - (a.shop ? 2.3 : 1.5)) this.all.push({ x, z, yaw: o > 0 ? -Math.PI / 2 : Math.PI / 2, shop: !!a.shop }); continue; }
      const c = map.roadsZ.find(r => Math.abs(z - r.c) < r.w / 2), d = map.roadsX.find(r => Math.abs(x - r.c) < r.w / 2 + 1.2); if (c && !d) { const o = z - c.c; if (Math.abs(o) > c.w / 2 - 1.5) this.all.push({ x, z, yaw: o > 0 ? Math.PI : 0, shop: false }); }
    } return this.all = this.all.filter(p => [.8, 1.5].every(k => this.env.fish.free(p.x + Math.sin(p.yaw) * k, p.z + Math.cos(p.yaw) * k, .24))); // 前面要有位畀隻貓企
  }
  place(start, goal, coat) {
    const { fish, dogs, people, city } = this.env, way = fish.route(start, goal).map(([x, z]) => ({ x, z })), thin = way.filter((_, i) => i % 8 === 0), off = (p) => Math.min(...thin.map(w => gap(w, p))), sides = this.sides(); this.reset(); this.list = [];
    const ok = (p) => gap(p, start) > 7 && gap(p, goal) > 6 && this.list.every(n => gap(n, p) > 6) && dogs.list.every(d => Math.hypot(d.hx - p.x, d.hz - p.z) > 6) && fish.list.every(f => gap(f, p) > 1.2);
    const near = (q, r) => sides.filter(p => gap(p, q) < r && ok(p)).sort((a, b) => gap(a, q) - gap(b, q)).slice(0, 14);
    for (const [id, c] of Object.entries(CAST)) {
      let a = []; if (c.at === 'shops') { a = sides.filter(p => p.shop && ok(p)); const b = a.filter(p => off(p) < 8); if (b.length) a = b; }
      else if (typeof c.at === 'string') { const g = city.info.landmarks.filter(l => l.id === c.at).map(l => l.gate).sort((p, q) => off(p) - off(q))[0]; if (g) a = near(g, 9); }
      else for (let t = 0; t < 12 && !a.length && way.length; t++) a = near(way[Math.floor(clamp(c.at + rnd(-.05, .05) * (1 + t * .5), .08, .9) * (way.length - 1))], 3.5 + t * .4);
      if (a.length) this.list.push({ ...pick(a), id, c, s: c.s || 1, done: false });
    }
    const boss = this.list.find(n => n.c.cat); this.boss.group.visible = false; if (boss) { this.boss.coat(pick(CATS.filter(k => k !== coat && k !== 'orange'))); this.boss.group.position.set(boss.x, 0, boss.z); this.boss.group.rotation.y = boss.yaw; }
    for (const k in this.gear) this.gear[k].visible = this.list.some(n => n.id === k); for (const n of this.list) n.gear = this.gear[n.id];
    people.cast(this.list.filter(n => !n.c.cat)); people.posts = boss ? [boss] : [];
  }

  // ───── 路人嘅說話泡泡 ─────
  shut(s) { s.p = null; s.t = 0; s.e.classList.remove('on'); }
  speak(p, k, sec = 2.6) { if (this.says.some(s => s.p === p)) return false; const s = this.says.find(s => !s.p); if (!s) return false; s.p = p; s.t = sec; s.e.textContent = line(k); s.w = 0; p.said = this.env.G.time; return true; }
  stepSays(dt) {
    const { cam, size } = this.env, [W, H] = size(), v = this.v; for (const s of this.says) {
      if (!s.p) continue; s.t -= dt; const p = s.p, d = Math.hypot(p.x - cam.position.x, p.z - cam.position.z); v.set(p.x, 1.93 * p.s - p.low * .5, p.z).project(cam); if (s.t <= 0 || p.off || d > 10 || v.z > 1 || Math.abs(v.x) > 1.05) { this.shut(s); continue; }
      const w = (s.w ||= s.e.offsetWidth / 2 + 8), px = (v.x * .5 + .5) * W, x = clamp(px, w, W - w), y = Math.max((W < H ? .22 : .3) * H, (-v.y * .5 + .5) * H); s.e.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`; s.e.style.setProperty('--x', `${clamp(px - x, 16 - w, w - 16)}px`); s.e.classList.add('on');
    }
  }
  heard(cat) { const a = this.env.people.list.filter(p => !p.off && p.calm > 0 && !p.npc).sort((p, q) => gap(p, cat) - gap(q, cat)); if (a[0]) this.speak(a[0], 'hear', 2.2); } // 聽到「喵」企定嘅人

  // ───── 主角心聲：同系統提示用同一個位置，等提示播完先出 ─────
  think(k, v) { if (this.told.has(k)) return; this.told.add(k); this.queue.push({ k, v, t: 7 }); }
  stepThink(dt) {
    const { G, cat, city, lv, rest, who, think } = this.env, near = (l) => Math.hypot(l.gate.x - cat.x, l.gate.z - cat.z) < 8;
    if (G.play > 4.5) this.think('start_' + who()); if (G.play > 42) this.think('mid_' + who()); if (cat.high && cat.y > .5 && !cat.jump) this.think('high'); if (!cat.y && city.colliders.isCrouch(cat.x, cat.z)) this.think('under'); if (G.fish === 1) this.think('fish1'); if (G.hp === 1 && lv().hp > 1 && G.hurt <= 0) this.think('weak'); if (lv().limit && rest() < lv().limit * .35) this.think('late');
    for (const l of city.info.landmarks) if (l.gate && near(l)) this.think('at_' + l.id); if (city.map.roadsX.some(r => r.shop && Math.abs(cat.x - r.c) < r.w / 2 - .6)) this.think('at_shops');
    for (const q of this.queue) q.t -= dt; this.queue = this.queue.filter(q => q.t > 0 || q.k.startsWith('start') || q.k.startsWith('mid')); if (G.toastT <= 0 && this.queue.length && !this.near) { const s = line(this.queue.shift().k); think(s); }
  }

  // ───── 每格更新 ─────
  step(dt, t) {
    const { G, cat, cam, people, dogs } = this.env, on = ['descend', 'play', 'faint', 'held', 'talk'].includes(G.state); this.group.visible = on || G.state === 'end' || G.state === 'fail'; if (!this.group.visible) return;
    this.list.forEach((n, i) => { // 頭上面嘅「…」：行得越遠越大，遠處都見到
      const m = this.marks[i], d = Math.hypot(n.x - cam.position.x, n.z - cam.position.z); m.visible = on && !n.done && G.npc !== n && d < 60; if (!m.visible) return; const s = Math.max(.42, d * .055); m.position.set(n.x, (n.c.cat ? .78 : 1.95 * n.c.s) + s * .5 + Math.sin(t * 2.6 + i) * .035, n.z); m.scale.setScalar(s);
    }); for (let i = this.list.length; i < this.marks.length; i++) this.marks[i].visible = false;
    const b = this.list.find(n => n.c.cat); if (b) { const g = this.boss.group, d = Math.hypot(b.x - cat.x, b.z - cat.z); g.visible = d < 34; if (g.visible) { this.boss.update(t, dt); if (d < 4) { const w = Math.atan2(cat.x - b.x, cat.z - b.z), e = ((w - g.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI; g.rotation.y += e * Math.min(1, dt * 4); } if (G.state === 'play' && !cat.y && d < .34) { cat.x = b.x + (cat.x - b.x) / (d || 1) * .34; cat.z = b.z + (cat.z - b.z) / (d || 1) * .34; } } }
    this.scentT -= dt; const f = this.target; this.scent.visible = this.scentT > 0 && on && !!f && !f.eaten; if (this.scent.visible) { const d = Math.hypot(f.x - cam.position.x, f.z - cam.position.z); this.scent.position.set(f.x, f.y + .75 + Math.sin(t * 3) * .05, f.z); this.scent.scale.setScalar(Math.max(.5, d * .085)); }
    if (G.state !== 'play') { this.near = null; if (G.state !== 'held') for (const s of this.says) if (s.p) this.shut(s); this.stepSays(dt); return; }
    this.near = cat.y || cat.jump || dogs.chaser(cat) ? null : this.list.find(n => !n.done && gap(n, cat) < (n.c.cat ? 1.5 : CFG.talk.reach) && dogs.clear(n.x, n.z, cat.x, cat.z, .06)) || null;
    this.quiet -= dt; if (this.quiet <= 0) { this.quiet = .5; const fx = -Math.sin(cat.yaw), fz = -Math.cos(cat.yaw), a = people.list.filter(p => { const x = p.x - cat.x, z = p.z - cat.z, d = Math.hypot(x, z); return !p.off && !p.bike && !p.npc && !p.fan && d > 1.3 && d < 6.5 && (x * fx + z * fz) / d > .55 && !(G.time - p.said < 40) && dogs.clear(p.x, p.z, cat.x, cat.z, .05); }); if (a.length && this.speak(pick(a), 'see')) this.quiet = rnd(...CFG.talk.every); }
    this.stepThink(dt); this.stepSays(dt);
  }
  sniff() { // 最近嗰條未食嘅魚乾
    const { fish, cat } = this.env, a = fish.list.filter(f => !f.eaten).sort((p, q) => gap(p, cat) - gap(q, cat)); if (!a[0]) return null; this.target = a[0]; this.scentT = CFG.talk.hint; return a[0];
  }
  outcome(n, k) { let r = this.roll ? this.roll(n.id + k) : Math.random(); /* 每日挑戰時 main.js 會畀 roll，結果固定 */ for (const o of n.c[k]) if ((r -= o[2]) < 0) return o; return n.c[k][0]; }
}

import { synth, SR } from './synth.js';
import { Music } from './music.js';

// 播聲：貓狗叫聲係 sounds/ 嘅真錄音，其餘素材喺 synth.js 算，樂曲喺 music.js。
// 音效 ─┐
// 音樂 ─┼→ 壓縮 → 軟限幅 → 喇叭（另外各自分少少去殘響，似喺條街度聽到）
// 環境 ─┘
const PENTA = [0, 2, 4, 7, 9], note = (i, base = 74) => base + Math.floor(i / 5) * 12 + PENTA[((i % 5) + 5) % 5]; // D 大調五聲音階，同背景音樂夾得埋
const rand = (a, b) => a + Math.random() * (b - a);

// 真錄音：[檔案, 由第幾秒, 到第幾秒]。名同 synth.js 一樣，載入咗就頂替合成版
const CLIPS = {
  meow: [new URL('./sounds/cat-meow.mp3', import.meta.url).href, .25, 1.24], yelp: [new URL('./sounds/cat-hurt.mp3', import.meta.url).href, .29, 1.02],
  trill: [new URL('./sounds/cat-trill.mp3', import.meta.url).href, 0, .86], bark: [new URL('./sounds/dog-bark.mp3', import.meta.url).href, 0, .22],
};
async function clip([url, from, to]) { // 剪走頭尾空白，變單聲道，調到差唔多大聲
  const c = new OfflineAudioContext(1, 1, SR), b = await c.decodeAudioData(await (await fetch(url)).arrayBuffer()), n = b.numberOfChannels, o = Math.round(from * SR), d = new Float32Array(Math.min(b.length, Math.round(to * SR)) - o); for (let k = 0; k < n; k++) { const x = b.getChannelData(k); for (let i = 0; i < d.length; i++) d[i] += x[o + i] / n; }
  let pk = 1e-6, rms = 1e-6; const w = SR / 10; for (let i = 0; i < d.length; i += w >> 2) { let e = 0; for (let j = i; j < Math.min(d.length, i + w); j++) { e += d[j] * d[j]; pk = Math.max(pk, Math.abs(d[j])); } rms = Math.max(rms, Math.sqrt(e / w)); }
  const g = Math.min(.95 / pk, .32 / rms), a = from ? SR * .015 : 60, z = SR * .07; for (let i = 0; i < d.length; i++) d[i] *= g * Math.min(1, i / a, (d.length - 1 - i) / z); return d;
}

export class Sound {
  constructor() { this.ctx = null; this.muted = false; this.ready = this.loaded = this.doubt = this.dead = false; this.want = null; this.ear = { x: 0, z: 0, yaw: 0 }; this.tune = new Music(this); this.real = {}; this.clips = Promise.all(Object.entries(CLIPS).map(([k, c]) => clip(c).then(d => { this.real[k] = [d]; }).catch(e => console.warn('sound', k, e)))); }
  async prepare(rest) { let t = performance.now(); for (const r of synth()) { this.raw = r; if (performance.now() - t > 12) { await rest(); t = performance.now(); } } await Promise.race([this.clips, new Promise(r => setTimeout(r, 4000))]); Object.assign(this.raw, this.real); this.loaded = true; } // 開場載入時逐段算好
  unlock() { // 手機一定要喺撳掣之後先開到聲。每次撳都會叫，順便檢查啲聲係咪仲行緊
    if (!this.loaded || (this.ctx && !this.dead)) return this.wake(); const old = this.ctx; this.ctx = null; this.dead = this.doubt = false; clearTimeout(this.tune.timer); this.tune.cur = null; old?.close?.().catch(() => { });
    try { const A = window.AudioContext || window.webkitAudioContext, c = new A(); c.onstatechange = () => { if (c !== this.ctx) return; if (c.state !== 'running') this.doubt = true; else if (this.late) { this.late(); this.late = null; } }; this.init(c); c.resume?.().catch(() => { }); this.ambient(); this.theme(this.want); } catch (e) { console.warn(e); this.ctx = null; } this.wake();
  }
  // 切換 app、接電話之後 iPhone 會停咗個 AudioContext：先叫醒佢，0.4 秒後時間仲係唔郁就當佢死咗，下次撳掣開過個新嘅
  wake() {
    const c = this.ctx; if (!c || document.hidden) return; if (c.state !== 'running') { this.doubt = true; c.resume?.().catch(() => { }); } if (this.late && c.state === 'running') { this.late(); this.late = null; }
    if (!this.doubt || this.timer) return; const t = c.currentTime; this.timer = setTimeout(() => { this.timer = 0; if (c !== this.ctx || document.hidden) return; this.dead = c.currentTime === t; this.doubt = this.dead; if (!this.dead && this.late) { this.late(); this.late = null; } }, 400);
  }
  init(c) {
    this.ctx = c; const G = (v, to) => { const g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    this.out = G(this.muted ? 0 : 1, c.destination); const clip = c.createWaveShaper(), n = 1025; clip.curve = Float32Array.from({ length: n }, (_, i) => { const x = i / (n - 1) * 2 - 1, a = Math.abs(x); return a < .7 ? x : Math.sign(x) * (.7 + .27 * Math.tanh((a - .7) / .27)); }); clip.connect(this.out);
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 3.5; comp.attack.value = .006; comp.release.value = .16; comp.connect(clip); this.pre = G(.9, comp);
    this.bus = { sfx: G(1, this.pre), music: G(.62, this.pre), amb: G(1, this.pre) };
    const len = Math.round(c.sampleRate * 1.7), ir = c.createBuffer(2, len, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let y = 0; for (let i = 0; i < len; i++) { const t = i / c.sampleRate; y += ((Math.random() * 2 - 1) - y) * Math.max(.12, .75 - t * .6); d[i] = y * Math.exp(-t / .36) * Math.min(1, t / .012); } }
    this.verb = c.createConvolver(); this.verb.buffer = ir; this.verb.connect(G(.9, this.pre));
    if (this.raw) this.buf = {}; for (const k in this.raw || {}) this.buf[k] = this.raw[k].map(a => { const b = c.createBuffer(1, a.length, SR); b.getChannelData(0).set(a); return b; }); this.raw = null; this.ready = true; this.stage = G(1, this.bus.sfx);
  }
  mute(m) { this.muted = m; if (this.ctx) this.out.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, .05); }
  pause(p) { const c = this.ctx; if (!c) return; this.doubt = true; if (p) return void c.suspend().catch(() => { }); if (c.state === 'running') c.suspend().then(() => this.wake()).catch(() => { }); else this.wake(); } // 顯示「行緊」但其實冇聲都試過，所以停一停再開
  duck(d) { if (this.ctx) this.pre.gain.setTargetAtTime(d ? .22 : .9, this.ctx.currentTime, .12); } // 彈出確認畫面嗰陣細聲啲
  wet(node, v) { const g = this.ctx.createGain(); g.gain.value = v; node.connect(g).connect(this.verb); }

  // v = 音量、rate = 播放速度（音高）、wait = 幾秒後、at = 絕對時間、pan = 左右、send = 殘響、hold = 幾秒後收音、exact = 唔好隨機走音
  play(name, { v = 1, rate = 1, wait = 0, at, pan = 0, send = .1, hold = 0, exact = false, out = this.bus?.sfx } = {}) {
    const c = this.ctx; if (!c || !this.ready || v < .004) return; const s = c.createBufferSource(), g = c.createGain(), a = this.buf[name], t = at ?? c.currentTime + wait; let end = g; s.buffer = a[Math.floor(Math.random() * a.length)]; s.playbackRate.value = exact ? rate : rate * rand(.96, 1.04); g.gain.value = v; s.connect(g);
    if (pan && c.createStereoPanner) { end = c.createStereoPanner(); end.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(end); } end.connect(out); if (send) this.wet(end, send); s.start(t); if (hold) { g.gain.setValueAtTime(v, t + hold); g.gain.setTargetAtTime(0, t + hold, .07); s.stop(t + hold + .5); } s.onended = () => { g.disconnect(); end.disconnect(); };
  }
  side(x, z) { // 聲音喺貓嘅左邊定右邊
    if (x === undefined) return 0; const dx = x - this.ear.x, dz = z - this.ear.z, d = Math.hypot(dx, dz) || 1; return (dx * Math.cos(this.ear.yaw) - dz * Math.sin(this.ear.yaw)) / d * .8 * Math.min(1, d / 1.2);
  }
  hush() { if (!this.ctx) return; const g = this.stage; g.gain.setTargetAtTime(0, this.ctx.currentTime, .12); setTimeout(() => g.disconnect(), 1200); this.stage = this.ctx.createGain(); this.stage.connect(this.bus.sfx); } // 轉場：上一場未播完嘅長音效淡出
  theme(name) { this.want = name; if (this.ctx) name ? this.tune.play(name, name === 'dusk' ? .6 : .36) : this.tune.stop(1); } // 行街音樂細聲啲，唔好冚住腳步同狗吠

  // ───── 貓 ─────
  meow(v = 1, kind = 'meow', rate = 1) { this.play(kind, { v: .78 * v, rate, send: .16 }); }
  paw(hard) { this.play('paw', { v: hard ? .3 : .2, rate: rand(.9, 1.12), send: .03 }); if (hard === 'metal') this.play('metal', { v: .05, rate: 1.5 }); }
  jump() { this.play('jump', { v: .34, send: .06 }); }
  land(on, hard = 0) { this.play('land', { v: .85 + hard * .4, rate: 1 - hard * .12 }); if (on) this.play(on, { v: { metal: .42, carton: .95, wood: .7 }[on], rate: rand(.94, 1.08), send: .16 }); }
  nest() { this.play('rustle', { v: .6 }); this.play('carton', { v: .5 }); this.play('trill', { v: .6, wait: .45 }); }
  slide() { this.play('slide', { v: .5 }); }
  bump() { this.play('bump', { v: .5 }); }
  eat(n = 1, heal = false) { // 卡嚓！卡嚓、卡嚓… 嚼嚼，加一串越食越高嘅叮噹聲
    const k = n - 1; this.play('bite', { v: .8, send: .05 }); this.play('bite', { v: .62, rate: 1.1, wait: .15, send: .05 }); this.play('bite', { v: .5, rate: .95, wait: .285, send: .05 }); [.43, .56, .68].forEach((w, i) => this.play('chew', { v: .4 - i * .08, rate: rand(.9, 1.1), wait: w, send: .03 }));
    [[0, .03], [2, .12], [4, .21]].forEach(([i, w], j) => this.play('box86', { v: .2 + j * .05, rate: Math.pow(2, (note(k + i) - 86) / 12), wait: w, exact: true, send: .4, pan: (j - 1) * .3 })); this.play('koto74', { v: .34, rate: Math.pow(2, (note(k) - 74) / 12), wait: .03, exact: true, send: .3 }); if (heal) this.love(.75);
  }
  // ───── 路人、單車、狗（x, z = 發聲位置）─────
  step(v, x, z) { this.play('step', { v: 1.15 * v * v, pan: this.side(x, z), send: .08 * v }); }
  bell(v, x, z) { this.play('bell', { v: .42 * v, exact: true, pan: this.side(x, z), send: .25 }); }
  bark(v, x, z, pitch = 1, gap = .42) { // 每隻狗音高唔同；心急就一聲接一聲，追緊就兩三聲一組
    const o = { exact: true, pan: this.side(x, z), send: .16 + .2 * (1 - v) }, n = gap < .6 ? 1 : gap < 1 ? (Math.random() < .5 ? 2 : 1) : Math.random() < .4 ? 3 : 2; let w = 0; for (let i = 0; i < n; i++) { this.play('bark', { ...o, v: .9 * v * rand(.85, 1), rate: pitch * rand(.96, 1.04), wait: w }); w += rand(.25, .34); }
  }
  pant(v, x, z) { this.play('pant', { v: .22 * v, pan: this.side(x, z) }); }
  hit() { this.play('hit', { v: 1, send: .12 }); this.meow(.72, 'yelp'); }
  love(wait = 0) { [[78, 0], [83, .09], [86, .19]].forEach(([m, w]) => this.play('box86', { v: .26, rate: Math.pow(2, (m - 86) / 12), wait: wait + w, exact: true, send: .45 })); }
  babble(pitch, x, z) { this.play('box74', { v: .07, rate: pitch * rand(.85, 1.2) * .7, pan: this.side(x, z), send: .06, hold: .05, exact: true }); } // 傾偈嘅時候，字一路出一路響
  // ───── 介面 ─────
  ui() { this.play('ui', { v: .72, exact: true }); }
  swap(i) { if (this.ctx?.state !== 'running') { const t = performance.now(); this.late = () => { if (performance.now() - t < 900) this.swap(i); }; return; } this.play('ui', { v: .5, rate: 1.25, exact: true }); this.play('box74', { v: .3, rate: Math.pow(2, (note(i) - 74) / 12), wait: .03, exact: true, send: .35 }); } // 揀角色：每個人一個音。第一次掃嗰陣未開到聲，等開咗先響
  tick() { this.play('tick', { v: .7, exact: true }); }
  // ───── 大場面 ─────
  run(inst, base, list, out = this.stage) { for (const [m, w, v, hold] of list) this.play(inst, { v, rate: Math.pow(2, (m - base) / 12), wait: w, exact: true, send: .42, pan: Math.sin(m) * .4, out, hold }); } // 一串音 [音高, 幾秒後, 音量]
  sparkle() { // 開場變貓：叮噹聲越嚟越密，最後吸氣一樣升上去
    if (!this.ready || !this.ctx) return; const N = 34; this.run('box74', 74, Array.from({ length: N }, (_, i) => [note([0, 2, 4, 1, 3, 5, 2, 4][i % 8] + Math.floor(i / 9) * 2), 1.3 + i * .155 * (1 - i * .004), .1 + i * .005])); this.run('koto62', 62, [[50, 1.3, .5], [57, 2.5, .45], [62, 3.7, .5], [66, 4.6, .5], [69, 5.3, .55]]);
    const t = this.ctx.currentTime; this.tune.pad([50, 57, 62, 66], t + 1.2, 5.3, .9, this.stage); this.play('riser', { v: .62, wait: 5.55, exact: true, send: .3, out: this.stage });
  }
  boom() { const out = this.stage; this.play('boom', { v: .95, exact: true, send: .3, out }); this.play('shimmer', { v: .4, exact: true, send: .4, out }); this.run('box74', 74, [[74, 0, .34], [78, .02, .3], [81, .04, .3], [86, .06, .3]]); }
  whoosh() { this.play('whoosh', { v: .5, exact: true, send: .2 }); }
  full() { // 食夠魚乾：古箏一掃而上
    this.run('koto74', 74, Array.from({ length: 13 }, (_, i) => [note(i - 5), .95 + i * .042, .3 + i * .012]), this.bus.sfx); this.run('box86', 86, [[86, 1.52, .36], [90, 1.54, .3], [93, 1.56, .3]], this.bus.sfx); this.play('shimmer', { v: .36, wait: 1.5, send: .4 }); this.play('taiko', { v: .55, wait: 1.5 });
  }
  arrive() { this.run('koto62', 62, [[62, .1, .5], [66, .3, .5], [69, .5, .5], [74, .75, .6]]); } // 返到門口
  turn() { const out = this.stage; this.play('riser', { v: .75, exact: true, send: .35, out }); this.run('box86', 86, Array.from({ length: 14 }, (_, i) => [note(i), i * .115 * (1 - i * .018), .12 + i * .014])); } // 開始變返人（1.15 秒後爆發）
  reveal() { this.boom(); this.play('taiko', { v: .8 }); this.theme('home'); } // 變返人嗰一下，跟住入結局音樂
  lose() { // 入夜鐘聲
    const out = this.stage; this.play('gong', { v: .8, exact: true, send: .5, out }); this.play('gong', { v: .5, wait: 4.4, exact: true, send: .5, out }); this.run('koto62', 62, [[74, .7, .55], [70, 1.15, .5], [69, 1.6, .5], [65, 2.1, .5], [62, 2.75, .6]]); if (this.ctx && this.ready) this.tune.pad([50, 57, 62, 65], this.ctx.currentTime + .4, 4.5, .8, out);
  }
  // ───── 環境：遠處街聲、微風、暮蟬 ─────
  ambient() {
    const c = this.ctx, n = c.createBuffer(2, c.sampleRate * 4, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = n.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const s = c.createBufferSource(); s.buffer = n; s.loop = true;
    const layer = (type, f, q, v, slow, depth) => { const b = c.createBiquadFilter(), g = c.createGain(), l = c.createOscillator(), k = c.createGain(); b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = v; l.frequency.value = slow; k.gain.value = v * depth; l.connect(k).connect(g.gain); l.start(); s.connect(b).connect(g).connect(this.bus.amb); }; layer('lowpass', 320, .5, .05, .07, .4); layer('bandpass', 1300, .5, .006, .11, .8); s.start();
    const cicada = () => { if (c !== this.ctx) return; if (c.state === 'running') this.play('cicada', { v: rand(.012, .03), rate: rand(.94, 1.05), pan: rand(-.8, .8), send: .5, out: this.bus.amb }); setTimeout(cicada, rand(5000, 12000)); }; setTimeout(cicada, 2500);
  }
}

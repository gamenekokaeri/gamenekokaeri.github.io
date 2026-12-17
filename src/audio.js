// 全部聲音都係 WebAudio 即時合成，冇音檔。之後想換真錄音，改呢個檔案就得。
export class Sound {
  constructor() { this.ctx = null; this.muted = false; }
  unlock() { // 手機一定要喺撳掣之後先開到聲
    if (this.ctx) { this.ctx.resume?.(); return; }
    try { const A = window.AudioContext || window.webkitAudioContext, c = this.ctx = new A(); this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : .8; this.out.connect(c.destination); const b = this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.ambient(); this.music(); } catch { this.ctx = null; }
  }
  mute(m) { this.muted = m; if (this.ctx) this.out.gain.setTargetAtTime(m ? 0 : .8, this.ctx.currentTime, .05); }
  pause(p) { if (this.ctx) p ? this.ctx.suspend() : this.ctx.resume(); }
  env(g, t, a, peak, d) { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); }
  tone(type, f0, f1, dur, vol, at = 0, a = .005) { const c = this.ctx; if (!c) return; const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); this.env(g, t, a, vol, dur); o.connect(g).connect(this.out); o.start(t); o.stop(t + dur + a + .05); }
  hiss(type, f, q, dur, vol, at = 0, a = .003) { const c = this.ctx; if (!c) return; const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + at; s.buffer = this.noise; b.type = type; b.frequency.value = f; b.Q.value = q; this.env(g, t, a, vol, dur); s.connect(b).connect(g).connect(this.out); s.start(t, Math.random()); s.stop(t + dur + a + .05); }
  meow(v = 1) { const c = this.ctx; if (!c) return; const t = c.currentTime, o = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), P = .95 + Math.random() * .12; o.type = 'sawtooth'; o2.type = 'triangle'; for (const [q, k] of [[o, 1], [o2, 2]]) { q.frequency.setValueAtTime(430 * P * k, t); q.frequency.linearRampToValueAtTime(720 * P * k, t + .16); q.frequency.linearRampToValueAtTime(610 * P * k, t + .34); q.frequency.linearRampToValueAtTime(390 * P * k, t + .62); } f.type = 'bandpass'; f.Q.value = 2.6; f.frequency.setValueAtTime(700, t); f.frequency.linearRampToValueAtTime(2300, t + .2); f.frequency.linearRampToValueAtTime(900, t + .6); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.34 * v, t + .07); g.gain.linearRampToValueAtTime(.26 * v, t + .36); g.gain.linearRampToValueAtTime(0, t + .66); o.connect(f); o2.connect(f); f.connect(g).connect(this.out); o.start(t); o2.start(t); o.stop(t + .7); o2.stop(t + .7); }
  step(v) { this.hiss('lowpass', 420, .8, .07, .5 * v); this.hiss('bandpass', 2100, 1, .03, .09 * v); }
  paw() { this.hiss('bandpass', 900, 1.2, .035, .035); }
  bell(v) { for (const k of [0, .13]) { this.tone('sine', 2380, 2370, .5, .11 * v, k); this.tone('sine', 3560, 3550, .35, .06 * v, k); } }
  hit() { this.tone('sine', 190, 55, .22, .6); this.hiss('lowpass', 900, .7, .1, .5); }
  bark(v) { for (const k of [0, .15]) { this.tone('sawtooth', 520, 210, .09, .2 * v, k); this.tone('square', 300, 150, .08, .1 * v, k); this.hiss('bandpass', 1100, 1, .07, .35 * v, k); } }
  pant(v) { for (let i = 0; i < 4; i++) this.hiss('bandpass', i % 2 ? 1500 : 1000, .9, .12, .07 * v, i * .2, .05); }
  jump() { this.tone('sine', 260, 520, .16, .12); this.hiss('bandpass', 900, .8, .16, .12, 0, .04); }
  land() { this.tone('sine', 150, 80, .07, .2); this.hiss('lowpass', 700, .8, .06, .2); }
  eat() { for (const k of [0, .11, .2]) { this.hiss('bandpass', 2600 - k * 2500, 1.1, .05, .3, k); this.tone('square', 210, 120, .035, .05, k); } this.tone('triangle', 660, 990, .16, .13, .3); this.tone('triangle', 990, 1320, .22, .11, .4); }
  bump() { this.tone('sine', 130, 70, .09, .18); }
  sparkle() { const S = [523, 587, 784, 880, 1047, 1175, 1568, 1760]; for (let i = 0; i < 34; i++) this.tone('sine', S[i % 8] * (i > 16 ? 2 : 1), S[i % 8] * (i > 16 ? 2 : 1), .7, .05 + i * .0012, 1.3 + i * .155 * (1 - i * .004)); this.hiss('bandpass', 3000, .5, 2.6, .07, 4, 2.4); }
  boom() { this.tone('sine', 90, 36, 1.5, .5); for (const f of [523, 784, 1047, 1318]) this.tone('triangle', f, f, 2.4, .09, 0, .01); }
  whoosh() { this.hiss('bandpass', 520, .6, 2.6, .3, 0, 1.6); }
  ui() { this.tone('triangle', 660, 880, .1, .13); }
  win() { [523, 659, 784, 1047, 784, 1047, 1318].forEach((f, i) => { this.tone('triangle', f, f, .55, .15, i * .14); this.tone('sine', f * 2, f * 2, .4, .05, i * .14); }); }
  love() { [784, 988, 1319].forEach((f, i) => this.tone('sine', f, f, .25, .11, i * .09)); }
  purr() { for (let i = 0; i < 9; i++) this.tone('triangle', 62, 54, .07, .16, i * .085, .02); }
  tick() { this.tone('square', 1400, 1100, .03, .07); }
  lose() { [523, 466, 392, 311].forEach((f, i) => { this.tone('triangle', f, f, .7, .15, i * .32); this.tone('sine', f / 2, f / 2, .7, .1, i * .32); }); }
  ambient() { // 遠處街聲 + 暮蟬
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = 300; g.gain.value = .055; s.connect(f).connect(g).connect(this.out); s.start();
    const cicada = () => { if (c.state === 'running') for (let i = 0; i < 16; i++) this.tone('sine', 3650 + i * 7, 3600 + i * 7, .07, .009 * Math.sin((i + 1) / 17 * Math.PI), i * .1); this.ct = setTimeout(cicada, 6000 + Math.random() * 7000); }; cicada();
  }
  music() { // 五聲音階撥弦，慢慢隨機彈
    const S = [220, 246.9, 293.7, 329.6, 392, 440, 493.9, 587.3]; let i = 3; const play = () => { if (this.ctx.state === 'running') { i = Math.max(0, Math.min(7, i + Math.round((Math.random() - .5) * 4))); const f = S[i]; this.tone('triangle', f, f * .998, 1.5, .048); this.tone('sine', f * 2, f * 2, .8, .014); if (Math.random() < .35) this.tone('triangle', S[Math.max(0, i - 3)] / 2, S[Math.max(0, i - 3)] / 2, 2.2, .045); } this.mt = setTimeout(play, [420, 420, 840, 840, 1260][Math.floor(Math.random() * 5)]); }; play();
  }
}

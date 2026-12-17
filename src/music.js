// ───────── 樂曲 ─────────
// 一個音 = [第幾拍, 音高（MIDI，60 = 中央 C）, 長度（拍）, 力度]。改旋律只要改呢個檔案。
const CH = { D: [50, 57, 62, 66, 69], Bm: [47, 54, 59, 62, 66], G: [43, 50, 55, 59, 62], A: [45, 52, 57, 61, 64], 'F#m': [42, 49, 54, 57, 61], Em: [40, 47, 52, 55, 59] }; // 第一個 = 低音

function build({ bpm, chords, lead, parts, from = 0 }) { // chords 每個佔 4 拍
  const ev = []; const put = (b, i, m, d, v) => ev.push({ b, i, m, d, v }); parts(chords, put); for (const [i, oct, g] of lead.on) for (const [b, m, d = 1, v = .8] of lead.notes) put(b, i, m + oct, d, v * g);
  return { bpm, len: chords.length * 4, from, ev: ev.sort((a, b) => a.b - b.b) };
}

export const SONGS = {
  // 行街、主畫面：黃昏、慢慢行返屋企
  dusk: build({
    bpm: 76, chords: ['D', 'Bm', 'G', 'A', 'D', 'F#m', 'G', 'A', 'Bm', 'F#m', 'G', 'D', 'Em', 'G', 'A', 'A'],
    lead: { on: [['box', 0, .42]], notes: [[0, 78, 2], [2, 76], [3, 74], [4, 71, 3], [8, 74, 1.5], [9.5, 76, .5], [10, 78, 2], [12, 76, 3], [16, 81, 2], [18, 78], [19, 76], [20, 78, 3], [24, 74], [25, 76], [26, 71, 2], [28, 69, 3], [32, 74], [33, 76], [34, 78, 2], [36, 81, 2], [38, 78, 2], [40, 83, 1.5], [41.5, 81, .5], [42, 78], [43, 76], [44, 78, 3], [48, 76], [49, 78], [50, 79, 2], [52, 78], [53, 76], [54, 74, 2], [56, 76, 4], [61, 69], [62, 71], [63, 76]] },
    parts(ch, put) { ch.forEach((c, i) => { const n = CH[c], b = i * 4; put(b, 'bass', n[0], 3.6, .5); put(b, 'pad', n.slice(1, 4), 4.2, .3); [[0, 1], [1, 2], [1.5, 3], [2.5, 4], [3, 2]].forEach(([o, k], j) => { if ((i * 5 + j * 3) % 7 !== 3) put(b + o, 'koto', n[k], 1.5, j ? .3 : .42); }); }); },
  }),
  // 變返人：第 1 小節係爆發，之後由第 2 小節開始循環
  home: build({
    bpm: 112, from: 4, chords: ['D', 'G', 'A', 'F#m', 'Bm', 'G', 'A', 'D', 'D', 'G', 'A', 'F#m', 'Bm', 'Em', 'A', 'D', 'D'],
    lead: { on: [['flute', 0, .62], ['box', 12, .3]], notes: [
      [4, 83, 1.5], [5.5, 81, .5], [6, 79], [7, 81], [8, 81, 1.5], [9.5, 79, .5], [10, 78], [11, 76], [12, 78], [13, 81], [14, 85, 1.5], [15.5, 83, .5], [16, 83, 2.8], [19, 81, .5], [19.5, 83, .5],
      [20, 86, 1.5], [21.5, 83, .5], [22, 81], [23, 79], [24, 81], [25, 83, .5], [25.5, 81, .5], [26, 76], [27, 78, .5], [27.5, 79, .5], [28, 78, 1.5], [29.5, 76, .5], [30, 74, 2.8], [33, 69, .5], [33.5, 74, .5], [34, 76, .5], [34.5, 78, .5], [35, 81],
      [36, 83, .5], [36.5, 86, .5], [37, 83, .5], [37.5, 81, .5], [38, 79], [39, 81], [40, 81, 1.5], [41.5, 79, .5], [42, 78], [43, 76], [44, 78], [45, 81], [46, 85, 1.5], [47.5, 83, .5], [48, 86, 2.8], [51, 83], [52, 83], [53, 79], [54, 76], [55, 79], [56, 81, 1.5], [57.5, 83, .5], [58, 81], [59, 76], [60, 78, 1.5], [61.5, 76, .5], [62, 74, 4],
    ] },
    parts(ch, put) {
      [62, 66, 69, 74, 78, 81, 86, 90].forEach((m, i) => { put(i * .25, 'koto', m, 2, .62); put(i * .25 + .12, 'box', m + 12, 2, .26); }); put(0, 'taiko', 0, 1, 1); put(3, 'taiko', 0, 1, .5); put(3.5, 'taiko', 0, 1, .7);
      ch.forEach((c, i) => {
        const n = CH[c], b = i * 4; put(b, 'pad', [...n.slice(1), n[1] + 12], 4.15, i ? .5 : .8); put(b, 'bass', n[0], 1.8, .8); if (!i) return; put(b + 2, 'bass', n[0] + (i % 2 ? 7 : 12), .9, .6); put(b + 3, 'bass', n[0] + 7, .9, .55);
        [1, 2, 3, 4, 3, 2, 4, 3].forEach((k, j) => put(b + j * .5, 'koto', n[k] + (j > 5 ? 12 : 0), 1, j % 2 ? .3 : .42)); for (const [o, v] of [[0, .62], [1.5, .3], [2, .46], [3, .3], ...(i % 4 === 0 ? [[3.5, .5]] : [])]) put(b + o, 'taiko', 0, 1, v); for (let j = 0; j < 8; j++) put(b + j * .5, 'shaker', 0, 1, j % 2 ? .22 : .1);
      });
    },
  }),
};

// ───── 播放：預先排好未來半秒嘅音，循環 ─────
const NEAR = { koto: [50, 62, 74], bass: [38], box: [74, 86], flute: [76] };
export class Music {
  constructor(snd) { this.snd = snd; this.cur = null; }
  play(name, gain = 1, fade = .8) { // 同一首就繼續播
    if (this.cur?.name === name) return; this.stop(fade); const { ctx } = this.snd; if (!ctx || !this.snd.ready) return; const g = ctx.createGain(); g.gain.value = gain; g.connect(this.snd.bus.music); this.cur = { name, g, s: SONGS[name], t0: ctx.currentTime + .03, i: 0, off: 0 }; this.run();
  }
  stop(fade = .8) { const c = this.cur; this.cur = null; clearTimeout(this.timer); if (!c) return; const t = this.snd.ctx.currentTime; c.g.gain.setTargetAtTime(0, t, fade / 4); setTimeout(() => c.g.disconnect(), fade * 1500 + 400); }
  run(ahead = .5) {
    const c = this.cur; clearTimeout(this.timer); if (!c) return; const now = this.snd.ctx.currentTime, s = c.s, beat = 60 / s.bpm; for (;;) { if (c.i >= s.ev.length) { c.i = s.ev.findIndex(e => e.b >= s.from); c.off += s.len - s.from; } const e = s.ev[c.i], t = c.t0 + (e.b + c.off) * beat; if (t > now + ahead) break; c.i++; if (t > now - .1) this.note(e, Math.max(t, now), beat, c.g); } // 遲咗太多嘅音就跳過，唔好一嚿出
    this.timer = setTimeout(() => this.run(), 120);
  }
  note({ i, m, d, v }, t, beat, out) {
    if (i === 'pad') return this.pad(m, t, d * beat, v, out); const o = { at: t, v, out }; if (i === 'taiko' || i === 'shaker') return this.snd.play(i, { ...o, v: v * (i === 'taiko' ? .75 : .5), send: .12 });
    const k = NEAR[i].reduce((a, b) => Math.abs(b - m) < Math.abs(a - m) ? b : a); this.snd.play(i + k, { ...o, rate: Math.pow(2, (m - k) / 12), exact: true, send: i === 'bass' ? 0 : .34, pan: i === 'koto' ? -.28 : i === 'box' ? .3 : 0, hold: i === 'flute' ? d * beat * .94 : i === 'bass' ? d * beat : 0 });
  }
  pad(ms, t, s, v, out) { // 弦樂墊底
    const c = this.snd.ctx, f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.Q.value = .4; f.frequency.setValueAtTime(700, t); f.frequency.linearRampToValueAtTime(1500, t + s * .5); f.frequency.linearRampToValueAtTime(800, t + s + .4); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * .075, t + Math.min(.35, s * .3)); g.gain.setValueAtTime(v * .075, t + s); g.gain.linearRampToValueAtTime(0, t + s + .5); f.connect(g); g.connect(out); this.snd.wet(g, .5);
    for (const m of ms) for (const k of [-7, 6]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 440 * Math.pow(2, (m - 69) / 12); o.detune.value = k; o.connect(f); o.start(t); o.stop(t + s + .55); o.onended = () => o.disconnect(); }
  }
}

// ───────── 聲音素材：開遊戲時用程式算好每段波形，之後由 audio.js 播放 ─────────
// 純計算，唔掂 WebAudio，所以可以喺 node 度直接行嚟睇波形。每個名對應一個或者幾個版本，播嗰陣隨機揀。
export const SR = 44100;
const TAU = Math.PI * 2;
let seed = 20261217; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, nz = () => rnd() * 2 - 1;

// ───── 基本工具 ─────
const make = (s, f) => { const b = new Float32Array(Math.round(s * SR)); if (f) for (let i = 0; i < b.length; i++) b[i] = f(i / SR, i); return b; };
const add = (b, s, at = 0, g = 1) => { const o = Math.round(at * SR), n = Math.min(s.length, b.length - o); for (let i = 0; i < n; i++) b[o + i] += s[i] * g; return b; };
const ad = (t, a, d) => t < a ? t / a : Math.exp(-(t - a) / d); // 起音 a 秒，之後每 d 秒跌到 37%
function line(pts) { // 折線：[[時間, 值（數字或者陣列）], ...]
  return (t) => { let i = 0; while (i < pts.length - 2 && t > pts[i + 1][0]) i++; const [a, u] = pts[i], [b, v] = pts[i + 1], k = Math.max(0, Math.min(1, (t - a) / (b - a))); return Array.isArray(u) ? u.map((x, j) => x + (v[j] - x) * k) : u + (v - u) * k; };
}
class Biquad {
  constructor(type, f, q = .7) { this.x1 = this.x2 = this.y1 = this.y2 = 0; this.set(type, f, q); }
  set(type, f, q) {
    const w = TAU * Math.min(f, SR * .45) / SR, c = Math.cos(w), a = Math.sin(w) / (2 * q), n = 1 + a;
    if (type === 'low') { this.b0 = this.b2 = (1 - c) / 2 / n; this.b1 = (1 - c) / n; } else if (type === 'high') { this.b0 = this.b2 = (1 + c) / 2 / n; this.b1 = -(1 + c) / n; } else { this.b0 = a / n; this.b1 = 0; this.b2 = -a / n; }
    this.a1 = -2 * c / n; this.a2 = (1 - a) / n;
  }
  run(x) { const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2; this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; return this.y1 = y; }
}
function filt(b, type, f, q) { // f 可以係數字，或者隨時間變嘅函數
  const move = typeof f === 'function', k = new Biquad(type, move ? f(0) : f, q); for (let i = 0; i < b.length; i++) { if (move && i % 32 === 0) k.set(type, f(i / SR), q); b[i] = k.run(b[i]); } return b;
}
const drive = (b, k) => { for (let i = 0; i < b.length; i++) b[i] = Math.tanh(b[i] * k); return b; };
function done(b, peak = .9) { // 拉到指定音量，頭尾收細，避免「噗」一聲
  let m = 1e-6; for (const v of b) m = Math.max(m, Math.abs(v)); const n = b.length, e = Math.min(n >> 2, 260); for (let i = 0; i < n; i++) b[i] *= peak / m * Math.min(1, (n - 1 - i) / e); return b;
}
const unit = (b) => { let m = 1e-6; for (const v of b) m = Math.max(m, Math.abs(v)); for (let i = 0; i < b.length; i++) b[i] /= m; return b; }; // 最大值變做 1，之後先好夾比例
const puff = (s, a, d, type, f, q) => unit(filt(make(s, t => nz() * ad(t, a, d)), type, f, q)); // 一下噪音
function thump(s, f0, f1, k, d) { let p = 0; return make(s, t => { p += TAU * (f1 + (f0 - f1) * Math.exp(-t / k)) / SR; return Math.sin(p) * ad(t, .0015, d); }); } // 低頻撞擊：音高急跌
function modes(s, list) { // 敲落硬物：幾個會慢慢靜落去嘅共鳴 [頻率, 音量, 衰減秒]
  const b = make(s); for (const [f, g, d] of list) { const r = Math.exp(-1 / (d * SR)), w = TAU * f / SR, c = 2 * r * Math.cos(w), r2 = r * r; let y1 = 0, y2 = -Math.sin(w) * g / r; for (let i = 0; i < b.length; i++) { const y = c * y1 - r2 * y2; y2 = y1; y1 = y; b[i] += y; } } return b;
}
function pluck(f, s, bright, loss) { // 撥弦：一小段噪音喺「弦」上面來回，越行越暗
  const N = SR / f - .5, n = Math.floor(N), fr = N - n, d = new Float32Array(n + 2), e = new Biquad('low', bright, .6), b = make(s); for (let i = 0; i < n; i++) d[i] = e.run(nz()); const c = d.slice(), pk = Math.floor(n * .18); for (let i = 0; i < n; i++) d[i] = c[i] - c[(i + n - pk) % n] * .85;
  let i = 0, last = 0; const L = n + 1; d[n] = 0; for (let k = 0; k < b.length; k++) { const a = d[(i + 1) % L], x = d[i] * fr + a * (1 - fr); b[k] = x; d[i] = loss * (x * .5 + last * .5); last = x; i = (i + 1) % L; } return b;
}
function curve(pts) { // 同 line() 一樣寫法，但係行順滑曲線：真動物把聲唔會突然轉角
  const v = pts.map(p => [p[1]].flat()), T = pts.map(p => p[0]), n = T.length, sl = v[0].map((_, j) => T.slice(1).map((t, i) => (v[i + 1][j] - v[i][j]) / (t - T[i]))), m = sl.map(d => T.map((_, i) => i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]))), one = !Array.isArray(pts[0][1]);
  return (t) => { let i = 0; while (i < n - 2 && t > T[i + 1]) i++; const h = T[i + 1] - T[i], k = Math.max(0, Math.min(1, (t - T[i]) / h)), k2 = k * k, k3 = k2 * k, r = v[i].map((u, j) => u * (2 * k3 - 3 * k2 + 1) + m[j][i] * h * (k3 - 2 * k2 + k) + v[i + 1][j] * (3 * k2 - 2 * k3) + m[j][i + 1] * h * (k3 - k2)); return one ? r[0] : r; };
}
// 動物把聲：逐個泛音加埋，每個泛音幾大聲由口腔共鳴（F）同張口幅度（open，0 = 合埋口，1 = 擘大口）決定。
// f0 音高、amp 音量、breath 氣聲、rough 沙啞（音高快速亂震）、sub 半頻（叫得用力嗰種「爆聲」）、shake 自然顫音 [每秒幾次, 幅度]、top 高頻共鳴（細隻動物高啲）
function voice(s, { f0, amp, open, F, breath = () => .05, rough = () => 0, sub = () => 0, shake = [6, .006], top = [4900, 7000, 9300] }) {
  const B = 64, b = make(s), M = 96, g = [0, 1, 2, 3].map(() => new Float64Array(M + 1)), lim = 12500, hiss = [0, 1, 2, 3].map(() => new Biquad('band', 2000, 3)), air = new Biquad('high', 2600, .6), fast = new Biquad('low', 170, .6), slow = new Biquad('low', 9, .6), flut = new Biquad('low', 38, .6); let [pr, pi, qr, qi] = g, ph = rnd(), vib = rnd() * 6;
  const aim = (t) => { // 呢一刻每個半泛音嘅大細同相位
    const f = f0(t) / 2, o = Math.max(0, Math.min(1, open(t))), fm = [...F(t), ...top], cut = 900 * Math.pow(14, o), su = sub(t);
    for (let m = 1; m <= M; m++) {
      const x = m * f; if (x > lim) { qr[m] = qi[m] = 0; continue; } let re = 1, im = 0; for (let k = 0; k < fm.length; k++) { const u = x / fm[k], a = 1 - u * u, c = u * ((90 + fm[k] * .055) * (1.25 - .25 * o)) / fm[k], d = a * a + c * c, r = (re * a + im * c) / d; im = (im * a - re * c) / d; re = r; }
      const w = 2 / m / Math.sqrt(1 + (x / cut) ** 2) * (1 + (x / 2300) ** 2) * Math.min(1, (lim - x) / 2500) * (m & 1 ? su : 1); qr[m] = re * w; qi[m] = im * w;
    }
    hiss.forEach((h, k) => h.set('band', fm[k + 1], 3.2)); return Math.min(M, Math.ceil(lim / f));
  };
  aim(0); for (let i = 0; i < b.length; i += B) {
    [pr, qr] = [qr, pr]; [pi, qi] = [qi, pi]; const t = i / SR, n = aim((i + B) / SR), f = f0(t), A0 = amp(t), A1 = amp(t + B / SR), br = breath(t), ro = rough(t), o = open(t);
    for (let j = 0; j < B && i + j < b.length; j++) {
      const k = j / B, z = nz(), w = fast.run(nz()) * 2.6 * ro + slow.run(nz()) * .55; vib += TAU * shake[0] / SR; ph += f * (1 + w + Math.sin(vib) * shake[1]) / SR / 2; const th = TAU * ph, c2 = 2 * Math.cos(th); let s1 = Math.sin(th), s0 = 0, c1 = c2 / 2, c0 = 1, y = 0;
      for (let m = 1; m <= n; m++) { y += (pr[m] + (qr[m] - pr[m]) * k) * s1 + (pi[m] + (qi[m] - pi[m]) * k) * c1; let q = c2 * s1 - s0; s0 = s1; s1 = q; q = c2 * c1 - c0; c0 = c1; c1 = q; }
      const gate = .45 + .55 * Math.max(0, Math.cos(2 * th)); let h = 0; for (const q of hiss) h += q.run(z); h = (h + air.run(z) * .25) * br * gate * (.3 + o) * 3.2; b[i + j] = (y + h) * (A0 + (A1 - A0) * k) * (1 + flut.run(nz()) * (.7 + ro * 2.5));
    }
  }
  return filt(b, 'high', 170, .7);
}
// 口形：m（合口）、i、a、o、u —— 貓條聲道短，共鳴比人高好多
const CAT = { m: [420, 1700, 3000], i: [620, 2650, 3700], e: [1280, 2450, 3700], a: [1180, 1950, 3500], o: [820, 1350, 3150], u: [520, 1050, 2950] };
const DOG = { m: [330, 950, 2200], a: [860, 1480, 2550], o: [640, 1080, 2350], u: [420, 880, 2250] }, SNOUT = [3500, 4700, 6300];
// 一聲貓叫：T = 幾長，p = 音高倍數，表入面嘅時間係 0–1
const cat = (T, p, o) => voice(T, { ...o, ...Object.fromEntries(['f0', 'amp', 'open', 'F', 'breath', 'rough', 'sub'].filter(k => o[k]).map(k => { const c = curve(o[k].map(([t, v]) => [t * T, k === 'f0' ? v * p : k === 'F' ? CAT[v] : v])); return [k, c]; })) });
const woof = (T, p, o) => voice(T, { // 一聲狗吠：嘴一擘一合，中間最沙
  top: SNOUT, shake: [9, .01], f0: curve([[0, 300 * p], [.022, 430 * p], [.055, 560 * p * o], [.1, 520 * p * o], [T * .75, 370 * p], [T, 250 * p]]), amp: curve([[0, 0], [.007, .55], [.028, 1], [.085, .85], [T * .68, .25], [T, 0]]), open: curve([[0, .12], [.03, .85], [.08, 1], [T * .7, .4], [T, .08]]),
  F: curve([[0, DOG.u], [.032, DOG.a], [.085, DOG.a], [T * .7, DOG.o], [T, DOG.u]]), breath: curve([[0, .5], [.03, .3], [.09, .34], [T * .7, .75], [T, 1]]), rough: curve([[0, .35], [.03, .2], [.07, .5], [T * .6, .6], [T, .3]]), sub: curve([[0, .1], [.04, .25], [.08, .6], [T * .6, .5], [T, .1]]),
});

// ───── 食魚乾：一啖 = 好多粒細碎嘅爆裂聲 + 牙骨傳嚟嘅低音 ─────
function crunch(s, n, lo, hi, wet) {
  const b = make(s + .07); for (let k = 0; k < n; k++) { const t = s * Math.pow(rnd(), 1.7), f = lo * Math.pow(hi / lo, rnd()), a = (.2 + .8 * rnd() ** 3) * Math.exp(-t / s * 1.3), d = .0012 + .0045 * rnd(), o = Math.round(t * SR), m = Math.round(d * 6 * SR), ph = rnd() * 6; for (let i = 0; i < m && o + i < b.length; i++) { const u = i / SR; b[o + i] += a * Math.exp(-u / d) * (nz() * .65 + Math.sin(TAU * f * u + ph) * .6); } }
  const bone = unit(filt(b.slice(), 'band', 520, .8)); filt(b, 'high', 450, .7); if (wet) filt(b, 'low', wet, .7); unit(b); add(b, bone, 0, wet ? .6 : .42); add(b, thump(.06, 330, 130, .01, .013), 0, wet ? .3 : .34); return done(drive(b, 1.5));
}

// ───── 全部聲音 ─────
const LIST = {
  // 食嘢
  bite: [() => crunch(.12, 90, 1700, 7600), () => crunch(.1, 75, 2000, 8200), () => crunch(.13, 100, 1500, 7000)],
  chew: [() => crunch(.08, 34, 900, 3600, 3400), () => crunch(.09, 30, 800, 3000, 2900), () => crunch(.07, 28, 1000, 3800, 3200)],
  // 貓聲（meow、yelp、trill、bark 平時會換做 sounds/ 入面嘅真錄音，載入唔到先用呢啲）
  meow: [ // 四種：標準「喵嗚」、短短一聲、拖長嚟撒嬌、開頭有「咕嚕」
    () => done(cat(.78, 1, { f0: [[0, 490], [.12, 570], [.32, 690], [.52, 715], [.78, 600], [1, 420]], amp: [[0, 0], [.07, .3], [.2, .55], [.38, 1], [.58, .9], [.8, .42], [1, 0]], open: [[0, .02], [.1, .08], [.22, .4], [.42, 1], [.62, .7], [.82, .2], [1, .03]], F: [[0, 'm'], [.1, 'm'], [.2, 'i'], [.42, 'a'], [.64, 'o'], [.85, 'u'], [1, 'u']], breath: [[0, .04], [.4, .06], [1, .16]], rough: [[0, .02], [.45, .05], [1, .03]], sub: [[0, 0], [.4, .05], [1, 0]] })),
    () => done(cat(.46, 1.14, { f0: [[0, 560], [.2, 690], [.5, 740], [1, 560]], amp: [[0, 0], [.1, .4], [.35, 1], [.6, .8], [1, 0]], open: [[0, .03], [.14, .25], [.42, .85], [.75, .4], [1, .04]], F: [[0, 'm'], [.14, 'i'], [.42, 'e'], [.72, 'a'], [1, 'u']], breath: [[0, .05], [1, .12]] })),
    () => done(cat(1.02, .93, { f0: [[0, 500], [.1, 590], [.28, 700], [.45, 690], [.62, 735], [.82, 590], [1, 400]], amp: [[0, 0], [.06, .35], [.2, .6], [.36, 1], [.6, .95], [.8, .4], [1, 0]], open: [[0, .02], [.08, .08], [.2, .5], [.38, .95], [.62, .8], [.82, .22], [1, .03]], F: [[0, 'm'], [.08, 'm'], [.18, 'i'], [.36, 'e'], [.56, 'a'], [.76, 'o'], [1, 'u']], breath: [[0, .04], [.5, .07], [1, .2]], rough: [[0, .02], [.5, .1], [1, .04]], sub: [[0, 0], [.5, .14], [.8, 0], [1, 0]], shake: [7, .012] })),
    () => { const b = make(.98); add(b, unit(cat(.24, 1, { f0: [[0, 330], [1, 470]], amp: [[0, 0], [.3, 1], [.8, .7], [1, 0]], open: [[0, .06], [1, .12]], F: [[0, 'm'], [1, 'm']], shake: [26, .05] }).map((v, i) => v * (.35 + .65 * Math.sin(Math.PI * 26 * i / SR) ** 2))), 0, .34); return done(add(b, unit(cat(.76, 1.03, { f0: [[0, 470], [.28, 680], [.5, 720], [.76, 610], [1, 430]], amp: [[0, 0], [.1, .34], [.36, 1], [.56, .9], [.8, .4], [1, 0]], open: [[0, .1], [.2, .45], [.4, 1], [.62, .65], [.84, .18], [1, .03]], F: [[0, 'm'], [.16, 'i'], [.38, 'a'], [.62, 'o'], [1, 'u']], breath: [[0, .05], [1, .15]], rough: [[0, .03], [1, .03]] })), .19)); },
  ],
  yelp: [1, 1.1].map(p => () => done(drive(unit(cat(.36, p, { f0: [[0, 700], [.12, 1080], [.35, 1010], [.7, 860], [1, 560]], amp: [[0, 0], [.03, .9], [.2, 1], [.5, .8], [1, 0]], open: [[0, .4], [.1, 1], [.5, .95], [1, .2]], F: [[0, 'i'], [.14, 'a'], [.55, 'a'], [1, 'o']], breath: [[0, .25], [.4, .22], [1, .4]], rough: [[0, .2], [.25, .4], [.6, .5], [1, .2]], sub: [[0, .1], [.3, .6], [.7, .5], [1, 0]] })), 1.7))),
  trill: [1, 1.12].map(p => () => done(cat(.34, p, { f0: [[0, 400], [.5, 510], [1, 700]], amp: [[0, 0], [.12, .9], [.7, 1], [1, 0]], open: [[0, .05], [.6, .14], [1, .35]], F: [[0, 'm'], [.6, 'm'], [1, 'i']], shake: [25, .04] }).map((v, i) => v * (.3 + .7 * Math.sin(Math.PI * 25 * i / SR) ** 2)))),
  purr: [() => { const b = make(1.1), f = 25; for (let k = 0; k < 1.02 * f; k++) { const g = .7 + .3 * rnd(), o = (k + nz() * .06) / f; add(b, puff(.05, .003, .01, 'band', 270 + rnd() * 50, 1), Math.max(0, o), g * .8); add(b, puff(.04, .002, .006, 'band', 700, 1.2), Math.max(0, o), g * .4); add(b, thump(.05, 80, 52, .01, .014), Math.max(0, o), g * .35); } return done(b.map((v, i) => v * Math.sin(Math.PI * Math.min(1, i / b.length)) ** .5)); }],
  // 郁動
  paw: [0, 1, 2, 3].map(k => () => done(add(puff(.07, .004, .012, 'low', 520 + k * 60, .8), puff(.03, .001, .003, 'band', 3200 + k * 300, 1.5), .004, .22))),
  jump: [0, 1].map(k => () => done(add(filt(make(.26, t => nz() * Math.sin(Math.PI * Math.min(1, t / .25)) ** 1.6), 'band', t => 500 + 1500 * Math.sin(Math.PI * Math.min(1, t / .24)) + k * 160, .9), thump(.1, 150, 80, .02, .025), 0, .22))),
  land: [0, 1].map(k => () => { const b = make(.22); for (const [o, g] of [[0, 1], [.032 + k * .008, .65]]) { add(b, thump(.14, 240, 75, .014, .026), o, g * .5); add(b, puff(.09, .002, .014, 'band', 620, .7), o, g * .8); add(b, puff(.05, .001, .006, 'band', 2300, .8), o, g * .3); } return done(b); }),
  metal: [() => { const b = add(modes(.6, [[96, .8, .07], [172, .6, .12], [287, .7, .16], [431, .7, .14], [688, .5, .11], [1130, .34, .09], [1790, .2, .06]]), thump(.16, 160, 70, .014, .04), 0, .7); return done(drive(add(b, puff(.05, .001, .006, 'band', 2400, .8), 0, .6), 1.1)); }],
  carton: [() => { const b = add(modes(.3, [[128, .5, .035], [235, .7, .034], [382, .7, .026], [640, .45, .018]]), puff(.08, .001, .012, 'band', 1150, .8), 0, .8); for (let i = 0; i < 11; i++) add(b, puff(.02, .001, .0022, 'band', 2200 + rnd() * 2600, 1.2), .03 + rnd() * .17, .12 + rnd() * .3); return done(b); }],
  wood: [() => done(add(modes(.3, [[192, .5, .045], [408, .8, .042], [782, .6, .028], [1390, .35, .018]]), puff(.05, .001, .005, 'band', 1800, .8), 0, .4))],
  rustle: [() => { const b = make(.75); for (let i = 0; i < 46; i++) { const t = Math.pow(rnd(), 1.3) * .66; add(b, puff(.045, .003, .004 + rnd() * .011, 'band', 1100 + rnd() * 3200, 1), t, (.25 + rnd() * .75) * (1 - t * .9)); } add(b, modes(.2, [[226, .6, .035], [431, .5, .026]]), 0, .8); add(b, modes(.2, [[260, .6, .03]]), .13, .6); return done(b); }],
  slide: [() => done(add(filt(make(.95, t => nz() * Math.min(1, t / .1) * Math.max(0, 1 - t / .95) ** .5), 'band', t => 700 + 2300 * t, .8), filt(make(.95, t => nz() * Math.min(1, t / .1) * Math.max(0, 1 - t / .95)), 'band', 330, 2.5), 0, .8))],
  bump: [() => done(add(thump(.16, 260, 85, .018, .03), puff(.07, .002, .014, 'band', 560, .7), 0, .9))],
  // 路人、單車、狗
  step: [0, 1, 2, 3].map(k => () => { const b = make(.2), o = .062 + k * .006; add(b, thump(.09, 210 + k * 14, 85, .01, .017), 0, .5); add(b, puff(.06, .001, .009, 'band', 680 + k * 80, .9), 0, .75); add(b, puff(.04, .0006, .003, 'high', 2600, .7), 0, .4); add(b, puff(.09, .012, .02, 'band', 2300 + k * 260, .7), o, .26); add(b, thump(.06, 180, 90, .01, .01), o, .16); return done(b); }),
  hit: [0, 1].map(k => () => { const b = make(.42); add(b, thump(.4, 205 - k * 18, 46, .03, .075), 0, .75); add(b, thump(.14, 620 - k * 60, 170, .018, .03), 0, .7); add(b, puff(.12, .0008, .02, 'band', 1250 + k * 200, .6), 0, .95); add(b, puff(.2, .003, .04, 'band', 460, .8), 0, .55); add(b, puff(.16, .03, .03, 'band', 3000, .8), .03, .2); return done(drive(b, 2.4)); }),
  bell: [() => { const b = make(1.5), hit = modes(1.25, [[2093, .8, .42], [2101, .6, .4], [4390, .42, .24], [4412, .3, .22], [5630, .3, .16], [7790, .18, .09], [10150, .1, .05]]); add(hit, puff(.02, .0004, .002, 'high', 4000, .7), 0, .5); for (const [o, g] of [[0, .75], [.072, .55], [.15, 1]]) add(b, hit, o, g); return done(b); }],
  bark: [[.21, 1, 1], [.19, 1.05, 1.07], [.24, .95, 1], [.2, 1, .93]].map(([T, p, o]) => () => done(drive(unit(add(woof(T, p, o), thump(.07, 300, 150, .014, .018), .004, .12)), 1.9))),
  pant: [() => { const b = make(1.02); for (let i = 0; i < 5; i++) { const e = i % 2, n = make(.2, t => nz() * Math.sin(Math.PI * Math.min(1, t / (e ? .15 : .19)) ** .7) ** 1.6), m = make(.2); for (const [f, g] of e ? [[1500, .7], [2900, .5], [4600, .25]] : [[720, 1], [1500, .7], [2500, .35]]) add(m, filt(n.slice(), 'band', f * (.95 + rnd() * .1), 2.2), 0, g); add(b, m, i * .2 + rnd() * .012, e ? .5 : .9 + rnd() * .1); } return done(b); }],
  // 介面
  ui: [() => done(add(modes(.16, [[880, .6, .035], [1760, .22, .02], [2637, .1, .012]]), puff(.02, .0005, .003, 'band', 1900, 1), 0, .6))],
  tick: [() => done(modes(.1, [[1180, 1, .016], [2480, .45, .009], [3900, .2, .005]]))],
  // 魔法、結局
  boom: [() => { const b = thump(2.2, 120, 32, .09, .55); for (let i = 0; i < b.length; i++) b[i] *= .7; add(b, thump(.5, 420, 95, .035, .09), 0, .7); add(b, puff(1.1, .002, .16, 'band', 800, .5), 0, .85); add(b, puff(2.2, .006, .42, 'high', 5200, .7), 0, .26); return done(drive(b, 2)); }],
  riser: [() => { const s = 1.2, b = filt(make(s, t => nz() * (t / s) ** 2.4), 'band', t => 320 * Math.pow(22, t / s), 1.2); for (const [f, g] of [[146.8, .2], [220, .16], [293.7, .12]]) { let p = 0; add(b, make(s, t => { p += f * Math.pow(2, t / s * 2) / SR; return (Math.sin(TAU * p) + .4 * Math.sin(TAU * 2 * p)) * (t / s) ** 2 * (.7 + .3 * Math.sin(TAU * t * (6 + t * 14))); }), 0, g); } return done(b); }],
  shimmer: [() => { const b = make(2.6); for (let i = 0; i < 74; i++) { const t = Math.pow(rnd(), 1.5) * 1.9, f = [1174.7, 1480, 1760, 2349.3, 2960, 3520, 4698.6][Math.floor(rnd() * 7)]; add(b, modes(.6, [[f, 1, .13 + rnd() * .12], [f * 2.76, .2, .05]]), t, (.2 + rnd() * .8) * (1 - t / 2.3)); } return done(b); }],
  whoosh: [() => done(filt(make(2.8, t => nz() * Math.sin(Math.PI * Math.min(1, t / 2.75)) ** 1.8), 'band', t => 260 + 900 * Math.sin(Math.PI * Math.min(1, t / 2.2)) ** 2, .7))],
  gong: [() => { const f = 116.5, b = modes(6, [[f * .5, .35, 2.4], [f, 1, 2.2], [f + .9, .7, 2.1], [f * 2.01, .8, 1.5], [f * 2.4, .7, 1.3], [f * 2.98, .55, .95], [f * 4.07, .42, .7], [f * 5.33, .28, .4], [f * 6.9, .16, .2]]); add(b, thump(.3, 150, 60, .02, .06), 0, .7); add(b, puff(.08, .001, .012, 'low', 1400, .7), 0, .6); return done(drive(b, .9)); }],
  cicada: [() => { let p = 0, q = 0; return done(make(3.6, t => { const k = t / 3.6, f = 4150 - 260 * k; p += f / SR; q += (12.5 - 5 * k) / SR; return (Math.sin(TAU * p) + .35 * Math.sin(TAU * p * 1.503) + nz() * .12) * Math.max(0, Math.sin(TAU * q)) ** .7 * Math.sin(Math.PI * k) ** .8; })); }],
  // 樂器（數字 = 取樣嘅音高，MIDI）
  koto50: [() => done(pluck(146.83, 2.6, 3600, .9972))], koto62: [() => done(pluck(293.66, 2.2, 5200, .9962))], koto74: [() => done(pluck(587.33, 1.7, 7600, .9945))],
  bass38: [() => done(add(pluck(73.42, 2.2, 900, .9965), make(2.2, t => Math.sin(TAU * 73.42 * t) * ad(t, .006, .5) + .35 * Math.sin(TAU * 146.83 * t) * ad(t, .006, .35) + .2 * Math.sin(TAU * 220.25 * t) * ad(t, .004, .2)), 0, .7))],
  box74: [() => done(add(modes(1.8, [[587.33, 1, .42], [1174.66, .28, .24], [1762, .1, .16], [3670, .16, .045]]), puff(.02, .0005, .002, 'band', 3000, 1), 0, .12))], box86: [() => done(add(modes(1.4, [[1174.66, 1, .3], [2349.3, .2, .16], [6400, .12, .03]]), puff(.02, .0005, .002, 'band', 4200, 1), 0, .1))],
  flute76: [() => { const air = new Biquad('band', 1320, 3); let p = 0; return done(make(3.2, t => { const v = Math.min(1, Math.max(0, (t - .22) / .4)), vb = Math.sin(TAU * 5.1 * t) * v; p += 659.26 * (1 + vb * .0048 - .022 * Math.exp(-t / .03)) / SR; const w = TAU * p; return (Math.sin(w) + (.34 + vb * .05) * Math.sin(2 * w) + .13 * Math.sin(3 * w) + .05 * Math.sin(4 * w)) * (.9 + vb * .07) * ad(t, .045, 9) + air.run(nz()) * (.16 + .5 * Math.exp(-t / .04)); })); }],
  taiko: [() => done(drive(add(add(thump(.8, 150, 72, .03, .17), modes(.5, [[163, .45, .12], [251, .35, .08], [378, .2, .05]])), puff(.06, .0008, .009, 'band', 900, .6), 0, .65), 1.8))],
  shaker: [0, 1].map(k => () => done(puff(.09, .012, .016, 'high', 5200 + k * 700, .8))),
};

export function* synth() { // 逐個計，畀叫嘅人中間可以抖抖，唔會鎖死畫面
  const out = {}; for (const k in LIST) { out[k] = []; for (const f of LIST[k]) { out[k].push(f()); yield out; } } return out;
}

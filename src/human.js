import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { merge, sculpt, smin, smax, ell, cap, mix, ss } from './cat.js';

// 主角嘅人形（正面 = +z）。加一個人：寫一個 function 交返幾何體，再喺最底嘅 PEOPLE 加一行，lang.js 加個名。
const C = (h) => new THREE.Color(h), tmp = new THREE.Color();

// ───── 開場：カメラに背を向けて月を見上げる、仕事帰りの会社員（正面 = +z）─────
function jacket(x, y, z) {
  const a = Math.abs(x), b = z + ss(1.2, 1.5, y) * -.018 + .012; // 少し猫背
  let d = smin(ell(x, y - 1.25, b, .162, .22, .108), ell(x, y - .84, z, .172, .27, .128), .12); d = smin(d, cap(a, y, b, [.03, 1.445, 0], [.165, 1.4, 0], .05, .05), .06); d = smin(d, ell(x, y - 1.44, z + .012, .085, .055, .078), .04);
  let arm = smin(cap(a, y, z, [.188, 1.385, -.002], [.232, 1.12, -.022], .054, .046), cap(a, y, z, [.232, 1.12, -.022], [.25, .85, .035], .046, .037), .03); arm = smax(arm, .865 - y - (z - .03) * .2, .006);
  d = smax(d, .725 - y, .008); d = smax(d, -(Math.max(Math.abs(x) - .004 - (.88 - y) * .05, z + .02, y - .88)), .006); return smin(d, arm, .028); // すそ、背中の切れ込み（ベント）
}
const jacketFold = (x, y, z) => { const a = Math.abs(x), el = Math.exp(-(((y - 1.12) / .07) ** 2)) * ss(.17, .2, a), wa = Math.exp(-(((y - 1.06) / .09) ** 2)) * (1 - ss(.13, .18, a)), sh = Math.exp(-(((y - 1.3) / .07) ** 2)) * ss(.08, .16, a); return .0045 * el * Math.sin(y * 150 + z * 60) + .003 * wa * Math.sin(y * 85 + a * 45) + .003 * sh * Math.sin((y - a) * 95) - .0035 * Math.exp(-((x / .004) ** 2)) * (z < 0 ? 1 : 0); };
// 片足に重心をかけ、もう片方のひざを軽く曲げる
const LEGS = [[[-.083, .84, 0], [-.092, .47, .004], [-.098, .05, -.012]], [[.083, .84, 0], [.108, .475, .045], [.125, .05, .01]]];
function trousers(x, y, z) { let d = ell(x, y - .87, z, .145, .12, .108); for (const [h, k, f] of LEGS) d = smin(d, smin(cap(x, y, z, h, k, .088, .066), cap(x, y, z, k, f, .066, .058), .03), .025); return smax(d, .048 - y + z * .12, .006); }
const trouserFold = (x, y, z) => .004 * Math.exp(-(((y - .13) / .07) ** 2)) * Math.sin(y * 120 + z * 40 + x * 30) + .0035 * Math.exp(-(((y - .47) / .06) ** 2)) * Math.sin(y * 130 + z * 50) + .003 * Math.exp(-(((y - .76) / .05) ** 2)) * Math.sin((y + Math.abs(x)) * 110);
function shoe(x, y, z) { const d = smin(smin(ell(x, y - .036, z - .085, .046, .036, .078), ell(x, y - .045, z + .028, .039, .048, .056), .05), cap(x, y, z, [0, .036, -.03], [0, .032, .1], .037, .038), .03); return smax(d, -y, .003); }
function headSkin(x, y, z) { const a = Math.abs(x); let d = smin(ell(x, y - 1.635, z - .022, .076, .102, .092), ell(x, y - 1.578, z - .046, .05, .05, .055), .04); d = smin(d, cap(x, y, z, [0, 1.475, -.004], [0, 1.57, .012], .046, .048), .03); d = smin(d, cap(x, y, z, [0, 1.645, .108], [0, 1.612, .126], .008, .012), .012); return smin(d, smax(ell(a - .081, y - 1.625, z - .012, .012, .031, .02), -ell(a - .092, y - 1.63, z - .02, .008, .018, .01), .004), .006); }
const TUFTS = [[.004, 1.728, -.05, .026, 1.748, -.082], [.03, 1.68, -.07, .052, 1.655, -.1], [-.03, 1.67, -.07, -.05, 1.64, -.098], [-.03, 1.6, -.065, -.034, 1.563, -.074], [.005, 1.595, -.07, .006, 1.555, -.078], [.036, 1.6, -.062, .042, 1.565, -.068]];
function hairCap(x, y, z) { const a = Math.abs(x); let d = smin(ell(x, y - 1.668, z - .008, .087, .09, .1), ell(x, y - 1.612, z + .03, .07, .062, .052), .04); d = smax(d, -ell(x, y - 1.6, z - .13, .2, .1, .085), .012); d = smax(d, -ell(a - .088, y - 1.612, z - .018, .022, .04, .028), .008); for (const t of TUFTS) d = smin(d, cap(x, y, z, t.slice(0, 3), t.slice(3), .026, .005), .03); return d; } // もみあげ、耳まわり、寝ぐせ
const strands = (x, y, z) => { const w = Math.atan2(x, -z + .02); return .0016 * Math.sin(w * 24 + Math.sin(y * 45) * 1.4) + .0007 * Math.sin(w * 57 + y * 40); };
function hand(x, y, z, grip) { // 手首が原点、指は -y へ
  let d = smin(ell(x, y + .045, z, .017, .042, .036), cap(x, y, z, [0, .03, 0], [0, -.02, 0], .024, .023), .02);
  for (let i = 0; i < 4; i++) { const q = -.026 + i * .0175, l = [.058, .068, .064, .048][3 - i], m = grip ? [-.016, -.1, q] : [-.004, -.078 - l * .42, q * .95]; d = smin(d, cap(x, y, z, [0, -.075, q], m, .0098, .009), .006); d = smin(d, cap(x, y, z, m, grip ? [-.036, -.082, q] : [-.016, -.08 - l * .95, q * .9], .009, .0075), .004); }
  return smin(d, cap(x, y, z, [-.004, -.03, .03], grip ? [-.03, -.08, .03] : [-.014, -.075, .046], .0125, .009), .01);
}

const onto = (f, x, y) => { let z = .2; while (z > 0 && f(x, y, z) > 0) z -= .001; return z; }; // 正面から見た表面の奥行き
function panel(f, y0, y1, xc, w, off) { // 服の表面に沿わせた布（えり元、ネクタイ、合わせ目）。xc(t) = 中心、w(t) = 幅
  const g = new THREE.PlaneGeometry(1, 1, 6, 18), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getY(i) + .5, y = mix(y0, y1, t), x = xc(t) + p.getX(i) * w(t); p.setXYZ(i, x, y, onto(f, x, y) + off); } g.computeVertexNormals(); return g;
}
function face(lip, k = 1) { // k = 目の大きさ（子どもは大きめ）
  // 目、まゆ、口：顔の表面の位置を調べて貼りつける
  const at = (x, y) => onto(headSkin, x, y), E = (x, y, r, c, o = 0) => [new THREE.SphereGeometry(1, 14, 10), c, { p: [x, y, at(x, y) + o], s: r }], my = 1.581;
  return [...[-1, 1].flatMap(s => [E(s * .031, 1.641, [.0088 * k, .0128 * k, .005], '#2a1a16'), E(s * .031 + .003, 1.646, [.0028 * k, .0036 * k, .002], '#ffffff', .0045), [new THREE.CapsuleGeometry(.0024, .017, 3, 8), '#33221c', { p: [s * .033, 1.6685, at(.033, 1.6685) + .0005], r: [0, s * .35, Math.PI / 2 - s * .12] }], [new THREE.SphereGeometry(1, 12, 8), '#eba78d', { p: [s * .044, 1.605, at(.044, 1.605) - .0006], r: [0, s * .62, 0], s: [.0105, .0062, .0016] }]]), [new THREE.TorusGeometry(.0155, .0024, 6, 16, 1.9), lip, { p: [0, my + .011, at(0, my) + .0005], r: [.12, 0, -Math.PI / 2 - .95] }]];
}
// ───── 女性：長い髪、ジャケット、ひざ丈スカート（正面 = +z）─────
function blazer(x, y, z) {
  const a = Math.abs(x), b = z + ss(1.2, 1.5, y) * -.014 + .01; let d = smin(ell(x, y - 1.27, b, .138, .2, .098), ell(x, y - .9, z, .148, .2, .118), .1); d = smin(d, cap(a, y, b, [.03, 1.44, 0], [.142, 1.395, 0], .045, .043), .05); d = smin(d, ell(a - .055, y - 1.265, z - .06, .06, .062, .05), .04); d = smin(d, ell(x, y - 1.44, z + .012, .078, .05, .07), .04);
  let arm = smin(cap(a, y, z, [.168, 1.375, -.002], [.22, 1.12, -.02], .045, .038), cap(a, y, z, [.22, 1.12, -.02], [.25, .85, .035], .038, .031), .03); arm = smax(arm, .865 - y - (z - .03) * .2, .006); d = smax(d, .83 - y, .008); return smin(d, arm, .024);
}
const skirtR = (y) => mix(.182, .15, ss(.48, 1, y));
const skirt = (x, y, z) => { const r = skirtR(y); return smax(smax((Math.hypot(x, z / .78) - r) * .85, y - 1.0, .01), .475 - y, .006); };
const skirtFold = (x, y, z) => .0042 * Math.sin(Math.atan2(x, z) * 15) * (1 - ss(.55, .9, y));
const STANCE = [[[-.066, .6, 0], [-.07, .47, .006], [-.066, .075, -.02]], [[.066, .6, .01], [.078, .47, .03], [.084, .075, .012]]];
function bareLegs(x, y, z) { let d = 9; for (const [h, k, f] of STANCE) d = Math.min(d, smin(smin(cap(x, y, z, h, k, .06, .046), cap(x, y, z, k, f, .046, .027), .03), ell(x - k[0], y - .34, z - mix(k[2], f[2], .35) + .016, .038, .1, .042), .04)); return d; }
function pump(x, y, z) { let d = smin(ell(x, y - .032, z - .075, .036, .026, .062), ell(x, y - .058, z + .03, .029, .032, .042), .05); d = smax(d, -ell(x, y - .085, z - .012, .024, .034, .062), .006); return smax(Math.min(d, cap(x, y, z, [0, .05, -.048], [0, .0, -.05], .014, .0095)), -y, .003); }
function longHair(x, y, z) {
  const a = Math.abs(x); let d = smin(ell(x, y - 1.668, z - .006, .09, .092, .106), ell(x, y - 1.6, z + .035, .082, .09, .062), .05); d = smin(d, cap(x * .6, y, z * 1.05, [0, 1.6, -.045], [0, 1.315, -.085], .05, .05) , .05); // 頭、背中へ流れる髪
  d = smin(d, cap(a, y, z, [.078, 1.65, .03], [.087, 1.43, .035], .021, .011), .03); d = smax(d, -ell(x, y - 1.585, z - .13, .07, .098, .1), .014); d = smax(d, -ell(x, y - 1.47, z - .05, .062, .07, .09), .02); // 横の髪、顔まわり
  return smin(d, cap(x, y, z, [.02, 1.728, .085], [-.052, 1.688, .1], .016, .01), .02); // 前髪
}
function woman() {
  const wine = '#8f3348', skin = '#eabd98', stocking = '#c08a70', bagC = '#c98a4b', edge = '#7d4d24', cloth = (c, k = 1) => (x, y, z) => tmp.set(c).multiplyScalar(k + .05 * Math.sin(x * 420) * Math.sin(y * 60)).clone(), hx = .25, hy = .868, bx = hx - .01;
  const g = merge([
    [sculpt(blazer, [-.31, .8, -.16], [.31, 1.52, .16], .0155, cloth(wine), jacketFold), null], [sculpt(skirt, [-.2, .45, -.16], [.2, 1.02, .16], .0165, cloth('#2d2c40'), skirtFold), null], [sculpt(bareLegs, [-.14, .04, -.09], [.15, .68, .1], .0115, stocking), null],
    ...STANCE.map(([, , f], i) => [sculpt(pump, [-.05, -.012, -.085], [.05, .11, .15], .0085, '#5b1f2c'), null, { p: [f[0], 0, f[2]], r: [0, i ? .22 : -.08, 0] }]),
    [sculpt(headSkin, [-.105, 1.4, -.1], [.105, 1.76, .155], .0095, skin), null], [sculpt(longHair, [-.135, 1.23, -.17], [.135, 1.8, .14], .0098, (x, y) => tmp.set('#2c1812').lerp(C('#6e4129'), ss(1.3, 1.78, y) * .7).clone(), strands), null], ...face('#c8505a'),
    ...[-1, 1].map(s => [sculpt((x, y, z) => hand(x * s, y, z, s > 0), [-.06, -.16, -.055], [.06, .045, .07], .0068, skin), null, { p: [s * hx, hy, .035], s: [.9, .94, .9] }]),
    // ブラウスのえり、そで口、ボタン、小ぶりのバッグ
    [new THREE.CylinderGeometry(.055, .082, .07, 24, 1, true), '#fff4e2', { p: [0, 1.478, -.004], r: [.2, 0, 0] }], [panel(blazer, 1.27, 1.475, () => 0, t => .002 + t * .098, .003), '#fff4e2'], ...[-1, 1].map(s => [panel(blazer, 1.25, 1.472, t => s * (.004 + t * .062), t => .012 + .03 * Math.sin(Math.min(1, t * 1.15) * Math.PI * .8), .006), '#782838']), [panel(blazer, .84, 1.25, () => .004, () => .0035, .002), '#5f1e2c'], ...[-1, 1].map(s => [new THREE.CylinderGeometry(.029, .029, .028, 16), '#fff4e2', { p: [s * hx, .855, .034], r: [-.2, 0, 0] }]), ...[1.08, 1.0].map(y => [new THREE.SphereGeometry(.0075, 8, 6), '#e6c27a', { p: [-.014, y, onto(blazer, -.014, y) + .003] }]),
    [new RoundedBoxGeometry(.085, .18, .26, 3, .022), bagC, { p: [bx, .615, .035] }], [new RoundedBoxGeometry(.092, .075, .266, 3, .018), edge, { p: [bx, .672, .035] }], [new THREE.BoxGeometry(.1, .024, .03), '#e6c27a', { p: [bx, .64, .035] }], [new THREE.TorusGeometry(.066, .0072, 8, 20, Math.PI), edge, { p: [bx, .706, .035], r: [0, Math.PI / 2, 0] }],
  ]); return g.scale(.95, .95, .95);
}
function man() {
  const suit = '#2b3350', skin = '#e3b08a', tan = '#6a3f25', edge = '#3f2415', cloth = (k) => (x, y, z) => tmp.set(suit).multiplyScalar(k + .05 * Math.sin(x * 420) * Math.sin(y * 60)).clone(), B = (w, h, d) => new THREE.BoxGeometry(w, h, d), bag = new RoundedBoxGeometry(.095, .27, .39, 3, .018), hx = .25, hy = .868;
  const g = merge([
    [sculpt(jacket, [-.32, .69, -.17], [.32, 1.53, .17], .0165, cloth(1), jacketFold), null], [sculpt(trousers, [-.2, .02, -.15], [.22, 1.0, .16], .0175, cloth(.72), trouserFold), null],
    ...LEGS.map(([, , f], i) => [sculpt(shoe, [-.065, -.012, -.105], [.065, .115, .19], .0105, (x, y) => tmp.set(y < .018 ? '#0d0908' : '#2a1913').clone()), null, { p: [f[0], 0, f[2]], r: [0, i ? .3 : -.1, 0] }]),
    [sculpt(headSkin, [-.105, 1.4, -.1], [.105, 1.76, .155], .0095, skin), null], [sculpt(hairCap, [-.125, 1.53, -.135], [.125, 1.8, .13], .0092, (x, y) => tmp.set('#1b1614').lerp(C('#3d2c22'), ss(1.6, 1.78, y) * .5).clone(), strands), null],
    ...face('#b4655a'), ...[-1, 1].map(s => [sculpt((x, y, z) => hand(x * s, y, z, s > 0), [-.06, -.16, -.055], [.06, .045, .07], .0068, skin), null, { p: [s * hx, hy, .035] }]),
    // ワイシャツと上着のえり、そで口
    [new THREE.CylinderGeometry(.06, .082, .09, 24, 1, true), '#f2eee4', { p: [0, 1.483, -.008], r: [.16, 0, 0] }], [new THREE.CylinderGeometry(.068, .098, .075, 28, 1, true, .6, Math.PI * 2 - 1.2), '#27304c', { p: [0, 1.472, -.012], r: [.16, 0, 0] }], [new THREE.TorusGeometry(.0655, .0042, 6, 28, Math.PI * 2 - 1.2), '#27304c', { p: [0, 1.509, -.006], r: [Math.PI / 2 + .16, 0, Math.PI / 2 + .6] }], ...[-1, 1].map(s => [new THREE.CylinderGeometry(.0335, .0335, .03, 16), '#f2eee4', { p: [s * hx, .853, .034], r: [-.2, 0, 0] }]),
    // 胸もとのシャツ、ネクタイ、下えり、合わせ目、ボタン
    [panel(jacket, 1.2, 1.475, () => 0, t => .002 + t * .112, .003), '#f2eee4'], [panel(jacket, 1.205, 1.455, () => 0, t => .006 + .03 * (1 - t) * ss(0, .12, t) + .012, .0065), '#a3402f'], [panel(jacket, 1.45, 1.478, () => 0, () => .026, .009), '#8c3426'], ...[-1, 1].map(s => [panel(jacket, 1.17, 1.472, t => s * (.004 + t * .07), t => .012 + .036 * Math.sin(Math.min(1, t * 1.15) * Math.PI * .8), .008), '#232a44']), [panel(jacket, .75, 1.17, () => .004, () => .004, .002), '#161b2e'], ...[1.12, 1.02].map(y => [new THREE.SphereGeometry(.0085, 8, 6), '#11141f', { p: [-.016, y, onto(jacket, -.016, y) + .003] }]),
    // 通勤かばん
    [bag, tan, { p: [hx - .02, .6, .035] }], [B(.1, .012, .395), edge, { p: [hx - .02, .665, .035] }], ...[-1, 1].flatMap(s => [[B(.102, .2, .028), edge, { p: [hx - .02, .635, .035 + s * .115] }], [B(.108, .03, .034), '#c9a45c', { p: [hx - .02, .655, .035 + s * .115] }], [new THREE.CylinderGeometry(.007, .007, .05, 8), edge, { p: [hx - .02, .752, .035 + s * .062] }]]), [new THREE.CapsuleGeometry(.0095, .115, 4, 10), edge, { p: [hx - .02, .778, .035], r: [Math.PI / 2, 0, 0] }],
  ]); return g;
}
function breathe(g) {
  const p = g.attributes.position, b = new Float32Array(p.count); for (let i = 0; i < p.count; i++) { const y = p.getY(i); b[i] = Math.abs(p.getX(i)) < .19 ? ss(1.02, 1.25, y) * (1 - ss(1.38, 1.46, y)) : 0; } g.setAttribute('aBreath', new THREE.BufferAttribute(b, 1)); return g; // 呼吸で胸と背中だけがわずかに動く
}

// ───── 子どもと学生：大人の寸法で作ってから、体と頭を別々に縮める ─────
const plain = (c, k = 1) => (x, y, z) => tmp.set(c).multiplyScalar(k + .04 * Math.sin(x * 420) * Math.sin(y * 60)).clone();
function figure(body, head, w, h, k) { // w = 横幅、h = 身長、k = 頭の大きさ（首のつけ根 y = 1.475 が基準）
  const b = breathe(merge(body)), t = merge(head); t.setAttribute('aBreath', new THREE.BufferAttribute(new Float32Array(t.attributes.position.count), 1)); b.scale(w, h, w); t.translate(0, -1.475, 0).scale(k, k, k).translate(0, 1.475 * h, 0); return mergeGeometries([b, t]);
}
function torso(x, y, z) { const a = Math.abs(x), b = z + ss(1.2, 1.5, y) * -.014 + .01; let d = smin(ell(x, y - 1.27, b, .138, .2, .1), ell(x, y - .93, z, .142, .2, .116), .1); d = smin(d, cap(a, y, b, [.03, 1.44, 0], [.142, 1.395, 0], .045, .043), .05); return smin(d, ell(x, y - 1.44, z + .012, .075, .045, .07), .04); }
function tee(x, y, z) { const a = Math.abs(x), arm = smax(cap(a, y, z, [.158, 1.385, -.002], [.222, 1.12, -.02], .056, .056), 1.205 - y + (a - .2) * .25, .006); return smin(smax(torso(x, y, z), .85 - y, .008), arm, .022); } // 半そで
const teeFold = (x, y, z) => .003 * Math.exp(-(((y - 1.0) / .1) ** 2)) * Math.sin(y * 80 + Math.abs(x) * 50) + .0025 * ss(.13, .17, Math.abs(x)) * Math.sin(y * 120 + z * 50);
const bareArms = (x, y, z) => { const a = Math.abs(x); return smin(cap(a, y, z, [.165, 1.36, -.002], [.222, 1.12, -.02], .036, .031), cap(a, y, z, [.222, 1.12, -.02], [.25, .86, .035], .031, .023), .02); };
const limbs = (L) => (x, y, z) => { let d = 9; for (const [h, k, f] of L) d = Math.min(d, smin(smin(cap(x, y, z, [h[0], .66, h[2]], k, .062, .047), cap(x, y, z, k, f, .047, .029), .03), ell(x - k[0], y - .34, z - mix(k[2], f[2], .35) + .014, .038, .1, .042), .04)); return d; };
const socks = (skin, sock, top) => (x, y) => C(y < top ? sock : skin);
function shorts(x, y, z) { let d = ell(x, y - .87, z, .148, .12, .112); for (const [h, k] of LEGS) d = smin(d, cap(x, y, z, h, k, .094, .098), .03); return smax(d, .57 - y, .008); }
const sneaker = (c) => (x, y, z) => C(y < .022 || z > .135 ? '#f6f3ec' : c);
const kicks = (L, f, s = 1) => L.map(([, , p], i) => [sculpt(shoe, [-.065, -.012, -.105], [.065, .115, .19], .0105, f), null, { p: [p[0], 0, p[2]], r: [0, i ? .24 : -.1, 0], s: [s, 1, s] }]);
const hands = (skin, grip) => [-1, 1].map(s => [sculpt((x, y, z) => hand(x * s, y, z, grip && s > 0), [-.06, -.16, -.055], [.06, .045, .07], .0075, skin), null, { p: [s * .25, .868, .035], s: [.9, .92, .9] }]);
const strapShape = (x, y, z) => { const a = Math.abs(x), up = smax(Math.abs(a - .088) - .017, 1.1 - y, .004), side = smax(Math.abs(y - 1.112) - .012, .075 - a, .004); return smax(torso(x, y, z) - .012, Math.min(up, side), .004); }; // 肩から前へ、わきの下を通って背中へ
function satchel(main, edge, metal = '#e2c078') { // ランドセル
  const R = (w, h, d, r = .03) => new RoundedBoxGeometry(w, h, d, 3, r); return [[R(.262, .31, .15), main, { p: [0, 1.2, -.185] }], [R(.274, .3, .045, .02), edge, { p: [0, 1.213, -.252] }], [R(.262, .288, .046, .02), main, { p: [0, 1.213, -.256] }], [R(.274, .04, .16, .018), edge, { p: [0, 1.352, -.185] }], [R(.05, .022, .012, .004), metal, { p: [0, 1.06, -.262] }], [sculpt(strapShape, [-.18, 1.07, -.14], [.18, 1.51, .14], .0095, edge), null]];
}
function rucksack(main, trim) { const R = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 4, r); return [[R(.27, .36, .15, .06), main, { p: [0, 1.19, -.18] }], [R(.2, .15, .06, .028), trim, { p: [0, 1.11, -.25] }], [R(.205, .012, .064, .004), '#c9ccd2', { p: [0, 1.165, -.25] }], [new THREE.TorusGeometry(.03, .006, 6, 14, Math.PI), trim, { p: [0, 1.368, -.17] }], [sculpt(strapShape, [-.18, 1.07, -.14], [.18, 1.51, .14], .0095, trim), null]]; }
const shirtCollar = (c) => [[new THREE.CylinderGeometry(.056, .08, .05, 24, 1, true), c, { p: [0, 1.478, -.006], r: [.18, 0, 0] }], ...[-1, 1].map(s => [panel(tee, 1.405, 1.472, t => s * (.044 - t * .016), t => .046 * (1 - t * .25), .007), c])];
// 髪
const fringe = (d, x, y, z, w = .03, low = 1.672) => { for (let i = -2; i < 3; i++) d = smin(d, cap(x, y, z, [i * .024 + .006, 1.732, .07], [i * w, low + Math.abs(i) * .004, .113 - i * i * .0075], .02, .008), .012); return d; };
function bob(x, y, z) { const a = Math.abs(x); let d = smin(ell(x, y - 1.668, z - .004, .091, .093, .106), ell(x, y - 1.6, z + .036, .083, .085, .062), .05); d = smin(d, cap(a, y, z, [.079, 1.66, .03], [.084, 1.55, .04], .021, .01), .03); d = smax(d, -ell(x, y - 1.585, z - .13, .07, .098, .1), .012); return fringe(d, x, y, z); }
const twinTails = (x, y, z) => { const a = Math.abs(x); return Math.min(bob(x, y, z), smin(cap(a, y, z, [.092, 1.655, -.035], [.15, 1.575, -.055], .018, .034), cap(a, y, z, [.15, 1.575, -.055], [.142, 1.44, -.045], .034, .009), .03)); };
const ponyTail = (x, y, z) => Math.min(bob(x, y, z), smin(cap(x, y, z, [0, 1.715, -.095], [.004, 1.65, -.168], .022, .038), cap(x, y, z, [.004, 1.65, -.168], [.012, 1.4, -.15], .038, .01), .04));
const boyHair = (x, y, z) => fringe(hairCap(x, y, z), x, y, z, .029, 1.684);
const schoolCap = (x, y, z) => smin(smax(ell(x, y - 1.69, z + .002, .1, .088, .113), 1.694 - y - z * .06, .006), smax(ell(x, y - 1.698, z - .098, .078, .013, .078), -z, .01), .012);
const skull = (skin) => [sculpt(headSkin, [-.105, 1.42, -.1], [.105, 1.76, .155], .0095, skin), null];
const mop = (f, dark, light, lo = [-.125, 1.5, -.14], hi = [.125, 1.8, .14]) => [sculpt(f, lo, hi, .0095, (x, y) => tmp.set(dark).lerp(C(light), ss(1.5, 1.78, y) * .6).clone(), strands), null];

function littleBoy() { // 小学生の男の子：黄色い帽子、しまのTシャツ、半ズボン、ランドセル
  const skin = '#efc29c', band = (x, y) => C('#fbf7ee').lerp(C('#3f86c9'), ss(.1, .45, Math.sin(y * 78)) * (1 - ss(1.42, 1.44, y)));
  return figure([[sculpt(tee, [-.31, .83, -.16], [.31, 1.52, .16], .0115, band, teeFold), null], [sculpt(shorts, [-.23, .54, -.16], [.25, 1.0, .18], .0165, plain('#4d5a3c'), trouserFold), null], [sculpt(limbs(LEGS), [-.17, .03, -.09], [.2, .7, .12], .0115, socks(skin, '#fbfaf5', .19)), null], ...kicks(LEGS, sneaker('#d8483a')), [sculpt(bareArms, [-.3, .82, -.07], [.3, 1.42, .08], .0115, skin), null], ...hands(skin), ...satchel('#2b2a30', '#17161a')],
    [skull(skin), ...face('#c97766', 1.28), mop(boyHair, '#221712', '#4a3020'), [sculpt(schoolCap, [-.12, 1.66, -.13], [.12, 1.8, .19], .0085, '#f4c22b'), null], [new THREE.SphereGeometry(.01, 8, 6), '#e0ab17', { p: [0, 1.779, -.002] }]], .74, .66, .98);
}
function littleGirl() { // 小学生の女の子：ふたつ結び、ジャンパースカート、赤いランドセル
  const skin = '#f3c9a6', r = (y) => mix(.235, .142, ss(.56, 1.06, y)), dress = (x, y, z) => { const a = Math.abs(x), top = smax(smax(torso(x, y, z) - .009, y - 1.36, .008), a - .118, .012), q = smax(smax((Math.hypot(x, z / .8) - r(y)) * .85, y - 1.07, .01), .585 - y, .006); return smin(top, q, .03); }, fold = (x, y, z) => .0045 * Math.sin(Math.atan2(x, z) * 12) * (1 - ss(.7, 1.0, y));
  return figure([[sculpt(tee, [-.31, .83, -.16], [.31, 1.52, .16], .0155, plain('#fffaf0'), teeFold), null], [sculpt(dress, [-.26, .56, -.21], [.26, 1.39, .21], .0145, plain('#3f9aa3'), fold), null], [sculpt(limbs(STANCE), [-.14, .04, -.09], [.15, .72, .1], .0115, socks(skin, '#fbfaf5', .27)), null], ...kicks(STANCE, sneaker('#e58fa2'), .88), [sculpt(bareArms, [-.3, .82, -.07], [.3, 1.42, .08], .0115, skin), null], ...hands(skin), ...satchel('#c8323a', '#8f1f28'),
    ...shirtCollar('#fffdf6'), ...[1.3, 1.22].map(y => [new THREE.SphereGeometry(.0105, 8, 6), '#fff3d6', { p: [0, y, onto(torso, 0, y) + .012] }])],
    [skull(skin), ...face('#d27a74', 1.32), mop(twinTails, '#2a1a12', '#5c3a24', [-.2, 1.41, -.14], [.2, 1.8, .14]), ...[-1, 1].map(s => [new THREE.SphereGeometry(1, 10, 8), '#e8404a', { p: [s * .104, 1.643, -.04], s: [.017, .021, .021] }])], .72, .65, .98);
}
function schoolBoy() { // 中学生の男の子：白い半そでシャツ、長ズボン、リュック
  const skin = '#e6b48e';
  return figure([[sculpt(tee, [-.31, .83, -.16], [.31, 1.52, .16], .0155, plain('#f6f5f0'), teeFold), null], [sculpt(trousers, [-.2, .02, -.15], [.22, 1.0, .16], .0175, plain('#2f333d'), trouserFold), null], ...kicks(LEGS, sneaker('#f1efe8')), [sculpt(bareArms, [-.3, .82, -.07], [.3, 1.42, .08], .0115, skin), null], ...hands(skin), ...rucksack('#27406b', '#1a2b49'),
    ...shirtCollar('#ffffff'), [panel(tee, .86, 1.42, () => 0, () => .022, .002), '#eceae3'], ...[1.36, 1.27, 1.18, 1.09, 1.0].map(y => [new THREE.SphereGeometry(.0065, 8, 6), '#c9c6bd', { p: [0, y, onto(tee, 0, y) + .004] }]), [panel(tee, 1.25, 1.315, () => .075, () => .052, .003), '#e7e5dd']],
    [skull(skin), ...face('#b96a5c', 1.1), mop(boyHair, '#15110f', '#33261f')], .88, .89, .97);
}
function schoolGirl() { // 女子高校生：セーラー服、ひざ丈のプリーツスカート、紺のハイソックス
  const skin = '#efc19c', navy = '#28345c', red = '#c93343', flap = (x, y, z) => { const a = Math.abs(x); return smax(smax(smax(torso(x, y, z) - .011, 1.315 - y, .004), a - .132, .004), z - .03 - (y - 1.4) * .4, .006); }, pleat = (x, y, z) => .0065 * Math.sin(Math.atan2(x, z) * 22) * (1 - ss(.7, .98, y));
  return figure([[sculpt(tee, [-.31, .83, -.16], [.31, 1.52, .16], .0135, (x, y, z) => C(Math.abs(x) > .19 && y < 1.235 ? navy : '#f8f6f0'), teeFold), null], [sculpt(skirt, [-.2, .45, -.16], [.2, 1.02, .16], .0125, plain(navy), pleat), null], [sculpt(limbs(STANCE), [-.14, .04, -.09], [.15, .72, .1], .0115, socks(skin, '#1f2740', .375)), null], ...kicks(STANCE, (x, y) => C(y < .018 ? '#1a0f0b' : '#5a3222'), .86), [sculpt(bareArms, [-.3, .82, -.07], [.3, 1.42, .08], .0115, skin), null], ...hands(skin, true),
    [sculpt(flap, [-.15, 1.29, -.14], [.15, 1.51, .07], .005, (x, y) => { const a = Math.abs(x), k = Math.max(a, 1.447 - y); return C(navy).lerp(C('#ffffff'), y < 1.42 ? 1 - ss(.003, .0062, Math.abs(k - .111)) : 0); }), null], ...[-1, 1].map(s => [panel(tee, 1.262, 1.472, t => s * (.012 + t * .056), t => .016 + .042 * Math.sin(Math.min(1, t * 1.1) * Math.PI * .75), .008), navy]),
    ...[-1, 1].flatMap(s => [[new THREE.SphereGeometry(1, 12, 8), red, { p: [s * .032, 1.262, onto(tee, .032, 1.262) + .014], r: [0, 0, s * .35], s: [.032, .017, .011] }], [panel(tee, 1.135, 1.255, t => s * (.03 - t * .024), t => .03 - t * .014, .009), red]]), [new THREE.SphereGeometry(1, 10, 8), '#a92535', { p: [0, 1.262, onto(tee, 0, 1.262) + .016], s: [.012, .014, .01] }],
    [new RoundedBoxGeometry(.085, .24, .33, 3, .02), '#3a2a26', { p: [.235, .615, .035] }], [new RoundedBoxGeometry(.092, .1, .336, 3, .018), '#2a1d1a', { p: [.235, .69, .035] }], [new THREE.TorusGeometry(.06, .0075, 8, 18, Math.PI), '#2a1d1a', { p: [.235, .735, .035], r: [0, Math.PI / 2, 0] }], [new THREE.SphereGeometry(.017, 10, 8), '#f0b84a', { p: [.287, .6, -.06] }]],
    [skull(skin), ...face('#cf6b66', 1.14), mop(ponyTail, '#2b1a14', '#6b4430', [-.125, 1.37, -.23]), ...[-1, 1].map(s => [new THREE.SphereGeometry(1, 10, 8), red, { p: [s * .03, 1.715, -.115], r: [0, 0, s * .4], s: [.03, .018, .012] }])], .88, .92, .95);
}

const PEOPLE = { m: () => breathe(man()), f: () => breathe(woman()), jk: schoolGirl, jr: schoolBoy, boy: littleBoy, girl: littleGirl }, humans = {}; // 並び順 = タイトル画面での順番
export const WHO = Object.keys(PEOPLE);
export const makeHuman = (who = WHO[0]) => humans[who] ||= PEOPLE[who](); // 一度作った形は使い回す

import './style.css';
import * as THREE from 'three';
import { CFG, DEBUG } from './config.js';
import { clamp, lerp, smooth, damp, angDiff } from './util.js';
import { makeAtlas, makeMaterials, SIGN_FONT, SIGN_TEXT } from './textures.js';
import { makeSky } from './sky.js';
import { buildCity } from './city.js';
import { MAPS } from './maps.js';
import { People } from './people.js';
import { makeCat, makePaws, magicMaterial, CATS } from './cat.js';
import { makeHuman, WHO } from './human.js';
import { makeIntro, INTRO_LEN } from './intro.js';
import { Controls } from './controls.js';
import { Sound } from './audio.js';
import { Fish } from './fish.js';
import { Dogs } from './dog.js';
import { line } from './lines.js';
import { Talk } from './talk.js';
import { share, hide } from './share.js';
import './nozoom.js';
import { track } from './stats.js';
import { lbStart, lbStop, lbResult, openBoard, seeded, dayOf } from './board.js';
import { tr, label, setLang, lang } from './lang.js';

const $ = (id) => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const SUN = new THREE.Vector3(-.74, .62, .36).normalize();
const PAW = '<svg viewBox="0 0 24 24"><ellipse cx="12" cy="16" rx="6" ry="4.8"/><ellipse cx="4.6" cy="10.5" rx="2.2" ry="2.9"/><ellipse cx="9.2" cy="6" rx="2.3" ry="3.1"/><ellipse cx="14.8" cy="6" rx="2.3" ry="3.1"/><ellipse cx="19.4" cy="10.5" rx="2.2" ry="2.9"/></svg>';

// ───────── 狀態：title → intro → map → descend → play（⇄ peek / faint / held）→ end / fail ─────────
const G = { state: 'title', level: 'normal', start: MAPS.normal.start, t: 0, time: 0, play: 0, hits: 0, fish: 0, meow: 0, wave: 9, hp: 0, inv: 0, hurt: 0, peeks: 0, held: 0, phase: 0, shake: 0, toastT: 0, hintT: 0, stepped: 0, push: 0, rest: 0, again: 0, ask: false };
const cat = { x: G.start.x, y: 0, z: G.start.z, wall: null, jump: null, high: false, nest: false, r: CFG.cat.radius, yaw: G.start.yaw, v: 0, w: 0, kx: 0, kz: 0, eye: CFG.cat.eye, lx: 0, ly: 0 };
const snd = new Sound(), ui = new Controls($('pad'), $('gl'));
let hemi, mats, atlas; let R, scene, cam, sun, city, people, fish, dogs, talk, wave, mark, hero, kitty, paws, intro, W = 1, H = 1, pr = 1, fogOn = { near: 24, far: 190 };

async function boot() {
  R = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true, powerPreference: 'high-performance' });
  R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.12; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  pr = Math.min(devicePixelRatio || 1, CFG.view.maxPixelRatio);
  intro = makeIntro(R, who); scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(70, 1, .03, 420); cam.rotation.order = 'YXZ'; scene.add(cam);
  resize(); addEventListener('resize', resize);
  await frame(); // 先畀標題畫面出咗先
  if (!DEBUG) R.setAnimationLoop(loop);
  await Promise.race([Promise.all([document.fonts.load(`40px ${SIGN_FONT}`, SIGN_TEXT), document.fonts.load('900 40px "Chiron GoRound TC"', '貓貓返屋企')]).catch(() => 0), new Promise(r => setTimeout(r, 3500))]);
  await frame();

  const sky = makeSky(R, SUN, 0, 512); atlas = makeAtlas(); mats = makeMaterials(atlas, sky); await frame();
  scene.background = sky; scene.environment = sky; scene.environmentIntensity = .45; scene.fog = new THREE.Fog('#d9907a', fogOn.near, fogOn.far);
  scene.add(hemi = new THREE.HemisphereLight('#d9cdf0', '#d29a76', 2.35));
  sun = new THREE.DirectionalLight('#ffb878', 4.3); sun.castShadow = true; sun.shadow.mapSize.setScalar(CFG.view.shadowMap); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; sun.shadow.camera.near = 1; sun.shadow.camera.far = 320; scene.add(sun, sun.target);
  G.level = pick; city = buildCity(scene, mats, atlas, MAPS[pick]); G.start = city.map.start; await frame();
  people = new People(scene, mats, city.colliders, snd, city.map); people.home = city.info.goal; people.onLove = () => { snd.love(); toast(tr('cute'), 1.8); }; people.onGrab = grab; fish = new Fish(scene, city.colliders, city.map); wave = makeWave(); mark = makeMark(); scene.add(wave, mark); makeTags(); await frame();
  dogs = new Dogs(scene, city.colliders, snd); await frame();
  talk = new Talk(scene, { G, cat, snd, cam, people, fish, dogs, lv, rest, get city() { return city; }, who: () => who, size: () => [W, H], think: (s) => toast(s, clamp(1.4 + s.length * (lang === 'en' ? .05 : .11), 2.4, 4.6), true) }); people.onBell = (p) => { if (G.state === 'play' && Math.random() < .6) talk.speak(p, 'ring', 1.8); }; await frame();
  kitty = makeCat({ rimK: .35, cut: 9, dir: -1 }); scene.add(kitty.group); paws = makePaws(); cam.add(paws.group); paws.group.visible = false; paws.spread = pawSpread();
  hero = makeHero(); scene.add(hero.group); await frame(); await snd.prepare(() => new Promise(r => setTimeout(r, 0))); for (const k of WHO) { intro?.prepare(k); await frame(); }
  resetCat(); shadowAt(0, 0, 80); cam.position.set(0, 60, 0); R.compile(scene, cam); await frame();
  $('start').disabled = false; label($('start'), 'start');
  if (DEBUG) window.__g = { G, cat, get city() { return city; }, people, fish, dogs, ui, R, scene, cam, THREE, step, render, setState, startSpots, pickLevel, pickWho, hero, kitty, intro: () => intro, sun, snd, get talk() { return talk; } };
  window.__ready = true;
}
// ───────── 地図の入れ替え：難易度が変わったときだけ、前の街を片付けて作り直す ─────────
function loadMap(l) {
  city.dispose(); city = buildCity(scene, mats, atlas, MAPS[l]); people.setMap(city.map, city.colliders); people.home = city.info.goal; fish.setMap(city.map, city.colliders); dogs.col = city.colliders; G.start = city.map.start;
  scene.remove(mark); mark.traverse(o => { if (o.isMesh) o.geometry.dispose(); o.material?.map?.dispose(); o.material?.dispose(); }); scene.add(mark = makeMark()); makeTags();
}
async function prepare(b) { // 作っているあいだはボタンを押せないようにする
  const k = b.dataset.t; G.level = pick; b.disabled = $('home').disabled = true; label(b, 'preparing'); await frame(); loadMap(G.level); b.disabled = $('home').disabled = false; label(b, k);
}
let tags = []; // 俯瞰図の地名（同じ種類が 2 つある地図もある）
function makeTags() {
  tags = [...city.info.landmarks.filter(l => l.id !== 'home').map(l => [l.id, l.p.x, l.p.y, l.p.z]), ...city.map.shopTags.map(([x, z]) => ['shops', x, 4, z])];
  $('tags').replaceChildren(...tags.map(([s], i) => { const d = document.createElement('div'); d.className = 'tag'; d.id = 'tag-' + i; label(d, s); return d; }));
}
const frame = () => new Promise(r => DEBUG ? setTimeout(r, 0) : requestAnimationFrame(() => setTimeout(r, 0)));

function resize() {
  W = innerWidth; H = innerHeight; R.setPixelRatio(pr); R.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); intro?.resize(W, H, pr); if (paws) paws.spread = pawSpread(); if (G.state === 'map' || G.state === 'peek') fitMap();
}
const pawSpread = () => W < H ? .082 : .05; // 縦画面では方向ボタンの左右に肉球を出す
const lv = () => CFG.levels[G.level];
const short = () => Math.max(0, lv().need - G.fish); // 人に戻るまでに足りない煮干しの数
const BEST = 'neko-best-fish-'; // 煮干し集めが加わる前の記録とは比べられないので、別の名前で保存する
let pick = 'normal'; try { const s = localStorage.getItem('neko-level'); if (CFG.levels[s]) pick = s; } catch { }
function pickLevel(l) { pick = l; for (const b of document.querySelectorAll('.levels button')) b.setAttribute('aria-checked', b.dataset.l === l); try { localStorage.setItem('neko-level', l); } catch { } showBest(); }
const rec = (l) => BEST + (l === 'daily' ? 'daily' : MAPS[l].record);
function showBest() { let b = 0; try { b = +localStorage.getItem(rec(pick)) || 0; } catch { } $('e-best').textContent = b ? fmt(b) : '—'; } // 選んでいる難易度の記録

// ───────── 人の選択（タイトル画面で左右にスワイプ）─────────
let who = WHO[0]; try { const k = localStorage.getItem('neko-who'); if (WHO.includes(k)) who = k; } catch { }
$('dots').innerHTML = WHO.map(() => '<i></i>').join(''); const beside = (d) => WHO[(WHO.indexOf(who) + d + WHO.length) % WHO.length];
function pickWho(k, dir = 1) { if (k !== who) intro?.choose(k, dir); who = k; [...$('dots').children].forEach((d, i) => d.classList.toggle('on', WHO[i] === k)); label($('who'), k); try { localStorage.setItem('neko-who', k); } catch { } }
const swapWho = (dir) => { if (G.state !== 'title' || !intro) return; pickWho(beside(-dir), dir); snd.swap(WHO.indexOf(who)); };
{ let id = null, sx = 0; const end = () => { id = null; intro?.drag(0); };
  addEventListener('pointerdown', e => { if (G.state !== 'title' || id !== null || $('board').open || e.target.closest?.('button,label')) return; id = e.pointerId; sx = e.clientX; });
  addEventListener('pointermove', e => { if (e.pointerId !== id) return; if (G.state !== 'title') return end(); const d = e.clientX - sx; if (Math.abs(d) > 44) { end(); swapWho(Math.sign(d)); } else intro?.drag(d / 90); });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (e.pointerId === id) end(); });
  addEventListener('keydown', e => { if (G.state === 'title' && !e.repeat && !$('board').open && e.target !== $('lang') && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) swapWho(e.key === 'ArrowLeft' ? 1 : -1); }); }

// ───────── 出発点：難易度の距離に合う道の上から、障害物のない場所を選ぶ ─────────
function startSpots() {
  const { roadsX, roadsZ } = city.map, g = city.info.goal.gate, hi = roadsX.reduce((a, r, i) => Math.abs(r.c - g.x) < Math.abs(roadsX[a].c - g.x) ? i : a, 0), hx = roadsX[hi].c, // hi = 屋企の前の道
    [d0, d1] = lv().dist, all = [], free = (x, z, r) => !city.colliders.resolve({ x, z }, r, true) && !city.colliders.isCrouch(x, z);
  const add = (x, z, ax, dist) => { // ax = 道の向き（南北 = 0、東西 = 1）
    if (dist < d0 || dist > d1 || Math.hypot(x - G.start.x, z - G.start.z) < 15) return;
    for (const o of [0, .7, -.7, 1.3, -1.3]) { const X = x + (ax ? 0 : o), Z = z + (ax ? o : 0); if (!free(X, Z, .45)) continue; const n = all.length; for (const s of [0, 1]) { const yaw = (ax ? Math.PI / 2 : 0) + s * Math.PI, fx = -Math.sin(yaw), fz = -Math.cos(yaw); if ([-2.4, -1.6, -.8, .8, 1.6, 2.4, 3.2].every(k => free(X + fx * k, Z + fz * k, .25))) all.push({ x: X, z: Z, yaw }); } if (all.length > n) return; }
  };
  const along = (a, b, f) => { for (let v = a + 5; v < b - 5; v += 1.5) f(v); };
  roadsX.forEach((r, i) => { for (let j = 0; j < roadsZ.length - 1; j++) along(roadsZ[j].c, roadsZ[j + 1].c, z => add(r.c, z, 0, i === hi ? Math.abs(z - g.z) : Math.abs(hx - r.c) + Math.min(...roadsZ.map(q => Math.abs(q.c - z) + Math.abs(q.c - g.z))))); });
  roadsZ.forEach(q => { for (let i = 0; i < roadsX.length - 1; i++) along(roadsX[i].c, roadsX[i + 1].c, x => add(x, q.c, 1, Math.abs(hx - x) + Math.abs(q.c - g.z))); });
  return all;
}
const pickStart = () => { const a = startSpots(); return a[Math.floor(Math.random() * a.length)] || city.map.start; };
function newCat() { const k = CATS.filter(k => k !== G.coat); G.coat = k[Math.floor(Math.random() * k.length)]; kitty.coat(G.coat); paws.coat(G.coat); intro?.cat.coat(G.coat); } // 毎回ちがう毛色のねこになる
function newGame() {
  // 每日挑戰：揀貓、起點、魚乾、狗同傾偈嘅人時，Math.random 暫時換做由日期整出嚟嘅固定數，所以同一日所有人都一樣。
  // 每一步用自己一串數，第一次整毛色之類順手用咗隨機數都唔會影響後面。
  const daily = G.level === 'daily'; if (daily) { G.day = dayOf(); G.start = city.map.start; G.coat = null; }
  const fixed = (k, f) => { if (!daily) return f(); const real = Math.random; Math.random = seeded(`neko ${G.day} ${k}`); try { return f(); } finally { Math.random = real; } };
  fixed('cat', newCat); track('start', { level: G.level, who, coat: G.coat }); people.setLevel(lv()); G.start = fixed('start', pickStart); resetCat();
  fixed('fish', () => fish.place(lv().fish, G.start, city.info.goal)); fish.update(G.time); fixed('dogs', () => dogs.place(lv().dogs, G.start, city.info.goal, fish.spots.road, fish.route(G.start, city.info.goal))); people.dogs = dogs.list; fixed('talk', () => talk.place(G.start, city.info.goal, G.coat));
  talk.roll = daily ? (k) => seeded(`neko ${G.day} ${k}`)() : null; // 傾偈嘅結果都固定
  if (daily) lbStart(G.day); else lbStop();
}
function resetCat() { const s = G.start; Object.assign(cat, { x: s.x, y: 0, z: s.z, wall: null, jump: null, high: false, nest: false, yaw: s.yaw, v: 0, w: 0, kx: 0, kz: 0, eye: CFG.cat.eye }); Object.assign(G, { play: 0, hits: 0, fish: 0, meow: 0, wave: 9, hp: lv().hp, inv: 0, hurt: 0, peeks: lv().peeks, held: 0, shake: 0, push: 0, rest: 0, again: 0, guide: 0, tilt: 0, face: null, npc: null, told: false, rested: new Set(), safe: { x: s.x, z: s.z, yaw: s.yaw } }); clock(); placeKitty(cat.x, cat.z, cat.yaw); people?.reset(cat.x, cat.z, -Math.sin(cat.yaw), -Math.cos(cat.yaw)); hud(); }
const placeKitty = (x, z, yaw) => { kitty.group.position.set(x, 0, z); kitty.group.rotation.y = yaw + Math.PI; };

// 陰影範圍跟住鏡頭：地面時細而清晰，俯瞰時覆蓋成個街區
function shadowAt(x, z, r) { const c = sun.shadow.camera, px = r * 2 / CFG.view.shadowMap * 8; x = Math.round(x / px) * px; z = Math.round(z / px) * px; sun.target.position.set(x, 0, z); sun.position.set(x, 0, z).addScaledVector(SUN, 130); if (c.right !== r) { c.left = c.bottom = -r; c.right = c.top = r; c.updateProjectionMatrix(); sun.shadow.normalBias = r > 40 ? .12 : .03; } }

// ───────── 俯瞰圖 ─────────
const mapView = { pos: new THREE.Vector3(), q: new THREE.Quaternion(), fov: 30 }, tv = new THREE.Vector3(), look = new THREE.Object3D();
function fitMap() { // 説明カードに地図が隠れないよう、横画面では左へ、縦画面では上へ寄せる
  // 自動計高度，令成張地圖啱啱好放晒喺畫面（下面留位畀按鈕）
  const { x0: L, x1: E, z0: N, z1: S } = city.map.bounds, corners = [[L - .5, N - .5], [E + .5, N - .5], [L - .5, S + .5], [E + .5, S + .5]]; // 地図の四すみ
  const tilt = .30, top = .80, card = $('mapcard').getBoundingClientRect(), bot = H <= W ? -.92 : card.height ? Math.max(-.52, .97 - 2 * card.top / H) : H > W && mapView.bot > -.9 ? mapView.bot : -.52, // 地図を見返すとき（カードなし）は同じ高さを使う
     c = mapView, right = H > W ? .95 : Math.min(.95, 1 - 2 * 335 / W), wide = right + .95; c.bot = bot; let h = 200, cx = (L + E) / 2, cz = (N + S) / 2; const m = new THREE.PerspectiveCamera(c.fov, W / H, 1, 900);
  for (let i = 0; i < 12; i++) { m.position.set(cx, h * Math.cos(tilt), cz + h * Math.sin(tilt)); m.lookAt(cx, 0, cz); m.updateMatrixWorld(); let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const [x, z] of corners) { tv.set(x, z < (N + S) / 2 ? 5 : 0, z).project(m); x0 = Math.min(x0, tv.x); x1 = Math.max(x1, tv.x); y0 = Math.min(y0, tv.y); y1 = Math.max(y1, tv.y); } const k = Math.max((x1 - x0) / wide, (y1 - y0) / (top - bot)); const u = h * Math.tan(c.fov * Math.PI / 360); cz += ((top + bot) / 2 - (y0 + y1) / 2) * u; cx += ((x0 + x1) / 2 - Math.min(0, right - (x1 - x0) / 2)) * u * W / H; h *= lerp(1, k, .8); }
  c.pos.copy(m.position); c.q.copy(m.quaternion); if (G.state === 'map' || G.state === 'peek') { cam.position.copy(c.pos); cam.quaternion.copy(c.q); cam.fov = c.fov; lens(h); pins(); }
}
function lens(h) { cam.near = clamp(h * .1, .03, 12); cam.far = Math.max(420, h * 2); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); const k = smooth(8, 90, h); scene.fog.near = lerp(fogOn.near, 900, k); scene.fog.far = lerp(fogOn.far, 2400, k); hemi.intensity = lerp(2.35, 3.3, k); mats.asphalt.color.setScalar(lerp(1, 1.75, k)); mats.pave.color.setScalar(lerp(1, 1.6, k)); city.wires.visible = h < 40; }
function pin(id, x, y, z) { tv.set(x, y, z).project(cam); const px = (tv.x * .5 + .5) * W, b = $(id).querySelector('b'); if (b) { const w = b.offsetWidth / 2 + 8; b.style.marginLeft = `${clamp(px, w, W - w) - px}px`; } $(id).style.transform = `translate(${px}px,${(-tv.y * .5 + .5) * H}px)` + (id.startsWith('tag') ? ' translate(-50%,-50%)' : ''); }
function pins() { pin('pin-me', cat.x, 0, cat.z); const g = city.info.goal; pin('pin-home', g.gate.x, 0, g.z); tags.forEach(([, x, y, z], i) => pin('tag-' + i, x, y, z)); }

// ───────── 狀態切換 ─────────
function setState(s) {
  G.state = s; G.t = 0; hide(); ui.enabled = s === 'play' || s === 'held'; if (s !== 'play') ui.clear();
  $('title').hidden = s !== 'title'; $('skip').hidden = s !== 'intro'; $('mapui').hidden = s !== 'map' && s !== 'peek'; $('mapcard').hidden = s !== 'map'; $('peekbar').hidden = s !== 'peek'; $('hud').hidden = !['play', 'faint', 'peek', 'held', 'talk'].includes(s); $('talk').hidden = s !== 'talk'; $('pad').hidden = s !== 'play'; $('tools').hidden = $('meow').hidden = s !== 'play'; $('jump').hidden = s !== 'play' && !(s === 'held' && G.hug === 'carry'); $('jump').style.removeProperty('--p'); if (wave && s !== 'play') wave.visible = false; $('night').style.opacity = 0; if (kitty) kitty.head.rotation.x = 0; if (hero) { hero.group.visible = false; showKitty(9); } $('end').hidden = true; $('whiskers').classList.toggle('on', s === 'play' || s === 'held');
  $('quit').hidden = !['map', 'play', 'peek', 'faint', 'held', 'talk'].includes(s); if (!['play', 'peek', 'faint', 'held', 'talk'].includes(s)) { snd.hush(); snd.theme(['intro', 'end', 'fail'].includes(s) ? null : 'dusk'); } // 開場と結末は専用の音にする
  if (s !== 'play') { $('hurt').style.opacity = 0; if (s !== 'faint' && s !== 'held') $('toast').classList.remove('on'); }
  if (sun) { sun.shadow.autoUpdate = s !== 'map' && s !== 'peek'; sun.shadow.needsUpdate = true; } // 俯瞰時陰影只畫一次，慳返一半運算
  if (fish) fish.group.visible = s !== 'map' && s !== 'peek'; if (dogs) dogs.group.visible = fish.group.visible; $('dogmark').hidden = true; $('faint').hidden = s !== 'faint'; // 地図には出さない
  paws && (paws.group.visible = s === 'play'); if (s !== 'intro') caption('');
  if (s === 'intro') { snd.sparkle(); G.cue = 0; }
  if (s === 'map') $('rule').innerHTML = tr('rule', { n: lv().need }) + tr(!lv().limit ? 'ruleFree' : lv().countdown ? 'ruleHard' : 'ruleLimit', { n: lv().limit / 60 }) + (G.level === 'daily' ? tr('ruleDaily') : '');
  if (s === 'map' || s === 'peek') { kitty.group.visible = s === 'map'; fitMap(); shadowAt(0, 0, city.map.shadow); }
  if (s === 'descend') { snd.whoosh(); kitty.group.visible = true; intro?.dispose(); intro = null; }
  if (s === 'play') { kitty.group.visible = false; cam.fov = baseFov(); lens(.3); }
  if (s === 'end') { snd.arrive(); G.turn = G.turned = false; }
  if (s === 'fail') { snd.lose(); G.seat = null; }
}
const baseFov = () => W < H ? CFG.view.fovPortrait : CFG.view.fovLandscape;
const caption = (s) => { const c = $('caption'); c.classList.toggle('on', !!s); if (s) c.textContent = s; };
const toast = (s, t = 1.6, think = false) => { $('toast').textContent = s; $('toast').classList.add('on'); $('toast').classList.toggle('think', think); G.toastT = t; }; // think = 主角心聲
const lids = (v) => $('lids').style.setProperty('--c', v);
function hud() { $('hearts').innerHTML = Array.from({ length: lv().hp }, (_, i) => i < G.hp ? PAW : PAW.replace('<svg', '<svg class="lost"')).join(''); $('hearts').setAttribute('aria-label', tr('hpN', { n: G.hp })); $('peek').querySelector('span').textContent = G.peeks; $('peek').disabled = !G.peeks; $('peek').setAttribute('aria-label', tr('peekN', { n: G.peeks })); $('fish').querySelector('span').textContent = `${G.fish}/${lv().need}`; $('fish').setAttribute('aria-label', tr('fishN', { n: G.fish, m: lv().need })); $('fish').classList.toggle('full', !short()); }
const rest = () => lv().limit - G.play; // 残り時間（秒）
function clock() { // 簡單：経過、普通：経過 / 制限、困難：残り
  const l = lv(), two = (s) => fmt(s).padStart(5, '0'), t = l.countdown ? two(Math.ceil(Math.max(0, rest()))) : two(G.play) + (l.limit ? ` / ${two(l.limit)}` : ''), c = $('clock'), low = l.limit > 0 && rest() <= l.warn; if (c.textContent === t) return;
  c.textContent = t; c.classList.toggle('warn', low && !l.countdown); c.classList.toggle('danger', low && l.countdown); if (low && l.countdown && ['play', 'faint', 'held'].includes(G.state)) snd.tick();
}
function passTime(dt) { // 時計を進める。時間切れなら失敗にして true を返す
  G.play += dt; clock(); if (!lv().limit || rest() > 0) return false; G.play = lv().limit; setState('fail'); return true;
}
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// ───────── 屋企の目印：空に浮かぶ肉球、家のまわりの光、門までの足あと ─────────
function pawTex(line) { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.translate(128, 136); x.scale(8.2, 8.2); x.translate(-12, -12); x.fillStyle = '#ffbe33'; x.strokeStyle = '#fff6dc'; x.lineWidth = 1.5; x.shadowColor = '#ffab2e'; x.shadowBlur = 26; for (const k of line ? [0, 1] : [1]) for (const [a, b, r, s] of [[12, 16, 6, 4.8], [4.6, 10.5, 2.2, 2.9], [9.2, 6, 2.3, 3.1], [14.8, 6, 2.3, 3.1], [19.4, 10.5, 2.2, 2.9]]) { x.beginPath(); x.ellipse(a, b, r, s, 0, 0, 7); k ? x.fill() : x.stroke(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function haloTex() { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,206,110,.9)'); g.addColorStop(.45, 'rgba(255,180,80,.38)'); g.addColorStop(1, 'rgba(255,160,60,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function makeMark() {
  const g = new THREE.Group(), { gate, door } = city.info.goal, home = city.info.landmarks.find(l => l.id === 'home').p, l = Math.hypot(gate.x - door.x, gate.z - door.z), ux = (gate.x - door.x) / l, uz = (gate.z - door.z) / l, halo = haloTex(), S = (x, y, z, s) => { const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); q.position.set(x, y, z); q.scale.setScalar(s); g.add(q); return q; };
  const paw = new THREE.Sprite(new THREE.SpriteMaterial({ map: pawTex(true), transparent: true, depthWrite: false, fog: false, toneMapped: false })); paw.renderOrder = 10; g.add(paw); const glows = [S(home.x, 4.5, home.z, 21), S(door.x + ux * .3, 1.3, door.z + uz * .3, 4.2), S(gate.x, 1.2, gate.z, 3)];
  const geo = new THREE.PlaneGeometry(.46, .46).rotateX(-Math.PI / 2), map = pawTex(false), ry = Math.atan2(ux, uz), steps = Array.from({ length: 11 }, (_, i) => { const d = 4.2 - i * .5, s = i % 2 ? .2 : -.2, m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false, toneMapped: false })); m.position.set(gate.x + ux * d + uz * s, .03, gate.z + uz * d - ux * s); m.rotation.y = ry; g.add(m); return m; }); // 道から門の中へ向かう足あと
  g.userData = { paw, glows, steps, x: home.x, z: home.z, gate }; g.visible = false; return g;
}
function stepMark(t) { // 近づくと肉球が門の上へ降りてくる
  mark.visible = ['descend', 'play', 'faint', 'held', 'talk'].includes(G.state); if (!mark.visible) return; const { paw, glows, steps, x, z, gate } = mark.userData, d = Math.hypot(cam.position.x - gate.x, cam.position.z - gate.z), k = smooth(7, 34, d), guide = lv().guide || G.guide > 0, full = !short(), s = Math.max(lerp(1.5, 3.6, k), d * (guide ? .12 : .065)) * (full ? 1.3 : 1); // full = 煮干しが足りたので目印を強める
  paw.position.set(lerp(gate.x, x, k), lerp(3, 14, k) + Math.sin(t * 1.6) * .25, lerp(gate.z, z, k)); paw.scale.setScalar(s * (1 + Math.sin(t * 2.4) * .05)); paw.material.rotation = Math.sin(t * .9) * .16; paw.material.depthTest = !guide;
  glows.forEach((q, i) => { q.material.opacity = (i ? .4 : .55) + (full ? .3 : 0) + Math.sin(t * 2 + i) * .12; }); steps.forEach((m, i) => { m.material.opacity = .35 + .65 * Math.pow(.5 + .5 * Math.sin(t * 4 - i * .7), 3); });
}

// ───────── 每格更新 ─────────
const CUES = [[.3, 'cue1'], [2.3, 'cue2'], [4.9, ''], [8.3, 'cue3'], [9.9, 'cue4'], [11.2, '']];
function stepIntro(dt) {
  if (G.state === 'intro') { const w = intro.update(G.t, G.time, dt); $('white').style.opacity = w * .9; while (G.cue < CUES.length && G.t >= CUES[G.cue][0]) { caption(CUES[G.cue][1] && tr(CUES[G.cue][1], { cat: tr(G.coat) })); if (G.cue === 3) snd.meow(); G.cue++; } if (G.t > 6.75 && !G.boom) { G.boom = true; snd.boom(); } const e = INTRO_LEN; lids(smooth(e - .75, e, G.t)); if (G.t >= e) { $('white').style.opacity = 0; setState('map'); G.open = .8; } }
  else intro?.update(-1, G.time, dt);
}

const A = new THREE.Vector3(), B = new THREE.Vector3(), Cc = new THREE.Vector3(), q0 = new THREE.Quaternion();
const KEEP = () => [cat.x + Math.sin(cat.yaw) * .9, cat.z + Math.cos(cat.yaw) * .9, 2.6];
const GUARD = () => G.inv > 0 && G.hurt <= 0 ? [cat.x, cat.z, .8] : undefined; // 保護中は通行人が猫をよけて通る
const DESC = calm ? 3 : 6.4;
function stepDescend(dt) { // 俯瞰 → 飛落貓背後 → 入到貓眼
  const t = clamp(G.t / DESC, 0, 1), fx = -Math.sin(cat.yaw), fz = -Math.cos(cat.yaw), a = smooth(0, .72, t), b = smooth(.70, .97, t);
  const h = Math.exp(lerp(Math.log(mapView.pos.y), Math.log(.62), Math.pow(a, .92))), xz = smooth(0, .42, t), back = lerp(6, 1.25, smooth(.4, .76, t));
  A.set(lerp(mapView.pos.x, cat.x - fx * back, xz), h, lerp(mapView.pos.z, cat.z - fz * back, xz)); B.set(cat.x, CFG.cat.eye, cat.z); cam.position.lerpVectors(A, B, b);
  Cc.set(cat.x + fx * lerp(0, 8, b), lerp(.24, .33, b), cat.z + fz * lerp(0, 8, b)); look.position.copy(cam.position); look.up.set(0, 1, 0); tv.copy(cam.position).sub(Cc); look.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(cam.position, Cc, look.up)); q0.slerpQuaternions(mapView.q, look.quaternion, smooth(.12, .5, t)); cam.quaternion.copy(q0);
  cam.fov = lerp(mapView.fov, baseFov(), smooth(.1, .85, t)); lens(cam.position.y); kitty.group.visible = cam.position.distanceTo(B) > .24; shadowAt(lerp(0, cat.x, smooth(0, .5, t)), lerp(0, cat.z, smooth(0, .5, t)), Math.max(CFG.view.shadowRange, Math.min(city.map.shadow, cam.position.y * .62))); lids(Math.max(0, 1 - Math.abs(t - .955) / .045) * .999);
  if (t >= 1) { lids(0); setState('play'); G.inv = CFG.startSafe; cat.lx = cat.ly = 0; if (!G.hint) { G.hint = 1; toast(tr('hint'), 4); } } void dt;
}

// ───────── 「喵」：近くの通行人を立ち止まらせる ─────────
function stepDogs(dt) { // 犬の更新 + 画面の外から追われているときの方向表示
  dogs.update(dt, G.time, cat, G.inv > 0, lv().dogSpeed, (dx, dz) => { if (G.inv > 0 || G.state !== 'play') return false; onHit(dx, dz, { dog: true }); return true; });
  const c = G.state === 'play' && dogs.chaser(cat), b = $('dogmark'); if (!c) { b.hidden = true; return; }
  const a = angDiff(cat.yaw + cat.lx, Math.atan2(cat.x - c.x, cat.z - c.z)), half = Math.atan(Math.tan(cam.fov * Math.PI / 360) * W / H); b.hidden = Math.abs(a) < half; if (b.hidden) return;
  b.style.transform = `translate(${W * .5 - Math.sin(a) * Math.min(W * .4, 300)}px,${H * (.5 - Math.cos(a) * .07)}px) translate(-50%,-50%) scale(${lerp(1.25, .7, clamp((c.d - 1) / 8, 0, 1))})`; b.classList.toggle('close', c.d < 3); b.style.setProperty('--a', `${-a}rad`);
}
function makeWave() { const g = new THREE.Group(), geo = new THREE.RingGeometry(.94, 1, 56).rotateX(-Math.PI / 2); for (let i = 0; i < 3; i++) g.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }))); g.visible = false; return g; }
function meow() { if (G.state !== 'play') return; if (talk.near) return startTalk(talk.near); if (G.meow > 0) return; G.meow = lv().wait; G.wave = 0; wave.position.set(cat.x, cat.y + .035, cat.z); snd.meow(1.15); people.meow(cat.x, cat.z, CFG.meowRange, lv().stop, lv().charm); talk.heard(cat); people.call(cat, -Math.sin(cat.yaw), -Math.cos(cat.yaw)); dogs.hear(cat.x, cat.z); }
function stepMeow(dt) { // 声の輪が広がる + ボタンの充填表示
  G.meow = Math.max(0, G.meow - dt); G.wave += dt; wave.visible = G.wave < 1.1; wave.children.forEach((m, i) => { const t = clamp((G.wave - i * .14) / .8, 0, 1); m.scale.setScalar(.2 + t * CFG.meowRange); m.material.opacity = t > 0 ? (1 - t) * .8 : 0; });
  const b = $('meow'), n = !!talk.near; if (b.classList.contains('talk') !== n) { b.classList.toggle('talk', n); label(b, n ? 'talk' : 'meow'); b.setAttribute('aria-label', tr(n ? 'talkL' : 'meowL')); if (n && !G.hint3) { G.hint3 = 1; toast(tr('hint3'), 3); } } b.style.setProperty('--p', n ? 1 : 1 - G.meow / lv().wait); b.classList.toggle('wait', G.meow > 0 && !n);
}

// ───────── 跳ぶ：塀・箱・車・自販機・日よけに乗る、上を歩く、すき間や低い物を越える、紙箱に入る、すべり台、降りる ─────────
const AXES = (w) => w.x1 - w.x0 > w.z1 - w.z0 ? [1, 0] : [0, 1]; // 塀の向き
function leap(to, yaw = cat.yaw) { cat.jump = { t: 0, T: to.slide ? .95 : CFG.cat.jumpTime + Math.max(0, Math.abs(to.y - cat.y) - 1) * .1, x: cat.x, y: cat.y, z: cat.z, yaw: cat.yaw, to, yaw1: cat.yaw + angDiff(cat.yaw, yaw) }; cat.wall = null; cat.nest = false; cat.high = !to.hop; cat.kx = cat.kz = G.push = G.again = 0; if (!to.hop) cat.w = 0; if (to.slide) { snd.slide(); toast(tr('slide'), 1.4); } else snd.jump(); } // その場の小さなジャンプ（hop）は、足はよけられるが体や犬には当たる
function leapOnto(to, fx, fz) { // 塀に乗るときは、塀に沿って向きをそろえる
  if (to.wall.perch !== 'wall') return leap(to);
  const [ux, uz] = AXES(to.wall), c = fx * ux + fz * uz, w = to.wall, rest = ux ? w.x1 + w.x0 - 2 * to.x : w.z1 + w.z0 - 2 * to.z, s = Math.sign(Math.abs(c) > .15 ? c : rest) || 1; leap(to, Math.atan2(-ux * s, -uz * s));
}
function jumpTarget() { // ボタンを押したときの行き先（なければ null）
  const fx = -Math.sin(cat.yaw), fz = -Math.cos(cat.yaw), col = city.colliders, w = cat.wall, y = cat.y; if (cat.jump) return null; if (!w) return y || col.under(cat.x, cat.z) ? null : col.findPerch(cat.x, cat.z, fx, fz, CFG.cat.jumpRange);
  if (w.perch !== 'wall') return padExit([0, .7, -.7, 1.5, -1.5, 2.4, -2.4, Math.PI]); const pad = col.findPerch(cat.x, cat.z, fx, fz, CFG.cat.jumpGap, { skip: w, y, only: 'pad' }); if (pad) return pad;
  const [ux, uz] = AXES(cat.wall), side = fx * uz + fz * ux, road = (s) => Math.min(...city.map.roadsX.map(r => Math.abs(cat.x + uz * s - r.c) - r.w / 2), ...city.map.roadsZ.map(r => Math.abs(cat.z + ux * s - r.c) - r.w / 2)); // 横を向いていればその側、そうでなければ道のある側へ降りる
  const s = Math.abs(side) > .5 ? Math.sign(side) : road(1) < road(-1) ? 1 : -1; return col.findGround(cat.x, cat.z, uz * s, ux * s, y) || col.findGround(cat.x, cat.z, -uz * s, -ux * s, y);
}
function padExit(turns) { // 箱や車の上から：向いている方向のほかの足場 → 地面の順に探す。turns = 試す向き（正面からのずれ）
  const w = cat.wall, col = city.colliders; for (const o of turns) {
    const fx = -Math.sin(cat.yaw + o), fz = -Math.cos(cat.yaw + o), out = Math.min(fx ? ((fx > 0 ? w.x1 : w.x0) - cat.x) / fx : 1e9, fz ? ((fz > 0 ? w.z1 : w.z0) - cat.z) / fz : 1e9); // out = 足場の端までの距離
    if (w.slide && !o) { const dx = w.slide.x - cat.x, dz = w.slide.z - cat.z; if ((dx * fx + dz * fz) / Math.hypot(dx, dz) > .6) return { ...w.slide, y: 0, wall: null, slide: true }; }
    const p = !o && col.findPerch(cat.x, cat.z, fx, fz, out + 1.1, { skip: w, y: cat.y }); if (p) return p; const g = col.findGround(cat.x, cat.z, fx, fz, cat.y, out); if (g) return g;
  }
  return null;
}
function hop() { // 近くに乗れる物がないとき：前へ小さく跳ぶ
  const s = cat.v < -.2 ? -1 : 1, want = clamp(Math.abs(cat.v) * CFG.cat.jumpTime * 1.05, .8, 1.7); leap(city.colliders.findHop(cat.x, cat.z, -Math.sin(cat.yaw) * s, -Math.cos(cat.yaw) * s, want, cat.r + .01));
}
function jump() { if (G.state === 'held') return struggle(); if (G.state !== 'play') return; if (cat.jump) { G.again = G.time + .18; return; } const to = jumpTarget(); if (!to) { if (!cat.wall && !city.colliders.under(cat.x, cat.z)) hop(); return; } if (to.wall) leapOnto(to, -Math.sin(cat.yaw), -Math.cos(cat.yaw)); else leap(to); }
function stepJump(dt) {
  const j = cat.jump, { hop, slide } = j.to; j.t = Math.min(1, j.t + dt / j.T); const t = j.t, e = hop || slide ? t : smooth(0, 1, t); cat.x = lerp(j.x, j.to.x, e); cat.z = lerp(j.z, j.to.z, e); cat.y = slide ? lerp(j.y, 0, t) : lerp(j.y, j.to.y, smooth(0, j.to.y > j.y ? .75 : 1, t)) + Math.sin(t * Math.PI) * (hop ? j.to.h : .16); if (!hop) cat.yaw = lerp(j.yaw, j.yaw1, e);
  if (t < 1) return; const w = j.to.wall; cat.y = j.to.y; cat.wall = w; cat.jump = null; cat.high = !!w; cat.nest = !!w?.nest; G.rest = 0; if (cat.nest) { cat.v = 0; snd.nest(); toast(tr('nest'), 2); people.meow(cat.x, cat.z, 4, 2.4, .8); } else snd.land(w?.mat, clamp((j.y - cat.y - .6) / 2, 0, 1)); // 箱に入った猫は通行人も足を止めて見る
  if (G.again > G.time) jump(); // 着地の直前に押したボタンも受け付ける
}
function stepPad(dt, fwd) { // 箱や車の上：自由に歩き、端で前進を押し続けると前へ降りる
  const w = cat.wall, mx = Math.min(.12, (w.x1 - w.x0) / 2), mz = Math.min(.12, (w.z1 - w.z0) / 2), fx = -Math.sin(cat.yaw), fz = -Math.cos(cat.yaw), d = cat.v * dt, p = { x: cat.x + fx * d, z: cat.z + fz * d }; if (!w.nest) city.colliders.resolve(p, .12, true, 99);
  const x = w.nest ? cat.x : clamp(p.x, w.x0 + mx, w.x1 - mx), z = w.nest ? cat.z : clamp(p.z, w.z0 + mz, w.z1 - mz), stuck = (x - cat.x) * fx + (z - cat.z) * fz < Math.abs(d) * .4; cat.x = x; cat.z = z; G.push = fwd && stuck && cat.v > .6 ? G.push + dt : 0; if (G.push > CFG.cat.edge) { G.push = 0; const to = padExit([0]); if (to) return to.wall ? leapOnto(to, fx, fz) : leap(to); cat.v = 0; }
  if (!w.nest || G.hp >= lv().hp || G.rested.has(w)) return; G.rest += dt; if (G.rest >= CFG.cat.nest) { G.rested.add(w); G.hp++; hud(); snd.love(); toast(tr('nestHp'), 1.8); } // 箱の中でひと休み
}
function stepWall(dt, fwd, turning) {
  const w = cat.wall, [ux, uz] = AXES(w), fx = -Math.sin(cat.yaw), fz = -Math.cos(cat.yaw), c = fx * ux + fz * uz, s = Math.sign(c) || 1, col = city.colliders;
  cat.x = ux ? cat.x : damp(cat.x, (w.x0 + w.x1) / 2, 12, dt); cat.z = uz ? cat.z : damp(cat.z, (w.z0 + w.z1) / 2, 12, dt);
  if (Math.abs(c) < .5) { cat.v = 0; if (fwd && !turning) { const q = fx * uz + fz * ux, k = Math.sign(q), to = col.findPerch(cat.x, cat.z, uz * k, ux * k, CFG.cat.jumpGap, { skip: w, y: cat.y }); if (to) leapOnto(to, fx, fz); else { const g = col.findGround(cat.x, cat.z, uz * k, ux * k, cat.y); if (g) leap(g); } } return; } // 横を向いて前進 = その側へ降りる
  if (fwd && !turning) cat.yaw += angDiff(cat.yaw, Math.atan2(-ux * s, -uz * s)) * Math.min(1, dt * 5);
  const d = cat.v * s * dt, lo = (ux ? w.x0 : w.z0) + .1, hi = (ux ? w.x1 : w.z1) - .1, p = (ux ? cat.x : cat.z) + d, q = clamp(p, lo, hi); if (ux) cat.x = q; else cat.z = q; if (p === q) return;
  if (cat.v <= 0) { cat.v = 0; return; } const ax = ux * s, az = uz * s, to = col.findPerch(cat.x, cat.z, ax, az, CFG.cat.jumpGap, { skip: w, y: cat.y }); if (to) return leapOnto(to, ax, az); const g = col.findGround(cat.x, cat.z, ax, az, cat.y) || jumpTarget(); if (g) leap(g); else cat.v = 0; // 端：次の塀へ飛び移る、なければ前か道の側へ降りる
}

// ───────── 猫好きにつかまる：なでられる（体力 +1）／抱っこで運ばれる ─────────
function grab(p, mode) { if (G.state !== 'play' || G.inv > 0 || cat.y || cat.jump) return false; G.hug = mode; G.taps = 0; G.drop = null; G.from = { x: cat.x, z: cat.z, y: cam.position.y, yaw: cat.yaw, px: p.x, pz: p.z, far: 0 }; cat.v = cat.w = cat.kx = cat.kz = 0; setState('held'); snd.meow(1.1); toast(tr(mode), mode === 'pet' ? CFG.fan.pet : 30); return true; }
function struggle() { if (G.hug !== 'carry' || G.drop) return; G.taps++; G.shake = .8; snd.jump(); if (G.taps >= CFG.fan.taps) { toast(tr('free'), 1.4); putDown(); } }
function putDown() { // 抱っこしている人のまわりで、猫が立てる場所を探す
  const p = people.fan, col = city.colliders, a0 = p.yaw; let s = null; for (const r of [.6, .85, 1.15]) for (const o of [0, .8, -.8, 1.6, -1.6, 2.4, -2.4, Math.PI]) { const x = p.x + Math.sin(a0 + o) * r, z = p.z + Math.cos(a0 + o) * r; if (!s && !col.resolve({ x, z }, .17, true) && !col.isCrouch(x, z) && people.clear(p.x, p.z, x, z)) s = { x, z }; }
  s ||= { x: G.safe.x, z: G.safe.z }; G.drop = { t: 0, x: s.x, z: s.z, x0: cam.position.x, y0: cam.position.y, z0: cam.position.z };
}
function release() { people.letGo(); G.inv = Math.max(G.inv, 2); G.hurt = 0; G.held = 0; cat.eye = CFG.cat.eye; setState('play'); }
function stepHeld(dt) {
  if (passTime(dt)) return people.letGo(); const p = people.fan, f = G.from; if (!p) return release(); G.shake = damp(G.shake, 0, 5, dt); G.phase += dt * 3;
  people.update(dt, { x: cat.x, z: cat.z, r: -9, y: 2 }, -Math.sin(cat.yaw), -Math.cos(cat.yaw), () => { }); dogs.update(dt, G.time, { x: 999, z: 999, y: 0 }, true, 0, () => false); const sway = calm ? 0 : Math.sin(G.time * 41) * G.shake * .05; let pitch = 0;
  if (G.hug === 'pet') { // 相手のほうを向いて見上げる
    const t = p.fan.t, e = smooth(0, .5, t) * (1 - smooth(CFG.fan.pet - .35, CFG.fan.pet, t)); cat.yaw += angDiff(cat.yaw, Math.atan2(cat.x - p.x, cat.z - p.z)) * Math.min(1, dt * 6); cam.position.set(cat.x, CFG.cat.eye - .02 * e + (calm ? 0 : Math.sin(t * 7) * .008 * e), cat.z); pitch = .66 * e; if (t >= 1.7 && t - dt < 1.7) snd.meow(.5, 'meow', .95); // 抱かれた瞬間は grab() で鳴くので、途中で小さくもう一声
    if (t >= CFG.fan.pet) { const heal = G.hp < lv().hp; if (heal) G.hp++; hud(); release(); toast(tr(heal ? 'petHp' : 'petEnd'), 1.8); return; }
  } else if (!G.drop) { // 胸の前で抱えられて進む
    f.far += Math.hypot(p.x - f.px, p.z - f.pz); f.px = p.x; f.pz = p.z; const e = smooth(0, .7, p.fan.t), X = p.x + Math.sin(p.yaw) * .2, Z = p.z + Math.cos(p.yaw) * .2; cat.x = lerp(f.x, X, e); cat.z = lerp(f.z, Z, e); cat.yaw = f.yaw + angDiff(f.yaw, p.yaw + Math.PI) * e; cam.position.set(cat.x, lerp(f.y, 1.3 * p.s, e) + (calm ? 0 : Math.abs(Math.sin(p.phase)) * .018), cat.z); pitch = -.1 * e; $('jump').classList.remove('ready'); $('jump').style.setProperty('--p', G.taps / CFG.fan.taps);
    if (f.far > CFG.fan.far || p.fan.t > CFG.fan.far / CFG.fan.walk * 1.4) { toast(tr('dropped'), 1.8); putDown(); }
  } else { const q = G.drop, t = q.t = Math.min(1, q.t + dt / .5), e = smooth(0, 1, t); cat.x = q.x; cat.z = q.z; cam.position.set(lerp(q.x0, q.x, e), lerp(q.y0, CFG.cat.eye, e * e) + Math.sin(t * Math.PI) * .12, lerp(q.z0, q.z, e)); if (t >= 1) { snd.land(); release(); return; } }
  cam.rotation.set(pitch, cat.yaw, sway); cam.updateProjectionMatrix(); paws.group.visible = G.hug === 'carry'; paws.update(G.phase / 2, .12, dt); shadowAt(cat.x - Math.sin(cat.yaw) * 9, cat.z - Math.cos(cat.yaw) * 9, CFG.view.shadowRange);
}

// ───────── 傾偈：停低時鐘，行近對方，揀一個答法 ─────────
const YOU = () => { const s = tr(who); return lang === 'en' ? s.toLowerCase() : s.replace(/（.*）/, ''); };
function startTalk(n) { G.npc = n; n.talk = true; cat.v = cat.w = cat.kx = cat.kz = 0; G.tilt = cam.rotation.x - .045; setState('talk'); snd.meow(1.1); $('t-name').textContent = line(n.id); tell(n.id + '_0', ['a', 'b']); }
function tell(k, acts) { G.say = { text: line(k, { who: YOU() }), n: 0, acts }; $('t-line').textContent = ''; $('t-full').textContent = G.say.text; $('t-acts').replaceChildren(); if (calm) G.say.n = 1e3; }
function sayDone() { // 句嘢出齊先出掣
  const { text, acts } = G.say; G.say.done = true; $('t-line').textContent = text; $('t-acts').replaceChildren(...acts.map(k => { const b = document.createElement('button'); b.className = 'btn'; b.textContent = k === 'end' ? tr('next') : line(G.npc.id + '_' + k); b.onclick = (e) => { e.stopPropagation(); choose(k); }; return b; })); $('t-acts').firstChild.focus({ preventScroll: true });
}
function choose(k) {
  if (G.state !== 'talk' || !G.say.done) return; snd.ui(); const n = G.npc; if (k === 'end') return endTalk(); n.done = true; const [l, fx] = talk.outcome(n, k); G.fx = fx; if (n.c.cat || k === 'b') snd.meow(.8); tell(l, ['end']);
}
function endTalk() { const n = G.npc; n.talk = false; G.npc = null; setState('play'); G.inv = Math.max(G.inv, 2); G.hurt = 0; reward(G.fx); }
function reward(fx) { // 傾完偈有咩著數
  const g = city.info.goal, look = (p) => { G.face = Math.atan2(cat.x - p.x, cat.z - p.z); }, hint = CFG.talk.hint, t = (k, v) => toast(tr(k, v), 3.2);
  if (fx === 'hp' && G.hp >= lv().hp) fx = 'luck'; if (fx === 'guide' && lv().guide) fx = 'sniff'; // 用唔著嘅獎勵換第二樣
  if (fx === 'sniff') { const f = talk.sniff(); if (f) { look(f); snd.love(); return t('fxSniff'); } fx = 'guide'; }
  if (fx === 'guide') { G.guide = hint; look(g.gate); snd.love(); return t('fxGuide'); }
  if (fx === 'hp') { G.hp++; hud(); snd.love(); return t('petHp'); }
  if (fx === 'luck') { G.inv = CFG.talk.luck; snd.love(); return t('fxLuck', { n: CFG.talk.luck }); }
  if (fx === 'fish' || fx === 'fish2') return gain(fx === 'fish2' ? 2 : 1);
  if (fx === 'dog') { const d = dogs.list.map(d => [Math.hypot(d.x - cat.x, d.z - cat.z), d]).sort((a, b) => a[0] - b[0])[0]; if (d) { d[1].rest = 0; dogs.set(d[1], 'alert'); } snd.bark(.5, d?.[1].x, d?.[1].z, .9, .7); t('fxDog'); }
}
function gain(n) { // 食魚乾（搵到嘅或者人哋送嘅）
  const before = G.fish, heal = G.hp < lv().hp, need = lv().need; if (heal) G.hp++; G.fish += n; snd.eat(G.fish, heal); hud();
  if (before < need && G.fish >= need) { snd.full(); G.near = Math.hypot(cat.x - city.info.goal.x, cat.z - city.info.goal.z) < 9; toast(tr('full'), 3); } else toast((n > 1 ? tr('fxFish', { n }) : tr(heal ? 'eatHp' : 'eat')) + (G.fish < need ? tr('more', { n: short() }) : ''), n > 1 ? 2.6 : 1.6);
}
function stepTalk(dt) {
  const n = G.npc, s = G.say; if (!s.done) { const a = Math.floor(s.n); s.n += dt * CFG.talk.type * (lang === 'en' ? 2.2 : 1); const b = Math.floor(s.n), w = lang === 'en' ? 5 : 2; if (b >= s.text.length) sayDone(); else if (b !== a) { $('t-line').textContent = s.text.slice(0, b); if (Math.floor(b / w) !== Math.floor(a / w)) snd.babble(n.c.voice, n.x, n.z); } }
  people.update(dt, { x: cat.x, z: cat.z, r: -9 }, -Math.sin(cat.yaw), -Math.cos(cat.yaw), () => { }, [cat.x, cat.z, .6]); dogs.update(dt, G.time, { x: 999, z: 999, y: 0 }, true, 0, () => false); if (n.p) n.p.low = damp(n.p.low, 1, 4, dt);
  const dx = cat.x - n.x, dz = cat.z - n.z, d = Math.hypot(dx, dz) || 1, far = n.c.cat ? .8 : 1.5, q = { x: n.x + dx / d * far, z: n.z + dz / d * far }; if (!city.colliders.resolve({ ...q }, cat.r, true) && dogs.clear(n.x, n.z, q.x, q.z, .1)) { cat.x = damp(cat.x, q.x, 4, dt); cat.z = damp(cat.z, q.z, 4, dt); } // 企返喺睇得清個樣嘅距離
  const wide = W > H, face = n.c.cat ? .36 : 1.16 * n.s, lean = n.c.cat ? 0 : .36 * n.s; cat.yaw += angDiff(cat.yaw, Math.atan2(dx, dz) - (wide ? .34 : 0)) * Math.min(1, dt * 6); G.tilt = damp(G.tilt, Math.atan2(face - cat.eye, d - lean) - (wide ? .06 : .24), 6, dt); cat.eye = damp(cat.eye, CFG.cat.eye, 8, dt);
  cam.position.set(cat.x, cat.eye, cat.z); cam.rotation.set(.045 + G.tilt, cat.yaw, 0); cam.fov = damp(cam.fov, baseFov() - (wide ? 6 : 14), 5, dt); cam.updateProjectionMatrix(); shadowAt(cat.x - Math.sin(cat.yaw) * 9, cat.z - Math.cos(cat.yaw) * 9, CFG.view.shadowRange); Object.assign(snd.ear, { x: cat.x, z: cat.z, yaw: cat.yaw });
}

function onHit(dx, dz, p) {
  if (G.inv > 0 || G.state !== 'play') return; if (cat.jump) { cat.jump = null; cat.y = 0; } G.inv = G.hurt = CFG.invuln; G.hp--; G.hits++; cat.kx = dx * CFG.knock; cat.kz = dz * CFG.knock; cat.v = 0; G.shake = 1; snd.hit(); navigator.vibrate?.(60); hud();
  toast(tr(p.dog ? 'dog' : p.bike ? 'bike' : 'hit' + G.hits % 3)); if (G.hp <= 0) setState('faint');
}

function stepPlay(dt) {
  const c = CFG.cat, f = ui.get('up'), k = ui.get('down'), l = ui.get('left'), r = ui.get('right'); G.inv = Math.max(0, G.inv - dt); G.hurt = Math.max(0, G.hurt - dt); G.guide = Math.max(0, G.guide - dt); G.tilt = damp(G.tilt, 0, 6, dt); stepMeow(dt); if (passTime(dt)) return;
  if (G.face !== null) { const e = angDiff(cat.yaw, G.face); if (l || r || Math.abs(e) < .04) G.face = null; else cat.yaw += e * Math.min(1, dt * 4); } // 傾完偈望住對方指嘅方向
  G.held = f ? G.held + dt : 0; const want = f ? (cat.wall ? c.wallWalk : lerp(c.walk, c.run, smooth(c.runAfter, c.runAfter + .9, G.held))) : k ? -c.back : 0; if (cat.high) G.held = 0; cat.v = damp(cat.v, want, c.accel, dt); cat.w = damp(cat.w, (l ? c.turn : 0) - (r ? c.turn : 0), c.turnAccel, dt); if (!cat.jump || cat.jump.to.hop) cat.yaw += cat.w * dt; Object.assign(snd.ear, { x: cat.x, z: cat.z, yaw: cat.yaw });
  const fx = -Math.sin(cat.yaw), fz = -Math.cos(cat.yaw), ox = cat.x, oz = cat.z; if (cat.jump) stepJump(dt); else if (cat.wall) cat.wall.perch === 'wall' ? stepWall(dt, f, l || r) : stepPad(dt, f); else { cat.x += (fx * cat.v + cat.kx) * dt; cat.z += (fz * cat.v + cat.kz) * dt; } cat.kx = damp(cat.kx, 0, 6, dt); cat.kz = damp(cat.kz, 0, 6, dt);
  people.update(dt, cat, fx, fz, onHit, GUARD()); if (G.state !== 'play') return; stepDogs(dt); if (G.state !== 'play') return; const air = cat.y > 0 || !!cat.jump, bump = !air && city.colliders.resolve(cat, cat.r, true); $('jump').classList.toggle('ready', !!jumpTarget()); if (!G.hint2 && G.play > 9 && G.toastT <= 0) { G.hint2 = 1; toast(tr('hint2'), 3.6); } // ready = 乗れる物が届く所にある
  if (fish.eat(cat)) gain(1);
  const moved = Math.hypot(cat.x - ox, cat.z - oz), sp = moved / Math.max(dt, 1e-4); if (bump && Math.abs(cat.v) > 1.5 && sp < Math.abs(cat.v) * .35) { cat.v *= .4; G.held = 0; if (!(G.bumpT > 0)) { snd.bump(); G.bumpT = .5; } } G.bumpT = (G.bumpT || 0) - dt;
  G.phase += moved * 9.5; const gait = cat.jump ? 0 : clamp(sp / 2.2, 0, 1); if (Math.floor(G.phase / Math.PI) !== G.stepped) { G.stepped = Math.floor(G.phase / Math.PI); if (gait > .2) snd.paw(cat.wall?.mat); }
  // 第一視角鏡頭
  const under = !air && city.colliders.isCrouch(cat.x, cat.z); cat.eye = damp(cat.eye, under ? c.crouchEye : c.eye, 10, dt); cat.lx = damp(cat.lx, ui.look.x, 10, dt); cat.ly = damp(cat.ly, ui.look.y, 10, dt); G.shake = damp(G.shake, 0, 4, dt); const bob = calm ? 0 : gait, s = calm ? G.shake * .25 : G.shake;
  cam.position.set(cat.x + Math.cos(cat.yaw) * Math.sin(G.phase / 2) * .006 * bob, cat.y + cat.eye + Math.abs(Math.sin(G.phase / 2)) * .011 * bob - s * .07, cat.z - Math.sin(cat.yaw) * Math.sin(G.phase / 2) * .006 * bob);
  cam.rotation.set(.045 + G.tilt + cat.ly * .7 + Math.sin(G.phase) * .004 * bob + Math.sin(G.time * 41) * s * .06, cat.yaw + cat.lx, Math.sin(G.phase / 2) * .006 * bob - cat.w * .012 + Math.sin(G.time * 33) * s * .16); cam.fov = damp(cam.fov, baseFov() + smooth(2.8, 4, sp) * 5, 4, dt); cam.near = .03; cam.updateProjectionMatrix();
  paws.group.visible = !under && Math.abs(cat.lx) < .2; paws.update(G.phase / 2, gait, dt); $('hurt').style.opacity = clamp(G.hurt / CFG.invuln, 0, 1) * .8; shadowAt(cat.x + fx * 9, cat.z + fz * 9, CFG.view.shadowRange); if (G.inv <= 0 && !bump && !air && G.play % 1 < dt) G.safe = { x: cat.x, z: cat.z, yaw: cat.yaw };
  const g = city.info.goal, gd = Math.hypot(cat.x - g.x, cat.z - g.z); if (!air && gd < g.r) { if (!short()) setState('end'); else if (!G.told) { G.told = true; snd.bump(); toast(tr('short', { n: short() }), 2.8); } } // 足りないときは知らせるだけ（離れて戻るとまた知らせる）
  else if (!G.near && gd < 9) { G.near = true; toast(tr(short() ? 'nearShort' : 'near', { n: short() }), 2.4); } if (gd > g.r + 1.5) G.told = false;
}

function stepPeek(dt) { const T = CFG.peekTime; people.update(dt * .25, { x: cat.x, z: cat.z, r: -9 }, 0, 1, () => { }); $('peekbar').firstElementChild.style.transform = `scaleX(${clamp(1 - G.t / T, 0, 1)})`; pins(); lids(Math.max(1 - G.t / .3, smooth(T - .3, T, G.t), 0)); if (G.t >= T) { setState('play'); G.open = .4; } }
function stepFaint(dt) { // 體力用晒：倒數完先喺附近安全位置再起步
  const T = CFG.faintTime, left = Math.max(0, T - G.t), b = $('faint').firstElementChild; b.textContent = Math.ceil(left) || 1; b.style.setProperty('--p', left / T); if (passTime(dt)) return;
  people.update(dt, { x: cat.x, z: cat.z, r: -9 }, -Math.sin(cat.yaw), -Math.cos(cat.yaw), () => { }, [cat.x, cat.z, .8]); dogs.update(dt, G.time, { x: 999, z: 999, y: 0 }, true, 0, () => false);
  const t = G.t; cam.position.y = lerp(cat.eye, .09, smooth(0, .5, t)); cam.rotation.z = smooth(0, .5, t) * .5; lids(Math.max(smooth(.3, 1, t) * .62, smooth(T - .4, T - .05, t)));
  if (t >= T) { G.hp = lv().hp; G.inv = 2.5; G.hurt = 0; Object.assign(cat, G.safe, { y: 0, wall: null, jump: null, high: false, nest: false, v: 0, w: 0, kx: 0, kz: 0 }); people.reset(cat.x, cat.z, -Math.sin(cat.yaw), -Math.cos(cat.yaw)); hud(); dogs.calmDown(); setState('play'); G.open = .7; }
}
// ───────── 猫から人へ戻る ─────────
function makeHero() { // 人の体 + まわりを回る金の粒
  const group = new THREE.Group(), mat = magicMaterial({ rim: '#ffcf8a', rimK: .25, cut: -9, dir: -1, fur: .35 }), mesh = new THREE.Mesh(makeHuman(who), mat), n = 260, g = new THREE.BufferGeometry(), seed = Array.from({ length: n }, () => [Math.random(), Math.random(), Math.random()]); mesh.castShadow = mesh.receiveShadow = true;
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const dust = new THREE.Points(g, new THREE.PointsMaterial({ map: haloTex(), size: .11, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })), flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); dust.frustumCulled = false; group.add(mesh, dust, flash);
  return { group, mesh, mat, update(t) { // t = 変身が始まってからの秒数
    const p = g.attributes.position, up = smooth(.3, 2.2, t); seed.forEach(([a, b, c], i) => { const h = (b + t * (.35 + c * .5)) % 1, r = lerp(.5, .36, up) * (.75 + c * .6), w = a * 6.28 + t * (2.4 + c * 2); p.setXYZ(i, Math.cos(w) * r, h * lerp(.6, 1.9, up), Math.sin(w) * r); }); p.needsUpdate = true;
    dust.material.opacity = smooth(0, .6, t) * (1 - smooth(2.4, 3.6, t)); flash.material.opacity = Math.exp(-((t - 1.15) ** 2) * 9) * .95; flash.position.y = lerp(.3, .9, up); flash.scale.setScalar(1.2 + up * 2.6); mat.userData.u.uCut.value = lerp(-.15, 1.95, smooth(1, 2.5, t));
  } };
}
function showKitty(cut) { kitty.mat.userData.u.uCut.value = cut; for (const o of kitty.head.children) if (!o.isMesh || o.material !== kitty.mat) o.visible = cut > .3; } // cut より上を消す（9 = 全身）
const TURN = 2; // 結末で変身が始まる秒数
function stepEnd(dt) { // 由貓眼拉返出嚟，影住隻貓坐喺門口，跟住變返人
  const g = city.info.goal, t = smooth(0, 3.4, G.t), ex = g.gate.x - g.door.x, ez = g.gate.z - g.door.z, l = Math.hypot(ex, ez), ux = ex / l, uz = ez / l; if (!G.seat) { G.seat = { x: cat.x, z: cat.z, p: cam.position.clone(), q: cam.quaternion.clone(), f: cam.fov }; }
  const sx = g.door.x + ux * .95, sz = g.door.z + uz * .95, a = lerp(.34, .12, t) + Math.sin(G.time * .2) * .06, d = lerp(1.25, 2.5, t), dx = ux * Math.cos(a) - uz * Math.sin(a), dz = uz * Math.cos(a) + ux * Math.sin(a); const u = G.t - TURN, m = smooth(.4, 2.6, u); placeKitty(sx, sz, Math.atan2(-ux, -uz)); kitty.group.visible = G.t > .5 && u < 1.5; showKitty(u < .4 ? 9 : lerp(.6, -.15, smooth(.4, 1.4, u)));
  hero.group.visible = u > 0; hero.group.position.set(sx, 0, sz); hero.group.rotation.y = Math.atan2(ux, uz); if (u > 0) hero.update(u); if (u > 0 && !G.turn) { G.turn = true; snd.turn(); } if (u > 1.15 && !G.turned) { G.turned = true; snd.reveal(); } kitty.update(G.time, dt); lids(Math.max(0, 1 - Math.abs(G.t - .5) / .4));
  if (G.t > .5) { cam.fov = W < H ? 46 : 34; const D = lerp(d, W < H ? 4.9 : 5.2, m); cam.position.set(sx + dx * D, lerp(lerp(.5, .8, t), 1.15, m), sz + dz * D); const K = W > H ? .6 * m : 0; cam.lookAt(sx + dz * K, lerp(lerp(.36, W < H ? .38 : .5, t), W < H ? .62 : .95, m), sz - dx * K); /* 橫向時將人移去左邊，唔好畀結果卡遮住 */ cam.updateProjectionMatrix(); } shadowAt(sx, sz, CFG.view.shadowRange); people.update(dt, { x: sx, z: sz, r: .1 }, -dx, -dz, () => { }, [sx + dx * 4, sz + dz * 4, 1.9]); dogs.update(dt, G.time, { x: 999, z: 999, y: 0 }, true, 0, () => false);
  if (G.t > TURN + 3.2 && $('end').hidden) { let best = G.play; const key = rec(G.level); try { best = Math.min(G.play, +localStorage.getItem(key) || 1e9); localStorage.setItem(key, best); } catch { } result(true); }
}
function result(win) { // 結果の表示（時間切れのときは最速記録に入れない）
  track(win ? 'win' : 'lose', score()); if (G.level === 'daily') lbResult(win, { secs: G.play, hits: G.hits, fish: G.fish });
  $('end').hidden = false; $('end').classList.toggle('lost', !win); label($('e-title'), win ? 'win' : 'lose'); label($('e-note'), win ? 'winNote' : 'loseNote'); label($('again'), win ? 'again' : 'retry'); $('e-time').textContent = fmt(G.play); $('e-hits').textContent = tr('hitsN', { n: G.hits }); G.last = { win, coat: G.coat, level: G.level, time: fmt(G.play), hits: G.hits, fish: G.fish }; $('e-fish').textContent = tr('ateN', { n: win ? G.fish : `${G.fish}/${lv().need}` }); showBest();
}
function stepFail(dt) { // 時間切れ：日が暮れ、カメラが引いて、その場にすわる猫を映す
  if (!G.seat) { const s = cat.jump ? cat.jump.to : city.colliders.isCrouch(cat.x, cat.z) && !cat.y ? { ...G.safe, y: 0 } : cat, open = (a) => dogs.clear(s.x, s.z, s.x + Math.sin(a) * 2.8, s.z + Math.cos(a) * 2.8, .12), A0 = cat.yaw + Math.PI, a = s.y ? cat.yaw : [0, .7, -.7, 1.4, -1.4, 2.1, -2.1, Math.PI].map(o => A0 + o).find(open) ?? A0; G.seat = { x: s.x, y: s.y, z: s.z, a }; }
  const { x, y, z, a } = G.seat, t = smooth(.4, 4, G.t), d = lerp(1.1, 2.5, t), b = a + Math.sin(G.time * .2) * .05; placeKitty(x, z, a + Math.PI + .35); kitty.group.position.y = y; kitty.group.visible = G.t > .4; kitty.update(G.time, dt); kitty.head.rotation.x = .3 * t; lids(Math.max(0, 1 - Math.abs(G.t - .4) / .4)); $('night').style.opacity = smooth(.4, 3, G.t) * .85;
  if (G.t > .4) { cam.fov = W < H ? 46 : 34; cam.position.set(x + Math.sin(b) * d, y + lerp(.45, .95, t), z + Math.cos(b) * d); cam.lookAt(x, y + lerp(.3, W < H ? .2 : .34, t), z); cam.updateProjectionMatrix(); } shadowAt(x, z, CFG.view.shadowRange); people.update(dt, { x, z, r: .1 }, Math.sin(a), Math.cos(a), () => { }, [x, z, 2.2]); dogs.update(dt, G.time, { x: 999, z: 999, y: 0 }, true, 0, () => false);
  if (G.t > 2.6 && $('end').hidden) result(false);
}

function step(dt) {
  if (G.ask) return; // 終了の確認中は止める
  G.time += dt; G.t += dt; if (G.toastT > 0 && (G.toastT -= dt) <= 0) $('toast').classList.remove('on');
  if (G.state === 'title' || G.state === 'intro') stepIntro(dt);
  else {
    city.update(G.time); fish.update(G.time); if (kitty.group.visible && G.state !== 'end') kitty.update(G.time, dt);
    if (G.state === 'map') { people.update(dt * .5, { x: cat.x, z: cat.z, r: -9 }, 0, 1, () => { }, KEEP()); cam.position.x = mapView.pos.x + Math.sin(G.time * .4) * .8; pins(); }
    else if (G.state === 'descend') { people.update(dt * .5, { x: cat.x, z: cat.z, r: -9 }, 0, -1, () => { }, KEEP()); stepDescend(dt); } else if (G.state === 'play') stepPlay(dt); else if (G.state === 'peek') stepPeek(dt); else if (G.state === 'faint') stepFaint(dt); else if (G.state === 'held') stepHeld(dt); else if (G.state === 'talk') stepTalk(dt); else if (G.state === 'end') stepEnd(dt); else if (G.state === 'fail') stepFail(dt);
    stepMark(G.time); talk.step(dt, G.time);
    if (G.open > 0 && G.state !== 'descend') { G.open -= dt; lids(clamp(G.open * 1.6, 0, 1)); }
  }
}
function render() { const i = (G.state === 'title' || G.state === 'intro') && intro; R.render(i ? intro.scene : scene, i ? intro.cam : cam); }

let last = 0, acc = 0, cnt = 0;
function loop(now) {
  const raw = (now - last) / 1000; last = now; if (raw > .5) return; step(Math.min(raw, .05)); render();
  // 自動降解像度：手機跟唔上就慢慢減，保持流暢
  if (G.state === 'play') { acc += raw; if (++cnt >= 45) { const ms = acc / cnt * 1000; acc = cnt = 0; if (ms > 24 && pr > 1) { pr = Math.max(1, pr - .2); resize(); } else if (ms > 30 && sun.shadow.mapSize.x > 1024) { sun.shadow.mapSize.setScalar(1024); sun.shadow.map?.dispose(); sun.shadow.map = null; } } }
}

$('start').onclick = async () => { snd.unlock(); snd.ui(); G.level = pick; if (city.map !== MAPS[pick]) await prepare($('start')); hero.mesh.geometry = makeHuman(who); newGame(); setState('intro'); };
for (const b of document.querySelectorAll('.levels button')) b.onclick = () => { snd.ui(); pickLevel(b.dataset.l); };
setLang(); $('lang').value = lang; $('lang').onchange = (e) => { snd.ui(); setLang(e.target.value); };
pickLevel(pick); pickWho(who); $('prev').onclick = () => swapWho(1); $('next').onclick = () => swapWho(-1);
$('skip').onclick = () => { $('white').style.opacity = 0; G.open = .6; setState('map'); };
$('go').onclick = () => { snd.ui(); setState('descend'); };
$('peek').onclick = () => { if (G.state !== 'play' || !G.peeks) return; G.peeks--; snd.ui(); hud(); setState('peek'); };
$('talk').onclick = () => { if (G.say && !G.say.done) sayDone(); }; $('meow').onpointerdown = (e) => { e.preventDefault(); meow(); }; ui.onMeow = meow; $('jump').onpointerdown = (e) => { e.preventDefault(); jump(); }; ui.onJump = jump; // click だと移動中の 2 本目の指に反応しない端末がある
$('mute').onclick = () => { snd.mute(!snd.muted); $('mute').classList.toggle('m', snd.muted); };
$('again').onclick = async () => { snd.ui(); G.level = pick; if (city.map !== MAPS[pick]) await prepare($('again')); G.seat = null; G.near = false; kitty.group.position.y = 0; newGame(); setState('map'); G.open = .6; };
$('home').onclick = () => goHome($('home')); $('share').onclick = () => { snd.ui(); share(); }; $('rank').onclick = $('rank2').onclick = () => { snd.ui(); openBoard(); }; $('share2').onclick = () => { snd.ui(); share(G.last); };
async function goHome(b) { // タイトルへ戻る：開場の場面を作り直す（人を選び直せる）
  if (b.disabled) return; b.disabled = $('again').disabled = true; label(b, 'homing'); snd.ui(); await frame(); await frame(); intro?.dispose(); intro = makeIntro(R, who); intro.resize(W, H, pr); WHO.forEach(k => intro.prepare(k));
  G.seat = null; G.near = G.boom = false; G.open = 0; lids(0); kitty.group.position.y = 0; if (people.fan) people.letGo(); setState('title'); b.disabled = $('again').disabled = false; label(b, 'home');
}
// ───────── 途中でやめる：確認してからタイトルへ戻る ─────────
function askQuit() { if (G.ask || $('quit').hidden) return; G.ask = true; snd.ui(); snd.duck(true); ui.enabled = false; ui.clear(); $('ask').showModal(); $('ask-no').focus(); }
$('quit').onclick = askQuit; $('ask-no').onclick = () => { snd.ui(); $('ask').close(); }; $('ask-yes').onclick = async () => { if (!$('ask-yes').disabled) track('quit', score()); await goHome($('ask-yes')); $('ask').close(); };
$('ask').oncancel = (e) => { if ($('ask-yes').disabled) e.preventDefault(); }; $('ask').onclick = (e) => { if (e.target === $('ask') && !$('ask-yes').disabled) $('ask').close(); }; // Esc か、枠の外を押しても続ける
$('ask').onclose = () => { G.ask = false; snd.duck(false); ui.enabled = G.state === 'play' || G.state === 'held'; };
addEventListener('keydown', e => { if (e.key === 'Escape' && !e.repeat && !G.ask) { e.preventDefault(); askQuit(); } });
document.addEventListener('visibilitychange', () => { snd.pause(document.hidden); ui.clear(); }); for (const n of ['pageshow', 'focus']) addEventListener(n, () => snd.wake());
for (const n of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(n, () => snd.unlock(), true); // 主畫面未撳「變貓」都有聲；切換 app 返嚟，掂一掂畫面就有返聲
setState('title');
const score = () => ({ level: G.level, who, coat: G.coat, secs: G.play, hits: G.hits, fish: G.fish }); // 統計用
boot().then(() => track('open', { level: pick, who }), e => { console.error(e); label($('start'), 'no3d'); });

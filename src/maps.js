// ───────── 地図の設定 ─────────
// 北 = -z、東 = +x。roadsX は南北に走る道、roadsZ は東西に走る道（c = 中心、w = 幅、shop = 商店街）。
// bounds = 歩ける範囲、seed = 街並みの乱数の種（変えると家や雑貨の並びがすべて変わる）
// blocks = 街区の中身（行 = 北から南、列 = 西から東）。home = 東向きの屋企、homeW = 西向きの屋企
// closed = 工事で通れない道 [roadsX の番号, roadsZ の番号から, 番号まで]。人は通らず、猫は柵の下をくぐれる
// start = 仮の出発点（タイトル画面の位置。歩ける場所を調べる起点にもなる）、clear = 雑貨を置かない円 [x, z, 半径]
// poles = 東西の道に立つ電柱の x、arches = 商店街の門の z、cars = 路上駐車 [x, z, 向き, 色, 車種]、posts = 郵便ポスト [x, z]
// shopTags = 俯瞰図の「商店街」の位置 [x, z]、shadow = 俯瞰のとき影を描く範囲の半径、far = 俯瞰図だけに見える遠くの家の範囲 [x, z]
// record = 最速記録の保存名（地図を作り変えたら名前も変えて、前の記録と混ざらないようにする）
export const MAPS = {
  easy: {
    record: 'easy3x3', seed: 20270101,
    roadsX: [{ c: -37, w: 5 }, { c: -12, w: 8, shop: true }, { c: 12.5, w: 5 }, { c: 36.5, w: 5 }],
    roadsZ: [{ c: -35, w: 5 }, { c: -11.5, w: 5.5 }, { c: 11.5, w: 6 }, { c: 35, w: 5 }],
    bounds: { x0: -39.5, x1: 39, z0: -37.5, z1: 37.5 },
    blocks: [
      ['houses', 'mix', 'parking'],
      ['park', 'sento', 'houses'],
      ['homeW', 'mix', 'shrine'],
    ],
    closed: [],
    start: { x: 36.3, z: -24, yaw: 0 },
    clear: [[36.5, -24, 3.2], [-38.5, -22, 2.6], [11, 2, 2.6], [13.9, 25, 2.6], [35, 3, 2.6], [-24, 13.3, 2.6], [24, -36.4, 2.6], [1, -13.1, 2.6]],
    poles: [-30.5, -18.5, -5.5, 6.5, 18.5, 30.5],
    arches: [29.5, -29.5],
    cars: [[-38.5, -22, 0, '#e9e6de', 'van'], [11, 2, 0, '#b23a2d', 'sedan'], [13.9, 25, Math.PI, '#f1eee6', 'van'], [35, 3, 0, '#3f6a8a', 'sedan'], [-24, 13.3, Math.PI / 2, '#7f9a86', 'van'], [24, -36.4, -Math.PI / 2, '#d9d4c8', 'sedan'], [1, -13.1, Math.PI / 2, '#2d2f33', 'sedan']],
    posts: [[-34.95, -27], [-9.1, -5], [10.45, 22], [34.45, -17]],
    shopTags: [[-12, -23]],
    shadow: 62, far: [150, 200],
  },
  normal: {
    record: 'normal', seed: 20261217,
    roadsX: [{ c: -36, w: 5 }, { c: -12, w: 5 }, { c: 13, w: 8, shop: true }, { c: 37, w: 5 }],
    roadsZ: [{ c: -60, w: 5 }, { c: -36, w: 5.5 }, { c: -12, w: 5 }, { c: 12, w: 6 }, { c: 36, w: 5 }, { c: 60, w: 5 }],
    bounds: { x0: -38.5, x1: 39.5, z0: -62.5, z1: 62.5 },
    blocks: [
      ['houses', 'mix', 'home'],
      ['shrine', 'mix', 'houses'],
      ['houses', 'sento', 'parking'],
      ['parking', 'mix', 'park'],
      ['houses', 'mix', 'houses'],
    ],
    closed: [[3, 2, 3]],
    start: { x: -36.2, z: 50, yaw: 0 },
    clear: [[-36, 50, 3.2]],
    poles: [-30, -17, -5, 6, 20, 31],
    arches: [30.5, -30.5],
    cars: [[-37.5, 25, 0, '#e9e6de', 'van'], [-10.6, 22, Math.PI, '#3f6a8a', 'sedan'], [-13.5, -24, 0, '#f1eee6', 'van'], [35.6, 21, 0, '#b23a2d', 'sedan'], [38.5, -22, Math.PI, '#e9e6de', 'van'], [-24, 13.9, Math.PI / 2, '#7f9a86', 'van'], [25, -37.7, -Math.PI / 2, '#d9d4c8', 'sedan'], [-22, -34.4, Math.PI / 2, '#2d2f33', 'sedan']],
    posts: [[-33.95, 34], [15.9, 8.2], [-14.95, -14.95], [34.2, -38.2]],
    shopTags: [[13, -24]],
    shadow: 84, far: [150, 200],
  },
  hard: {
    record: 'hard5x6', seed: 20270202,
    roadsX: [{ c: -60.5, w: 5 }, { c: -36, w: 5 }, { c: -11.5, w: 8, shop: true }, { c: 13, w: 5 }, { c: 38, w: 8, shop: true }, { c: 62.5, w: 5 }],
    roadsZ: [{ c: -72.5, w: 5 }, { c: -48.5, w: 5.5 }, { c: -24, w: 5 }, { c: 0, w: 6 }, { c: 24, w: 5 }, { c: 48.5, w: 5.5 }, { c: 72.5, w: 5 }],
    bounds: { x0: -63, x1: 65, z0: -75, z1: 75 },
    blocks: [
      ['houses', 'mix', 'houses', 'mix', 'parking'],
      ['houses', 'mix', 'shrine', 'mix', 'houses'],
      ['parking', 'sento', 'houses', 'mix', 'houses'],
      ['shrine', 'mix', 'park', 'mix', 'houses'],
      ['park', 'mix', 'houses', 'sento', 'parking'],
      ['houses', 'mix', 'parking', 'mix', 'home'],
    ],
    closed: [[5, 1, 2], [1, 3, 4], [3, 4, 5]],
    start: { x: -60.7, z: -60, yaw: 0 },
    clear: [[-60.5, -60, 3.2], [-59, -36, 2.6], [-59, 12, 2.6], [-59, 60, 2.6], [-34.6, -60, 2.6], [-37.5, -10, 2.6], [-34.6, 36, 2.6], [11.6, -36, 2.6], [14.4, 12, 2.6], [11.6, 60, 2.6], [64, -60, 2.6], [61.1, -12, 2.6], [64, 34, 2.6], [-48, -50.1, 2.6], [-24.5, 1.8, 2.6], [1, -25.5, 2.6], [25, 50.1, 2.6], [-48, 22.5, 2.6], [50.5, -1.8, 2.6]],
    poles: [-54.5, -42.5, -30, -19, -5, 7, 19, 31, 45, 56.5],
    arches: [38, -38],
    cars: [[-59, -36, Math.PI, '#e9e6de', 'van'], [-59, 12, Math.PI, '#3f6a8a', 'sedan'], [-59, 60, Math.PI, '#d9d4c8', 'sedan'], [-34.6, -60, Math.PI, '#b23a2d', 'sedan'], [-37.5, -10, 0, '#f1eee6', 'van'], [-34.6, 36, Math.PI, '#7f9a86', 'van'], [11.6, -36, 0, '#2d2f33', 'sedan'], [14.4, 12, Math.PI, '#e9e6de', 'van'], [11.6, 60, 0, '#e0b94f', 'sedan'], [64, -60, Math.PI, '#3c5a78', 'sedan'], [61.1, -12, 0, '#f1eee6', 'van'], [64, 34, Math.PI, '#a9342a', 'sedan'], [-48, -50.1, Math.PI / 2, '#7fa08c', 'sedan'], [-24.5, 1.8, -Math.PI / 2, '#e9e6de', 'van'], [1, -25.5, Math.PI / 2, '#d9d4c8', 'sedan'], [25, 50.1, -Math.PI / 2, '#7f9a86', 'van'], [-48, 22.5, Math.PI / 2, '#2d2f33', 'sedan'], [50.5, -1.8, Math.PI / 2, '#b23a2d', 'sedan']],
    posts: [[-58.45, -42], [-33.95, -36], [-8.6, 10], [10.95, -12], [40.9, -36], [60.45, 14]],
    shopTags: [[-11.5, 36], [38, -12]],
    shadow: 108, far: [250, 330],
  },
};
MAPS.daily = MAPS.normal; // 每日挑戰用普通嘅街（同一個物件，換難度時唔使重新起過條街）

// ───────── 地図の設定 ─────────
// 北 = -z、東 = +x。roadsX は南北に走る道、roadsZ は東西に走る道（c = 中心、w = 幅、shop = 商店街）。
// bounds = 歩ける範囲、seed = 街並みの乱数の種（変えると家や雑貨の並びがすべて変わる）
// blocks = 街区の中身（行 = 北から南、列 = 西から東）
// closed = 工事で通れない道 [roadsX の番号, roadsZ の番号から, 番号まで]。人は通らず、猫は柵の下をくぐれる
// start = 仮の出発点（タイトル画面の位置。歩ける場所を調べる起点にもなる）、clear = 雑貨を置かない円 [x, z, 半径]
// poles = 東西の道に立つ電柱の x、arches = 商店街の門の z、cars = 路上駐車 [x, z, 向き, 色, 車種]、posts = 郵便ポスト [x, z]
// shopTag = 俯瞰図の「商店街」の位置 [x, z]、shadow = 俯瞰のとき影を描く範囲の半径
export const MAPS = {
  normal: {
    seed: 20261217,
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
    shopTag: [13, -24],
    shadow: 84,
  },
};

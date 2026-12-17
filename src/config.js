// 所有手感／難度數值集中喺呢度，改完即刻見效。單位：米、秒、弧度。
export const CFG = {
  cat: {
    eye: 0.30,          // 眼睛高度
    crouchEye: 0.19,    // 鑽車底時嘅眼睛高度
    radius: 0.15,       // 碰撞半徑
    walk: 2.5,          // 起步速度
    run: 4.0,           // 一直按住前進會加速到呢個速度
    runAfter: 1.2,      // 按住幾耐先開始跑
    back: 1.5,          // 後退速度
    turn: 2.1,          // 轉身速度
    accel: 9,
    turnAccel: 12,
    wallWalk: 2.4,      // 塀の上を歩く速さ
    jumpRange: 0.95,    // この距離までの塀に飛び乗れる
    jumpGap: 1.6,       // 塀から塀へ飛び移れるすき間
    jumpTime: 0.42,
  },
  // 難易度。dist = 屋企までの道のり（m）、hp = 体力、peeks = 地図を見られる回数、fish = 煮干しの数
  // people = 近くにいる通行人の数、speed = 歩く速さの倍率、aware = 猫に気づいてよける人の割合
  // stop = 「喵」で通行人が止まる秒数、wait = 次に鳴けるまでの秒数、charm = 反応する人の割合
  levels: {
    easy: { name: '簡單', dist: [90, 120], hp: 5, peeks: 5, fish: 12, people: 28, speed: .85, aware: .6, stop: 3.5, wait: 6, charm: 1 },
    normal: { name: '普通', dist: [120, 155], hp: 3, peeks: 3, fish: 9, people: 42, speed: 1, aware: .35, stop: 2.5, wait: 9, charm: .85 },
    hard: { name: '困難', dist: [155, 185], hp: 2, peeks: 1, fish: 6, people: 56, speed: 1.15, aware: .15, stop: 2, wait: 13, charm: .65 },
  },
  invuln: 1.8,          // 被踢之後幾耐唔會再受傷
  meowRange: 5,         // 「喵」が届く距離
  eatRange: 0.4,        // この距離まで近づくと煮干しを食べる
  startSafe: 3,         // 歩き始めの数秒は蹴られない（通行人も避けて通る）
  knock: 4.2,           // 被踢開嘅初速
  peekTime: 4.5,

  people: {
    bikes: 3,
    spawnMin: 14, spawnMax: 33, despawn: 38,
    speed: [0.85, 1.5],
    bikeSpeed: 3.0,
  },

  view: {
    fovPortrait: 80, fovLandscape: 60,
    maxPixelRatio: 2,
    shadowMap: 2048,
    shadowRange: 17,
  },

  // タイトル画面のあいだの仮の位置。実際の出発点は難易度に合わせて毎回選ぶ（終点は city.js の屋企）
  start: { x: -36.2, z: 50, yaw: 0 },
};

export const DEBUG = new URLSearchParams(location.search).has('debug');

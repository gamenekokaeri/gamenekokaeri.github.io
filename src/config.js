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
  },
  hp: 3,
  invuln: 1.8,          // 被踢之後幾耐唔會再受傷
  startSafe: 3,         // 歩き始めの数秒は蹴られない（通行人も避けて通る）
  knock: 4.2,           // 被踢開嘅初速
  mapPeeks: 3,          // 可以偷望地圖幾多次
  peekTime: 4.5,

  people: {
    count: 42,          // 玩家附近同時有幾多路人
    bikes: 3,
    spawnMin: 14, spawnMax: 33, despawn: 38,
    speed: [0.85, 1.5],
    bikeSpeed: 3.0,
    awareRatio: 0.35,   // 幾多成路人會留意到隻貓而避開
  },

  view: {
    fovPortrait: 80, fovLandscape: 60,
    maxPixelRatio: 2,
    shadowMap: 2048,
    shadowRange: 17,
  },

  // 起點同終點（終點由 city.js 嘅屋企決定）
  start: { x: -36.2, z: 50, yaw: 0 },
};

export const DEBUG = new URLSearchParams(location.search).has('debug');

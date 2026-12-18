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
    jumpRange: 0.95,    // この距離までの塀や箱に飛び乗れる
    jumpUp: 1.65,       // いまの足場からこの高さまで飛び乗れる（自販機の上や店の日よけは、ほかの物を足場にして登る）
    jumpGap: 1.6,       // 塀から塀へ飛び移れるすき間
    jumpTime: 0.42,
    edge: 0.16,         // 箱や車の端で前進を押し続けて、自動で飛び降りるまでの秒数
    nest: 3,            // 紙箱の中で休むと体力が 1 戻るまでの秒数（同じ箱は 1 回だけ）
  },
  // 難易度。dist = 屋企までの道のり（m）、hp = 体力、peeks = 地図を見られる回数、fish = 煮干しの数、need = 人に戻るのに食べる必要がある数
  // dogs = 犬の数、dogSpeed = 犬が追う速さ（猫は歩き 2.5、全力 4.0）
  // fans = 猫好きに声をかけられる回数の上限、carry = そのうち抱っこされる割合（残りはなでられる）
  // limit = 制限時間（秒、0 = なし）、countdown = 残り時間で表示、warn = 残り何秒で色を変えるか、guide = 屋企の肉球が建物ごしに見える
  // people = 近くにいる通行人の数、speed = 歩く速さの倍率、aware = 猫に気づいてよける人の割合
  // stop = 「喵」で通行人が止まる秒数、wait = 次に鳴けるまでの秒数、charm = 反応する人の割合
  levels: {
    easy: { limit: 0, countdown: false, warn: 0, guide: true, dist: [70, 100], hp: 5, peeks: 5, fish: 12, need: 3, dogs: 1, dogSpeed: 2.7, fans: 3, carry: .2, people: 28, speed: .85, aware: .6, stop: 3.5, wait: 6, charm: 1 },
    normal: { limit: 600, countdown: false, warn: 60, guide: false, dist: [120, 155], hp: 3, peeks: 3, fish: 9, need: 4, dogs: 2, dogSpeed: 3.4, fans: 3, carry: .5, people: 42, speed: 1, aware: .35, stop: 2.5, wait: 9, charm: .85 },
    hard: { limit: 300, countdown: true, warn: 30, guide: false, dist: [200, 245], hp: 2, peeks: 1, fish: 8, need: 4, dogs: 6, dogSpeed: 3.7, fans: 4, carry: .75, people: 56, speed: 1.15, aware: .15, stop: 2, wait: 13, charm: .65 },
  },
  invuln: 1.8,          // 被踢之後幾耐唔會再受傷
  // see = 猫に気づく距離、wake = 寝ている犬が起きる距離、hear = 「喵」が聞こえる距離、notice = 追い始めるまでの秒数
  // range = なわばりの広さ、guard = 塀の下などで待つ秒数、reach = つかまる距離
  dog: { see: 6, wake: 3, hear: 9, notice: 1.1, range: 14, guard: 4, reach: .42 },
  // 猫好きの通行人：see = 気づく距離、rate = 1 秒あたりの気づきやすさ、love = 近づき始めるまでの秒数、speed = 近づく速さ、give = あきらめるまでの秒数
  // reach = 抱き上げる距離、kneel = なでる人がひざをつく距離、pet = なでる秒数、far = 抱っこで運ぶ距離（m）、walk = 抱っこ中の速さ、taps = 抜け出すのに必要な回数、first / rest = 最初と次までの間隔（秒）、call = 「喵」で寄ってくる割合
  fan: { see: 6, rate: 1, love: 1, speed: 2, give: 4.5, reach: .9, kneel: 1.3, pet: 3, far: 20, walk: 1.5, taps: 5, first: 6, rest: 10, call: .5 },
  // 對白：reach = 幾近先傾到偈、every = 路人隔幾多秒講一句、hint = 指路同魚乾標記維持幾多秒、luck = 神明保佑幾多秒、type = 每秒出幾多隻字
  talk: { reach: 1.9, every: [6, 11], hint: 16, luck: 10, type: 26 },
  meowRange: 5,         // 「喵」が届く距離
  eatRange: 0.4,        // この距離まで近づくと煮干しを食べる
  startSafe: 3,         // 歩き始めの数秒は蹴られない（通行人も避けて通る）
  knock: 4.2,           // 被踢開嘅初速
  faintTime: 5,         // 気絶してから目を覚ますまでの秒数（時計は進む）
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
};

CFG.levels.daily = { ...CFG.levels.normal }; // 每日挑戰：普通難度，但係所有人同一條路（main.js 嘅 newGame）

export const DEBUG = new URLSearchParams(location.search).has('debug');

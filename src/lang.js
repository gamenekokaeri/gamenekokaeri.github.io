// ───────── 画面の文字（香港 zh・台湾 tw・英語 en・日本語 ja）─────────
// 文字を増やすときは 4 つの言語すべてに同じ名前で書く。{n} などは表示するときに数字へ置き換わる。
// HTML 側は data-t（文字）、data-th（タグ入りの文字）、data-tl（読み上げ用の aria-label）に名前を書けば自動で入る。
const T = {
  zh: {
    page: '貓貓返屋企', title1: '貓貓', title2: '返屋企', lead: '黃昏行過神社，忽然變咗隻貓。',
    level: '難度', easy: '簡單', normal: '普通', hard: '困難', swap: '換另一個人', m: '男打工仔', f: '女打工仔', jk: '高中女生', jr: '初中男生', boy: '小學男生', girl: '小學女生', orange: '橘貓', tuxedo: '黑白貓', calico: '三色貓', grey: '灰虎斑', siamese: '暹羅貓', start: '變做貓', preparing: '準備緊條街…', no3d: '部機開唔到 3D 畫面', rights: '版權資料', skip: '略過',
    cue1: '黃昏，你行過神社…', cue2: '月光忽然聚埋嚟', cue3: '喵？…咦，我把聲？', cue4: '我變咗隻{cat}？！',
    here: '你喺呢度', house: '屋企', shrine: '神社', sento: '錢湯', park: '公園', shops: '商店街',
    map: '<b>記住點行返屋企。</b>落到地面就冇地圖㗎喇。屋企有<em>紅色屋頂</em>、<em>鯉魚旗</em>同<em>金色貓掌</em>。', rule: '<em>食夠 {n} 條魚乾</em>先變得返人。', ruleFree: '跟住貓掌行就搵到屋企。', ruleLimit: '限時 {n} 分鐘。', ruleHard: '限時 {n} 分鐘！', go: '記住咗，出發',
    hp: '體力', hpN: '體力 {n}', peekN: '望地圖，仲有 {n} 次', fishN: '魚乾 {n} 條，要食 {m} 條', sound: '聲音', pad: '方向掣', up: '前進', left: '左轉', right: '右轉', down: '後退', jump: '跳', jumpL: '跳上高處、跳過矮嘢、落返地面', meow: '喵', meowL: '喵，叫停路人',
    hint: '上下前後行，左右轉身', hint2: '撳「跳」可以跳上紙箱、車同圍牆', faint: '暈咗…', dog: '汪！俾狗捉到喇！', bike: '叮叮！單車呀！', hit0: '哎呀，邊個？', hit1: '踩親嘢添？', hit2: '啊，有貓！',
    cute: '「好可愛呀！」', pet: '摸摸頭～', petHp: '好舒服～體力 +1', petEnd: '好舒服～', carry: '俾人抱走喇！連撳「跳」掙脫！', free: '掙脫咗！', dropped: '放低咗你。呢度係邊？',
    nest: '匿咗入紙箱，狗搵唔到你！', nestHp: '瞓返夠喇！體力 +1', slide: '瀡滑梯～！', quit: '退出，返主畫面', ask: '返去主畫面？', askNote: '今次玩到嘅進度唔會保留。', askNo: '繼續玩',
    talk: '傾偈', talkL: '同對方傾偈', next: '繼續', hint3: '有人想同你講嘢，撳「傾偈」', fxGuide: '見到屋企嘅金色貓掌喇！', fxSniff: '聞到魚乾喇，跟住金色標記！', fxLuck: '神明保佑！{n} 秒內冇嘢掂到你', fxFish: '有 {n} 條魚乾！', fxDog: '有狗聽到喇，快走！',
    eat: '好食！', eatHp: '好食！體力 +1', more: '　仲差 {n} 條', full: '夠法力喇，返屋企！', short: '仲差 {n} 條魚乾先變得返人！', near: '聞到屋企飯香喇！', nearShort: '聞到屋企飯香，仲差 {n} 條魚乾',
    share: '分享', copied: '複製咗！', copiedHint: '可以貼去 Threads、Instagram、LINE 等等。', copyBy: '揀晒下面嘅字，再複製：', shareWin: '我變咗隻{cat}，{t} 返到屋企！', shareLose: '我變咗隻{cat}，天黑都未返到屋企…', shareAsk: '換你試吓，搵唔搵到路返屋企？',
    win: '返到屋企喇', winNote: '變返人喇！', lose: '天黑喇', loseNote: '變唔返人…', again: '再行一次', retry: '再試一次', home: '返主頁', homing: '返緊去…', time: '時間', hits: '受傷', fish: '魚乾', best: '最快', hitsN: '{n} 次', ateN: '{n} 條',
    daily: '每日', ruleDaily: '<br><b>每日挑戰：</b>人人同一條路，<em>只計第一局</em>。', lb: '排行榜', lbToday: '今日', lbYesterday: '昨日', close: '關閉', lbSub: '每日挑戰・{day}（香港時間）', lbLoading: '讀緊…', lbEmpty: '仲未有人返到屋企。', lbOff: '而家連唔到排行榜。', lbSending: '送緊成績…', lbName: '你個名（最多 12 個字）', lbJoin: '上榜', lbPublic: '個名會公開喺排行榜。', lbBad: '呢個名用唔到，換過另一個啦。', lbLen: '名要有 1 至 12 個字，唔可以有 #。', lbRank: '今日第 {rank} 名（{total} 人）', lbRename: '改名', lbSave: '儲存', lbLater: '新名下次上榜先用。', lbPractice: '今日已經挑戰過，呢局係練習，唔計分。', lbLost: '今日嘅挑戰完咗，聽日再嚟！', lbExpired: '過咗午夜，呢局唔計分。',
  },
  tw: {
    page: '貓貓回家', title1: '貓貓', title2: '回家', lead: '黃昏路過神社，忽然變成了一隻貓。',
    level: '難度', easy: '簡單', normal: '普通', hard: '困難', swap: '換另一個人', m: '男上班族', f: '女上班族', jk: '高中女生', jr: '國中男生', boy: '國小男生', girl: '國小女生', orange: '橘貓', tuxedo: '賓士貓', calico: '三花貓', grey: '灰虎斑', siamese: '暹羅貓', start: '變成貓', preparing: '正在準備街道…', no3d: '這台裝置無法顯示 3D 畫面', rights: '版權資訊', skip: '跳過',
    cue1: '黃昏，你走過神社…', cue2: '月光忽然聚了過來', cue3: '喵？…咦，我的聲音？', cue4: '我變成{cat}了？！',
    here: '你在這裡', house: '家', shrine: '神社', sento: '錢湯', park: '公園', shops: '商店街',
    map: '<b>記住回家的路。</b>落地之後就沒有地圖了。家的標記是<em>紅色屋頂</em>、<em>鯉魚旗</em>和<em>金色貓掌</em>。', rule: '<em>吃到 {n} 條小魚乾</em>才能變回人。', ruleFree: '跟著貓掌走就能找到家。', ruleLimit: '限時 {n} 分鐘。', ruleHard: '限時 {n} 分鐘！', go: '記住了，出發',
    hp: '體力', hpN: '體力 {n}', peekN: '看地圖，還剩 {n} 次', fishN: '小魚乾 {n} 條，需要 {m} 條', sound: '聲音', pad: '方向鍵', up: '前進', left: '左轉', right: '右轉', down: '後退', jump: '跳', jumpL: '跳上高處、跳過矮的東西、回到地面', meow: '喵', meowL: '喵，讓路人停下來',
    hint: '上下前後走，左右轉身', hint2: '按「跳」可以跳上紙箱、車子和圍牆', faint: '暈倒了…', dog: '汪！被狗抓到了！', bike: '叮叮！有腳踏車！', hit0: '哎呀，是誰？', hit1: '我踩到什麼了？', hit2: '啊，有貓！',
    cute: '「好可愛喔！」', pet: '摸摸頭～', petHp: '好舒服～體力 +1', petEnd: '好舒服～', carry: '被抱走了！連按「跳」掙脫！', free: '掙脫了！', dropped: '被放下來了。這裡是哪裡？',
    nest: '躲進紙箱，狗找不到你！', nestHp: '休息夠了！體力 +1', slide: '溜滑梯～！', quit: '離開，回到主畫面', ask: '要回到主畫面嗎？', askNote: '這次的遊戲進度不會保留。', askNo: '繼續玩',
    talk: '聊天', talkL: '和對方聊天', next: '繼續', hint3: '有人想跟你說話，按「聊天」', fxGuide: '看到家的金色貓掌了！', fxSniff: '聞到小魚乾了，跟著金色標記！', fxLuck: '神明保佑！{n} 秒內沒有東西碰得到你', fxFish: '有 {n} 條小魚乾！', fxDog: '有狗聽到了，快走！',
    eat: '好吃！', eatHp: '好吃！體力 +1', more: '　還差 {n} 條', full: '法力恢復了，快回家！', short: '還差 {n} 條小魚乾才能變回人！', near: '聞到家裡的飯菜香了！', nearShort: '聞到家裡的飯菜香，還差 {n} 條小魚乾',
    share: '分享', copied: '已複製！', copiedHint: '可以貼到 Threads、Instagram、LINE 等地方。', copyBy: '請選取下面的文字再複製：', shareWin: '我變成一隻{cat}，{t} 回到家了！', shareLose: '我變成一隻{cat}，天黑了還沒到家…', shareAsk: '換你試試看，找得到回家的路嗎？',
    win: '到家了', winNote: '變回人了！', lose: '天黑了', loseNote: '變不回人…', again: '再玩一次', retry: '再試一次', home: '回主畫面', homing: '正在返回…', time: '時間', hits: '受傷', fish: '小魚乾', best: '最快', hitsN: '{n} 次', ateN: '{n} 條',
    daily: '每日', ruleDaily: '<br><b>每日挑戰：</b>大家走同一條路，<em>只算第一局</em>。', lb: '排行榜', lbToday: '今天', lbYesterday: '昨天', close: '關閉', lbSub: '每日挑戰・{day}（台灣時間）', lbLoading: '讀取中…', lbEmpty: '還沒有人回到家。', lbOff: '目前無法連上排行榜。', lbSending: '正在送出成績…', lbName: '你的名字（最多 12 個字）', lbJoin: '登上排行榜', lbPublic: '名字會公開在排行榜上。', lbBad: '這個名字不能用，請換一個。', lbLen: '名字要 1 到 12 個字，不能有 #。', lbRank: '今天第 {rank} 名（共 {total} 人）', lbRename: '改名', lbSave: '儲存', lbLater: '新名字下次上榜時才會使用。', lbPractice: '今天已經挑戰過，這局是練習，不計分。', lbLost: '今天的挑戰結束了，明天再來！', lbExpired: '過了午夜，這局不計分。',
  },
  en: {
    page: 'A Cat’s Way Home', title1: 'A Cat’s ', title2: 'Way Home', lead: 'Passed a shrine. Became a cat.',
    level: 'Difficulty', easy: 'Easy', normal: 'Normal', hard: 'Hard', swap: 'Choose another person', m: 'Office man', f: 'Office woman', jk: 'High school girl', jr: 'Middle school boy', boy: 'Little boy', girl: 'Little girl', orange: 'ginger cat', tuxedo: 'tuxedo cat', calico: 'calico cat', grey: 'grey tabby', siamese: 'Siamese cat', start: 'Become a cat', preparing: 'Building the town…', no3d: 'This device can’t show 3D', rights: 'Licenses', skip: 'Skip',
    cue1: 'Dusk. You pass a shrine…', cue2: 'Moonlight gathers around you', cue3: 'Meow? …Wait, my voice?', cue4: 'I’m a {cat}?!',
    here: 'You are here', house: 'Home', shrine: 'Shrine', sento: 'Bathhouse', park: 'Park', shops: 'Shops',
    map: '<b>Remember the way home.</b> There’s no map once you land. Look for the <em>red roof</em>, <em>carp streamers</em> and <em>golden paw</em>. ', rule: '<em>Eat {n} dried fish</em> to turn human again. ', ruleFree: 'Just follow the paw.', ruleLimit: 'You have {n} minutes.', ruleHard: 'Only {n} minutes!', go: 'Got it, let’s go',
    hp: 'Health', hpN: 'Health {n}', peekN: 'Look at the map, {n} left', fishN: '{n} of {m} dried fish eaten', sound: 'Sound', pad: 'Direction buttons', up: 'Forward', left: 'Turn left', right: 'Turn right', down: 'Back', jump: 'Jump', jumpL: 'Jump up, over or back down', meow: 'Meow', meowL: 'Meow to stop people',
    hint: 'Up and down to walk, left and right to turn', hint2: 'Tap Jump to climb boxes, cars and walls', faint: 'Knocked out…', dog: 'Woof! The dog got you!', bike: 'Ring ring! A bicycle!', hit0: 'Oops, who’s there?', hit1: 'Did I step on something?', hit2: 'Oh, a cat!',
    cute: '“So cute!”', pet: 'Pat, pat…', petHp: 'That felt nice! Health +1', petEnd: 'That felt nice!', carry: 'Picked up! Tap Jump to wriggle free!', free: 'You got away!', dropped: 'Put down. Where is this?',
    nest: 'Hiding in a box. Dogs can’t find you!', nestHp: 'A good nap! Health +1', slide: 'Wheee!', quit: 'Quit to the main menu', ask: 'Back to the main menu?', askNote: 'You’ll lose your progress in this game.', askNo: 'Keep playing',
    talk: 'Talk', talkL: 'Talk to them', next: 'Continue', hint3: 'Someone wants a word. Tap Talk', fxGuide: 'You can see the golden paw over home!', fxSniff: 'You smell dried fish. Follow the gold mark!', fxLuck: 'Blessed! Nothing can touch you for {n} seconds', fxFish: '{n} dried fish!', fxDog: 'A dog heard that. Run!',
    eat: 'Yum!', eatHp: 'Yum! Health +1', more: ' · {n} to go', full: 'Magic restored. Head home!', short: 'Eat {n} more dried fish to turn human!', near: 'You smell dinner. Home is close!', nearShort: 'Home is close, but you need {n} more fish',
    share: 'Share', copied: 'Copied!', copiedHint: 'Paste it into Threads, Instagram, LINE and so on.', copyBy: 'Select the text below and copy it:', shareWin: 'I turned into a {cat} and made it home in {t}!', shareLose: 'I turned into a {cat} and night fell before I got home…', shareAsk: 'Can you find your way home?',
    win: 'Home at last', winNote: 'You’re human again!', lose: 'Night fell', loseNote: 'You’re still a cat…', again: 'Play again', retry: 'Try again', home: 'Menu', homing: 'Going back…', time: 'Time', hits: 'Hits', fish: 'Fish', best: 'Best', hitsN: '{n}', ateN: '{n}',
    daily: 'Daily', ruleDaily: '<br><b>Daily challenge:</b> everyone gets this route today. <em>Only your first game counts.</em>', lb: 'Leaderboard', lbToday: 'Today', lbYesterday: 'Yesterday', close: 'Close', lbSub: 'Daily challenge · {day} (UTC+8)', lbLoading: 'Loading…', lbEmpty: 'Nobody has made it home yet.', lbOff: 'Can’t reach the leaderboard right now.', lbSending: 'Sending your time…', lbName: 'Your name (up to 12 characters)', lbJoin: 'Join', lbPublic: 'Your name will be shown on the leaderboard.', lbBad: 'That name can’t be used. Try another one.', lbLen: 'Use 1–12 characters, without #.', lbRank: 'No. {rank} today (of {total})', lbRename: 'Change name', lbSave: 'Save', lbLater: 'Your new name will be used next time.', lbPractice: 'You already played today’s challenge. This one was practice and doesn’t count.', lbLost: 'That was today’s try. Come back tomorrow!', lbExpired: 'It’s past midnight, so this game doesn’t count.',
  },
  ja: {
    page: 'ねこかえり', title1: 'ねこ', title2: 'かえり', lead: '夕暮れに神社を通ったら、ねこになった。',
    level: '難易度', easy: 'かんたん', normal: 'ふつう', hard: 'むずかしい', swap: '別の人に替える', m: '会社員（男性）', f: '会社員（女性）', jk: '女子高校生', jr: '男子中学生', boy: '小学生の男の子', girl: '小学生の女の子', orange: '茶トラ', tuxedo: 'ハチワレ', calico: '三毛猫', grey: 'サバトラ', siamese: 'シャムねこ', start: 'ねこになる', preparing: '街を準備中…', no3d: 'この端末では 3D を表示できません', rights: 'ライセンス', skip: 'スキップ',
    cue1: '夕暮れ、神社の前を通ると…', cue2: '月の光が集まってきた', cue3: 'ニャー？…あれ、声が？', cue4: '{cat}になってる？！',
    here: 'いまここ', house: 'おうち', shrine: '神社', sento: '銭湯', park: '公園', shops: '商店街',
    map: '<b>帰り道を覚えよう。</b>地面に降りたら地図はありません。おうちの目印は<em>赤い屋根</em>と<em>こいのぼり</em>と<em>金色の肉球</em>。', rule: '<em>煮干しを {n} 匹</em>食べると人に戻れます。', ruleFree: '肉球を目指せば着きます。', ruleLimit: '制限時間は {n} 分。', ruleHard: '制限時間は {n} 分！', go: '覚えた、出発',
    hp: '体力', hpN: '体力 {n}', peekN: '地図を見る、あと {n} 回', fishN: '煮干し {n} 匹、必要な数は {m} 匹', sound: '音', pad: '方向ボタン', up: '前へ', left: '左を向く', right: '右を向く', down: '後ろへ', jump: '跳ぶ', jumpL: '高い所に跳び乗る、低い物を跳び越える、地面に降りる', meow: 'ニャー', meowL: 'ニャーと鳴いて人を止める',
    hint: '上下で前後に歩き、左右で向きを変える', hint2: '「跳ぶ」で箱や車や塀に乗れる', faint: '気絶中…', dog: 'ワン！ 犬につかまった！', bike: 'チリンチリン！ 自転車だ！', hit0: 'わっ、だれ？', hit1: '何か踏んだ？', hit2: 'あっ、ねこだ！',
    cute: '「かわいい！」', pet: 'なでなで…', petHp: '気持ちいい～ 体力 +1', petEnd: '気持ちいい～', carry: '抱っこされた！「跳ぶ」連打で脱出！', free: '抜け出した！', dropped: '降ろされた。ここはどこ？',
    nest: '箱にかくれた。犬に見つからない！', nestHp: 'ひと休み！ 体力 +1', slide: 'すべり台～！', quit: 'やめてタイトルへ戻る', ask: 'タイトルに戻る？', askNote: 'ここまでの進み具合は消えます。', askNo: '続ける',
    talk: '話す', talkL: '相手と話す', next: 'つづける', hint3: 'だれかが話したそう。「話す」を押そう', fxGuide: '家の金の肉球が見えた！', fxSniff: '煮干しの匂いだ。金の印を追おう！', fxLuck: 'ご加護！{n} 秒間、何にも当たりません', fxFish: '煮干しが {n} 匹！', fxDog: '犬に聞かれた。逃げて！',
    eat: 'おいしい！', eatHp: 'おいしい！ 体力 +1', more: '　あと {n} 匹', full: '力が戻った。おうちへ帰ろう！', short: '人に戻るには、煮干しがあと {n} 匹！', near: 'ごはんのにおい。おうちはすぐそこ！', nearShort: 'おうちは近い。煮干しはあと {n} 匹',
    share: 'シェア', copied: 'コピーしました！', copiedHint: 'Threads、Instagram、LINE などに貼り付けられます。', copyBy: '下の文字を選んでコピーしてください：', shareWin: '{cat}になって、{t} でおうちに帰れた！', shareLose: '{cat}になって、帰る前に日が暮れた…', shareAsk: 'あなたはおうちに帰れる？',
    win: 'おうちに着いた', winNote: '人に戻れた！', lose: '日が暮れた', loseNote: '人に戻れなかった…', again: 'もう一度', retry: '再挑戦', home: 'タイトルへ', homing: '戻っています…', time: '時間', hits: 'けが', fish: '煮干し', best: '最速', hitsN: '{n} 回', ateN: '{n} 匹',
    daily: 'デイリー', ruleDaily: '<br><b>デイリー：</b>今日はみんな同じ道。<em>記録は最初の1回だけ</em>。', lb: 'ランキング', lbToday: '今日', lbYesterday: '昨日', close: '閉じる', lbSub: 'デイリー・{day}（日本時間 1:00 に切り替え）', lbLoading: '読み込み中…', lbEmpty: 'まだ誰も家に帰っていません。', lbOff: 'いまはランキングにつながりません。', lbSending: '記録を送っています…', lbName: '名前（12文字まで）', lbJoin: '登録', lbPublic: '名前はランキングに公開されます。', lbBad: 'この名前は使えません。別の名前にしてください。', lbLen: '1〜12文字で、# は使えません。', lbRank: '今日 {rank} 位（{total} 人中）', lbRename: '名前を変える', lbSave: '保存', lbLater: '新しい名前は次回から使われます。', lbPractice: '今日のチャレンジは済んでいます。今回は練習なので記録されません。', lbLost: '今日のチャレンジは終わり。また明日！', lbExpired: '日付が変わったので、今回は記録されません。',
  },
};
const TAG = { zh: 'zh-Hant-HK', tw: 'zh-Hant-TW', en: 'en', ja: 'ja' }, FONT = 'https://fonts.googleapis.com/css2?family=M+PLUS+Rounded+1c:wght@500;700;900&display=swap';

export let lang = Object.keys(TAG).find(k => TAG[k] === document.documentElement.lang) || 'zh'; // 最初の言語は index.html の先頭で決めている（保存した選択 → ブラウザの言語）
export const tr = (k, v = {}) => T[lang][k].replace(/\{(\w+)\}/g, (_, n) => v[n]);
export const label = (el, k) => { el.dataset.t = k; el.textContent = tr(k); }; // あとで言語を替えても、いまの文字のまま訳し直せるように名前を残す

export function setLang(l) { // 選んだ言語を保存して、画面の文字をすべて入れ替える
  if (T[l]) { lang = l; try { localStorage.setItem('neko-lang', l); } catch { } }
  const d = document.documentElement; d.lang = TAG[lang]; document.title = tr('page');
  if (lang === 'ja' && !document.getElementById('font-ja')) { const f = document.createElement('link'); f.id = 'font-ja'; f.rel = 'stylesheet'; f.href = FONT; document.head.append(f); } // 日本の字形のフォントは日本語のときだけ読み込む
  for (const e of document.querySelectorAll('[data-t]')) e.textContent = tr(e.dataset.t);
  for (const e of document.querySelectorAll('[data-th]')) e.innerHTML = tr(e.dataset.th);
  for (const e of document.querySelectorAll('[data-tl]')) e.setAttribute('aria-label', tr(e.dataset.tl));
  d.classList.remove('wait');
}

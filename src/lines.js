import { lang } from './lang.js';

// ───────── 對白（每句按次序：香港中文、台灣中文、英文、日文）─────────
// 一個名可以有幾句，每次隨機揀一句，唔會連續重複。加句嘅時候四種語言都要寫。
const L = {
  // ── 主角心聲：開始 ──
  start_m: [['（聽朝九點仲要開會㗎…）', '（明早九點還要開會耶…）', '(I have a meeting at nine tomorrow…)', '（明日は九時から会議なのに…）']],
  start_f: [['（高跟鞋唔見咗，反而舒服咗喎。）', '（高跟鞋不見了，反而比較舒服。）', '(My heels are gone. Honestly, a relief.)', '（ヒールがない。むしろ楽かも。）']],
  start_jk: [['（影低先！…啊，冇手指撳掣。）', '（先拍照！…啊，沒有手指可以按。）', '(Photo first! …Oh. No thumbs.)', '（まず写真！…あ、指がない。）']],
  start_jr: [['（聽日測驗，貓使唔使考㗎？）', '（明天要小考，貓要不要考啊？）', '(There’s a test tomorrow. Do cats take tests?)', '（明日テストだ。ねこも受けるのかな？）']],
  start_boy: [['（嘩，我變咗貓呀！型爆！）', '（哇，我變成貓了！超帥！）', '(Whoa, I’m a cat! So cool!)', '（うわ、ねこになってる！かっこいい！）']],
  start_girl: [['（媽媽會唔會認得我㗎…）', '（媽媽會不會認得我啊…）', '(Will Mum know it’s me…?)', '（ママ、わたしってわかるかな…）']],
  // ── 主角心聲：行咗一陣 ──
  mid_m: [['（平時行十分鐘咋，而家條街長成咁。）', '（平常走十分鐘就到，現在這條街好長。）', '(This is a ten minute walk. Usually.)', '（いつもなら歩いて十分なのに、道が長い。）'], ['（做貓唔使加班，都幾好喎。）', '（當貓不用加班，好像也不錯。）', '(Cats don’t do overtime. Tempting.)', '（ねこなら残業なし。悪くないかも。）']],
  mid_f: [['（原來由下面望上嚟，成條街都唔同晒。）', '（原來從下面往上看，整條街都不一樣。）', '(The whole street looks different from down here.)', '（下から見ると、いつもの道が別の町みたい。）'], ['（返到去第一件事，開罐啤酒。）', '（回到家第一件事，開罐啤酒。）', '(First thing when I get home: a cold beer.)', '（帰ったらまずビールを開けよう。）']],
  mid_jk: [['（今集套劇八點播㗎，行快啲！）', '（今晚的劇八點播，快一點！）', '(My show starts at eight. Hurry!)', '（ドラマ八時からだ。急がなきゃ！）'], ['（我對耳仔識郁㗎，聽日點同人講？）', '（我的耳朵會動耶，明天要怎麼跟大家說？）', '(My ears move. How do I explain this at school?)', '（耳が動くんだけど。明日なんて話そう？）']],
  mid_jr: [['（原來貓睇得咁清楚，夜晚都唔怕。）', '（原來貓看得這麼清楚，晚上也不怕。）', '(Cats see really well in the dark. Nice.)', '（ねこの目ってよく見える。暗くても平気だ。）'], ['（同人講我變過貓，實冇人信。）', '（跟別人說我變過貓，一定沒人信。）', '(Nobody’s going to believe this.)', '（ねこになったなんて、だれも信じないよな。）']],
  mid_boy: [['（我係世界上最勁嘅貓！…有少少想去廁所。）', '（我是世界上最強的貓！…有點想上廁所。）', '(I’m the best cat ever! …I need the toilet.)', '（ぼくは世界一のねこ！…ちょっとトイレ。）'], ['（今晚食咖喱，我聞到㗎！）', '（今天晚餐是咖哩，我聞到了！）', '(It’s curry tonight. I can smell it!)', '（今日はカレーだ。においでわかる！）']],
  mid_girl: [['（啲大人好大隻呀…行埋邊先。）', '（大人都好大隻喔…靠邊走好了。）', '(Grown-ups are so big… I’ll keep to the side.)', '（おとなって大きい…はしっこを歩こう。）'], ['（我識著地冇聲㗎，叻唔叻？）', '（我落地都沒有聲音，厲害吧？）', '(I can land without a sound. Clever, right?)', '（音を立てずに着地できるよ。すごい？）']],
  // ── 主角心聲：去到某個地方 ──
  at_shrine: [['（神社…就係喺鳥居嗰度變貓㗎。）', '（神社…就是在鳥居那裡變成貓的。）', '(A shrine… A gate like that turned me into a cat.)', '（神社…鳥居をくぐって、ねこになったんだ。）'], ['（入去求下神？反正都試咗咁多嘢。）', '（進去拜一下？反正都這樣了。）', '(Maybe say a prayer? It can’t get stranger.)', '（お参りしてみる？もう何が起きても驚かない。）']],
  at_sento: [['（錢湯好香皂味…不過而家好驚水。）', '（澡堂有肥皂香…可是現在好怕水。）', '(The bathhouse smells of soap… and I’m scared of water now.)', '（せっけんのいい匂い…でも今は水がこわい。）'], ['（見到支大煙囪，即係行啱路。）', '（看到那根大煙囪，路沒有走錯。）', '(That’s the tall chimney. I know where I am.)', '（大きな煙突だ。道は合ってる。）']],
  at_park: [['（公園嘅沙地…唔係，忍住！）', '（公園的沙地…不行，忍住！）', '(Soft sand… No. Hold it together.)', '（砂場だ…いや、がまん！）'], ['（滑梯喎，做貓玩先過癮。）', '（溜滑梯耶，當貓玩才過癮。）', '(A slide! Even better as a cat.)', '（すべり台だ。ねこで滑るともっと楽しい。）']],
  at_shops: [['（炸物香、魚香、麵包香，隻鼻好忙。）', '（炸物香、魚香、麵包香，鼻子好忙。）', '(Frying, fish, fresh bread. My nose is busy.)', '（揚げ物、魚、パン。鼻がいそがしい。）'], ['（成條商店街都係腳，睇住嚟行。）', '（整條商店街都是腳，小心走。）', '(Feet everywhere. Watch your step.)', '（商店街は足だらけ。気をつけて歩こう。）']],
  high: [['（咁高都唔驚，做貓真係唔同啲。）', '（這麼高也不怕，當貓真的不一樣。）', '(This high up and I’m not even scared.)', '（こんなに高いのに、ぜんぜんこわくない。）'], ['（上面冇人踩到我，好安全。）', '（上面沒人會踩到我，好安全。）', '(Nobody can step on me up here.)', '（ここなら、だれにも踏まれない。）']],
  under: [['（車底暖笠笠，難怪啲貓成日匿喺度。）', '（車底暖暖的，難怪貓都躲在這裡。）', '(It’s warm under here. So this is why cats do it.)', '（車の下ってあったかい。ねこが入るわけだ。）']],
  fish1: [['（魚乾竟然好食到喊…我真係變咗貓。）', '（小魚乾竟然好吃到想哭…我真的變成貓了。）', '(Dried fish is amazing. I really am a cat.)', '（煮干しがおいしくて泣きそう。本当にねこだ。）']],
  weak: [['（再撞多一下就唔掂，行埋邊先。）', '（再撞一下就不行了，先靠邊走。）', '(One more kick and I’m done. Stay to the side.)', '（もう一回ぶつかったらまずい。はしを歩こう。）']],
  late: [['（個天越嚟越暗，要快啲喇！）', '（天越來越暗，要快一點了！）', '(It’s getting dark. I have to hurry!)', '（どんどん暗くなる。急がなきゃ！）']],
  // ── 路人見到貓 ──
  see: [['咦，有貓喎。', '咦，有貓耶。', 'Oh, a cat.', 'あ、ねこだ。'], ['返屋企呀，貓仔？', '要回家了嗎，貓咪？', 'Heading home, kitty?', 'おうちに帰るの？'], ['睇路呀，細細隻。', '小心走喔，小不點。', 'Careful, little one.', '気をつけてね、おちびさん。'], ['做貓就好啦…', '當貓真好…', 'I wish I were a cat…', 'ねこはいいなあ…'], ['今晚食咩好呢？', '今天晚餐吃什麼好呢？', 'What should I have for dinner?', '今夜なに食べよう。'], ['行得咁急，趕住去邊？', '走這麼急，要去哪裡？', 'In a rush, are we?', '急いでどこ行くの？'], ['毛色好靚喎。', '毛色好漂亮喔。', 'What a lovely coat.', 'きれいな毛並みだね。'], ['喂？係呀，啱啱見到隻貓。', '喂？對啊，剛剛看到一隻貓。', 'Hello? Yeah, I just saw a cat.', 'もしもし？うん、今ねこがいてさ。'], ['個天好靚，影張相先。', '天空好美，拍張照好了。', 'What a sky. I need a photo.', '空がきれい。写真撮っとこ。'], ['又加班，攰死。', '又加班，累死了。', 'Overtime again. I’m beat.', 'また残業か。疲れた…']],
  // ── 路人聽到「喵」 ──
  hear: [['佢同我講嘢呀！', '牠在跟我說話耶！', 'It’s talking to me!', 'わたしに話しかけてる！'], ['喵～', '喵～', 'Meow~', 'にゃ～'], ['咩事呀？肚餓？', '怎麼了？肚子餓嗎？', 'What’s up? Hungry?', 'どうしたの？おなかすいた？'], ['嘩，叫得好大聲。', '哇，叫得好大聲。', 'Wow, that’s loud.', 'わ、大きな声。'], ['好啦好啦，畀你行先。', '好啦好啦，讓你先走。', 'All right, after you.', 'はいはい、お先にどうぞ。']],
  ring: [['唔該借借！', '借過一下！', 'Coming through!', 'すみません、通ります！'], ['小心呀，貓仔！', '小心啊，貓咪！', 'Watch out, kitty!', 'ねこちゃん、あぶない！']],

  // ── 神社：巫女 ──
  miko: [['巫女', '巫女', 'Shrine maiden', '巫女さん']],
  miko_0: [['咦，貓仔都嚟參拜？咁誠心，抽支籤啦。', '咦，貓咪也來參拜？這麼有誠意，抽支籤吧。', 'A cat, come to pray? How devout. Would you like to draw a fortune?', 'あら、ねこさんもお参り？感心ね。おみくじを引いていく？']],
  miko_a: [['用貓掌抽籤', '用貓掌抽籤', 'Draw one with a paw', '前足で引く']],
  miko_b: [['合掌求變返人', '合掌求變回人', 'Pray to be human', '人に戻れますように']],
  miko_a1: [['大吉！「途中平安，萬事順利。」', '大吉！「路途平安，萬事順利。」', 'Great luck! “The road ahead is safe.”', '大吉！「道中、つつがなし。」']],
  miko_a2: [['中吉。「要搵嘅嘢，就喺附近。」', '中吉。「要找的東西，就在附近。」', 'Good luck. “What you seek is close by.”', '中吉。「探しもの、近くにあり。」']],
  miko_a3: [['凶…唉，唔緊要。呢條魚乾請你食，當轉運啦。', '凶…唉，沒關係。這條小魚乾請你吃，轉轉運吧。', 'Bad luck… Never mind. Have a dried fish to turn it around.', '凶…まあまあ。煮干しをあげるから、元気を出して。']],
  miko_b1: [['你對眼好似人咁。神明話：「行屋企嗰邊。」', '你的眼睛好像人喔。神明說：「往家的方向走。」', 'Your eyes look almost human. The god says: “Go toward home.”', '人みたいな目をしてる。神さまが「家のほうへ行け」って。']],
  // ── 錢湯：婆婆 ──
  granny: [['錢湯婆婆', '澡堂婆婆', 'Bathhouse granny', '銭湯のおばあちゃん']],
  granny_0: [['哎吔，成身塵。門口風呂爐好暖，入嚟焗吓？', '唉唷，全身都是灰。門口的爐子很暖，要不要來烘一下？', 'Goodness, you’re all dusty. The boiler’s warm. Want to sit by it?', 'あらまあ、ほこりだらけ。釜のそばはあったかいよ。休んでいくかい？']],
  granny_a: [['挨住個爐休息', '靠著爐子休息', 'Curl up by the boiler', '釜のそばで丸くなる']],
  granny_b: [['貓怕水！縮後', '貓怕水！往後縮', 'Back away. Water!', '水はいや！と後ずさる']],
  granny_a1: [['咕嚕咕嚕咁響，好似個細路咁。好返晒未呀？', '呼嚕呼嚕的，好像小孩子一樣。有沒有好一點？', 'Listen to that purr. Feeling better, dear?', 'ごろごろ言って、子どもみたいだねえ。元気になったかい？']],
  granny_b1: [['哈哈，唔會捉你沖涼。聞到未？附近有魚乾呀。', '哈哈，不會抓你洗澡啦。聞到了嗎？附近有小魚乾喔。', 'Ha! No bath, I promise. Smell that? There’s dried fish nearby.', 'はは、お風呂には入れないよ。ほら、近くで煮干しの匂いがするだろ？']],
  // ── 公園：細路 ──
  kid: [['公園細路', '公園的小朋友', 'Kid in the park', '公園の子']],
  kid_0: [['貓貓呀！我一個人好悶，陪我玩啦！', '是貓咪！我一個人好無聊，陪我玩嘛！', 'A kitty! I’m bored on my own. Play with me!', 'ねこだ！ひとりでつまんない。いっしょに遊ぼうよ！']],
  kid_a: [['追狗尾草', '追狗尾草', 'Chase the grass', 'ねこじゃらしを追う']],
  kid_b: [['反肚扮瞓', '翻肚子裝睡', 'Roll over, play dead', 'おなかを出して寝たふり']],
  kid_a1: [['哈哈，好叻呀！呢條魚乾我留畀你㗎！', '哈哈，好厲害！這條小魚乾是留給你的！', 'Ha ha, you’re so good! I saved this dried fish for you!', 'あはは、じょうず！この煮干し、あげるね！']],
  kid_a2: [['咬到喇！我知邊度有魚乾，我指畀你睇！', '抓到了！我知道哪裡有小魚乾，我指給你看！', 'You got it! I know where there’s a dried fish. Look, that way!', 'つかまえた！煮干しのある場所、教えてあげる！']],
  kid_b1: [['佢瞓著咗…噓！大家唔好嘈住佢呀！', '牠睡著了…噓！大家不要吵牠喔！', 'It’s asleep… Shh! Everybody be careful!', '寝ちゃった…しーっ！みんな、起こしちゃだめだよ！']],
  // ── 商店街：魚檔老闆 ──
  fishman: [['魚檔老闆', '魚攤老闆', 'Fishmonger', '魚屋の大将']],
  fishman_0: [['喂，貓仔！眼甘甘望住我啲魚乾，想點呀？', '喂，貓咪！一直盯著我的小魚乾，想幹嘛？', 'Hey, cat! I see you eyeing my dried fish. What’s the plan?', 'おい、ねこ！うちの煮干しをじっと見て、どうする気だ？']],
  fishman_a: [['歪頭扮可愛', '歪頭裝可愛', 'Tilt your head. Be cute', '首をかしげてかわいく']],
  fishman_b: [['咬咗就走', '咬了就跑', 'Grab some and run', 'くわえて逃げる']],
  fishman_a1: [['…唉，輸咗畀你。攞條去啦，唔好話人知。', '…唉，輸給你了。拿一條去吧，不要說出去。', '…Fine, you win. Take one. Don’t tell the others.', '…まいった。一本持ってけ。ほかのやつには内緒だぞ。']],
  fishman_b1: [['喂！兩條呀！…算啦，跑得咁快，送你啦！', '喂！兩條耶！…算了，跑這麼快，送你啦！', 'Hey! That’s two! …Ah, you’re fast. Keep them!', 'おい！二本も！…ええい、その足に免じてくれてやる！']],
  fishman_b2: [['捉到你喇！賊貓！街口隻狗聽到我嗌㗎喇！', '抓到了！小偷貓！路口的狗聽到我喊了喔！', 'Got you, thief! And now every dog on the street heard me!', 'つかまえた、どろぼうねこ！今の声で犬が気づいたぞ！']],
  // ── 街坊貓 ──
  boss: [['街坊貓', '街坊貓', 'Local cat', '近所のねこ']],
  boss_0: [['新嚟㗎？你身上有陣人味喎。呢條街我話事，想問咩？', '新來的？你身上有人的味道耶。這條街我罩的，想問什麼？', 'New here? You smell like a human. This is my street. What do you want to know?', '新入りか？人間の匂いがするな。この通りはおれの縄張りだ。何が知りたい？']],
  boss_a: [['我屋企喺邊？', '我家在哪裡？', 'Which way is home?', 'うちはどっち？']],
  boss_b: [['邊度有嘢食？', '哪裡有東西吃？', 'Where’s the food?', '食べ物はどこ？']],
  boss_a1: [['紅屋頂、有鯉魚旗嗰間？跟住隻金色貓掌行啦。', '紅屋頂、有鯉魚旗那間？跟著金色貓掌走吧。', 'Red roof, carp streamers? Follow the golden paw.', '赤い屋根で、こいのぼりの家だろ？金の肉球を追っていけ。']],
  boss_b1: [['隻鼻留嚟做咩㗎？聞吓，嗰邊咪有囉。', '鼻子是幹嘛用的？聞聞看，那邊就有。', 'What’s your nose for? Sniff. Over there.', 'その鼻は飾りか？かいでみろ、あっちだ。']],
  // ── 收工阿叔 ──
  uncle: [['飲咗酒嘅阿叔', '喝了酒的大叔', 'Tipsy office worker', 'ほろ酔いのおじさん']],
  uncle_0: [['嗝…貓仔，你話我係咪應該辭職？老細又鬧我。', '嗝…貓咪，你說我是不是該辭職？老闆又罵我。', 'Hic… Say, cat, should I quit my job? The boss yelled at me again.', 'ひっく…なあ、ねこ。会社、辞めたほうがいいかな？また怒られてさ。']],
  uncle_a: [['坐低聽佢講', '坐下來聽他說', 'Sit and listen', 'そばに座って聞く']],
  uncle_b: [['「喵！」（返屋企啦）', '「喵！」（回家吧）', '“Meow!” (Go home!)', '「にゃ！」（もう帰ろう）']],
  uncle_a1: [['你真係好人…唔係，好貓。送酒嘅魚乾，分條畀你。', '你真是好人…不對，好貓。下酒的小魚乾，分你一條。', 'You’re a good person… I mean, cat. Here, share my snack.', 'いい人だな…いや、いいねこだ。つまみの煮干し、一本やるよ。']],
  uncle_b1: [['…啱，有人等緊我返去。你都係，屋企嗰邊呀！', '…對，有人在等我回去。你也是，家在那邊喔！', '…You’re right. Someone’s waiting for me. You too. That way!', '…そうだな、待ってる人がいる。おまえもだろ。うちはあっちだぞ！']],
  // ── 隔離屋太太 ──
  mrs: [['隔離屋太太', '隔壁太太', 'Next-door neighbour', 'おとなりの奥さん']],
  mrs_0: [['貓仔，有冇見過我隔籬屋個{who}？咁夜仲未返，我好擔心。', '貓咪，有沒有看到我隔壁的{who}？這麼晚還沒回來，我好擔心。', 'Kitty, have you seen the {who} from next door? It’s late and I’m worried.', 'ねこちゃん、おとなりの{who}を見なかった？まだ帰らなくて心配なの。']],
  mrs_a: [['「喵！」（就係我呀！）', '「喵！」（就是我啊！）', '“Meow!” (That’s me!)', '「にゃ！」（わたしです！）']],
  mrs_b: [['挨埋去安慰佢', '靠過去安慰她', 'Rub against their leg', '足もとにすり寄る']],
  mrs_a1: [['奇怪，望住你就覺得好熟口面…嗱，佢屋企喺嗰邊。', '奇怪，看著你就覺得好眼熟…來，家在那邊。', 'Strange, you remind me of someone… Their house is that way.', '不思議ね、なんだか見覚えがある…あの家なら、あっちよ。']],
  mrs_b1: [['多謝你呀，我冇咁擔心喇。你都受咗傷？等我幫你抹吓。', '謝謝你，我沒那麼擔心了。你也受傷了？我幫你擦一擦。', 'Thank you, I feel better. Oh, are you hurt? Let me clean that.', 'ありがとう、少し安心した。けがしてるの？ふいてあげるね。']],
};
const at = { zh: 0, tw: 1, en: 2, ja: 3 }, last = {};
export const has = (k) => k in L;
export function line(k, v = {}) { const a = L[k]; let i = Math.floor(Math.random() * a.length); if (a.length > 1 && i === last[k]) i = (i + 1) % a.length; last[k] = i; return a[i][at[lang]].replace(/\{(\w+)\}/g, (_, n) => v[n]); }

# 貓貓返屋企 — 開發筆記

手機優先嘅第一視角網頁遊戲。Three.js 0.180 + Vite，純 JavaScript，冇 framework。介面文字用廣東話。

## 指令
- `npm run dev` / `npm run build` / `npm run build:single`
- 未有自動測試。改完至少要由起點行到屋企一次，直向 390×844 同橫向各睇一次。

## 流程
`main.js` 嘅 `setState()`：title → intro → map → descend → play（⇄ peek／faint／held／talk）→ end

## 約定
- 單位係米。北 = -z，東 = +x。`yaw = 0` 向北，forward = `(-sin yaw, -cos yaw)`。
- 靜態模型一律經 `Builder` 加入，會按材質同區域合併。唔好逐件 `scene.add(new Mesh())`，draw call 會爆。
- `Builder` 入面建築物嘅正面係本地 +z，屋身向 -z 伸延。
- 碰撞：`b.solid()`／`b.solidC()`，最後一個參數 `false` = 只擋路人，貓可以鑽過。`solid()` 只準確支援 90° 倍數旋轉。
- 畀貓跳上去嘅嘢：`b.solid(..., true, 高度, { perch: 'pad', mat })`；唔擋路淨係企得嘅面（車頂、簷篷）用 `b.perch()`。`solidC()` 加高度 = 跳得過。貓企喺高處時 `cat.high = true`，路人同狗就掂唔到。
- 聲音素材喺 `synth.js`（純計算，node 都行到），手機喇叭播唔到 250Hz 以下，撞擊聲一定要有中頻。
- 切換 app 返嚟，iPhone 會停咗個 AudioContext。`audio.js` 嘅 `wake()` 負責叫醒，叫唔醒就喺下次掂畫面時由 `unlock()` 開過個新嘅。唔好改返淨係 `resume()`。
- `nozoom.js` 擋住 iPhone 兩隻手指同時撳掣而放大成頁。新加嘅遊戲掣如果用 `pointerdown`，要加入佢個選擇器；輸入格字體唔好細過 16px。
- 貓叫同狗吠係真錄音：`audio.js` 嘅 `CLIPS`（檔案、由幾秒到幾秒），載入唔到先用 `synth.js` 嘅 `voice()` 版本。加錄音要喺 `licenses.txt` 寫來源。
- 加一款貓：`cat.js` 嘅 `COATS` 加一行，`lang.js` 加個名。加一個主角：`human.js` 嘅 `PEOPLE` 加一行，`lang.js` 加個名。
- 介面文字有四種語言（`lang.js`），加字要四種都加。對白喺 `lines.js`，每句一行寫齊四種。
- 加一個傾到偈嘅人：`talk.js` 嘅 `CAST` 加一行（位置、衫、結果），`GEAR` 加頭飾，`lines.js` 加 `名`、`名_0`、`名_a`、`名_b` 同結果句。效果喺 `main.js` 嘅 `reward()`。
- 路人同單車用 `people.js` 嘅 `plan()` 預先睇前路再揀邊行。唔好改返做撞到先避，會喺原地震。
- 改網址要同時改 `share.js` 嘅 `SITE` 同 `index.html` 嘅 `og:`。
- 矮過貓眼嘅空間（例如車底）要登記入 `colliders.crouch`，鏡頭先會降低。
- 街區用固定種子生成。喺 `city.js` 中間加減 `rng()` 呼叫，會令後面所有嘢換樣。
- 路人係 `InstancedMesh`，每種部件一個 draw call。加新部件要同時改 `GEO`、`COUNT`、`pose()`。
- 圖集 `makeAtlas()` 係 2048×2048，差唔多滿；超出會 throw `atlas full`。
- 統計：`stats.js` 嘅 `track()` 送去 `worker/`（Cloudflare Worker + D1，睇 `worker/README.md`），淨係正式網站先送；本機試要網址加 `?stats`。Web Analytics 都喺 `stats.js` 載入。加新事件要同時改 `worker/src/index.js` 嘅 `EVENTS`；加新主角或者貓，統計頁嘅 `WORDS` 加個名。
- 每日挑戰（難度 `daily` = 普通嘅街同設定）：`newGame()` 每一步用 `seeded(日期 + 步驟名)` 換走 `Math.random`，所以人人同一條路。改 `newCat`、`pickStart`、`fish.place`、`dogs.place`、`talk.place` 入面用隨機數嘅次數，當日條路就會變，最好午夜（香港時間）前後先上載。排行榜喺 `board.js` 同 `worker/` 嘅 `/lb`。

## 除錯
網址加 `?debug`：自動循環會停，用 `__g.step(秒)` 同 `__g.render()` 逐格行。`__g.cat`、`__g.people`、`__g.setState('play')` 都可以直接用。

## 效能
- 2026-12 數據：街上約 45 萬三角形／150 個 draw call（連陰影），俯瞰第一格約 93 萬。
- `main.js` 嘅 `loop()` 會喺跟唔上時自動降解像度，再降陰影質素。
- 未喺真手機量度過。

## 未做
- 真機手感：轉身速度、會唔會 3D 暈（`config.js` 嘅 `turn`、`walk`、`run`）
- 多關卡、隨機起點、狗等其他危險
- 寫實街景（例如生成場景）

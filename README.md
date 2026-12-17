# 貓貓返屋企

黃昏行過神社，忽然變咗隻貓。睇一眼俯瞰圖記住條路，然後用 30cm 高嘅第一視角，避開路人同雜物行返屋企。

## 開始

```bash
npm install
npm run dev            # 開發；同一個 Wi-Fi 嘅手機可以開終端機顯示嘅 Network 網址
npm run build          # 輸出到 dist/，可以直接放上 GitHub Pages
npm run build:single   # 輸出單一檔案 dist-single/index.html
```

操作：畫面嘅上下左右掣，或者鍵盤方向鍵／WASD。拖動畫面可以望周圍。Shift = 跳，空白鍵 = 喵，Esc = 退出（會問一次）。

「跳」掣變金色，即係前面有嘢跳得上：紙箱、膠箱、垃圾桶、長凳、車、汽水機、舖頭簷篷、圍牆。平時撳就係向前跳一步，可以跳過盆栽同雪糕筒。跳入打開咗嘅紙箱，狗會搵唔到你，唔夠體力仲可以喺入面瞓返一格。

見到頭上有「…」嘅人（同埋一隻街坊貓），行近撳「傾偈」就可以同佢講嘢。每段對白有兩個答法，會攞到魚乾、體力、指路或者神明保佑，有啲答法要搏一搏。傾偈嗰陣時鐘會停。

## 檔案

| 檔案 | 內容 |
|---|---|
| `src/config.js` | 速度、體力、路人數量、難度等所有數值 |
| `src/lang.js` | 畫面文字：香港中文、台灣中文、英文、日文 |
| `src/main.js` | 遊戲流程、鏡頭、貓嘅移動、結局 |
| `src/intro.js` | 變貓開場動畫 |
| `src/maps.js` | 三張地圖嘅街道、街區、起點、泊車位置 |
| `src/city.js` | 跟地圖設定砌街：建築物、沿路雜物 |
| `src/props.js` | 每件雜物同車嘅模型 |
| `src/lines.js` | 對白：主角心聲、路人、傾偈，四種語言 |
| `src/talk.js` | 邊個企喺邊度等你傾偈、說話泡泡、心聲幾時出 |
| `src/share.js` | 分享掣：複製結果同連結 |
| `src/people.js` | 路人同單車嘅外形、步姿、行路邏輯、碰撞 |
| `src/cat.js` | 貓同貓掌模型、五款毛色 |
| `src/human.js` | 六個主角嘅模型 |
| `src/textures.js` | 路面、牆、招牌等貼圖（全部用程式畫） |
| `src/sky.js` | 黃昏天空 |
| `src/synth.js` | 計出每段聲音同樂器嘅波形 |
| `src/sounds/` | 貓叫同狗吠嘅真錄音（CC0） |
| `src/music.js` | 行街同結局嘅樂曲、樂曲播放 |
| `src/audio.js` | 混音、左右聲道、每個場面播咩聲 |
| `src/controls.js` | 觸控掣同鍵盤 |
| `tools/og.html` | 整連結預覽圖（`public/og.jpg`）同 iPhone 圖示 |

模型、貼圖同音樂都係程式生成；貓叫同狗吠係 Freesound 嘅 CC0 錄音，來源睇 [public/licenses.txt](public/licenses.txt)。字型由 Google Fonts 載入：Chiron GoRound TC、Dela Gothic One；揀日文先會載入 M PLUS Rounded 1c。

## 語言

主頁右上角可以揀中文（香港）、中文（台灣）、English、日本語。第一次開會跟瀏覽器語言（香港、澳門同粵語用香港中文，其他中文用台灣中文），之後記住你揀嗰種。

改文字只要改 `src/lang.js`，四種語言都要有同一個名。街上嘅招牌係日本街景一部分，所以唔跟語言轉。

## 版權

© 2026 nekokaeri（GitHub：gamenekokaeri）。保留所有權利，詳情睇 [LICENSE](LICENSE)。歡迎玩同睇 code，但未經同意唔可以複製、修改或者再發佈。

用到嘅開源軟件同字型，睇 [public/licenses.txt](public/licenses.txt)。

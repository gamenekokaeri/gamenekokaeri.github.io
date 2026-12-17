# 貓貓返屋企

放工行過神社，忽然變咗隻貓。睇一眼俯瞰圖記住條路，然後用 30cm 高嘅第一視角，避開路人同雜物行返屋企。

## 開始

```bash
npm install
npm run dev            # 開發；同一個 Wi-Fi 嘅手機可以開終端機顯示嘅 Network 網址
npm run build          # 輸出到 dist/，可以直接放上 GitHub Pages
npm run build:single   # 輸出單一檔案 dist-single/index.html
```

操作：畫面嘅上下左右掣，或者鍵盤方向鍵／WASD。拖動畫面可以望周圍。

## 檔案

| 檔案 | 內容 |
|---|---|
| `src/config.js` | 速度、體力、路人數量、難度等所有數值 |
| `src/lang.js` | 畫面文字：廣東話、英文、日文 |
| `src/main.js` | 遊戲流程、鏡頭、貓嘅移動、結局 |
| `src/intro.js` | 變貓開場動畫 |
| `src/maps.js` | 三張地圖嘅街道、街區、起點、泊車位置 |
| `src/city.js` | 跟地圖設定砌街：建築物、沿路雜物 |
| `src/props.js` | 每件雜物同車嘅模型 |
| `src/people.js` | 路人同單車嘅外形、步姿、行路邏輯、碰撞 |
| `src/cat.js` | 橘貓、貓掌、上班族模型 |
| `src/textures.js` | 路面、牆、招牌等貼圖（全部用程式畫） |
| `src/sky.js` | 黃昏天空 |
| `src/audio.js` | 聲效同音樂（全部即時合成） |
| `src/controls.js` | 觸控掣同鍵盤 |

模型、貼圖同聲音都係程式生成，冇用外部素材。字型由 Google Fonts 載入：Chiron GoRound TC、Dela Gothic One；揀日文先會載入 M PLUS Rounded 1c。

## 語言

主頁右上角可以揀廣東話、English、日本語。第一次開會跟瀏覽器語言，之後記住你揀嗰種。

改文字只要改 `src/lang.js`，三種語言都要有同一個名。街上嘅招牌係日本街景一部分，所以唔跟語言轉。

## 版權

© 2026 gamenekokaeri。保留所有權利，詳情睇 [LICENSE](LICENSE)。歡迎玩同睇 code，但未經同意唔可以複製、修改或者再發佈。

用到嘅開源軟件同字型，睇 [public/licenses.txt](public/licenses.txt)。

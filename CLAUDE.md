# 貓貓返屋企 — 開發筆記

手機優先嘅第一視角網頁遊戲。Three.js 0.180 + Vite，純 JavaScript，冇 framework。介面文字用廣東話。

## 指令
- `npm run dev` / `npm run build` / `npm run build:single`
- 未有自動測試。改完至少要由起點行到屋企一次，直向 390×844 同橫向各睇一次。

## 流程
`main.js` 嘅 `setState()`：title → intro → map → descend → play（⇄ peek／faint）→ end

## 約定
- 單位係米。北 = -z，東 = +x。`yaw = 0` 向北，forward = `(-sin yaw, -cos yaw)`。
- 靜態模型一律經 `Builder` 加入，會按材質同區域合併。唔好逐件 `scene.add(new Mesh())`，draw call 會爆。
- `Builder` 入面建築物嘅正面係本地 +z，屋身向 -z 伸延。
- 碰撞：`b.solid()`／`b.solidC()`，最後一個參數 `false` = 只擋路人，貓可以鑽過。`solid()` 只準確支援 90° 倍數旋轉。
- 矮過貓眼嘅空間（例如車底）要登記入 `colliders.crouch`，鏡頭先會降低。
- 街區用固定種子生成。喺 `city.js` 中間加減 `rng()` 呼叫，會令後面所有嘢換樣。
- 路人係 `InstancedMesh`，每種部件一個 draw call。加新部件要同時改 `GEO`、`COUNT`、`pose()`。
- 圖集 `makeAtlas()` 係 2048×2048，差唔多滿；超出會 throw `atlas full`。

## 除錯
網址加 `?debug`：自動循環會停，用 `__g.step(秒)` 同 `__g.render()` 逐格行。`__g.cat`、`__g.people`、`__g.setState('play')` 都可以直接用。

## 效能
- 2026-12 數據：街上約 45 萬三角形／150 個 draw call（連陰影），俯瞰第一格約 93 萬。
- `main.js` 嘅 `loop()` 會喺跟唔上時自動降解像度，再降陰影質素。
- 未喺真手機量度過。

## 未做
- 真機手感：轉身速度、會唔會 3D 暈（`config.js` 嘅 `turn`、`walk`、`run`）
- 多關卡、隨機起點、狗等其他危險
- 寫實街景（例如生成場景）同真人聲效

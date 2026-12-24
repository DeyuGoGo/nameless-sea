# 無名之海

3D 海底倖存者網頁遊戲。你是一隻毯子章魚，攻擊全自動，負責走位和升級時三選一。共三關、三個頭目，打完一局約 15 分鐘。

**直接玩：https://deyugogo.github.io/nameless-sea/**

![遊戲畫面](docs/screenshot.jpg)

## 操作

| | 移動 | 衝刺 | 大招 | 暫停 |
|---|---|---|---|---|
| 電腦 | WASD、方向鍵，或按住滑鼠 | Shift、右鍵 | 空白鍵 | Esc、P |
| 手機 | 手指拖曳 | 右下小顆按鈕 | 右下大顆按鈕 | 右上角 |
| 手把 | 左搖桿 | A | X 或 Y | Start |

## 玩法

- 武器 8 種、被動 8 種。武器升滿，身上又有指定的被動，開寶箱就會進化。
- 等級越高斗篷越大，每拿一把武器，裙襬多一條飄帶。
- 打倒頭目後地板會塌，掉到下一關。
- 珍珠可以買永久強化。
- 每張卡都附一句真的海洋冷知識，出處在 [docs/冷知識.md](docs/冷知識.md)。

## 在自己電腦開

不用安裝，也不用建置：

```bash
python3 tools/serve.py 8124
```

然後開 http://localhost:8124 。

## 程式在哪

| 要改什麼 | 檔案 |
|---|---|
| 敵人、武器、出怪時間、升級所需經驗 | `src/game/data.js` |
| 武器怎麼打 | `src/game/weapons.js` |
| 敵人與頭目怎麼動 | `src/game/ai.js` |
| 每關顏色、光線、佈景 | `src/world/acts.js` |
| 地形高低、崖壁、深溝 | `src/world/terrain.js`、`ground.js`、`deep.js` |
| 各關特有的佈景：海草／大樓／聚光燈與鯨骨 | `src/world/weeds.js`、`city.js`、`stage.js` |
| 主角與斗篷 | `src/game/hero.js`、`cloth.js`、`silk.js` |
| 大招、地板塌掉 | `src/game/ult.js`、`skirt.js`、`fall.js` |
| 特效與傷害數字 | `src/game/fx.js`、`src/engine/particles.js` |
| 光暈、模糊、調色 | `src/engine/post.js` |
| 跑不動時自動降畫質 | `src/engine/pace.js` |
| 介面與文字 | `src/ui/`、`style.css` |
| 音效、音樂 | `src/audio/`、`tools/music/` |

改之前要知道：

- 遊戲邏輯只算平面座標，高低由著色器加上去。JS 要高度就用 `liftAt`、`groundAt`。
- 主場景的透明度拿來當主角的遮罩：看得到寫 1、其他寫 0、被東西擋住寫 2，後製靠它描外圈。
- 改了名稱、標題或按鈕文字，要重跑 `node tools/font.mjs`，手機上的宋體才不會缺字。

## 檢查工具

需要 Playwright（會自動找 npx 快取，也可以用 `PLAYWRIGHT` 環境變數指定路徑）。

```bash
node tools/bot.mjs 4 1200
```

機器人快轉玩四局，走位技巧各不同，列出升級、死因、傷害來源。每局都是沒買強化的新存檔。第三個參數填 `-1` 就全部用新手走位。

```bash
node tools/flow.mjs <存圖夾> 1440x900 title shop level chest evo boss0 boss1 boss2 ult trans pause down win
```

拍各個畫面。測手機可以改成 `390x844`、`874x277`，前面加 `SAFE=0,62,20,62`（上,右,下,左）會模擬瀏海。

```bash
node tools/reel.mjs <存圖夾> 1440x900 1 .5 2:190:名稱
```

真的玩到「第三關 190 秒」再拍，關卡從 0 起算。拍圖時改完場景要先 `step(0)`；量高解析效能要同時給 `dpr` 和 `pr`。

## 素材

- 插畫與貼圖由 AI 產生後再加工。立體模型是把插畫膨脹成網格（`tools/bake/`）。原圖沒有放上來。
- 音樂和音效全部用程式合成。
- three.js：MIT（`vendor/LICENSE`）。Anton 字型：OFL（`assets/fonts/OFL.txt`）。思源宋體：OFL，由 Google Fonts 載入，Mac 上用系統的宋體。

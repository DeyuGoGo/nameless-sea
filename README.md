# 誒你在潛水喔

3D 海底倖存者網頁遊戲。選霓裳或金盞一路下潛，閃避魚群、進化武器，挑戰三個深海頭目。每局約 10 分鐘，倒下也能累積角色經驗，解鎖專屬技能。

**直接玩：https://deyugogo.github.io/nameless-sea/**

![遊戲畫面](docs/screenshot.jpg)

## 操作

| | 移動 | 衝刺 | 大招 | 暫停 |
|---|---|---|---|---|
| 電腦 | WASD、方向鍵，或按住滑鼠 | Shift、右鍵 | 空白鍵 | Esc、P |
| 手機 | 手指拖曳 | 右下小顆按鈕 | 右下大顆按鈕 | 右上角 |
| 手把 | 左搖桿 | A | X 或 Y | Start |

## 玩法

- 兩個角色：毯子章魚霓裳、海馬大小姐金盞。各有 8 把武器，一把都不共用；被動 8 種共用。
- 武器升滿，身上又有指定的被動，開寶箱就會進化。
- 整關都懸在深溝裡一直往下沉，到 170、540、930 公尺才踩到海底，頭目在那裡等。
- 霓裳等級越高斗篷越大，每拿一把武器，裙襬多一條飄帶。
- 珍珠買的強化兩人共用。角色經驗各自累積，倒下也有收穫。下潛越深、擊倒越多、打贏頭目或通關都能多拿經驗。
- 從標題或結算畫面進入技能樹。每升一級拿 1 點，先學起手招，再挑三條路線。11 級能學滿 10 招，隨時可以免費重置。
- 角色等級和技能存在目前的瀏覽器，下一局生效。局內撿到的經驗和三選一升級仍然每局重來。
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
| 武器怎麼打、傷害怎麼算 | `src/game/weapons.js` |
| 每把武器長什麼樣子 | `src/game/strikes.js` |
| 金盞本人、她的武器數值、打法、畫面 | `src/game/lady.js`、`arms-lady.js`、`weapons-lady.js`、`strikes-lady.js`、`beasts.js` |
| 難度（敵人的血、速度、傷害、大招集氣、愛心） | `src/game/data.js` 的 `HARD` |
| 拖怪：身後那群跟多緊、多快追上、散多開 | `src/game/data.js` 的 `TRAIL` |
| 停太久從腳下咬上來、追著跑的魚群 | `src/game/stalk.js`、`src/game/ai.js` 的 `hunt` |
| 一直往上退的岩壁、下沉速度 | `src/world/descent.js`、`src/game/depth.js` |
| 小魚怎麼動 | `src/game/ai.js` |
| 頭目的招式、預告圈、墨灘、燈光 | `src/game/boss.js` |
| 每關顏色、光線、佈景 | `src/world/acts.js` |
| 地形高低、崖壁、深溝 | `src/world/terrain.js`、`ground.js`、`deep.js` |
| 各關特有的佈景：海草／大樓／聚光燈與鯨骨 | `src/world/weeds.js`、`city.js`、`stage.js` |
| 主角與斗篷 | `src/game/hero.js`、`cloth.js`、`silk.js` |
| 大招、地板塌掉 | `src/game/ult.js`、`skirt.js`、`fall.js` |
| 特效與傷害數字 | `src/game/fx.js`、`src/engine/particles.js`；水刃、水牆、爆球這類立體特效在 `src/engine/vfx.js` |
| 光暈、模糊、調色 | `src/engine/post.js` |
| 跑不動時自動降畫質 | `src/engine/pace.js` |
| 介面與文字 | `src/ui/`、`style.css` |
| 角色經驗與技能樹 | `src/game/skills.js`、`src/ui/skills.js`、`skills.css` |
| 選卡、寶箱、進化、暫停的卡片 | `src/ui/cards.js`、`cards.css`、`assets/card/` |
| 標題會動的主圖 | `src/ui/keyart.js` |
| 讀檔、沒拿到自動再拿 | `src/engine/files.js`；程式和樣式沒拿到是整頁重來，在 `index.html` 開頭 |
| 音效、音樂 | `src/audio/`、`tools/music/` |

改之前要知道：

- 遊戲邏輯只算平面座標，高低由著色器加上去。JS 要高度就用 `liftAt`、`groundAt`。
- 主場景的透明度拿來當主角的遮罩：看得到寫 1、其他寫 0、被東西擋住寫 2，後製靠它描外圈。
- 改了名稱、標題或按鈕文字，要重跑 `node tools/font.mjs`，手機上的宋體才不會缺字。

## 檢查工具

`node --test tools/skills.test.mjs` 可以檢查角色經驗、舊存檔、解鎖與重置。

以下工具需要 Playwright（會自動找 npx 快取，也可以用 `PLAYWRIGHT` 環境變數指定路徑）。

```bash
node tools/skill-bot.mjs 6 .5
```

兩個角色各跑 6 組，每組用相同的隨機種子比較沒點技能和點滿技能的結果，都不買珍珠強化。第二個參數是走位技巧，`0` 為新手，`.5` 為中等。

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

```bash
node tools/strip.mjs <存圖夾> 6 .09 comb:6e mantis:3
node tools/ui-reel.mjs <存圖夾> 1440x810 evo 8 160
```

第一行連拍武器特效（`:6e` 是 6 級進化），第二行連拍介面動畫，可拍 `level`、`pick`、`evo`、`loot5`。

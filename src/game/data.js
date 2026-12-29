// 所有數值與文字。調難度、改冷知識都在這裡
import { LADY_ARMS } from './arms-lady.js';
export const HERO = { hp: 100, spd: 7.9, deep: 1.4, grip: 48, pick: 3.1, r: .5, dashT: .20, dashV: 25, dashCd: 1.7 };
/** 難度都在這裡：敵人的血（起始、隨時間成長）、速度（第一分鐘內從 spd 加快到 spd+rush）、傷害；推不動的時間與比例；每殺一隻集多少大招；愛心最少隔幾秒；多少比例的敵人從前面攔 */
export const HARD = { hp: 1, grow: .52, late: .16, spd: 1.28, rush: .22, dmg: .85, sting: .24, brace: 1.1, firm: .25, ult: .18, heart: 11, block: .28, boss: 1 };
/** 拖怪：離她 near 格內用自己的速度（比她慢），拉開 band 格後就幾乎跟她一樣快，才會在身後拖成一條；keep 每隻跟得多緊；join 剛進場離很遠的先加速追上來；lost 落後多遠就從別的方向再來 */
export const TRAIL = { near: 2.2, band: 3.2, keep: [.88, 1.0], join: 1.25, far: 12, lost: 24, slow: .5, wide: 1.24 };
export const MAX_W = 5, MAX_P = 5, WLV = 6, PLV = 4;
/** 升到下一級要的目光 */
export const need = l => l === 1 ? 3 : Math.round(2 + 2.6 * l + 1.0 * l * l);
export const TIERS = [{ v: 1, c: [.10, 1.15, 1.30] }, { v: 5, c: [1.75, .22, 1.20] }, { v: 25, c: [2.1, 1.05, .12] }];
// y 高度、r 體型半徑、roll 側身露出側面的角度
const E = (id, model, swim, size, hp, spd, dmg, xp, r, ai, o = {}) => ({ id, model, swim, size, hp, spd, dmg, xp, r, ai, y: 1.05, roll: .72, mass: 1, amp: .16, freq: 9, wave: 5, ...o });
export const ENEMIES = [
  E('clown', 'clown', 'fish', 1.55, 9, 2.82, 6, 1, .5, 'chase', { max: 420, freq: 13, amp: .18, burst: [1.6, .55, .1] }),
  E('tang', 'tang', 'fish', 1.6, 13, 3.72, 7, 1, .5, 'chase', { max: 360, freq: 13, burst: [.2, .5, 1.6] }),
  E('puffer', 'puffer', 'fish', 1.75, 30, 2.10, 16, 2, .68, 'puff', { max: 120, freq: 8, amp: .08, mass: 1.6, burst: [1.4, 1.1, .6] }),
  E('seahorse', 'seahorse', 'upright', 1.95, 24, 2.04, 9, 2, .55, 'shoot', { max: 90, freq: 4, roll: .6, burst: [1.4, .6, .5] }),
  E('crab', 'crab', 'crab', 1.75, 46, 2.28, 12, 2, .66, 'scuttle', { max: 160, y: .42, roll: 0, mass: 2.2, freq: 7, burst: [1.6, .3, .15] }),
  E('ray', 'ray', 'ray', 3.0, 62, 4.20, 14, 3, .95, 'glide', { max: 90, y: 1.3, roll: 0, amp: .30, freq: 4.2, mass: 2.4, burst: [.6, .5, .9] }),
  E('turtle', 'turtle', 'turtle', 2.9, 210, 1.62, 18, 6, 1.05, 'chase', { max: 60, y: 1.1, roll: 0, amp: .12, freq: 3, mass: 6, burst: [.5, .9, .4] }),
  E('jelly', 'jelly', 'jelly', 1.85, 34, 1.80, 11, 2, .58, 'drift', { max: 260, freq: 3.4, y: 1.35, roll: .62, thru: .8, face: 1, tint: [1.75, .66, .74], vary: .3, lamp: [.75, .28, .42], burst: [1.7, .7, .9] }),
  E('squid', 'squid', 'fish', 2.0, 40, 3.84, 11, 2, .56, 'jet', { max: 200, amp: .1, freq: 8, burst: [1.5, .5, .8] }),
  E('hammer', 'hammer', 'fish', 3.1, 120, 3.00, 20, 5, .85, 'charge', { max: 90, amp: .13, freq: 7, wave: 4, mass: 3, burst: [.6, .8, 1.1] }),
  E('dolphin', 'dolphin', 'whale', 2.7, 78, 4.92, 14, 3, .75, 'leap', { max: 110, amp: .15, freq: 8, wave: 4, mass: 2, burst: [.7, .9, 1.3] }),
  E('lantern', 'lantern', 'fish', 2.15, 77, 3.48, 13, 3, .68, 'chase', { lamp: [.06, .30, .42], max: 300, freq: 12, burst: [.3, 1.4, 1.7] }),
  E('angler', 'angler', 'fish', 2.1, 120, 2.40, 15, 3, .72, 'shoot', { lamp: [.10, .50, .58], max: 120, freq: 7, amp: .1, mass: 2, burst: [.5, 1.3, 1.7] }),
  E('viper', 'viper', 'fish', 2.8, 96, 3.60, 20, 3, .62, 'charge', { max: 160, amp: .2, freq: 9, wave: 7, burst: [.4, 1.2, 1.5] }),
  E('isopod', 'isopod', 'crab', 2.2, 260, 2.04, 20, 5, .82, 'scuttle', { max: 120, y: .5, roll: 0, mass: 5, freq: 5, burst: [1.1, .9, .8] }),
  E('oarfish', 'oarfish', 'fish', 6.6, 420, 6.24, 22, 12, .9, 'glide', { max: 24, amp: .11, freq: 6, wave: 9, mass: 8, burst: [1.6, .5, .6] }),
  E('arm', 'tentacle', 'arm', 11, 105, 0, 24, 3, .8, 'arm', { max: 24, part: 1, y: 2.4, amp: .05, freq: 3.4, mass: 1e6, hull: .045, burst: [1.8, .4, .3] }),
  // box 身體在畫面上占的一半寬高（特效在這塊變淡）、deep 沉到地下多深、face 正面朝鏡頭
  E('boss-shark', 'boss-shark', 'fish', 19, 6800, 4.6, 22, 60, 3.4, 'shark', { max: 8, boss: 1, amp: .10, freq: 4.4, wave: 4, mass: 60, y: 3.2, roll: .60, zoom: 1.10, hull: .07, burst: [.7, .9, 1.1], box: [.50, .24], deep: 5.3, art: 'boss0', bust: '104% 40%', hue: ['#1f5f8c', '#8fdcf5'], title: '大白鯊', sub: '會從畫面外整隻衝過來，撞完會累，趁那時候打', fame: '人氣 第三名' }),
  E('boss-squid', 'boss-squid', 'kraken', 32, 62000, 3.4, 40, 60, 6, 'squid', { max: 2, boss: 1, face: 1, amp: .045, freq: 2.4, mass: 80, y: 5.4, giant: 1, zoom: 1.16, roll: .34, hull: .10, burst: [1.8, .5, .4], box: [.36, .46], deep: 26, art: 'boss1', bust: '50% 58%', hue: ['#8c1f2a', '#ff9a7c'], title: '大王烏賊', sub: '觸手會從旁邊掃過來、砸下來，打斷觸手牠會痛', fame: '人氣 第二名' }),
  E('boss-queen', 'boss-queen', 'gown', 27, 78000, 2.5, 38, 60, 6.5, 'queen', { max: 2, boss: 1, face: 1, amp: .035, freq: 2.6, mass: 120, y: 6.4, giant: 1, zoom: 1.16, roll: .34, hull: .10, burst: [1.6, 1, .4], box: [.44, .46], deep: 27, art: 'boss2', bust: '50% 46%', hue: ['#a33a10', '#ffc25a'], title: '鮟鱇女王', sub: '燈飄到哪，嘴就從哪冒出來', fame: '人氣 第一名' }),
];
export const EID = Object.fromEntries(ENEMIES.map((e, i) => [e.id, i]));
/** 武器：lv[0] 是剛拿到，之後每級的說明；stat 每級累加 */
export const WEAPONS = [
  { id: 'whip', name: '僧帽水母觸手', icon: 0, c: [.10, .55, 1.5], evo: '千縷', evoDesc: '打一整圈，打中會回血', need: 'glaucus', fact: '雄的和小隻的雌性，會扛著僧帽水母的毒觸手當武器。', dmg: 21, cd: .72, area: 1, n: 1,
    lv: ['往最近的敵人甩一鞭', '背後再補一鞭', '傷害 +35%、範圍 +15%', '再多一鞭', '傷害 +40%、更快', '傷害 +50%、範圍 +25%'], up: [{}, { n: 1 }, { dmg: .35, area: .15 }, { n: 1 }, { dmg: .4, cd: .15 }, { dmg: .5, area: .25 }] },
  { id: 'pistol', name: '槍蝦', icon: 1, c: [.45, 1.3, 1.5], evo: '泡中烈日', evoDesc: '射出一顆火球，先吸敵人再爆炸', need: 'feather', fact: '啪一聲不是夾子相撞，是牠射出的氣泡爆掉的聲音。', dmg: 15, cd: .78, area: 1, n: 1,
    lv: ['射出高速氣泡，碰到就爆', '多射一顆', '爆炸範圍 +30%', '多射一顆、傷害 +20%', '傷害 +35%、更快', '多射兩顆'], up: [{}, { n: 1 }, { area: .3 }, { n: 1, dmg: .2 }, { dmg: .35, cd: .15 }, { n: 2 }] },
  { id: 'mantis', name: '雀尾螳螂蝦', icon: 2, c: [1.6, .78, .16], evo: '碎空雙拳', evoDesc: '左右連打，還會打出一條裂縫', need: 'hagfish', fact: '出拳最快每秒 23 公尺，快到會打出氣泡，氣泡爆掉再打一次。', dmg: 34, cd: 1.35, area: 1, n: 1,
    lv: ['往敵人最多的方向打一拳', '傷害 +35%', '範圍 +25%', '連打兩拳', '傷害 +45%、更快', '傷害 +50%、範圍 +25%'], up: [{}, { dmg: .35 }, { area: .25 }, { n: 1 }, { dmg: .45, cd: .18 }, { dmg: .5, area: .25 }] },
  { id: 'cone', name: '芋螺', icon: 3, c: [1.4, .95, .45], evo: '萬矢歸宗', evoDesc: '魚叉變多，射完會飛回來再打一次', need: 'barrel', fact: '毒牙是一次性魚叉，射完就丟，體內早備好下一支。', dmg: 17, cd: 1.0, area: 1, n: 2,
    lv: ['射出會貫穿的魚叉', '多一支', '傷害 +35%', '多兩支', '傷害 +35%、更快', '多兩支、傷害 +30%'], up: [{}, { n: 1 }, { dmg: .35 }, { n: 2 }, { dmg: .35, cd: .18 }, { n: 2, dmg: .3 }] },
  { id: 'comb', name: '櫛水母', icon: 4, c: [.9, .5, 1.5], evo: '虹冠', evoDesc: '一直繞著你轉，還會往外放光波', need: 'leaf', fact: '身上的彩虹是纖毛划水把光拆開，不是自己在發光。', dmg: 19, cd: 2.8, area: 1, n: 3,
    lv: ['三顆櫛水母繞著你轉', '多一顆', '傷害 +35%、轉更久', '多一顆、範圍 +15%', '傷害 +40%', '多兩顆'], up: [{}, { n: 1 }, { dmg: .35, dur: .3 }, { n: 1, area: .15 }, { dmg: .4 }, { n: 2 }] },
  { id: 'hare', name: '海兔', icon: 5, c: [.62, .10, 1.25], evo: '墨星漩', evoDesc: '墨汁變成漩渦，把敵人吸進去', need: 'bone', fact: '紫墨汁嚐起來像大餐，龍蝦忙著撈墨汁，牠趁機溜了。', dmg: 6.5, cd: 2.2, area: 1, n: 1,
    lv: ['在敵人腳下潑一灘墨，減速又持續受傷', '多一灘', '範圍 +25%', '傷害 +40%、留更久', '多一灘', '傷害 +50%、範圍 +20%'], up: [{}, { n: 1 }, { area: .25 }, { dmg: .4, dur: .3 }, { n: 1 }, { dmg: .5, area: .2 }] },
  { id: 'torpedo', name: '電鱝', icon: 6, c: [1.5, 1.25, .25], evo: '龍脊雷', evoDesc: '落雷會多跳 7 次', need: 'medusa', fact: '最大隻的能放電 220 伏特，古希臘羅馬人拿牠治頭痛。', dmg: 26, cd: 1.25, area: 1, n: 2, chain: 1,
    lv: ['隨機劈下落雷，會跳到旁邊', '多一道', '多跳兩次', '傷害 +35%、多一道', '多跳兩次、更快', '傷害 +50%、多兩道'], up: [{}, { n: 1 }, { chain: 2 }, { dmg: .35, n: 1 }, { chain: 2, cd: .18 }, { dmg: .5, n: 2 }] },
  { id: 'vampire', name: '幽靈蛸', icon: 7, c: [.16, .72, 1.25], evo: '永夜', evoDesc: '範圍更大，靠近的敵人受傷，你會回血', need: 'snow', fact: '名字叫地獄吸血鬼，主食卻是海中飄落的屍屑和便便。', dmg: 8.5, cd: .42, area: 1, n: 1,
    lv: ['身邊一圈，敵人靠近就一直受傷', '範圍 +20%', '傷害 +45%', '範圍 +20%、推力變強', '傷害 +50%', '傷害 +50%、範圍 +20%'], up: [{}, { area: .2 }, { dmg: .45 }, { area: .2, kb: 1 }, { dmg: .5 }, { dmg: .5, area: .2 }] },
];
/** 誰用哪一套，兩個人完全不共用 */
export const ARMS = { octo: WEAPONS, horse: LADY_ARMS }, ALL_ARMS = [...WEAPONS, ...LADY_ARMS];
export const PASSIVES = [
  { id: 'leaf', name: '葉羊', icon: 0, desc: '每秒回血 +0.5，最大血量 +8', s: { regen: .5, hp: 8 }, fact: '吃海藻卻留下葉綠體，讓它在自己身上繼續光合作用。' },
  { id: 'medusa', name: '燈塔水母', icon: 1, desc: '最大血量 +20；第一次倒下會重生', s: { hp: 20, revive: 1 }, fact: '受傷或挨餓時，牠會縮成一團，一兩天變回小時候。' },
  { id: 'barrel', name: '桶眼魚', icon: 2, desc: '暴擊率 +8%', s: { crit: .08 }, fact: '頭是透明的，綠眼睛在裡面轉；像眼睛的兩點其實是鼻孔。' },
  { id: 'hagfish', name: '盲鰻', icon: 3, desc: '受到的傷害 -9%', s: { armor: .09 }, fact: '黏液不到半秒就炸開，怕悶死自己還會打結把身體刮乾淨。' },
  { id: 'bone', name: '鯨落', icon: 4, desc: '經驗 +12%', s: { xp: .12 }, fact: '一頭鯨沉到海底，可以養活一大群生物，最久五十年。' },
  { id: 'feather', name: '羽星', icon: 5, desc: '移動 +8%，吸取範圍 +22%', s: { spd: .08, pick: .22 }, fact: '長得像羽毛植物的動物，被海星一碰就揮手臂游走。' },
  { id: 'glaucus', name: '藍龍海蛞蝓', icon: 6, desc: '所有傷害 +12%', s: { dmg: .12 }, fact: '專偷僧帽水母的刺細胞來用，死掉沖上岸照樣能螫人。' },
  { id: 'snow', name: '海雪珍珠', icon: 7, desc: '出手加快 8%', s: { cd: .08 }, fact: '深海沒有陽光，許多生物靠上層飄下來的碎屑過活。' },
];
/** 一關的平均秒數，算難度用 */
export const STAGE_T = 145;
const w = (t, alive, rate, mix) => ({ t, alive, rate, mix });
/** 每一幕：t 秒起，場上維持 alive 隻、每秒補 rate 隻、mix 種類權重；ev 是特別事件 */
export const STAGES = [
  { len: 135, boss: 'boss-shark', waves: [w(0, 28, 15, { clown: 1 }), w(12, 48, 19, { clown: 6, tang: 1, crab: .5 }), w(29, 80, 25, { clown: 5, tang: 2, crab: .7 }), w(48, 102, 28, { clown: 3, tang: 3, crab: 1.2, puffer: .15 }), w(70, 122, 32, { tang: 4, clown: 2.5, crab: 2, seahorse: .5, puffer: .25 }), w(91, 148, 38, { clown: 5, tang: 4, puffer: 1, crab: 1.2, ray: .4 }), w(112, 178, 47, { clown: 5, tang: 5, puffer: .9, seahorse: .6, crab: 1.5, ray: .35, turtle: .16 })],
    ev: [[9, 'stream', 'clown', 18], [24, 'stream', 'tang', 28], [36, 'hunt', 'dolphin', 2], [42, 'elite', 'puffer'], [59, 'ring', 'clown', 34], [68, 'hunt', 'hammer', 3], [78, 'stream', 'ray', 7], [85, 'elite', 'crab'], [96, 'hunt', 'dolphin', 6], [105, 'ring', 'tang', 44], [114, 'hunt', 'hammer', 4], [120, 'elite', 'turtle']] },
  { len: 142, boss: 'boss-squid', waves: [w(0, 75, 22, { jelly: 2, tang: 2.5, seahorse: .4 }), w(20, 95, 28, { jelly: 2.5, squid: 3, tang: 1.2, ray: .4 }), w(42, 130, 36, { squid: 4, jelly: 2.5, tang: 1.4, seahorse: .6, ray: .5 }), w(66, 165, 45, { jelly: 2.5, squid: 4, tang: 1, hammer: .7, puffer: 1, dolphin: .6 }), w(91, 205, 56, { squid: 6, jelly: 3, dolphin: 1.4, hammer: .7, ray: .6, puffer: .6 }), w(115, 260, 76, { squid: 6, jelly: 4, dolphin: 2, puffer: .8, turtle: .4, hammer: .6 })],
    ev: [[15, 'stream', 'dolphin', 12], [26, 'hunt', 'hammer', 4], [34, 'elite', 'squid'], [44, 'hunt', 'dolphin', 7], [52, 'ring', 'jelly', 46], [62, 'hunt', 'hammer', 6], [70, 'elite', 'hammer'], [78, 'hunt', 'dolphin', 8], [83, 'stream', 'ray', 14], [99, 'ring', 'squid', 54], [105, 'elite', 'turtle'], [113, 'hunt', 'hammer', 8], [127, 'elite', 'dolphin']] },
  { len: 148, boss: 'boss-queen', waves: [w(0, 90, 24, { lantern: 5, jelly: 2, angler: .35 }), w(21, 108, 31, { lantern: 6, viper: 1, jelly: 1, angler: .4 }), w(46, 138, 41, { lantern: 6, viper: 2, angler: 1, isopod: .4 }), w(70, 168, 51, { lantern: 7, isopod: 1.2, viper: 2, angler: 1 }), w(98, 205, 66, { lantern: 8, viper: 3, angler: 1.4, isopod: 1.2 }), w(122, 245, 90, { lantern: 10, viper: 4, angler: 1.6, isopod: 1.6 })],
    ev: [[14, 'stream', 'oarfish', 3], [24, 'hunt', 'viper', 5], [32, 'elite', 'angler'], [43, 'hunt', 'viper', 6], [54, 'ring', 'lantern', 40], [67, 'elite', 'viper'], [76, 'hunt', 'viper', 8], [84, 'stream', 'oarfish', 5], [97, 'elite', 'isopod'], [104, 'hunt', 'viper', 9], [112, 'ring', 'viper', 50], [124, 'hunt', 'viper', 10], [132, 'elite', 'angler']] },
];
/** 局外永久強化（花珍珠），圖在 icons-shop */
export const SHOP = [
  { id: 'dmg', name: '刺冠海膽', icon: 0, desc: '傷害 +5%', max: 5, cost: 60, fact: '沒有眼睛，但影子一靠近，就會把長刺轉過去對著你。' },
  { id: 'hp', name: '水熊蟲', icon: 1, desc: '最大血量 +10', max: 5, cost: 50, fact: '乾燥後送上太空十天，回地球加水，有些又活了過來。' },
  { id: 'spd', name: '樽海鞘', icon: 2, desc: '移動 +3%', max: 4, cost: 70, fact: '靠噴水前進。大便沉得很快，會把碳一路帶到深海。' },
  { id: 'pick', name: '印魚', icon: 3, desc: '吸取範圍 +12%', max: 4, cost: 50, fact: '頭上的吸盤是背鰭變的，吸在鯊魚身上搭便車。' },
  { id: 'xp', name: '螢火魷', icon: 4, desc: '經驗 +5%', max: 4, cost: 90, fact: '每年春天游到富山灣岸邊產卵，海面會有一片藍光。' },
  { id: 'reroll', name: '寄居蟹', icon: 5, desc: '每局多換 1 次牌', max: 3, cost: 80, fact: '會照大小排隊換殼，最大隻先換，後面的一個接一個。' },
  { id: 'ult', name: '夜光蟲', icon: 6, desc: '大招集氣 +8%', max: 4, cost: 80, fact: '只有一個細胞，被海浪撞到就發藍光，是馬祖藍眼淚的主角。' },
  { id: 'dash', name: '海天使', icon: 7, desc: '衝刺冷卻 -7%', max: 4, cost: 60, fact: '看起來很可愛，吃東西時會從嘴裡翻出六根觸手抓獵物。' },
];

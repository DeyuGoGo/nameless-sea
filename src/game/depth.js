// 下沉：整片海床自己慢慢往下掉，沉到頭目的深度才停。中途會突然往下掉一大段
import { C } from '../engine/particles.js';
import { ENEMIES, STAGES } from './data.js';
import { rush, touch } from './fall.js';
import { clamp, damp, lerp, rnd, smooth } from '../util.js';
/** 每一關從幾公尺開始、頭目在幾公尺 */
export const FROM = [12, 260, 640], LAIR = [170, 540, 930], FLOOR = 1000;
const CRUISE = 2.6, PLUNGE = 10, DROPS = [.34, .67], SKIP = .13, PULL = [.6, 2.3, 3.1]; // 平常與急墜的速度；急墜在關卡進度的哪裡、一次掉多少；急墜的起步、減速、結束
const SOON = 2.6, RISE = 1.0, TOUCH = 1.85, HOLE = 46; // 頭目前幾秒準備落地；海床多久後開始升上來、碰到腳；一開始藏在多深
export const NAMES = STAGES.map(s => ENEMIES.find(e => e.id === s.boss).title);
const metres = (act, p, n) => lerp(FROM[act], LAIR[act], clamp(clamp(p) * (1 - SKIP * DROPS.length) + n * SKIP));
export const sinkReset = g => { Object.assign(g, { m: FROM[0], flow: 0, sunk: 0, falls: 0, dropT: 0, landing: false, heave: 0 }); g.gfx.sag = 0; g.world.float(); };
/** 每格呼叫：算深度、下沉速度、光線 */
export function sink(g, dt) {
  const len = STAGES[g.act].len, p = clamp(g.stageT / len); let want = CRUISE;
  if (g.state === 'trans') { g.landing = false; const b = g.transT, to = b < 2.35 ? g.act + 1 : g.act; want = b > .78 && b < 2.95 ? PLUNGE : b < .78 ? 0 : CRUISE; g.dropT = g.heave = 0; g.m = g.first ? FROM[g.act] : lerp(LAIR[to - 1], FROM[to], smooth(.78, 2.95, b)); }
  else if (g.state === 'over') { want = 0; g.dropT = 0; calm(g, dt); if (g.win) g.m = damp(g.m, FLOOR, 1.6, dt); }
  else if (g.bossOn || !g.world.open && !g.dropT) { want = 0; calm(g, dt); g.m = Math.abs(g.m - LAIR[g.act]) < .2 ? LAIR[g.act] : damp(g.m, LAIR[g.act], 3, dt); }
  else {
    const free = g.state === 'play' && !g.ulting && !g.dropT;
    if (free && g.falls < DROPS.length && p >= DROPS[g.falls]) { g.dropT = 1e-4; g.falls++; g.ui.warn('暗流把你往下拉', true); g.sfx.play('alert', .5); }
    else if (g.state === 'play' && !g.dropT && g.stageT > len - SOON) { g.dropT = 1e-4; g.landing = true; g.ui.warn('快到底了', true); }
    if (g.dropT) want = g.landing ? arrive(g, dt) : plunge(g, dt);
    g.m = metres(g.act, p, g.falls - (g.dropT && !g.landing ? 1 - smooth(PULL[0], PULL[1], g.dropT) : 0));
  }
  if (g.state !== 'trans') g.world.tint(g.act, g.bossOn ? 1 : (g.m - FROM[g.act]) / (LAIR[g.act] - FROM[g.act]));
  if (g.flow > .4 && g.flow < 4 && Math.random() < dt * 7) drift(g.fx.p, g.hero); g.flow = damp(g.flow, want, want > CRUISE ? 3 : 2.2, dt); g.sunk += g.flow * dt;
}
/** 被打斷時，慢慢收回原本的樣子 */
const calm = (g, dt) => { g.heave = damp(g.heave, 0, 6, dt); g.gfx.sag = damp(g.gfx.sag, 0, 6, dt); g.world.drop = 0; if (!g.ulting && g.state !== 'over') g.hero.up = damp(g.hero.up, 0, 6, dt); else if (g.state === 'over') g.hero.up = damp(g.hero.up, 0, 3, dt); };
/** 平常下沉時，四周的泡泡慢慢往上飄過去 */
const drift = (p, h) => { const k = Math.random(), z = h.z + 8 - k * 24; p.add({ cell: C.bubble, x: h.x + rnd(-17, 17), y: rnd(-1, 1), z, vy: rnd(1.3, 2.6), s: (.18 + .8 * (1 - k) ** 3) * rnd(.6, 1.2), life: rnd(2.4, 4), fadeIn: 1, c: [.7, 1.0, 1.1], a: .6, wob: .06 }); };
/** 急墜：暗流一扯，整群往下衝一大段，岩壁糊成一片，再慢慢緩下來 */
function plunge(g, dt) {
  const a = g.dropT, b = g.dropT = a + dt, h = g.hero, p = g.fx.p, at = v => a < v && b >= v;
  if (b < PULL[0]) { g.gfx.shake(dt * 1.5); if (Math.random() < dt * 60) p.add({ cell: C.bubble, x: h.x + rnd(-11, 11), y: .2, z: h.z + rnd(-9, 6), vy: rnd(3, 8), s: rnd(.15, .5), life: .8, c: [.8, 1.05, 1.15], a: .8, wob: .08 }); return CRUISE; }
  if (at(PULL[0])) { g.sfx.play('fall'); g.gfx.shake(.8); g.post.shock(h.x, 1, h.z, 3, .8); g.gfx.zoomGoal = 1.16; }
  if (b < PULL[1]) { fallPose(g, dt, (b - PULL[0]) / (PULL[1] - PULL[0])); return PLUNGE; }
  if (at(PULL[1])) g.gfx.zoomGoal = 1;
  settle(g, dt); if (b >= PULL[2]) { g.dropT = 0; if (!g.ulting) h.up = 0; } return CRUISE;
}
/** 到底：越掉越快，海床從黑暗裡升上來，一起砸在上面 */
function arrive(g, dt) {
  const a = g.dropT, b = g.dropT = a + dt, h = g.hero, at = v => a < v && b >= v;
  if (at(RISE)) { g.world.ground(h.x, h.z); g.zones = []; g.sfx.play('fall'); }
  if (b < TOUCH) { g.inv = Math.max(g.inv, .35); g.gfx.zoomGoal = 1.14; if (b >= RISE) g.world.drop = Math.max(.01, HOLE * (1 - ((b - RISE) / (TOUCH - RISE)) ** 1.4)); fallPose(g, dt, clamp(b / TOUCH)); return PLUNGE * smooth(0, .6, b) + CRUISE; }
  if (at(TOUCH)) { g.world.drop = 0; g.gfx.zoomGoal = 1; g.heave = 0; g.gfx.sag = -.5; touch(g, h, g.fx.p); g.near(h.x, h.z, 13, e => { if (e.boss) return; const x = e.x - h.x, z = e.z - h.z, l = Math.hypot(x, z) || 1; e.stun = .55; e.vx += x / l * 8; e.vz += z / l * 8; }); }
  settle(g, dt); if (b >= TOUCH + .5) { g.dropT = 0; g.landing = false; if (!g.ulting) h.up = 0; } return 0;
}
/** 往下衝時的姿勢：人往上飄、衣服往上翻、鏡頭慢半拍 */
const fallPose = (g, dt, k) => { g.heave = Math.sin(Math.min(1, k * 1.7) * Math.PI / 2) * 1.5 * (k > .86 ? (1 - k) / .14 : 1); g.gfx.sag = damp(g.gfx.sag, 1.6, 4, dt); g.hero.up = damp(g.hero.up, .8, 6, dt); for (let i = 0; i < 5; i++) if (Math.random() < dt * 60) rush(g.fx.p, g.hero); };
const settle = (g, dt) => { g.heave = damp(g.heave, 0, 8, dt); g.gfx.sag = damp(g.gfx.sag, 0, 6, dt); g.hero.up = damp(g.hero.up, 0, 7, dt); };
/** 離下一個目標還多遠 */
export const goal = g => { const t = NAMES[g.act]; return g.boss ? `${t}還剩 ${Math.max(1, Math.ceil(g.boss.hp / g.boss.mhp * 100))}% 的血` : g.bossOn ? `${t}已經打倒了` : `再往下 ${Math.max(1, Math.round(LAIR[g.act] - g.m))} 公尺就會遇到${t}`; };

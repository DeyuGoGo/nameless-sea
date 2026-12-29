// 換關：地板裂開 → 一塊塊掉下去 → 她翻身下墜 → 掉進下一段深溝
import { C } from '../engine/particles.js';
import { Color } from '../../vendor/three.module.min.js';
import { G } from '../engine/glsl.js';
import { ACTS } from '../world/acts.js';
import { gust } from '../world/weeds.js';
import { rnd, TAU, clamp, damp, smooth } from '../util.js';
const CRACK = .78, SWAP = 2.35, DROP = .60, HIGH = 9; // 裂縫長好、換場景、落下花的秒數、落下的高度
/** 開場直接從「落下」這一段開始 */
export const LAND = SWAP + 1e-4;
/** 往下掉時從旁邊往上衝的泡泡：近的大、遠的小 */
export const rush = (p, h) => { const k = Math.random(), z = h.z + 9 - k * 20; if (Math.random() < .28) p.add({ cell: C.bubble, x: h.x + rnd(-15, 15), y: rnd(-8, 1), z, vy: rnd(8, 14), s: rnd(.16, .42), life: rnd(.7, 1.1), c: [.75, 1.05, 1.15], a: .7 }); else p.add({ cell: C.streak, x: h.x + rnd(-16, 16), y: rnd(-12, 0), z, vy: rnd(16, 26), s: rnd(.35, .75) * (1.3 - .5 * k), align: .07, life: rnd(.5, .8), c: [.45, .85, 1.0], a: .34 }); };
export function trans(g, dt) {
  const h = g.hero, F = G.uFall.value, p = g.fx.p, a = g.transT, b = g.transT = a + dt, at = v => a < v && b >= v; g.inv = 1; h.vx = h.vz = 0; h.setMood('fierce', .2);
  if (b < CRACK) { F.set(h.x, h.z, clamp(b / .56) ** 1.25, 0); g.gfx.shake(dt * 1.6); if (Math.random() < dt * 60) p.add({ cell: C.bubble, x: h.x + rnd(-11, 11), y: .2, z: h.z + rnd(-9, 6), vy: rnd(3, 8), s: rnd(.15, .5), life: .8, c: [.8, 1.05, 1.15], a: .8, wob: .08 }); }
  if (at(CRACK)) { g.gfx.r.setClearColor(new Color().copy(G.uAbyss.value).multiplyScalar(.9), 0); g.eshots = []; g.sfx.play('fall'); g.gfx.shake(1); g.post.shock(h.x, 1, h.z, 3.5, 1); }
  if (b >= CRACK && b < SWAP) { const q = b - CRACK; F.set(h.x, h.z, 1, q); h.up = damp(h.up, q > .30 ? 1 : 0, 5, dt); h.flip = smooth(.35, 1.35, q) * TAU; h.lift = q < .30 ? damp(h.lift, .7, 8, dt) : damp(h.lift, -1.6, 1.6, dt); if (q > .30) for (let i = 0; i < 4; i++) if (Math.random() < dt * 60) rush(p, h); }
  if (at(SWAP)) { g.act++; if (g.skills.has('rally')) g.ult = 100; g.stageT = 0; g.falls = 0; g.evi = 0; g.bossOn = false; g.boss2 = 0; g.gems = []; g.items = g.items.filter(i => i.k === 'chest'); g.enemies = []; g.dying = []; F.set(0, 0, 0, 0); G.uPit.value.set(0, 0, 0, 0); g.world.mood(g.act, h.x, h.z); g.world.float(); g.gfx.snap(h.x, h.z); g.gfx.zoom = g.gfx.zoomGoal = 1.42; g.eshots = []; g.zones = []; h.flip = 0; h.up = 1; }
  if (b >= SWAP && b < SWAP + DROP) { const k = (b - SWAP) / DROP; h.lift = HIGH * (1 - k * k); h.up = damp(h.up, 1, 9, dt); for (let i = 0; i < 3; i++) if (Math.random() < dt * 60) rush(p, h); }
  if (at(SWAP + DROP)) { g.gfx.zoomGoal = 1; h.lift = 0; h.burst = 1.2; h.sq = -.2; g.sfx.play('dash', .6); }
  if (b >= SWAP + DROP) h.up = damp(h.up, 0, 7, dt);
  g.post.u.uFade.value = g.first ? 0 : clamp(1 - Math.abs(b - SWAP) / .36); if (b >= SWAP + DROP + .30) { h.lift = h.up = h.flip = 0; g.post.u.uFade.value = 0; g.state = 'play'; g.ui.act(g.act); g.music?.act(g.act); if (!g.first) g.heal(g.mhp * .3); g.first = false; }
}
/** 落地：頓一下、一大圈衝擊、沙往四周噴、地上留下裂痕 */
export function touch(g, h, p) {
  const A = ACTS[g.act], sand = A.warm.map(v => v * .55); h.sq = -.46; g.gfx.shake(1); g.stop(.08); g.sfx.play('slam', .9); g.post.shock(h.x, .5, h.z, 3.5, 1); G.uScar.value.set(h.x, h.z, 7.5, 1); gust(h.x, h.z, 1.5); g.fx.light(h.x, 1.5, h.z, 13, [1.6, 1.4, 1.3], .3);
  p.add({ cell: C.shock, x: h.x, y: .25, z: h.z, s: 5, grow: 4.2, life: .55, flat: 1, rot: rnd(TAU), c: [1.3, 1.4, 1.3], a: .9 }); p.add({ cell: C.shock, x: h.x, y: .25, z: h.z, s: 2.5, grow: 4, life: .38, flat: 1, rot: rnd(TAU), c: [1.8, 1.7, 1.5], a: .9 });
  for (let i = 0; i < 54; i++) { const n = i / 54 * TAU + rnd(.12), cx = Math.cos(n), cz = Math.sin(n), v = rnd(9, 24), low = cz > .2; p.add({ cell: C.ink, x: h.x + cx * 1.9, y: .3, z: h.z + cz * 1.7, vx: cx * v, vz: cz * v, vy: low ? rnd(.1, .7) : rnd(.6, 3.2), drag: 3.2, s: (low ? .7 : 1.1) * rnd(.7, 1.35), grow: 1.5, life: rnd(.55, 1.15), rot: rnd(TAU), spin: rnd(-2, 2), c: sand, a: .62, add: 0 });
    if (i % 2) p.add({ cell: C.shards, x: h.x + cx * 1.4, y: .4, z: h.z + cz * 1.4, vx: cx * v * .6, vz: cz * v * .6, vy: rnd(4, 11), grav: -20, drag: 1, s: rnd(.25, .7), life: rnd(.5, .9), rot: rnd(TAU), spin: rnd(-6, 6), c: sand.map(v => v * 1.7), a: 1, add: 0 }); else p.add({ cell: C.bubble, x: h.x + cx, y: .5, z: h.z + cz, vx: cx * v * .5, vz: cz * v * .5, vy: rnd(2, 7), drag: 2, s: rnd(.2, .6), life: rnd(.7, 1.3), c: [.8, 1.1, 1.15], a: .85, wob: .05 }); }
}

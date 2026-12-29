// 大小姐的武器打出去的樣子。只管畫面，傷害在 weapons-lady.js
import { C } from '../engine/particles.js';
import { rnd, lerp, TAU } from '../util.js';
const WATER = [.30, 1.25, 2.1], DEEP = [.03, .12, .75], VIOLET = [.85, .55, 2.3], PURPLE = [1.35, .40, 2.1], ORANGE = [2.3, 1.05, .20], IVORY = [1.7, 1.55, .95], PINK = [2.1, .70, 1.15], SKY = [.70, 1.25, 2.1], GOLD = [2.2, 1.35, .40];
const dim = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
export const SHOW = {
  /** 吸管：前面一個漏斗，水流筆直往管口收，幾圈漩渦越縮越小被吸進去 */
  sip(g, a, R) {
    const h = g.hero, f = g.fx, p = f.p, c = Math.cos(a), s = Math.sin(a), G = [1.7, 1.15, .50], W = [.55, 1.25, 1.7], M = 2.5, at = (d, w = 0) => [h.x + c * d - s * w, h.z + s * d + c * w], [mx, mz] = at(M);
    for (let i = 0; i < 7; i++) { const q = (i - 3) / 3, [x, z] = at(R, q * (.9 + R * .22)); f.lines.add([x, 1, z, lerp(x, mx, .5), 1.05, lerp(z, mz, .5), mx, 1.1, mz], k => .02 + k * .07, i % 2 ? W : G, k => .08 + k * .7); }
    for (const [d, S, v] of [[R * .92, 3.4, 5.5], [R * .68, 2.5, 5], [R * .46, 1.7, 4]]) { const [x, z] = at(d); p.add({ cell: C.whirl, x, y: .9, z, vx: (mx - x) * v, vz: (mz - z) * v, s: S, grow: -.75, life: .2, hold: .12, flat: 1, spin: 18, rot: rnd(TAU), c: W, a: .75 }); }
    for (let i = 0; i < 9; i++) { const d = rnd(R * .5, R * 1.05), [x, z] = at(d, rnd(-1, 1) * (.3 + d * .22)), v = rnd(4.5, 7); p.add({ cell: i % 3 ? C.streak : C.bubble, x, y: rnd(.7, 1.3), z, vx: (mx - x) * v, vz: (mz - z) * v, s: i % 3 ? .17 : rnd(.2, .4), align: i % 3 ? .10 : 0, life: rnd(.13, .2), c: i % 2 ? G : W }); }
    p.add({ cell: C.spark, x: mx, y: 1.3, z: mz, s: 1.3, grow: .3, life: .12, hot: 1.5, rot: rnd(TAU), c: G }); f.light(mx, 1.2, mz, R, [2.2, 1.7, 1.0], .16);
  },
  /** 一口喝乾：大漩渦往中間收 */
  gulp(g, R, k) { const h = g.hero, p = g.fx.p, S = R * 2.2 * (1.05 - k * .35); p.draw(C.vortex, h.x, .4, h.z, S, S, g.t * 9, [1.7, .95, .28], .8, 1, true, .12 + k * .1, .8); p.draw(C.vortex, h.x, .7, h.z, S * .66, S * .66, g.t * 13 + 1, [.95, .42, 1.9], .7, 1, true, .2, 1); for (let i = 0; i < 2; i++) { const a = rnd(TAU), r = R * rnd(.6, 1.1); p.add({ cell: C.streak, x: h.x + Math.cos(a) * r, y: 1, z: h.z + Math.sin(a) * r, vx: (-Math.cos(a) - Math.sin(a) * .7) * r * 4, vz: (-Math.sin(a) + Math.cos(a) * .7) * r * 4, s: .22, align: .12, life: .22, c: i ? [2, 1.2, .4] : [1.1, .5, 1.9] }); } },
  spout(g, R) { const h = g.hero, f = g.fx, c = [2.1, 1.2, .38]; f.boom(h.x, 1, h.z, R * .42, c, { c2: [.5, .1, .7] }); f.v.add('wall', { follow: h, x: h.x, z: h.z, y: 0, r: R * 1.05, r0: R * .3, h: 1.8, in: 26, life: .4, c, c2: [.35, .08, .6] }); f.p.add({ cell: C.ring2, x: h.x, y: .5, z: h.z, s: R * 1.5, grow: .7, life: .34, hold: .1, hot: 1, flat: 1, rot: rnd(TAU), c }); f.spray(h.x, h.z, R * .5, c, 18, 12); f.light(h.x, 1.4, h.z, R * 1.8, [4, 2.3, .8], .28); },
  /** 射水魚：一條又直又亮的水柱，末端濺開 */
  jet(g, x, z, a, L, k, on) {
    const f = g.fx, p = f.p, c = Math.cos(a), s = Math.sin(a), q = Math.min(1, on * 9), y = 1.55, wob = g.t * 40, P = d => [x + c * d, y - d * .05, z + s * d], T = [...P(.8), ...P(L * .3), ...P(L * .65), ...P(L)];
    f.lines.add(T, u => (.20 + .10 * u + Math.sin(wob + u * 20) * .02) * k * q, WATER, .95); f.lines.add(T, u => (.07 + .03 * u) * k * q, [2.2, 2.6, 2.8], 1);
    p.draw(C.lash, x + c * L * .55, y - .2, z + s * L * .55, L * 1.0, 1.5 * k * q, -a, dim(WATER, .8), .75, 1, true, .12, .9); p.draw(C.spark, x + c * .9, y, z + s * .9, 1.3 * k, 1.3 * k, wob, WATER, .8);
    if (Math.random() < .7) { const b = a + rnd(-1, 1), v = rnd(4, 10); p.add({ cell: Math.random() < .5 ? C.bubble : C.streak, x: x + c * L, y: 1.1, z: z + s * L, vx: Math.cos(b) * v, vz: Math.sin(b) * v, vy: rnd(1, 5), grav: -10, s: rnd(.18, .42), align: .1, life: rnd(.2, .4), c: WATER }); } if (Math.random() < .3) f.light(x + c * L * .5, 1.4, z + s * L * .5, 5, [.5, 1.8, 3.6], .08);
  },
  drip(g, x, z) { g.fx.p.add({ cell: C.splash2, x: x + rnd(-.3, .3), y: 1.1, z, s: rnd(1, 1.6), life: .18, hold: .1, hot: .7, rot: rnd(TAU), c: WATER }); },
  /** 旗魚衝鋒：嘴尖一點白光，身後拉出兩道水痕 */
  charge(g, x, z, c, s, r, t) {
    const f = g.fx, p = f.p, k = Math.min(1, t * 8), a = Math.atan2(s, c); for (const o of [-1, 1]) f.lines.add([x - c * 6.5 * k - s * o * .9, .7, z - s * 6.5 * k + c * o * .9, x - c * 3 * k - s * o * .5, .9, z - s * 3 * k + c * o * .5, x + c * .4, 1.2, z + s * .4], u => .02 + u * .20, VIOLET, u => u * .75);
    p.draw(C.blast, x - c * .4, 1.0, z - s * .4, 6.2 * r, 2.3, -a, VIOLET, .75, 1, true, .12, .8); p.draw(C.glow, x + c * 2.2, 1.45, z + s * 2.2, 1.3, 1.3, 0, [1.3, 1.4, 2.2], .7); if (Math.random() < .55) p.add({ cell: C.bubble, x: x - c * rnd(1, 3), y: rnd(.6, 1.8), z: z - s * rnd(1, 3), vy: rnd(1, 4), s: rnd(.16, .45), life: rnd(.3, .6), c: [.9, 1.1, 1.7], a: .9 }); if (Math.random() < .25) f.light(x, 1.4, z, 5.5, [1.2, .9, 3.4], .10);
  },
  /** 海膽滾過去的尾巴 */
  roll(g, x, z, a) { const c = Math.cos(a), s = Math.sin(a); g.fx.lines.add([x - c * 3, .8, z - s * 3, x - c * 1.4, .9, z - s * 1.4, x, 1, z], u => .04 + u * .42, PURPLE, u => u * .55); },
  prick(g, x, z, evo) { const f = g.fx, p = f.p; p.add({ cell: C.spark, x, y: 1.1, z, s: evo ? 3.4 : 2.5, grow: .3, life: .14, hot: 1.5, rot: rnd(TAU), c: PURPLE }); p.add({ cell: C.ring2, x, y: .6, z, s: 1.9, grow: .8, life: .24, flat: 1, rot: rnd(TAU), c: PURPLE }); f.spray(x, z, .3, GOLD, 5, 9); f.light(x, 1.2, z, 4.5, [2.4, .8, 3.8], .14); },
  /** 爆刺：十二根金針往外射 */
  needles(g, x, z, R) { const p = g.fx.p, b = rnd(TAU); for (let i = 0; i < 12; i++) { const a = b + i / 12 * TAU, c = Math.cos(a), s = Math.sin(a), v = R * 5.2; p.add({ cell: C.harpoon, x: x + c * .6, y: 1.05, z: z + s * .6, vx: c * v, vz: s * v, drag: 2.6, s: 1.9, sy: .8, life: .24, hold: .4, hot: 1, flat: 1, rot: -a, c: i % 2 ? GOLD : PURPLE }); } p.add({ cell: C.strike, x, y: .4, z, s: R * 1.5, grow: .3, life: .22, hold: .1, hot: 1.1, flat: 1, rot: rnd(TAU), c: PURPLE }); },
  /** 海星旋轉：像圓鋸，外圈一道金邊 */
  saw(g, x, z, r, spin) { const f = g.fx, p = f.p; p.draw(C.vortex, x, .75, z, r * 3.1, r * 3.1, -spin * .8, ORANGE, .75, 1, true, .16, .7); p.draw(C.ring2, x, .85, z, r * 2.5, r * 2.5, spin, GOLD, .7, 1, true, .1, .8); if (Math.random() < .5) { const a = rnd(TAU), v = rnd(6, 11); p.add({ cell: C.streak, x: x + Math.cos(a) * r, y: 1, z: z + Math.sin(a) * r, vx: -Math.sin(a) * v, vz: Math.cos(a) * v, s: .2, align: .16, drag: 3, life: .25, c: ORANGE }); } },
  crack(g, x, z, r) { const f = g.fx; f.boom(x, 1, z, r * .85, ORANGE, { c2: [.8, .08, .05] }); f.spray(x, z, .5, GOLD, 14, 12); f.light(x, 1.4, z, 8, [4.4, 2.0, .5], .2); },
  /** 花園鰻的洞：竄出來之前先冒泡 */
  hole(g, x, z, R, life) { const f = g.fx, p = f.p; f.dec.add(1, x, z, R * 1.05, [1.1, .85, .35], life + .2); for (let i = 0; i < 6; i++) p.add({ cell: C.bubble, x: x + rnd(-1, 1) * R * .6, y: .1, z: z + rnd(-1, 1) * R * .5, vy: rnd(5, 10), s: rnd(.2, .5), life: .3, c: [1.2, 1.2, .9], a: .9 }); },
  burst(g, x, z, R, evo) { const f = g.fx, p = f.p; f.v.add('wall', { x, z, y: 0, r: R * 1.05, r0: R * .35, h: evo ? 2 : 1.5, in: evo ? 24 : 16, life: .36, c: IVORY, c2: [.40, .30, .10] }); p.add({ cell: C.geyser, x, y: 1.6, z, s: R * (evo ? 1.4 : 2.1), sx: .8, grow: .2, life: .32, hold: .2, hot: .8, c: IVORY, a: .8 }); p.add({ cell: C.ring2, x, y: .3, z, s: R * 1.5, grow: .6, life: .28, flat: 1, rot: rnd(TAU), c: IVORY }); f.spray(x, z, R * .4, [1.3, 1.1, .7], evo ? 16 : 8, 8); f.light(x, 1.4, z, R * 3, [3, 2.7, 1.5], .2); },
  /** 海葵腳下的光圈 */
  nest(g, x, z, S, t) { g.fx.p.draw(C.halo, x, .2, z, S * 1.7, S * 1.7, t * .9, PINK, .55, 1, true, .12, .5); },
  pearl(g, x, z, a) { const p = g.fx.p, c = Math.cos(a), s = Math.sin(a); g.fx.lines.add([x - c * 1.9, 1.3, z - s * 1.9, x, 1.3, z], u => .02 + u * .20, PINK, u => u * .8); p.draw(C.glow, x, 1.3, z, 1.5, 1.5, 0, PINK, .7); p.draw(C.bubble, x, 1.3, z, .62, .62, 0, [2.6, 2.3, 2.4], 1, .4); },
  pop(g, x, z) { const p = g.fx.p; p.add({ cell: C.spark, x, y: 1.2, z, s: 1.9, grow: .4, life: .13, hot: 1.3, rot: rnd(TAU), c: PINK }); p.add({ cell: C.ring2, x, y: .8, z, s: 1.4, grow: .9, life: .2, flat: 1, rot: rnd(TAU), c: PINK }); },
  /** 翻車魚的影子：砸下來之前越縮越準 */
  aim(g, x, z, R, k) { const p = g.fx.p; p.draw(C.ring2, x, .3, z, R * (3.4 - k * 1.3), R * (3.4 - k * 1.3), k * 2, GOLD, .25 + k * .6, 1, true, .1, .6); g.world.blob(x, z, R * (.8 + k * 1.2), .3 + k * .45); },
  slam(g, x, z, R) { const f = g.fx, p = f.p; f.boom(x, .9, z, R * .8, SKY, { c2: DEEP }); f.v.add('wall', { x, z, y: 0, r: R * 1.35, r0: R * .4, h: 2.6, in: 26, life: .5, c: SKY, c2: DEEP }); f.scar(x, z, R * .95, GOLD, 1.3); p.add({ cell: C.splash2, x, y: 1.6, z, s: R * 2.3, grow: .25, life: .38, hold: .2, hot: .6, c: SKY }); p.add({ cell: C.ring2, x, y: .4, z, s: R * 2, grow: .8, life: .36, hold: .1, hot: .8, flat: 1, rot: rnd(TAU), c: GOLD }); f.spray(x, z, R * .4, SKY, 20, 13); f.light(x, 1.6, z, R * 3.2, [1.8, 2.8, 5], .28); },
};

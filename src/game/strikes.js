// 每把武器打出去的樣子。只管畫面，傷害在 weapons.js
// 共同做法：起手一閃 → 畫好的大筆觸當本體 → 有厚度的水刃或水牆 → 噴濺 → 地上留痕跡
import { C } from '../engine/particles.js';
import { rnd, TAU } from '../util.js';
const dim = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const WHIP = [.22, 1.35, 2.6], VIO = [1.25, .42, 2.0], BLUE2 = [.03, .06, .75];

export const LOOK = {
  /** 一鞭：前緣燒白的水刃，後面拖著觸手，外緣甩出水珠 */
  whip(g, a, d, R) {
    const h = g.hero, f = g.fx, p = f.p, a0 = a - 1.45 * d, a1 = a + 1.4 * d, cx = h.x + Math.cos(a) * R * .52, cz = h.z + Math.sin(a) * R * .52;
    f.v.add('arc', { follow: h, y: 1.0, r: R * 1.12, r0: R * .98, in: .52, a0, a1, tilt: .9, life: .34, lin: 1, c: WHIP, c2: BLUE2 });
    f.v.add('arc', { follow: h, y: .7, r: R * .86, r0: R * .70, in: .60, a0: a0 - .2 * d, a1: a1 - .3 * d, tilt: .5, life: .42, lin: 1, c: VIO, a: .75 });
    p.add({ cell: C.cut, x: cx, y: .95, z: cz, s: R * 1.8, sy: d * 1.05, grow: .14, life: .27, hold: .22, hot: 1.1, flat: 1, rot: -a + .75 * d, spin: -6.2 * d, drag: 0, c: WHIP });
    f.whip(a0, a1, R, [.16, .62, 1.7], { m: 6, w: 1.15 }); f.light(cx, 1.2, cz, R * 1.7, [.7, 2.4, 5.2], .22);
    for (let i = 0; i < 12; i++) { const b = a0 + (a1 - a0) * rnd(.3, 1), v = rnd(5, 11), t = b + 1.2 * d; p.add({ cell: i % 3 ? C.streak : C.bubble, x: h.x + Math.cos(b) * R, y: rnd(.7, 1.5), z: h.z + Math.sin(b) * R, vx: Math.cos(t) * v, vz: Math.sin(t) * v, vy: rnd(1, 4), grav: -7, drag: 3, s: i % 3 ? .19 : rnd(.18, .4), align: i % 3 ? .2 : 0, life: rnd(.22, .45), c: i % 3 ? WHIP : [.9, 1.4, 1.6] }); }
  },
  /** 千縷：一整圈，外面再推出一道水牆 */
  whipRing(g, a, R) {
    const h = g.hero, f = g.fx, p = f.p; for (const [q, r, c, y, t] of [[0, 1.04, WHIP, 1.1, 1.2], [2.1, .98, WHIP, .8, .7], [4.2, .72, VIO, .9, .6]]) f.v.add('arc', { follow: h, y, r: R * r, r0: R * r * .8, in: .4, a0: a + q, a1: a + q + TAU * .72, tilt: t, life: .46, lin: 1, c, c2: c === WHIP ? BLUE2 : undefined });
    f.v.add('wall', { x: h.x, z: h.z, y: 0, r: R * 1.12, r0: R * .5, h: 1.7, in: 24, life: .44, c: WHIP, c2: BLUE2 }); p.add({ cell: C.ring2, x: h.x, y: .3, z: h.z, s: R * 1.5, grow: .55, life: .36, hold: .1, flat: 1, rot: a, c: WHIP });
    f.whip(a, a + TAU * 1.05, R, [.20, .7, 1.9], { life: .5, m: 9, w: 1.3 }); f.light(h.x, 1.5, h.z, R * 1.8, [.8, 2.6, 5.4], .3); f.spray(h.x, h.z, R * .95, WHIP, 16, 7);
  },
  /** 勾尾：尾巴甩出去勾住東西，把自己拉過去 */
  hook(g, x, z, a) { const h = g.hero, f = g.fx, L = [], n = 16, dx = x - h.x, dz = z - h.z; for (let i = 0; i <= n; i++) { const k = i / n, w = Math.sin(k * Math.PI) * Math.sin(k * 12) * .5; L.push(h.x + dx * k - Math.sin(a) * w, 1, h.z + dz * k + Math.cos(a) * w); } for (const [w, c] of [[.34, [1.5, .8, .15]], [.13, [2.6, 2.0, 1.1]]]) f.lines.add(L, k => w * (1 - k * .4), c, 1); f.p.add({ cell: C.spark, x, y: 1.2, z, s: 2.4, life: .16, hot: 1.6, rot: rnd(TAU), c: [2.4, 1.4, .4] }); f.p.add({ cell: C.blast, x: h.x, y: 1, z: h.z, s: 3.6, sy: 1.3, life: .24, hold: .2, flat: 1, rot: -a + Math.PI, c: [1.1, .5, 1.9] }); },
  /** 勾到之後甩尾：半圈金色水刃 */
  tail(g, a) { const h = g.hero, f = g.fx, c = [2.3, 1.3, .35], R = 3.3; f.v.add('arc', { follow: h, y: 1, r: R * 1.1, r0: R * .9, in: .5, a0: a - 2.4, a1: a + 2.4, tilt: .5, life: .3, lin: 1, c, c2: [.5, .1, .7] }); f.p.add({ cell: C.cut, x: h.x + Math.cos(a), y: .95, z: h.z + Math.sin(a), s: R * 2, life: .24, hold: .2, hot: 1.1, flat: 1, rot: -a, spin: -9, c }); f.p.add({ cell: C.ring2, x: h.x, y: .6, z: h.z, s: R * 1.3, grow: .7, life: .26, flat: 1, rot: rnd(TAU), c }); f.spray(h.x + Math.cos(a), h.z + Math.sin(a), 1, c, 10, 10); f.light(h.x, 1.2, h.z, 7, [4, 2.2, .7], .2); },
  /** 槍蝦開火：手邊一團白閃，往前噴一道 */
  snap(g, a) { const h = g.hero, p = g.fx.p, x = h.x + Math.cos(a) * 1.1, z = h.z + Math.sin(a) * 1.1, c = [.45, 1.6, 2.0]; p.add({ cell: C.spark, x, y: 1.15, z, s: 1.9, grow: .3, life: .12, hot: 1.8, rot: rnd(TAU), c }); p.add({ cell: C.blast, x: x + Math.cos(a) * .9, y: 1.1, z: z + Math.sin(a) * .9, s: 2.4, sy: .7, life: .16, hold: .1, flat: 1, rot: -a, c, a: .9 }); },
  bubblePop(g, x, z, R) { const f = g.fx, c = [.35, 1.35, 1.9]; f.boom(x, 1.0, z, R * .66, c, { c2: [.02, .12, .5], a: .85 }); f.p.add({ cell: C.ring2, x, y: .4, z, s: R * 1.1, grow: .9, life: .26, hold: .05, hot: 1.4, flat: 1, rot: rnd(TAU), c: [.6, 1.5, 1.9] }); f.p.add({ cell: C.spark, x, y: 1.1, z, s: R * 1.6, grow: .3, life: .11, hot: 1.6, rot: rnd(TAU), c }); },
  /** 泡中烈日的火球本體 */
  sunBorn(g, s) { const f = g.fx; s.ball = f.v.add('ball', { follow: s, y: 1.5, r: 2.0, r0: .5, h: 1, sun: 1, life: s.life, lin: 1, c: [2.6, 1.15, .28], c2: [1.1, .12, .04] }); },
  sunBurst(g, x, z, R) {
    const f = g.fx, p = f.p, c = [1.75, .74, .16], red = [1.6, .62, .10]; f.boom(x, 1.4, z, R * .92, c, { c2: [.9, .06, .05] });
    p.add({ cell: C.fire, x, y: 1.6, z, s: R * 2.1, grow: .3, life: .50, hold: .15, hot: .5, rot: rnd(TAU), spin: .6, c }); f.v.add('wall', { x, z, y: 0, r: R * 1.35, r0: R * .4, h: 2.8, in: 26, life: .5, c, c2: [.8, .05, .06] }); f.v.add('ball', { x, y: 1.2, z, r: R * 1.15, r0: R * .5, in: .1, life: .5, c: red });
    f.scar(x, z, R * .95, c, 1.9); f.spray(x, z, R * .4, c, 26, 13); p.add({ cell: C.ring2, x, y: .4, z, s: R * 2, grow: 1.1, life: .5, hold: .1, hot: .6, flat: 1, rot: rnd(TAU), c });
  },
  /** 螳螂蝦：一拳打出整片衝擊錐，前方炸開、地面裂掉 */
  punch(g, x, z, a, R, evo) {
    const h = g.hero, f = g.fx, p = f.p, c = evo ? [2.7, 1.15, .22] : [2.5, .80, .16], ux = Math.cos(a), uz = Math.sin(a), d2 = [.75, .04, .05];
    p.add({ cell: C.blast, x: h.x + ux * (R * 1.5 + .6), y: 1.05, z: h.z + uz * (R * 1.5 + .6), s: R * 3.3, sy: 1.05, grow: .16, life: .34, hold: .3, hot: 1.5, flat: 1, rot: -a, c });
    f.boom(x, 1.1, z, R * .72, c, { c2: d2, ball: 0 }); f.v.add('wall', { x, z, y: 0, r: R * 1.3, r0: R * .35, h: 1.9, in: 20, life: .38, c, c2: d2 }); f.scar(x + ux * .4, z + uz * .4, R * 1.05, c, evo ? 1.8 : 1.3);
    p.add({ cell: C.spark, x, y: 1.2, z, s: R * 2.0, grow: .2, life: .13, hold: .3, hot: 1.4, rot: rnd(TAU), c: [2.6, 1.6, .7] });
    for (let i = 0; i < 11; i++) { const b = a + rnd(-.75, .75), v = rnd(14, 28); p.add({ cell: C.streak, x: h.x + ux, y: rnd(.6, 1.5), z: h.z + uz, vx: Math.cos(b) * v, vz: Math.sin(b) * v, vy: rnd(-1, 4), s: .30, align: .18, drag: 5, life: rnd(.2, .34), c: [2.6, 1.3, .5] }); }
    for (let i = 0; i < 7; i++) { const b = a + rnd(-1, 1), v = rnd(5, 13); p.add({ cell: C.shards, x, y: .6, z, vx: Math.cos(b) * v, vz: Math.sin(b) * v, vy: rnd(4, 10), grav: -20, drag: 1, s: rnd(.4, 1), life: rnd(.4, .7), rot: rnd(TAU), spin: rnd(-9, 9), c: [.55, .36, .30], add: 0 }); }
  },
  /** 碎空雙拳的裂縫：沿著一直線一段一段噴上來 */
  rift(g, x, z, a, i, R) { const f = g.fx, c = [2.4, .8, .2]; f.scar(x, z, R, c, 1.2); f.p.add({ cell: C.geyser, x, y: 1.5, z, s: R * 2.8, sx: .62, grow: .2, life: .4, hold: .25, hot: 1.6, c }); f.p.add({ cell: C.boom, flip: 6, x, y: .7, z, s: R * 1.9, life: .32, hold: .5, c }); f.light(x, 1, z, R * 4, [6, 2.2, .6], .25); void a; void i; },
  /** 芋螺出手 */
  volley(g, a, n, evo) { const h = g.hero, p = g.fx.p, c = evo ? [2.4, 1.4, .3] : [2.0, 1.25, .5]; p.add({ cell: C.blast, x: h.x + Math.cos(a) * 1.7, y: 1.1, z: h.z + Math.sin(a) * 1.7, s: 3.4, sy: .55 + n * .09, life: .18, hold: .1, hot: 1.6, flat: 1, rot: -a, c }); p.add({ cell: C.spark, x: h.x + Math.cos(a), y: 1.2, z: h.z + Math.sin(a), s: 1.8, life: .12, hot: 1.6, rot: rnd(TAU), c }); g.gfx.jolt(.05, -Math.cos(a), -Math.sin(a), .05); },
  /** 飛行中的魚叉：實心叉頭＋鑽水的螺旋尾巴 */
  spear(g, s, a) {
    // 剛出手時尾巴還沒拉開，不能穿到主角背後
    const f = g.fx, ux = Math.cos(a), uz = Math.sin(a), k = Math.min(1, s.t * Math.hypot(s.vx, s.vz) / 5.2), w = 1 + Math.sin(s.t * 60) * .12, B = d => [s.x - ux * d * k, 1.1, s.z - uz * d * k], L = [...B(4.2), ...B(2.4), ...B(1.0), ...B(0)];
    f.lines.add(L, q => .02 + q * q * .30, s.c, q => q * .75); f.p.draw(C.harpoon, s.x - ux * 1.3 * k, 1.12, s.z - uz * 1.3 * k, 1.6 + 3.3 * k, 2.5 * w, -a, s.c, 1, .7, true, .02, 1.5); if (k > .5) f.p.draw(C.lash, s.x - ux * 3.0, 1.0, s.z - uz * 3.0, 5.2, 1.5, -a, dim(s.c, .8), (k - .5) * 1.6, 1, true, .10, .8); f.p.draw(C.glow, s.x, 1.1, s.z, 1.5, 1.5, 0, dim(s.c, .7), .7);
  },
  /** 櫛水母拖出來的彩虹尾巴 */
  combTrail(g, w, R, evo) { const h = g.hero, f = g.fx; for (const [i, q] of w.pts.entries()) { const L = [], span = evo ? 1.0 : .85, y = q[1]; for (let k = 0; k <= 12; k++) { const b = q[4] - span * (1 - k / 12); L.push(h.x + Math.cos(b) * R * q[3], y, h.z + Math.sin(b) * R * q[3]); } const u = i / w.pts.length * TAU + g.t * 2.4, c = [.9 + .8 * Math.cos(u), .9 + .8 * Math.cos(u + 2.1), 1.1 + .8 * Math.cos(u + 4.2)]; f.lines.add(L, k => .03 + k * (evo ? .46 : .34), c, k => k * k * .62 * q[3]); f.p.draw(C.glow, q[0], q[1], q[2], 2.6, 2.6, 0, c, .38 * q[3]); } if (evo) f.p.draw(C.halo, h.x, .25, h.z, R * 2.5, R * 2.5, g.t * .8, [1.1, .7, 1.7], .55, 1, true, .12, .6); },
  prism(g, R) { const h = g.hero, f = g.fx; f.v.add('wall', { x: h.x, z: h.z, y: 0, r: R * 1.02, r0: 1, h: 2.5, in: 28, life: .72, sun: 2, c: [1.4, 1, 2] }); f.p.add({ cell: C.halo, x: h.x, y: .4, z: h.z, s: R * .9, grow: 1.4, life: .55, hold: .1, flat: 1, spin: 2, c: [1.3, .9, 2.0] }); f.light(h.x, 2, h.z, R * 1.5, [3, 2.4, 5], .4); },
  /** 海兔：墨囊落地炸成一朵墨花 */
  splat(g, x, z, R, evo) {
    const f = g.fx, p = f.p, c = evo ? [.55, .35, 2.3] : [.95, .22, 1.9], c2 = [.10, .01, .30]; p.add({ cell: C.splash2, x, y: 1.0, z, s: R * 2.2, sy: .9, grow: .25, life: .42, hold: .3, hot: 1.1, c }); f.v.add('wall', { x, z, y: 0, r: R * 1.1, r0: R * .3, h: 1.5, in: 18, life: .42, c, c2 }); p.add({ cell: C.ring2, x, y: .3, z, s: R * 1.4, grow: .7, life: .32, hold: .1, flat: 1, rot: rnd(TAU), c });
    for (let j = 0; j < 12; j++) { const a = rnd(TAU), v = rnd(3, 8); p.add({ cell: C.ink2, x, y: .7, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rnd(2, 6), grav: -13, drag: 2, s: rnd(.8, 1.9), grow: .5, life: rnd(.4, .7), hold: .1, hot: 0, rot: rnd(TAU), spin: rnd(-3, 3), c: [.24, .05, .46], a: .9, add: 0 }); } f.light(x, 1, z, R * 3.4, dim(c, 3), .35); f.spray(x, z, R * .3, c, 10, 7);
  },
  /** 墨星漩：兩層漩渦一高一低一起轉 */
  vortex(g, z) { const p = g.fx.p, k = Math.min(1, z.t * 4, (z.life - z.t) * 3), S = z.r * 2.25 * (.6 + .4 * k); p.draw(C.vortex, z.x, .45, z.z, S, S, z.t * 5.2, [.42, .30, 2.1], .72 * k, .9, true, .22, .6); p.draw(C.vortex, z.x, 1.05, z.z, S * .62, S * .62, z.t * 8.5 + 1, [1.0, .55, 2.4], .6 * k, 1, true, .34, 1.2); if (Math.random() < .5) { const a = rnd(TAU), r = z.r * rnd(.7, 1.15); p.add({ cell: C.streak, x: z.x + Math.cos(a) * r, y: rnd(.4, 1.4), z: z.z + Math.sin(a) * r, vx: (-Math.cos(a) - Math.sin(a) * .9) * r * 2.4, vz: (-Math.sin(a) + Math.cos(a) * .9) * r * 2.4, s: .18, align: .18, life: .32, c: [.8, .6, 2.4] }); } },
  /** 電鱝：一道粗雷劈下來，地面放射出電弧，留下焦痕 */
  thunder(g, x, y, z, A, c, evo) {
    const f = g.fx, p = f.p, B = [x + rnd(-1.5, 1.5), 13, z - 3]; f.v.add('beam', { x, y: 0, z, r: evo ? 1.5 : 1.1, r0: evo ? 1.7 : 1.3, h: 13, dx: B[0] - x, dz: -3, life: .24, c }); f.bolt(B, [x, .4, z], c, evo ? .72 : .58, .26, 1.2, .2); f.bolt([B[0] + rnd(-1, 1), 13, B[2]], [x, .4, z], c, .26, .20, 1.7, .4);
    p.add({ cell: C.strike, x, y: .28, z, s: 4.3 * A, grow: .18, life: .30, hold: .15, hot: 1.8, flat: 1, rot: rnd(TAU), c }); p.add({ cell: C.boom, flip: 6, x, y: 1.0, z, s: 2.6 * A, life: .30, hold: .5, hot: 1.8, c }); p.add({ cell: C.glow, x, y: .8, z, s: 5.5 * A, life: .14, c, a: .8 }); p.add({ cell: C.ring2, x, y: .3, z, s: 2.4 * A, grow: .9, life: .28, hold: .1, flat: 1, rot: rnd(TAU), c });
    if (f.budget < 80) { f.scar(x, z, 1.1 * A, c, .9); f.spray(x, z, .3, c, 8, 9); } f.budget += 12; f.dark(.42); f.light(x, 2, z, 9.5, dim(c, 3.6), .26);
  },
  /** 幽靈蛸：每跳一下，斗篷的尖刺往外張開一圈 */
  pulse(g, R, evo) { const h = g.hero, f = g.fx, c = evo ? [.42, 1.0, 2.3] : [.16, .72, 1.7], c2 = [.10, .02, .42]; f.v.add('wall', { follow: h, x: h.x, z: h.z, y: 0, r: R * 1.0, r0: R * .55, h: evo ? 1.7 : 1.15, in: evo ? 26 : 18, life: .40, c, c2, a: evo ? .85 : .7 }); f.p.add({ cell: C.halo, follow: h, x: 0, y: .25, z: 0, s: R * 1.35, grow: .5, life: .42, hold: .05, hot: .6, flat: 1, rot: rnd(TAU), spin: 1.4, c, a: .7 }); },
  /** 被吸走的血：從敵人身上拉一條到她身上 */
  drain(g, e) { const h = g.hero; g.fx.p.add({ cell: C.harpoon, x: e.x, y: 1.1, z: e.z, vx: (h.x - e.x) * 3.4, vz: (h.z - e.z) * 3.4, s: .9, sy: .5, align: .05, life: .28, c: [1.7, .25, .75] }); },
  /** 珍貴的一刻：開寶箱進化 */
  evolve(g, c) { const h = g.hero, f = g.fx; f.boom(h.x, 1.2, h.z, 4.2, c); for (let i = 0; i < 3; i++) f.v.add('wall', { x: h.x, z: h.z, y: 0, r: 6 + i * 3.5, r0: 1, h: 3.4 - i * .6, in: 30, life: .6 + i * .12, c }); f.p.add({ cell: C.geyser, x: h.x, y: 4.5, z: h.z, s: 11, sx: .6, life: .7, hold: .4, hot: 1.6, c }); f.scar(h.x, h.z, 4.5, c, 2.2); f.spray(h.x, h.z, 1, c, 30, 16); },
};

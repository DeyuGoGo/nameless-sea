// 敵人怎麼動。每種 ai 只負責算「想往哪走」與特殊動作，實際位移在 game.js
import { rnd, TAU, clamp, dampAng, pick } from '../util.js';
import { C } from '../engine/particles.js';
const go = (e, dx, dz, sp, k, dt) => { const l = Math.hypot(dx, dz) || 1, f = 1 - Math.exp(-k * dt); e.vx += (dx / l * sp - e.vx) * f; e.vz += (dz / l * sp - e.vz) * f; };
const WARN = [1.7, .16, .12];
export const AI = {
  chase(e, g, dt, dx, dz) { const w = Math.sin(g.t * 1.7 + e.ph) * .35; go(e, dx - dz * w, dz + dx * w, e.sp, 5, dt); },
  scuttle(e, g, dt, dx, dz, d) { e.side ??= pick([-1, 1]); e.k = (e.k ?? rnd(2)) - dt; if (e.k < 0) { e.k = rnd(1.0, 2.2); e.side = pick([-1, 1]); } const s = d > 3 ? e.side * .9 : 0; go(e, dx - dz * s, dz + dx * s, e.sp * (e.k > .5 ? 1.25 : .35), 7, dt); e.face = Math.atan2(dz, dx); },
  drift(e, g, dt, dx, dz) { const p = Math.max(0, Math.sin(g.t * 3.4 + e.ph)); go(e, dx, dz, e.sp * (.35 + p * 1.5), 4, dt); },
  jet(e, g, dt, dx, dz) { e.k = (e.k ?? rnd(1.6)) - dt; if (e.k < 0) { e.k = rnd(1.1, 1.8); const l = Math.hypot(dx, dz) || 1; e.vx = dx / l * e.sp * 2.7; e.vz = dz / l * e.sp * 2.7; e.sq = .28; if (Math.random() < .3) g.fx.p.add({ cell: C.ink, x: e.x, y: e.y, z: e.z, s: .8, grow: .8, life: .5, rot: rnd(TAU), c: [.10, .04, .14], a: .5, add: 0 }); } const f = Math.exp(-2.1 * dt); e.vx *= f; e.vz *= f; },
  puff(e, g, dt, dx, dz, d) {
    if (e.fuse > 0) { e.fuse -= dt; e.vx *= .9; e.vz *= .9; e.grow = 1 + (.8 - e.fuse) * .55 + Math.sin(e.fuse * 60) * .04; e.glow = 1; if (e.fuse <= 0) { g.fx.boom(e.x, e.y, e.z, 2.5, [1.7, .8, .3]); g.sfx.play('boom', .7); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.eshot(e.x, e.z, a, 6.5, .6 * e.dmg, { cell: C.spear, c: [1.7, .9, .35], s: .9, life: .9, r: .3 }); } if (Math.hypot(g.hero.x - e.x, g.hero.z - e.z) < 2.5) g.hurt(e.dmg); g.near(e.x, e.z, 2.6, o => { if (o !== e) g.hit(o, 40, o.x - e.x, o.z - e.z, 6); }); if (e.elite) { e.grow = 1; e.rest = 3.2; } else g.kill(e, true); } return; }
    e.rest = (e.rest || 0) - dt; if (d < (e.elite ? 3.4 : 2.3) && e.rest <= 0) { e.fuse = .8; g.fx.dec.add(2, e.x, e.z, 2.5, WARN, .8); } go(e, dx, dz, e.sp, 4, dt);
  },
  shoot(e, g, dt, dx, dz, d) { e.k = (e.k ?? rnd(1.5, 3)) - dt; const w = d < 6 ? -.8 : d > 9 ? 1 : 0; go(e, dx * w - dz * .5, dz * w + dx * .5, e.sp, 3, dt); e.face = Math.atan2(dz, dx); if (e.k < .35 && e.k > 0) e.glow = 1; if (e.k < 0 && d < 14) { e.k = rnd(2.4, 3.6) * (g.bossOn && !e.elite ? 1.7 : 1); e.sq = -.25; g.eshot(e.x, e.z, Math.atan2(dz, dx), 6, e.dmg * .65, { cell: C.bubble, c: [1.6, .55, .5], s: .85, life: 3, r: .34 }); } else if (e.k < 0) e.k = 1; },
  charge(e, g, dt, dx, dz, d) {
    if (e.st === 1) { e.k -= dt; e.vx *= .86; e.vz *= .86; e.sq = .12; e.glow = 1; if (e.k < 0) { e.st = 2; e.k = .75; e.vx = Math.cos(e.a) * 15; e.vz = Math.sin(e.a) * 15; e.sq = .3; } return; }
    if (e.st === 2) { e.k -= dt; if (Math.random() < dt * 24) g.fx.p.add({ cell: C.bubble, x: e.x, y: e.y, z: e.z, vy: 1, s: .35, life: .6, c: [.8, 1, 1.1], a: .7 }); if (e.k < 0) { e.st = 0; e.k = rnd(2.2, 3.6); } return; }
    e.k = (e.k ?? rnd(1, 2)) - dt; go(e, dx, dz, e.sp, 4, dt); if (e.k < 0 && d < 9 && d > 2.5 && (g.chargers || 0) < 5) { g.chargers++; e.st = 1; e.k = .62; e.a = Math.atan2(dz, dx); g.fx.dec.add(3, e.x, e.z, 5.8, WARN, .62, { w: e.r * 1.1, rot: e.a, off: 5.8, grow: 0 }); } },
  leap(e, g, dt, dx, dz) { const w = Math.sin(g.t * 1.1 + e.ph) * .9; go(e, dx - dz * w, dz + dx * w, e.sp, 2.6, dt); e.hop = Math.max(0, Math.sin(g.t * 3.2 + e.ph)); },
  glide(e, g, dt, dx, dz) { e.a ??= Math.atan2(dz, dx); e.vx = Math.cos(e.a) * e.sp; e.vz = Math.sin(e.a) * e.sp; e.age = (e.age || 0) + dt; if (e.age > 9 || Math.hypot(e.x - g.hero.x, e.z - g.hero.z) > 30) e.gone = true; },
  /** 大白鯊：繞圈 → 連續三次衝撞 */
  shark(e, g, dt, dx, dz, d) {
    e.k = (e.k ?? 2.4) - dt; const hot = e.hp < e.mhp * .5;
    if (e.st === 1) { e.vx *= .9; e.vz *= .9; e.glow = 1; if (e.k < 0) { e.st = 2; e.k = .62; const v = hot ? 27 : 23; e.vx = Math.cos(e.a) * v; e.vz = Math.sin(e.a) * v; e.sq = .16; g.sfx.play('dash', .8); g.gfx.shake(.35); } return; }
    if (e.st === 2) { if (Math.random() < dt * 60) g.fx.p.add({ cell: C.bubble, x: e.x + rnd(-1, 1), y: e.y, z: e.z + rnd(-1, 1), vy: 2, s: .5, life: .7, c: [.8, 1, 1.1], a: .8 }); if (e.k < 0) { e.left--; if (e.left > 0) aim(e, g, dx, dz, hot ? .42 : .55); else { e.st = 0; e.k = hot ? 2.2 : 3; if (hot || g.boss2) g.ring('tang', 14, 9); g.boss2 = 1; } } return; }
    const a = Math.atan2(-dz, -dx) + .55, R = 8; go(e, g.hero.x + Math.cos(a) * R - e.x, g.hero.z + Math.sin(a) * R - e.z, e.sp * 2.3, 2.4, dt); if (e.k < 0) { e.left = hot ? 4 : 3; aim(e, g, dx, dz, .8); }
  },
  /** 虎鯨：躍起砸落 → 尾鰭掃出圓環彈幕 */
  orca(e, g, dt, dx, dz, d) {
    e.k = (e.k ?? 2) - dt; const hot = e.hp < e.mhp * .5;
    if (e.st === 1) { const T = 1.05, k = 1 - e.k / T; e.x += (e.tx - e.x) * Math.min(1, dt * 5); e.z += (e.tz - e.z) * Math.min(1, dt * 5); e.vx = e.vz = 0; e.air = Math.sin(Math.min(1, k) * Math.PI) * 6.5; e.tip = Math.cos(k * Math.PI) * 1.0; if (e.k < 0) { e.air = 0; e.tip = 0; e.st = 0; e.k = hot ? 1.5 : 2.3; g.fx.boom(e.x, 1, e.z, 4.4, [.6, 1.1, 1.8]); g.gfx.shake(.8); g.stop(.06); g.sfx.play('slam'); if (Math.hypot(g.hero.x - e.x, g.hero.z - e.z) < 4.6) g.hurt(e.dmg * 1.2); const n = hot ? 20 : 14; for (let i = 0; i < n; i++) g.eshot(e.x, e.z, i / n * TAU + e.ph, 6.2, e.dmg * .4, { cell: C.bubble, c: [.5, 1.1, 1.9], s: 1, life: 3, r: .38 }); e.left = (e.left || 0) + 1; if (hot && e.left % 2) e.k = .5; } return; }
    go(e, dx - dz * .5, dz + dx * .5, e.sp, 2, dt); if (e.k < 0) { e.st = 1; e.k = 1.05; e.tx = g.hero.x + g.hero.vx * .35; e.tz = g.hero.z + g.hero.vz * .35; g.fx.dec.add(2, e.tx, e.tz, 4.6, WARN, 1.05); g.sfx.play('whale', .7); }
  },
  /** 鮟鱇女王：吸氣拉扯 → 撲咬；半血後關燈，只剩她那盞舞台燈 */
  queen(e, g, dt, dx, dz, d) {
    e.k = (e.k ?? 2) - dt; const hot = e.hp < e.mhp * .55; if (hot && !e.dark) { e.dark = 1; g.darken(1); g.banner('燈關了', '看她頭上的燈，就知道她在哪'); g.sfx.play('roar'); }
    if (e.st === 1) { e.vx *= .9; e.vz *= .9; e.glow = 1; const p = 5.2 * dt * clamp(1.4 - d / 16); g.hero.x -= dx / d * p; g.hero.z -= dz / d * p; for (let i = 0; i < 2; i++) { const a = rnd(TAU), r = rnd(5, 11); g.fx.p.add({ cell: C.streak, x: e.x + Math.cos(a) * r, y: rnd(.5, 2.5), z: e.z + Math.sin(a) * r, vx: -Math.cos(a) * r * 1.9, vz: -Math.sin(a) * r * 1.9, s: .2, align: .16, life: .5, c: [1.4, .8, .4], a: .8 }); } if (e.k < 0) aim(e, g, dx, dz, .5); return; }
    if (e.st === 2) { if (e.k < 0) { e.st = 0; e.k = hot ? 1.2 : 2; const n = hot ? 26 : 16; for (let i = 0; i < n; i++) g.eshot(e.x, e.z, i / n * TAU, 5 + (i % 2) * 1.8, e.dmg * .34, { cell: C.twinkle, c: [1.9, 1.2, .4], s: 1.1, life: 3.4, r: .36 }); } return; }
    if (e.st === 3) { e.vx *= .9; e.vz *= .9; e.glow = 1; if (e.k < 0) { e.st = 2; e.k = .55; e.vx = Math.cos(e.a) * 21; e.vz = Math.sin(e.a) * 21; e.sq = .2; g.sfx.play('dash', .9); g.gfx.shake(.4); } return; }
    go(e, dx, dz, e.sp * (d > 9 ? 2.4 : 1), 2, dt); if (e.k < 0) { e.left = (e.left || 0) + 1; if (e.left % 3 === 0) { g.ring('lantern', 26, 10); e.k = 1.6; } else { e.st = 1; e.k = 1.5; g.sfx.play('inhale'); } }
  },
};
function aim(e, g, dx, dz, t) { e.st = e.ai === 'queen' ? 3 : 1; e.k = t; e.a = Math.atan2(dz + g.hero.vz * .25, dx + g.hero.vx * .25); g.fx.dec.add(3, e.x, e.z, 7.5, WARN, t, { w: e.r * .95, rot: e.a, off: 7.5, grow: 0 }); e.face = e.a; }
/** 轉身：側面永遠朝鏡頭，往下游只轉一點、往上更少，改用抬頭低頭表示方向；左右換邊時快速翻過去 */
export const turn = (e, dt) => {
  const a = e.face !== undefined && (e.st || e.ai === 'shoot' || e.ai === 'scuttle') ? e.face : Math.atan2(e.vz, e.vx);
  if (e.flat) { e.yaw = dampAng(e.yaw, a, 8, dt); return; }
  const c = Math.cos(a), s = Math.sin(a), t = s * (e.boss ? s > 0 ? .50 : .20 : s > 0 ? .78 : .42);
  if (Math.abs(c) >= .30) e.sx = Math.sign(c);
  e.yaw = dampAng(e.yaw, (e.sx || 1) > 0 ? t : Math.PI - t, 11, dt); e.nose = (e.nose || 0) + (-s * (s > 0 ? .20 : .42) - (e.nose || 0)) * (1 - Math.exp(-7 * dt));
};

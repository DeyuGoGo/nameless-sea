// 敵人怎麼動。每種 ai 只負責算「想往哪走」與特殊動作，實際位移在 game.js
import { rnd, TAU, clamp, damp, dampAng, angDiff, pick } from '../util.js';
import { C } from '../engine/particles.js';
import { HERO } from './data.js';
const go = (e, dx, dz, sp, k, dt) => { const l = Math.hypot(dx, dz) || 1, f = 1 - Math.exp(-k * dt); e.vx += (dx / l * sp - e.vx) * f; e.vz += (dz / l * sp - e.vz) * f; };
const WARN = [1.7, .16, .12];
export const AI = {
  chase(e, g, dt, dx, dz) { const w = Math.sin(g.t * 1.7 + e.ph) * .2; go(e, dx - dz * w, dz + dx * w, e.sp, 5, dt); },
  /** 追獵：游得比她快但轉彎慢，直線跑會被追上，要轉彎甩開。追一陣子就變回普通敵人 */
  hunt(e, g, dt, dx, dz, d) { const a = Math.atan2(dz, dx); e.a ??= a; const r = (d < 3.5 ? .8 : 2.5) * dt; e.a += clamp(angDiff(e.a, a), -r, r); { const f = 1 - Math.exp(-9 * dt); e.vx += (Math.cos(e.a) * e.sp - e.vx) * f; e.vz += (Math.sin(e.a) * e.sp * HERO.deep - e.vz) * f; } if (Math.random() < dt * 9) g.fx.p.add({ cell: C.bubble, x: e.x, y: e.y, z: e.z, vy: .8, s: .28, life: .5, c: [1.5, .5, .4], a: .7 }); if ((e.hunt -= dt) <= 0) { e.ai = e.d.ai; e.sp = e.d.spd * 1.4; } },
  scuttle(e, g, dt, dx, dz, d) { e.side ??= pick([-1, 1]); e.k = (e.k ?? rnd(2)) - dt; if (e.k < 0) { e.k = rnd(1.0, 2.2); e.side = pick([-1, 1]); } const s = d > 3 ? e.side * .9 : 0; go(e, dx - dz * s, dz + dx * s, e.sp * (e.k > .5 ? 1.25 : .35), 7, dt); e.face = Math.atan2(dz, dx); },
  drift(e, g, dt, dx, dz) { const p = Math.max(0, Math.sin(g.t * 3.4 + e.ph)); go(e, dx, dz, e.sp * (.35 + p * 1.5), 4, dt); },
  jet(e, g, dt, dx, dz) { e.k = (e.k ?? rnd(1.6)) - dt; if (e.k < 0) { e.k = rnd(1.1, 1.8); const l = Math.hypot(dx, dz) || 1; e.vx = dx / l * e.sp * 2.7; e.vz = dz / l * e.sp * 2.7; e.sq = .28; if (Math.random() < .3) g.fx.p.add({ cell: C.ink, x: e.x, y: e.y, z: e.z, s: .8, grow: .8, life: .5, rot: rnd(TAU), c: [.10, .04, .14], a: .5, add: 0 }); } const f = Math.exp(-2.1 * dt); e.vx *= f; e.vz *= f; },
  puff(e, g, dt, dx, dz, d) {
    if (e.fuse > 0) { e.fuse -= dt; e.vx *= .9; e.vz *= .9; e.grow = 1 + (.8 - e.fuse) * .55 + Math.sin(e.fuse * 60) * .04; e.glow = 1; if (e.fuse <= 0) { g.fx.boom(e.x, e.y, e.z, 2.5, [1.7, .8, .3]); g.sfx.play('boom', .7); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.eshot(e.x, e.z, a, 6.5, .6 * e.dmg, { cell: C.spear, c: [1.7, .9, .35], s: .9, life: .9, r: .3 }); } if (Math.hypot(g.hero.x - e.x, g.hero.z - e.z) < 2.5) g.hurt(e.dmg); g.near(e.x, e.z, 2.6, o => { if (o !== e) g.hit(o, 40, o.x - e.x, o.z - e.z, 6); }); if (e.elite) { e.grow = 1; e.rest = 3.2; } else g.kill(e, true); } return; }
    e.rest = (e.rest || 0) - dt; if (d < (e.elite ? 3.4 : 2.3) && e.rest <= 0) { e.fuse = .8; g.fx.dec.add(2, e.x, e.z, 2.5, WARN, .8); } go(e, dx, dz, e.sp, 4, dt);
  },
  shoot(e, g, dt, dx, dz, d) { e.k = (e.k ?? rnd(1.5, 3)) - dt; const w = d < 6 ? -.8 : d > 9 ? 1 : 0; go(e, dx * w - dz * .5, dz * w + dx * .5, e.sp, 3, dt); e.face = Math.atan2(dz, dx); if (e.k < .35 && e.k > 0) e.glow = 1; if (e.k < 0 && d < 14) { e.k = rnd(2.4, 3.6) * (g.bossOn && !e.elite ? 2.6 : 1); e.sq = -.25; g.eshot(e.x, e.z, Math.atan2(dz, dx), 6, e.dmg * .65, { cell: C.bubble, c: [1.6, .55, .5], s: .85, life: 3, r: .34 }); } else if (e.k < 0) e.k = 1; },
  charge(e, g, dt, dx, dz, d) {
    if (e.st === 1) { e.k -= dt; e.vx *= .86; e.vz *= .86; e.sq = .12; e.glow = 1; if (e.k < 0) { e.st = 2; e.k = .75; e.vx = Math.cos(e.a) * 15; e.vz = Math.sin(e.a) * 15; e.sq = .3; } return; }
    if (e.st === 2) { e.k -= dt; if (Math.random() < dt * 24) g.fx.p.add({ cell: C.bubble, x: e.x, y: e.y, z: e.z, vy: 1, s: .35, life: .6, c: [.8, 1, 1.1], a: .7 }); if (e.k < 0) { e.st = 0; e.k = rnd(2.2, 3.6); } return; }
    e.k = (e.k ?? rnd(1, 2)) - dt; go(e, dx, dz, e.sp, 4, dt); if (e.k < 0 && d < 9 && d > 2.5 && (g.chargers || 0) < 5) { g.chargers++; e.st = 1; e.k = .62; e.a = Math.atan2(dz, dx); g.fx.dec.add(3, e.x, e.z, 5.8, WARN, .62, { w: e.r * 1.1, rot: e.a, off: 5.8, grow: 0 }); } },
  leap(e, g, dt, dx, dz) { const w = Math.sin(g.t * 1.1 + e.ph) * .9; go(e, dx - dz * w, dz + dx * w, e.sp, 2.6, dt); e.hop = Math.max(0, Math.sin(g.t * 3.2 + e.ph)); },
  glide(e, g, dt, dx, dz) { e.a ??= Math.atan2(dz, dx); e.vx = Math.cos(e.a) * e.sp; e.vz = Math.sin(e.a) * e.sp; e.age = (e.age || 0) + dt; if (e.age > 9 || Math.hypot(e.x - g.hero.x, e.z - g.hero.z) > 30) e.gone = true; },
};
/** 轉身：側面永遠朝鏡頭，往下游只轉一點、往上更少，改用抬頭低頭表示方向；左右換邊時快速翻過去 */
export const turn = (e, dt) => {
  if (e.d.part) return; if (e.d.face && e.boss) { e.nose = damp(e.nose || 0, clamp(-e.vx * .02, -.22, .22), 4, dt); return; } // 正面朝鏡頭的只會歪一點
  const a = e.face !== undefined && (e.boss || e.st || e.ai === 'shoot' || e.ai === 'scuttle') ? e.face : Math.atan2(e.vz, e.vx);
  if (e.flat) { e.yaw = dampAng(e.yaw, a, 8, dt); return; }
  const c = Math.cos(a), s = Math.sin(a), t = s * (e.boss ? s > 0 ? .50 : .20 : s > 0 ? .78 : .42);
  if (Math.abs(c) >= .30) e.sx = Math.sign(c);
  e.yaw = dampAng(e.yaw, (e.sx || 1) > 0 ? t : Math.PI - t, 11, dt); e.nose = (e.nose || 0) + (-s * (s > 0 ? .20 : .42) - (e.nose || 0)) * (1 - Math.exp(-7 * dt));
};

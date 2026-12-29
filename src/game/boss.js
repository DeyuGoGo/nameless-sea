// 頭目的招式。每隻是一段劇本：yield [秒數, 每格做的事]，演完一段才往下走
// 每招都一樣的節奏：預告（紅圈、紅線）→ 出招 → 放完大招會累，這時打牠比較痛
import { rnd, TAU, clamp, lerp, damp, easeOut, smooth, angDiff } from '../util.js';
import { C } from '../engine/particles.js';
import { PITCH } from '../engine/gfx.js';
const WARN = [1.9, .10, .10], BAD = [2.4, .30, .16], INK = [.05, .01, .035];
const go = (e, dx, dz, sp, k, dt) => { const l = Math.hypot(dx, dz) || 1, f = 1 - Math.exp(-k * dt); e.vx += (dx / l * sp - e.vx) * f; e.vz += (dz / l * sp - e.vz) * f; };
const still = e => { e.vx *= .88; e.vz *= .88; };
/** 主角再過 t 秒會在哪 */
/** 從側面冒出來時離主角多遠：直拿的畫面窄，要靠近一點才看得到嘴 */
const aside = g => clamp(g.gfx.dist * g.gfx.zoom * .306 * g.gfx.cam.aspect * .62 + 4, 10, 16);
/** 巨大的頭目待在畫面上方，主角跑太遠才跟過去 */
const perch = (e, g, dt) => { const h = g.hero, k = 1 - Math.exp(-2.6 * dt), s = e.sd || 0, X = h.x + s * aside(g), Z = h.z - (s ? 4.5 : 11.7), q = s ? 2.5 : 4.5; e.vx = e.vz = 0; e.x += (clamp(e.x, X - q, X + q) - e.x) * k; e.z += (clamp(e.z, Z - 1.3, Z + 1.3) - e.z) * k; e.tip = damp(e.tip || 0, 0, 5, dt); };
const ahead = (g, t) => [g.hero.x + clamp(g.hero.vx, -8, 8) * t, g.hero.z + clamp(g.hero.vz, -8, 8) * t];

// ── 會傷人的東西。at(x,z,t)：t 秒後站在那裡會不會被打到，給試玩機器人躲
/** 紅圈：T 秒後 f() 並打中圈內 */
export function circle(g, x, z, r, T, dmg, f) {
  g.fx.dec.add(2, x, z, r, WARN, T); let t = T;
  g.haz.push({ warn: r > 1.6, at: (X, Z, q) => t - q < .25 && Math.hypot(X - x, Z - z) < r + .7, up(dt) { if ((t -= dt) > 0) return; f?.(); if (dmg && Math.hypot(g.hero.x - x, g.hero.z - z) < r + .1) g.hurt(dmg); return false; } });
}
/** 紅線：從 (x,z) 往 a 方向，長 L、半寬 w。stay＝時間到了再留多久（東西還在路上），own＝牠死了就收掉 */
function lane(g, x, z, a, L, w, T, dmg, stay = 0, own) {
  const d = g.fx.dec.add(3, x, z, L / 2, WARN, T + stay, { w, rot: a, off: L / 2, grow: 0, kt: T }); let t = T;
  g.haz.push({ warn: 1, at: (X, Z, q) => t - q < .3 && inLane(X, Z, x, z, a, L, w + .7), up(dt) { if (own?.dead) { d.kill = true; return false; } if ((t -= dt) > 0) return; if (dmg && inLane(g.hero.x, g.hero.z, x, z, a, L, w + .15)) { g.hurt(dmg); dmg = 0; } return t > -stay ? undefined : false; } });
}
const inLane = (X, Z, x, z, a, L, w) => { const c = Math.cos(a), s = Math.sin(a), u = (X - x) * c + (Z - z) * s, v = Math.abs((Z - z) * c - (X - x) * s); return u > -.4 && u < L + .3 && v < w; };
/** 地上一灘墨：走進去變慢、慢慢扣血 */
function pool(g, x, z, r, life, dmg) {
  const d = g.fx.dec.add(7, x, z, r, WARN, life, { fade: .6 }); let t = 0, k = 0;
  g.haz.push({ at: (X, Z) => .35 * (Math.hypot(X - x, Z - z) < r + .3), up(dt) { t += dt; k -= dt; if (t > life || d.kill) return false; if (t > .15 && Math.hypot(g.hero.x - x, g.hero.z - z) < r) { g.mire = .2; if (k <= 0) { k = .7; g.hurt(dmg); } } } });
}
/** 往外擴的圓環，有一個缺口可以鑽 */
function hoop(g, x, z, a, gap, v, R1, dmg) {
  const d = g.fx.dec.add(6, x, z, R1, WARN, R1 / v + .25, { grow: 0, seed: a, asp: gap, man: 1 }); let r = 6, hit = 0;
  const on = (X, Z, q) => { const D = Math.hypot(X - x, Z - z), n = r + v * q; return Math.abs(D - n) < .55 && Math.abs(angDiff(a, Math.atan2(Z - z, X - x))) > gap; };
  g.haz.push({ warn: 1, at: (X, Z, q) => on(X, Z, q) || on(X, Z, q + .08), up(dt) { r += v * dt; d.u.uK.value = r / R1; if (!hit && on(g.hero.x, g.hero.z, 0)) { hit = 1; g.hurt(dmg); } if (r > R1) { d.kill = true; return false; } } });
}
/** 燈光：從 e 身上照出去的一條線，左右慢慢擺 */
function beam(g, e, a0, amp, T0, T, dmg) {
  const L = 36, w = 1.05, at = q => a0 + amp * Math.sin(1.25 * (q < T0 ? q * q / (2 * T0) : q - T0 / 2)), /* 預告時就慢慢動起來，看得出要往哪邊掃 */ d = g.fx.dec.add(5, e.x, e.z, L / 2, WARN, T0 + T, { w: w * 1.5, rot: a0, off: L / 2, grow: 0, man: 1, fade: .25 }); let t = 0;
  g.haz.push({ warn: 1, at: (X, Z, q) => t + q > T0 - .2 && inLane(X, Z, e.x, e.z, at(t + q), L, w + .6), up(dt) {
    t += dt; if (t > T0 + T || g.boss !== e) { d.kill = true; return false; } const live = t > T0, a = at(t); d.x = e.x; d.z = e.z; d.rot = a; d.u.uK.value = live ? 1 : .35 * t / T0;
    if (live) { const q = rnd(7, L); g.fx.p.add({ cell: C.streak, x: e.x + Math.cos(a) * q, y: .4, z: e.z + Math.sin(a) * q, vy: rnd(2, 6), s: .24, align: .2, life: .35, c: [2.6, .8, .3] }); if (inLane(g.hero.x, g.hero.z, e.x, e.z, a, L, w)) g.hurt(dmg); }
  } });
}
/** 女王頭上那盞燈的位置 */
export const lamp = e => [e.x, e.y + e.sc * .43 - (e.sink || 0) * e.d.deep, e.z - e.sc * .14];

// ── 共用的小段落
const cast = (g, name, good) => g.ui.cast(name, good);
/** 累了：停下來喘，頭上冒星星，受傷 1.6 倍 */
function* tired(e, g, T) {
  cast(g, '牠累了，快打', 1); e.guard = 1.6; e.open = 1; g.sfx.play('ready', .7);
  const G = e.d.giant; yield [T, (dt, k) => { if (G) { perch(e, g, dt); e.sink = Math.sin(Math.min(1, k * 5) * Math.PI / 2) * .13 * Math.min(1, (1 - k) * 6); } else still(e); e.tip = Math.sin(k * 26) * (G ? .025 : .05); const y = e.y + (G ? e.sc * .16 : e.sc * .24), R = G ? 6 : 3.6; for (let i = 0; i < 5; i++) { const a = g.t * 3 + i / 5 * TAU; g.fx.p.draw(C.star, e.x + Math.cos(a) * R, y + Math.sin(a) * .7, e.z + (G ? 7 : 0) + Math.sin(a) * 1.4, G ? 2.4 : 1.7, G ? 2.4 : 1.7, g.t * 2 + i, [2.8, 2.1, .7], 1); } }];
  e.sink = 0;
  e.guard = 1; e.open = 0; e.tip = 0; cast(g, '');
}
const dust = (g, x, z, n, c, v = 8) => { for (let i = 0; i < n; i++) { const a = rnd(TAU), s = rnd(v * .4, v); g.fx.p.add({ cell: i % 3 ? C.ink2 : C.shards, x: x + Math.cos(a), y: .4, z: z + Math.sin(a), vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: rnd(2, 8), grav: -11, drag: 1.8, hot: 0, s: i % 3 ? rnd(1, 2.4) : rnd(.6, 1.3), grow: .6, life: rnd(.45, .9), rot: rnd(TAU), spin: rnd(-3, 3), c, a: .85, add: 0 }); } };
const SAND = [[.30, .30, .26], [.22, .26, .40], [.30, .17, .16]];
const slam = (g, x, z, r, c) => { g.fx.boom(x, .8, z, r, c); dust(g, x, z, 12, SAND[g.act]); g.gfx.shake(.55); g.sfx.play('slam', .8); };
/** 潛在地下時背鰭劃開的水花：後面拖一道 V 字白浪，一看就知道牠在哪 */
const fin = (g, e, dt) => { const s = Math.hypot(e.vx, e.vz) || 1, ux = e.vx / s, uz = e.vz / s, p = g.fx.p, x = e.x + ux * .6, z = e.z + uz * .6; for (const q of [-1, 1]) { const L = []; for (let i = 0; i < 9; i++) { const f = i / 8; L.push(x - ux * f * 11 - uz * q * f * 4.2, .35, z - uz * f * 11 + ux * q * f * 4.2); } g.fx.lines.add(L, f => .62 * (1 - f) + .08, [1.7, 2.5, 2.8], f => .95 * (1 - f)); } p.draw(C.ring2, x, .3, z, 5.4 + Math.sin(g.t * 12) * .4, 5.4, g.t * 2, [.9, 1.7, 2.1], .7, 1, true); if (Math.random() < dt * 50) p.add({ cell: C.bubble, x: x + rnd(-.8, .8), y: .4, z, vy: rnd(3, 6), grav: -9, s: rnd(.2, .55), life: .6, c: [1.2, 1.6, 1.7] }); };
const ringShots = (g, e, n, v, dmg, a0 = 0) => { for (let i = 0; i < n; i++) g.eshot(e.x, e.z, a0 + i / n * TAU, v, dmg, { cell: C.bubble, s: 1, life: 3, r: .36 }); };
const hot = e => e.hp < e.mhp * .5; // e.only＝檢查用，只出指定的那招

const PLAY = {
  /** 大白鯊：快。連續衝撞、潛到地下只露背鰭、半血後叫一整群從畫面外衝過去 */
  *shark(e, g) {
    const h = g.hero; let n = 0;
    let side = 1; const orbit = dt => { if ((e.x - h.x) * side > 11) side = -side; go(e, side, clamp((h.z - 8.5 - e.z) * .3, -1, 1), e.sp * 1.7, 1.6, dt); }; // 在上方慢慢來回，像在打量你
    const wake = dt => { if (Math.random() < dt * 60) g.fx.p.add({ cell: C.bubble, x: e.x + rnd(-1, 1), y: e.y, z: e.z + rnd(-1, 1), vy: 2, s: .5, life: .7, c: [.8, 1, 1.1], a: .8 }); };
    /** 從地下竄出來咬一口 */
    const breach = function* (x, z, T) { circle(g, x, z, 5.2, T, e.dmg * .95, () => { slam(g, x, z, 5.4, [.7, 1.2, 1.7]); g.fx.p.add({ cell: C.geyser, x, y: 4.5, z, s: 11, sx: .7, life: .5, hold: .3, c: [.6, 1.2, 1.6] }); }); const s = h.x > x ? 1 : -1; e.face = s > 0 ? 0 : Math.PI; yield [T, dt => { e.x = damp(e.x, x, 9, dt); e.z = damp(e.z, z, 9, dt); e.vx = e.vz = 0; e.sink = damp(e.sink, 1.35, 8, dt); }]; e.sink = 0; e.x = x; e.z = z; yield [.95, (dt, k) => { e.air = Math.sin(k * Math.PI) * 7; e.tip = Math.cos(k * Math.PI) * 1.15; e.x += s * dt * 5; }]; e.air = e.tip = 0; e.face = undefined; dust(g, e.x, e.z, 10, SAND[g.act]); g.gfx.shake(.35); };
    yield [1.7, orbit];
    for (;;) {
      const H = hot(e), m = e.only || (H ? ['pack', 'dash', 'dive', 'dash'] : ['dash', 'dive'])[n++ % (H ? 4 : 2)];
      if (m === 'dash') {
        cast(g, '從外面衝過來'); const N = H ? 4 : 3; { const s = e.x > h.x ? 1 : -1; e.face = s > 0 ? 0 : Math.PI; yield [.55, dt => go(e, s, 0, 46, 5, dt)]; side = s; }
        for (let i = 0; i < N; i++) { e.hid = 1; const [x, z] = ahead(g, .3), a = (side > 0 ? Math.PI : 0) + rnd(-.32, .32), L = 60, X = x - Math.cos(a) * L / 2, Z = z - Math.sin(a) * L / 2, T = i ? (H ? .8 : 1.0) : 1.25, last = i === N - 1, go2 = last ? L / 2 - 1 : L; /* 最後一下停在主角附近 */
          e.x = X; e.z = Z; e.vx = e.vz = 0; e.face = a; lane(g, X, Z, a, last ? go2 + 12 : L, 2.9, T, 0, .55); g.sfx.play('alert', .5); yield [T]; e.hid = 0; g.sfx.play('dash', 1); g.gfx.shake(.4); const v = 62; yield [go2 / v, dt => { e.vx = Math.cos(a) * v; e.vz = Math.sin(a) * v; e.sq = .10; wake(dt); wake(dt); dust(g, e.x, e.z, 1, SAND[g.act]); }]; side = -side; if (last) { e.vx *= .35; e.vz *= .35; g.gfx.shake(.4); dust(g, e.x + Math.cos(a) * 8, e.z + Math.sin(a) * 8, 18, SAND[g.act], 12); } }
        e.face = undefined; if (H) g.ring('tang', 12, 10); yield* tired(e, g, 1.9);
      } else if (m === 'dive') {
        cast(g, '潛到地下'); g.sfx.play('inhale', .7); dust(g, e.x, e.z, 14, SAND[g.act]); yield [.5, (dt, k) => { still(e); e.sink = smooth(0, 1, k); }];
        for (let i = 0; i < (H ? 3 : 2); i++) { e.soft = 1; e.guard = .4; yield [i ? 1.1 : 1.7, dt => { const [x, z] = ahead(g, .2); go(e, x - e.x + Math.sin(g.t * 5) * 2, z - e.z, 9.5, 3.4, dt); e.sink = damp(e.sink, 1, 6, dt); fin(g, e, dt); if (Math.random() < dt * 40) g.fx.p.add({ cell: C.ink2, x: e.x - Math.sign(e.vx) * 1.4 + rnd(-.6, .6), y: .3, z: e.z + rnd(-.4, .4), vy: rnd(1, 3), drag: 2, s: rnd(.8, 1.6), grow: .6, hot: 0, life: .6, rot: rnd(TAU), c: SAND[g.act], a: .8, add: 0 }); if (Math.random() < dt * 40) g.fx.p.add({ cell: C.bubble, x: e.x + rnd(-1.4, 1.4), y: .4, z: e.z, vy: rnd(2, 4), s: rnd(.2, .5), life: .5, c: [.8, 1.1, 1.2] }); }]; const [x, z] = ahead(g, .3); yield* breach(x, z, H ? .62 : .75); e.soft = 0; e.guard = 1; }
        yield* tired(e, g, 1.7);
      } else {
        cast(g, '鯊群'); g.sfx.play('boss', .6); dust(g, e.x, e.z, 14, SAND[g.act]); e.soft = 1; e.guard = .4; yield [.6, (dt, k) => { still(e); e.sink = k * 1.4; }];
        const Z0 = h.z; for (let w = 0; w < 2; w++) { const s = w ? -1 : 1, Z = Z0 + (w ? 2.4 : 0); g.sfx.play('alert', .6); for (let i = -2; i <= 2; i++) school(g, e, h.x, Z + i * 4.8, s, 1.05); yield [1.75]; } /* 第二波剛好補在第一波的縫上，一定要換位置 */
        const [x, z] = ahead(g, .3); yield* breach(x, z, .8); e.soft = 0; e.guard = 1; yield* tired(e, g, 2.1);
      }
      yield [H ? .9 : 1.3, orbit];
    }
  },
  /** 大王烏賊：站在遠處不太動，靠地上冒出來的觸手打你；觸手可以打斷 */
  *squid(e, g) {
    const h = g.hero; let n = 0; const hover = dt => perch(e, g, dt);
    yield [1.7, hover];
    for (;;) {
      const H = hot(e), m = e.only || ['slam', 'ink', 'clock', 'crush'][n++ % 4];
      if (m === 'slam') {
        cast(g, '大觸手橫掃'); const s0 = h.x > e.x ? 1 : -1; for (let i = 0; i < (H ? 3 : 2); i++) { const s = i % 2 ? -s0 : s0, X = e.x + s * aside(g) * .7, Z = e.z + 2, a0 = s > 0 ? .1 : Math.PI - .1, A = clamp(Math.atan2(h.z - Z, h.x - X), .3, Math.PI - .3); arm(g, X, Z, a0, 0, 24, 2, A + s * .42 - a0); yield [H ? 2.3 : 2.7, hover]; }
        yield* tired(e, g, 1.6);
      } else if (m === 'ink') {
        cast(g, '吐墨汁'); yield [.7, (dt, k) => { perch(e, g, dt); e.sq = k * .06; e.glow = 1; }]; e.sq = -.06; g.sfx.play('splat', .9); const N = H ? 11 : 7, [X, Z] = ahead(g, .5);
        for (let i = 0; i < N; i++) { const a = i * 2.4, r = i ? 2.2 + Math.sqrt(i) * 2.5 : 0; spit(g, e, X + Math.cos(a) * r, Z + Math.sin(a) * r * .85, .85 + i * .07); } yield [1.7, hover];
      } else if (m === 'clock') {
        cast(g, '觸手輪流砸'); const N = H ? 12 : 9, X = h.x, Z = h.z, a0 = rnd(TAU), s = Math.random() < .5 ? -1 : 1; for (let i = 0; i < N; i++) { const a = a0 + s * i / N * TAU; arm(g, X + Math.cos(a) * 9.5, Z + Math.sin(a) * 9, a + Math.PI, .25 + i * (H ? .17 : .22)); }
        yield [2 + N * .2, hover];
      } else {
        cast(g, '兩根大觸手'); for (let i = 0; i < (H ? 3 : 2); i++) { const [x, z] = ahead(g, .3); for (const s of [-1, 1]) { const X = e.x + s * 10, Z = e.z + 1, a = Math.atan2(z - Z, x + s * (i % 2 ? 4.5 : 0) - X); arm(g, X, Z, a, 0, 24, 2.3); } yield [H ? 1.7 : 2.1, hover]; }
        yield [.9, hover]; yield* tired(e, g, 2.4);
      }
      yield [H ? .6 : 1.1, hover];
    }
  },
  /** 從地上冒出來的觸手：先立起來，往後仰，再砸下去 */
  *arm(e, g) {
    const L = e.sc, W = e.wide, P = e.pose, set = (th, up) => { aimUp(P, Math.sin(th) * Math.cos(e.yaw), Math.cos(th), Math.sin(th) * Math.sin(e.yaw)); P.x = Math.sin(th) * Math.cos(e.yaw) * L / 2; P.z = Math.sin(th) * Math.sin(e.yaw) * L / 2; P.y = Math.cos(th) * L / 2 - W * 1.3 - up * L; }, FLAT = Math.acos(W * 2.1 / L); /* 根部留在地底，倒下時才不會露出切口 */ set(0, 1);
    circle(g, e.x, e.z, W * 1.35, .6, e.dmg * .8, () => dust(g, e.x, e.z, 6, SAND[g.act], 5)); yield [.6]; e.hid = 0; g.sfx.play('splat', .5); yield [.26, (dt, k) => set(-.12 * k, 1 - easeOut(k))];
    if (e.sweep) { // 先貼著一邊倒下，再掃過整個扇形，掃完卡在地上
      const a0 = e.yaw, D = e.sweep, T = 1.2, d = g.fx.dec.add(9, e.x, e.z, L * .97, WARN, T + .3, { grow: 0, seed: a0, asp: D, kt: T }), h = g.hero; let t = T, hit = 0;
      g.haz.push({ warn: 1, at: (X, Z, q) => { const k = angDiff(a0, Math.atan2(Z - e.z, X - e.x)) / D; return t - q < .9 && t > -.45 && k > -.1 && k < 1.12 && Math.hypot(X - e.x, Z - e.z) < L; }, up(dt) { t -= dt; if (e.dead) d.kill = true; return e.dead || t < -.45 ? false : undefined; } });
      yield [T - .12, (dt, k) => { e.glow = .5; set(-.12 - .42 * easeOut(k), 0); }]; yield [.12, (dt, k) => set(lerp(-.54, FLAT, k * k), 0)]; g.gfx.shake(.4); g.sfx.play('slam', .7); g.sfx.play('dash', 1);
      yield [.42, (dt, k) => { e.yaw = a0 + D * smooth(0, 1, k); set(FLAT, 0); for (let i = 0; i < 3; i++) { const q = rnd(4, L); dust(g, e.x + Math.cos(e.yaw) * q, e.z + Math.sin(e.yaw) * q, 1, SAND[g.act], 9); } if (!hit && inLane(h.x, h.z, e.x, e.z, e.yaw, L * .96, W + .5)) { hit = 1; g.hurt(e.dmg); } }]; g.gfx.shake(.35);
      yield [1.3]; yield [.4, (dt, k) => set(FLAT * (1 - k * .75), k * k)]; e.gone = true; yield [9];
    }
    if (e.wait) yield [e.wait, () => set(-.12 + Math.sin(g.t * 6 + e.ph) * .05, 0)]; const a = e.aim ?? Math.atan2(g.hero.z - e.z, g.hero.x - e.x), y0 = e.yaw; lane(g, e.x, e.z, a, L * .96, W, W > 2 ? .95 : .66, 0, 0, e);
    yield [W > 2 ? .95 : .66, (dt, k) => { e.yaw = y0 + angDiff(y0, a) * easeOut(k); e.glow = .5; set(-.12 - .42 * easeOut(k), 0); }]; yield [.10, (dt, k) => set(lerp(-.54, FLAT, k * k), 0)]; set(FLAT, 0);
    if (inLane(g.hero.x, g.hero.z, e.x, e.z, a, L * .96, W + .15)) g.hurt(e.dmg); for (const q of [.35, .65, .95]) { const x = e.x + Math.cos(a) * L * q, z = e.z + Math.sin(a) * L * q; dust(g, x, z, W > 2 ? 9 : 4, SAND[g.act], W > 2 ? 11 : 6); g.fx.p.add({ cell: C.ring2, x, y: .3, z, s: 2.4 * W, grow: 1, life: .3, flat: 1, rot: rnd(TAU), c: [2, .7, .5] }); } if (W > 2) { g.gfx.shake(.6); g.post.shock(e.x + Math.cos(a) * L * .7, 1, e.z + Math.sin(a) * L * .7, 3, .7); } else g.gfx.jolt(.34); g.sfx.play('slam', W > 2 ? 1 : .4);
    yield [.8]; yield [.4, (dt, k) => set(FLAT * (1 - k * .75), k * k)]; e.gone = true; yield [9];
  },
  /** 鮟鱇女王：吸、咬、放火圈、用燈掃；半血後關燈躲起來，要看燈找她 */
  *queen(e, g) {
    const h = g.hero; let n = 0, sides = 0; const hold = dt => perch(e, g, dt), face = () => Math.atan2(h.z - e.z, h.x - e.x);
    /** 沉進黑暗，只剩那盞燈飄到下一個方向，接著從那邊冒出來 */
    const move = function* (sd) {
      e.soft = 1; g.sfx.play('inhale', .6); dust(g, e.x + Math.cos(face()) * 7, e.z + Math.sin(face()) * 7, 12, SAND[2]); yield [.55, (dt, k) => { e.vx = e.vz = 0; e.sink = k * k; }]; e.hid = 1; let [lx, , lz] = lamp(e); e.sd = sd; const X = () => h.x + sd * aside(g), Z = () => h.z - (sd ? 4.5 : 11.7);
      yield [1.0, (dt, k) => { lx = damp(lx, X() - sd * 7, 4, dt); lz = damp(lz, Z() + (sd ? 0 : 4), 4, dt); e.x = X(); e.z = Z(); const f = .9 + Math.sin(g.t * 11) * .12; g.fx.foe.lamp(lx, lz, f * 1.5); g.fx.light(lx, 3, lz, 13, [3.4, 1.9, .6], .06); if (k > .4) { g.gfx.shake(dt * 1.6); if (Math.random() < dt * 60) g.fx.p.add({ cell: C.bubble, x: e.x + rnd(-6, 6), y: .3, z: e.z + rnd(0, 6), vy: rnd(5, 10), s: rnd(.3, .8), life: .6, c: [1.4, .8, .5] }); } }];
      e.hid = 0; g.sfx.play('slam', .7); g.gfx.shake(.45); dust(g, e.x + Math.cos(face()) * 7, e.z + Math.sin(face()) * 7, 20, SAND[2], 12); yield [.45, (dt, k) => { e.sink = 1 - easeOut(k); }]; e.sink = 0; e.soft = 0; yield [.35, hold];
    };
    g.darken(.55); yield [1.0, hold];
    for (;;) {
      const H = hot(e); if (H && !e.dark) { e.dark = 1; n = 0; g.darken(1); g.banner('燈關了', '燈飄到哪，嘴就從哪冒出來'); g.sfx.play('roar'); yield [1.2, hold]; }
      const m = e.only || (H ? ['lamps', 'beam', 'bite', 'hoop', 'inhale'] : ['inhale', 'bite', 'hoop', 'beam'])[n++ % (H ? 5 : 4)]; if (m !== 'lamps') yield* move(m === 'beam' ? 0 : [1, -1, 0][sides++ % 3]);
      if (m === 'inhale') {
        cast(g, '用力吸'); g.sfx.play('inhale'); const A = face(), ex = e.x, ez = e.z, X = ex + Math.cos(A) * 9, M = ez + Math.sin(A) * 9; circle(g, X, M, 5.4, 1.9, e.dmg * 1.2, () => { slam(g, X, M, 5, [1.8, .8, .3]); g.gfx.shake(.4); });
        yield [1.9, (dt, k) => { e.x = ex; e.z = ez; e.vx = e.vz = 0; e.glow = 1; e.sq = Math.sin(g.t * 30) * .008 + k * .05; const dx = X - h.x, dz = M - h.z, d = Math.hypot(dx, dz) || 1, p = 4.6 * dt * clamp(1.5 - d / 16); h.x += dx / d * p; h.z += dz / d * p; for (let i = 0; i < 2; i++) { const a = A + rnd(-1.4, 1.4), r = rnd(5, 16); g.fx.p.add({ cell: C.streak, x: X + Math.cos(a) * r, y: rnd(.5, 3), z: M + Math.sin(a) * r, vx: -Math.cos(a) * r * 1.9, vz: -Math.sin(a) * r * 1.9, s: .24, align: .2, life: .5, c: [2.2, .8, .3], a: .9 }); } }];
        for (let v = 0; v < (H ? 4 : 3); v++) { const a = face(), N = v % 2 ? 6 : 7; g.sfx.play('boom', .4); e.sq = -.05; for (let i = 0; i < N; i++) g.eshot(ex + Math.cos(A) * 6, ez + Math.sin(A) * 6, a + (i - (N - 1) / 2) * .21, 8.5, e.dmg * .42, { cell: C.bubble, s: 1.15, life: 2.6, r: .4 }); yield [.40, hold]; } yield* tired(e, g, 1.8);
      } else if (m === 'hoop') {
        cast(g, '火圈：鑽缺口'); let a = face() + rnd(-.3, .3); yield [.6, (dt, k) => { perch(e, g, dt); e.sq = -k * .06; e.glow = 1; }];
        for (let i = 0; i < (H ? 4 : 3); i++) { hoop(g, e.x, e.z, a, .27, H ? 9 : 8, 30, e.dmg * .8); g.sfx.play('slam', .5); a += (angDiff(face(), a) > 0 ? -1 : 1) * rnd(.35, .6); yield [H ? .95 : 1.1, hold]; }
      } else if (m === 'bite') {
        cast(g, '整張嘴咬過來'); for (let i = 0; i < (H ? 3 : 2); i++) { const [x, z] = ahead(g, .3), T = i ? .75 : 1.05, X = e.x, Z = e.z, a = Math.atan2(z - Z, x - X), c = Math.cos(a), s = Math.sin(a); circle(g, x, z, 5, T + .18, e.dmg * 1.1, () => { slam(g, x, z, 5, [1.8, .8, .3]); g.gfx.shake(.6); g.post.shock(x, 1, z, 4, 1); }); yield [T, (dt, k) => { e.vx = e.vz = 0; e.glow = 1; e.x = X - c * k * 1.6; e.z = Z - s * k * 1.6; e.grow = 1 + k * .04; }]; g.sfx.play('dash', .9); e.soft = 1; const x0 = e.x, z0 = e.z, x1 = x - c * 7.5, z1 = z - s * 7.5; yield [.18, (dt, k) => { e.x = lerp(x0, x1, k * k); e.z = lerp(z0, z1, k * k); e.grow = 1.04 + k * .08; }]; yield [.6, (dt, k) => { const q = smooth(.25, 1, k); e.x = lerp(x1, h.x + e.sd * aside(g), q); e.z = lerp(z1, h.z - (e.sd ? 4.5 : 11.7), q); e.grow = 1.12 - .12 * k; }]; e.soft = 0; e.grow = 1; } yield* tired(e, g, 1.9);
      } else if (m === 'beam') {
        cast(g, '探照燈：跟著縫走'); g.sfx.play('whale', .6); const N = H ? 6 : 5, T = H ? 5.4 : 4.6, gap = H ? .42 : .48, s = Math.random() < .5 ? -1 : 1; for (let i = 0; i < N; i++) beam(g, e, face() + (i - (N - 1) / 2) * gap, s * gap * .72, 1.2, T, e.dmg * .55); const X = e.x, Z = e.z; yield [1.1 + T, () => { e.vx = e.vz = 0; e.x = X; e.z = Z; }]; yield* tired(e, g, 1.9);
      } else {
        // 燈一盞盞熄，最後還亮著的那盞下面才安全，其他地方全部被她一口吞掉
        cast(g, '躲到最後那盞燈下面'); g.sfx.play('inhale'); dust(g, e.x, e.z, 14, SAND[2]); e.soft = 1; yield [.6, (dt, k) => { e.vx = e.vz = 0; e.sink = k * k; }]; e.hid = 1;
        const N = 5, R = 3.3, X = h.x, Z = h.z - 1.5, a0 = rnd(TAU), L = Array.from({ length: N }, (_, i) => ({ x: X + Math.cos(a0 + i / N * TAU) * Math.min(8, aside(g) * .7), z: Z + Math.sin(a0 + i / N * TAU) * 7, on: 1 })), real = L[Math.random() * N | 0];
        const show = () => { for (const l of L) if (l.on > .01) { const f = l.on < 1 ? (l.on = Math.max(0, l.on - .07)) : .95 + Math.sin(g.t * 9 + l.x) * .1; g.fx.foe.lamp(l.x, l.z, f * 1.15); g.fx.light(l.x, 2, l.z, 7, [3.2 * f, 1.8 * f, .6 * f], .06); g.fx.p.draw(C.ring2, l.x, .3, l.z, R * 2.1 * f, R * 2.1 * f, 0, [1.5, .9, .3], .7, 1, true); } };
        yield [.7, show]; for (const l of L.filter(l => l !== real).sort(() => Math.random() - .5)) { l.on = .99; g.sfx.play('blip', .8, .6); g.fx.p.burst(6, { cell: C.bubble, x: l.x, y: 1.4, z: l.z, s: .4, life: .5, c: [1.4, .8, .4] }, 4); yield [H ? .34 : .4, show]; }
        const T = 1.15, B = 26; g.fx.dec.add(8, real.x, real.z, B, WARN, T, { grow: 0, asp: R / B }); let t = T; g.sfx.play('roar', .8);
        g.haz.push({ warn: 1, at: (x, z) => { const d = Math.hypot(x - real.x, z - real.z); return d < R - .4 ? 0 : .3 + d * .06; }, up(dt) { if ((t -= dt) > 0) return; if (Math.hypot(h.x - real.x, h.z - real.z) > R + .2) g.hurt(e.dmg * 1.4); for (const l of L) if (l !== real) slam(g, l.x, l.z, 4.4, [2, .8, .4]); slam(g, X, Z, 5, [2, .8, .4]); g.gfx.shake(.8); g.post.shock(X, 1, Z, 5, 1); return false; } });
        yield [T, (dt, k) => { show(); g.gfx.shake(dt * 2); }]; e.hid = 0; e.sd = 0; e.x = h.x; e.z = h.z - 11.7; yield [.35, (dt, k) => { e.vx = e.vz = 0; e.sink = (1 - easeOut(k)) * .8; real.on = Math.min(real.on, .99); show(); }]; e.sink = 0; e.soft = 0; yield* tired(e, g, 2.4);
      }
      if (n % 3 === 0) g.ring('lantern', 12, 11); yield [H ? .2 : .5, hold];
    }
  },
};
/** 讓立著的模型往 (x,y,z) 方向倒，同時把正面盡量留給鏡頭 */
const EYE = [0, Math.sin(PITCH), Math.cos(PITCH)];
function aimUp(P, x, y, z) { const q = EYE[1] * y + EYE[2] * z; let a = -q * x, b = EYE[1] - q * y, c = EYE[2] - q * z; const l = Math.hypot(a, b, c) || 1; a /= l; b /= l; c /= l; const rx = y * c - z * b, ry = z * a - x * c, rz = x * b - y * a; P.tip = Math.asin(clamp(ry, -1, 1)); P.yaw = Math.atan2(rz, rx); P.roll = Math.atan2(b, y); }
/** 觸手 */
function arm(g, x, z, aim, wait = 0, size = 0, wide = 1.15, sweep = 0) { const e = g.spawn('arm', x, z); e.yaw = aim ?? Math.atan2(g.hero.z - z, g.hero.x - x); e.aim = aim; e.wait = wait; e.hid = 1; e.born = 1; e.sc = size || e.d.size; e.wide = wide; e.sweep = sweep; if (size) { e.hp = e.mhp = e.hp * 5; e.r = 1.7; } e.pose = { x: 0, y: -20, z: 0, tip: 0 }; if (g.boss) e.dmg = g.boss.dmg * .75; }
/** 觸手被打斷：本體會痛 */
export function armCut(g, e) { const B = g.boss; if (!B || B.dead) return; const v = Math.min(B.hp - 1, B.mhp * .012); if (v > 0) { B.hp -= v; B.flash = .5; g.fx.num.add(B.x, B.y + 3, B.z, v, 1, 1.5); } g.fx.boom(e.x, 1.2, e.z, 2, [2, .5, .35]); }
/** 吐一顆墨球，落地變一灘 */
function spit(g, e, x, z, T) { circle(g, x, z, 2.1, T, e.dmg * .6, () => { g.fx.p.add({ cell: C.splash2, x, y: .9, z, s: 4.4, life: .4, hold: .3, c: [1.4, .2, .25] }); dust(g, x, z, 5, INK, 5); g.sfx.play('splat', .35); pool(g, x, z, 2.1, 4.5, e.dmg * .22); }); const x0 = e.x, z0 = e.z; let t = 0; g.haz.push({ up(dt) { t += dt; const k = t / T; if (k >= 1) return false; const y = 5 * (1 - k) + Math.sin(k * Math.PI) * 4; g.fx.foe.blob(lerp(x0, x, k), y, lerp(z0, z, k)); } }); }
/** 鯊群的其中一隻：先亮路線，再從畫面外衝過去 */
function school(g, e, cx, z, s, T) {
  const L = 46, x0 = cx - s * L / 2; lane(g, x0, z, s > 0 ? 0 : Math.PI, L, 1.35, T, 0, .6); let t = -T; const v = 44, D = e.dmg * .8;
  g.haz.push({ at: (X, Z, q) => t + q > -.25 && Math.abs(Z - z) < 1.9 && t < L / v, up(dt) { t += dt; if (t < 0) return; const x = x0 + s * v * t; if (t > L / v) return false; g.ghosts.push({ x, z, s, y: 1.6 }); if (Math.random() < .7) g.fx.p.add({ cell: C.bubble, x: x - s * rnd(1, 3), y: rnd(.6, 2), z: z + rnd(-.6, .6), vy: 2, s: rnd(.3, .7), life: .6, c: [.8, 1.1, 1.2] }); if (Math.abs(g.hero.z - z) < 1.5 && Math.abs(g.hero.x - x) < 3.2) g.hurt(D); } });
}
/** 打超過一分鐘就越來越脆：武器沒湊好的人也不用慢慢磨 */
export const worn = e => 1 + Math.max(0, (e.long || 0) - 60) / 30;
export function act(e, g, dt) {
  e.long = (e.long || 0) + dt;
  e.co ??= PLAY[e.ai](e, g); e.wt = (e.wt || 0) - dt; if (e.per) e.per(dt, clamp(1 - e.wt / e.wT));
  for (let n = 0; e.wt <= 0 && n < 6; n++) { const [T, f] = e.co.next().value; e.wT = Math.max(T, 1e-3); e.wt = T; e.per = f; }
}

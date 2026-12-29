// 霓裳的八把武器與進化。每把武器一個函式，每格呼叫；w.t 是冷卻。大小姐的在 weapons-lady.js
import { rnd, TAU, angDiff } from '../util.js';
import { C } from '../engine/particles.js';
import { ALL_ARMS } from './data.js';
import { LADY } from './weapons-lady.js';
import { LOOK } from './strikes.js';
export const WDEF = Object.fromEntries(ALL_ARMS.map(w => [w.id, w]));
/** 依等級與被動算出目前數值 */
export function stat(w, P) { const s = { dmg: 1, cd: 1, area: 1, n: w.def.n, chain: w.def.chain || 0, dur: 1, kb: 0 }; for (let i = 0; i < w.lv; i++) for (const k in w.def.up[i]) { if (k === 'cd') s.cd -= w.def.up[i][k]; else s[k] += w.def.up[i][k]; } s.dmg *= w.def.dmg * P.dmg; s.cd *= w.def.cd * P.cd; s.area *= P.area; return s; }
const at = (h, e) => Math.atan2(e.z - h.z, e.x - h.x);
export const FIRE = {
  ...LADY,
  whip(w, g, dt, s) {
    const h = g.hero;
    if (w.evo) {
      if ((w.t -= dt) > 0) return; w.t = .56 * g.P.cd; const R = 5.8 * s.area, a = w.spin = (w.spin || 0) + 2.1; LOOK.whipRing(g, a, R); g.sfx.play('whip', .8, .85); h.strike(a, .5);
      let heal = 0; g.near(h.x, h.z, R, e => { g.hit(e, s.dmg * 1.5, e.x - h.x, e.z - h.z, 8); heal += .35; }); if (heal > 2) g.gfx.jolt(.14); g.heal(Math.min(5, heal), true); return;
    }
    if (w.q > 0 && (w.qt -= dt) <= 0) {
      const i = w.shot++, a = w.a + [0, Math.PI, Math.PI / 2, -Math.PI / 2][i % 4], R = 5.5 * s.area, d = i % 2 ? -1 : 1; w.q--; w.qt = .10; LOOK.whip(g, a, d, R); g.sfx.play('whip', .7, 1 + i * .06); h.strike(a);
      let n = 0; g.near(h.x, h.z, R, e => { if (Math.abs(angDiff(at(h, e), a)) < 1.35) { g.hit(e, s.dmg, e.x - h.x, e.z - h.z, 8); n++; } }); if (n > 2) { g.gfx.jolt(.12, Math.cos(a), Math.sin(a), .10); }
    }
    if ((w.t -= dt) > 0) return; const e = g.closest(h.x, h.z, 10); w.a = e ? at(h, e) : (w.a || 0); w.t = s.cd; w.q = s.n; w.shot = 0; w.qt = 0;
  },
  pistol(w, g, dt, s) {
    if ((w.t -= dt) > 0) return; const h = g.hero; w.t = w.evo ? 1.5 * g.P.cd : s.cd;
    if (w.evo) { const e = g.dense(10); if (!e) { w.t = .2; return; } const a = at(h, e), o = { kind: 'sun', x: h.x + Math.cos(a) * 2.4, z: h.z + Math.sin(a) * 2.4, vx: Math.cos(a) * 11, vz: Math.sin(a) * 11, life: .72, dmg: s.dmg * 8, r: 1, R: 5 * s.area }; h.strike(a, .8); g.sfx.play('snap', .8); LOOK.sunBorn(g, g.shot(o)); return; }
    const L = g.closestN(h.x, h.z, 14, s.n); if (!L.length) { w.t = .1; return; } g.sfx.play('snap', .8); h.strike(at(h, L[0]), .55); LOOK.snap(g, at(h, L[0]));
    for (let i = 0; i < s.n; i++) { const e = L[i % L.length], a = at(h, e) + (i >= L.length ? rnd(-.4, .4) : 0); g.shot({ kind: 'bubble', x: h.x + Math.cos(a) * .7, z: h.z + Math.sin(a) * .7, vx: Math.cos(a) * 27, vz: Math.sin(a) * 27, life: .65, dmg: s.dmg, r: .45, R: 1.95 * s.area }); }
  },
  mantis(w, g, dt, s) {
    const h = g.hero; if (w.q > 0 && (w.qt -= dt) <= 0) {
      const first = !w.hit; w.hit = 1; w.q--; w.qt = .13; const a = w.a + (w.q % 2 ? .22 : -.22) * (w.evo ? 1 : .5), R = (w.evo ? 3.1 : 2.4) * s.area, x = h.x + Math.cos(a) * (R * .72 + .6), z = h.z + Math.sin(a) * (R * .72 + .6);
      let n = 0; g.near(x, z, R, e => { g.hit(e, s.dmg * (w.evo ? 1.7 : 1), Math.cos(a), Math.sin(a), 22); n++; }); LOOK.punch(g, x, z, a, R, w.evo); if (n) { if (first) g.stop(.04); g.gfx.jolt(first ? .36 : .2, Math.cos(a), Math.sin(a), first ? .16 : .06); } g.sfx.play('punch', .9, w.q ? 1 : .88); h.strike(a, 1.15);
      if (w.evo) for (let i = 1; i <= 7; i++) g.later(i * .028, () => { const d = R * 1.1 + i * 1.45, X = h.x + Math.cos(a) * d + rnd(-.3, .3), Z = h.z + Math.sin(a) * d + rnd(-.3, .3), src = g.src; LOOK.rift(g, X, Z, a, i, 1.25); g.src = 'mantis'; g.near(X, Z, 1.25, e => g.hit(e, s.dmg * .6, Math.cos(a), Math.sin(a), 8)); g.src = src; });
    }
    if ((w.t -= dt) > 0) return; const p = g.dense(5.8); if (!p) { w.t = .1; return; } w.a = at(h, p); w.t = w.evo ? s.cd * .62 : s.cd; w.q = s.n + (w.evo ? 1 : 0); w.qt = 0; w.hit = 0; // 一輪連打只有第一拳停頓、推鏡頭
  },
  cone(w, g, dt, s) {
    if ((w.t -= dt) > 0) return; const h = g.hero, e = g.closest(h.x, h.z, 14); if (!e) { w.t = .1; return; } w.t = s.cd; const n = s.n + (w.evo ? 3 : 0), a0 = at(h, e), st = w.evo ? .15 : .19; g.sfx.play('harpoon', .7); h.strike(a0, .7); LOOK.volley(g, a0, n, w.evo);
    for (let i = 0; i < n; i++) { const a = a0 + (i - (n - 1) / 2) * st, v = w.evo ? 32 : 31; g.shot({ kind: 'spear', x: h.x, z: h.z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, life: w.evo ? 1.1 : .6, dmg: s.dmg * (w.evo ? 1.5 : 1), r: .55 * s.area, back: w.evo ? .44 : 0, c: w.evo ? [2.4, 1.4, .3] : [2.0, 1.25, .5] }); }
  },
  comb(w, g, dt, s) {
    const h = g.hero, n = s.n + (w.evo ? 3 : 0), R = (w.evo ? 4.0 : 3.2) * s.area; w.t -= dt; if (w.t <= 0) { w.on = w.evo ? 1e9 : 3.4 * s.dur; w.t = w.evo ? 1e9 : w.on + s.cd * .42; w.orb = 0; g.sfx.play('chime', .4); } if (!(w.on > 0)) return; w.on -= dt; w.orb += dt; w.a = (w.a || 0) + dt * (w.evo ? 4.4 : 4.6); const k = Math.min(1, w.orb * 4.5) * Math.min(1, w.on * 4);
    w.pts = []; for (let i = 0; i < n; i++) { const a = w.a + i / n * TAU, x = h.x + Math.cos(a) * R * k, z = h.z + Math.sin(a) * R * k; w.pts.push([x, 1.15 + Math.sin(g.t * 3 + i) * .15, z, k, a]); g.near(x, z, .75 * s.area, e => { if (g.t - (e.tc || -9) > .28) { e.tc = g.t; g.hit(e, s.dmg * (w.evo ? 2.6 : 1.15), -Math.sin(a) + Math.cos(a) * .7, Math.cos(a) + Math.sin(a) * .7, 9); } }); }
    LOOK.combTrail(g, w, R, w.evo); if (w.evo && (w.p2 = (w.p2 ?? 1.4) - dt) < 0) { w.p2 = 1.8 * g.P.cd; g.wave(h.x, h.z, 8.5, .5, s.dmg * 4.5, [.9, .7, 1.7], 'rainbow'); LOOK.prism(g, 8.5); g.gfx.jolt(.18); g.sfx.play('chime', .8, .8); }
  },
  hare(w, g, dt, s) {
    if ((w.t -= dt) > 0) return; const h = g.hero; if (!g.random(9)) { w.t = .15; return; } w.t = w.evo ? s.cd * 1.2 : s.cd; const n = w.evo ? 1 + (s.n > 2 ? 1 : 0) : s.n;
    for (let i = 0; i < n; i++) { const e = (i ? null : g.dense(8)) || g.random(9), x = e.x, z = e.z, R = (w.evo ? 3.8 : 2.4) * s.area, L = (w.evo ? 3.2 : 2.8) * s.dur;
      g.lob(h.x, h.z, x, z, .30, [.8, .2, 1.7], () => { g.zone({ x, z, r: R, life: L, dmg: s.dmg * (w.evo ? .58 : 1), pull: w.evo ? 6.5 : 0, slow: .45, evo: w.evo }); g.fx.dec.add(w.evo ? 4 : 0, x, z, R * 1.08, w.evo ? [.20, .20, 1.55] : [.52, .14, 1.6], L); LOOK.splat(g, x, z, R, w.evo); g.src = 'hare'; g.near(x, z, R, o => g.hit(o, s.dmg * 1.2, o.x - x, o.z - z, 7)); g.src = null; g.sfx.play('splat', .6); }); }
  },
  torpedo(w, g, dt, s) {
    if ((w.t -= dt) > 0) return; w.t = s.cd; const n = s.n + (w.evo ? 2 : 0), c = w.evo ? [1.7, .8, 2.6] : [2.3, 1.7, .4], ch = s.chain + (w.evo ? 7 : 0), src = g.src;
    for (let i = 0; i < n; i++) { const e = g.random(11); if (!e) break; g.later(i * .05, () => {
      let cur = e; const seen = new Set(); if (e.dead) return; g.src = src; LOOK.thunder(g, e.x, e.y, e.z, s.area, c, w.evo); if (!i) g.gfx.jolt(w.evo ? .28 : .2); g.near(e.x, e.z, 1.5 * s.area, o => { if (!seen.has(o)) { seen.add(o); g.hit(o, s.dmg, o.x - e.x, o.z - e.z, 6); } });
      for (let j = 0; j < ch; j++) { let b = null, bd = 25; g.near(cur.x, cur.z, 5, (o, d) => { if (!seen.has(o) && d < bd) { bd = d; b = o; } }); if (!b) break; seen.add(b); g.fx.bolt([cur.x, cur.y, cur.z], [b.x, b.y, b.z], c, .32, .20, .5); g.fx.p.add({ cell: C.spark, x: b.x, y: b.y, z: b.z, s: 2, life: .16, hot: 1.8, rot: rnd(TAU), c }); g.hit(b, s.dmg * .72, 0, 0, 0); cur = b; } g.src = null; g.sfx.play('zap', .6, rnd(.9, 1.15)); }); }
  },
  vampire(w, g, dt, s) {
    const h = g.hero, R = (w.evo ? 4.6 : 3.0) * s.area; if (!w.dec || w.dec.kill) w.dec = g.fx.dec.add(1, h.x, h.z, R, w.def.c, 1e9, { grow: .4 }); w.dec.x = h.x; w.dec.z = h.z; w.dec.r = w.dec.w = R * (1 + Math.sin(g.t * 5) * .012); w.dec.u.uK.value = Math.max(0, w.t / .4) * .8;
    if ((w.t -= dt) > 0) return; w.t = s.cd * (w.evo ? .8 : 1); let n = 0; g.near(h.x, h.z, R, e => { g.hit(e, s.dmg * (w.evo ? 2 : 1), e.x - h.x, e.z - h.z, s.kb ? 4.6 : 2.8, { quiet: 1 }); if (++n < (w.evo ? 9 : 5)) LOOK.drain(g, e); }); if (n || w.evo) LOOK.pulse(g, R, w.evo); if (w.evo && n) g.heal(Math.min(3, n * .12), true);
  },
};

// 大招「霓裳羽衣」：凍結 → 特寫 → 裙襬轉開蓋住戰場，掃到誰誰就爆 → 一收 → 整片炸開
import { C } from '../engine/particles.js';
import { rnd, TAU, clamp, easeOutBack, damp } from '../util.js';
const CUT = 1.35, GO = 1.5, PULL = 2.95, END = 3.2, OUT = 4.0, FULL = 12.5;
export function castUlt(g) {
  const h = g.hero, u = g.post.u, S = g.skirt; let t = 0, tick = 0, spin = 0, seen = new Set(); h.front = 1; g.ult = 0; g.ulting = 1; g.freeze = true; g.inv = 6; g.stopT = 0; h.setMood('fierce', 6); g.sfx.play('ultin'); g.ui.cutin(); g.music?.duck(1.2); u.uImpact.value = 1; g.impHold = true;
  const power = 34 + g.level * 5.5, blast = r => { g.src = 'ult'; g.near(h.x, h.z, r, e => { const first = !seen.has(e); seen.add(e); g.hit(e, power * g.P.dmg * (first ? 2.2 : 1), e.x - h.x, e.z - h.z, first ? 9 : 5, { quiet: !first }); }); g.src = null; };
  const petals = (r, n, v) => { for (let i = 0; i < n; i++) { const a = rnd(TAU), gold = i % 3 === 0; g.fx.p.add({ cell: gold ? C.twinkle : C.eye, x: h.x + Math.cos(a) * r, y: rnd(.8, 2.4), z: h.z + Math.sin(a) * r, vx: (-Math.sin(a) * .8 + Math.cos(a) * .6) * v, vz: (Math.cos(a) * .8 + Math.sin(a) * .6) * v, vy: rnd(1, 4), drag: 2.2, s: rnd(.45, 1.0), life: rnd(.5, .95), spin: rnd(-3, 3), c: gold ? [2.3, 1.5, .6] : [1.0, 1.9, 2.1] }); } };
  g.ultStep = dt => {
    const a = t; t += dt; const at = v => a < v && t >= v, k = clamp((t - GO) / 1.0), sq = clamp((t - PULL) / (END - PULL)); g.gfx.zoomGoal = t < CUT ? .70 : t < END + .25 ? 1.36 : g.boss ? g.gfx.bossZoom * g.boss.d.zoom : 1; g.gfx.zoomV = t > CUT ? 7.5 : 3.5;
    if (at(.09)) { u.uImpact.value = 0; g.impHold = false; }
    if (t < CUT) { u.uUlt.value = damp(u.uUlt.value, 1, 8, dt); h.lift = damp(h.lift, .9, 4, dt); return; }
    if (at(CUT)) { h.burst = 2; u.uImpact.value = 1; g.impHold = true; g.gfx.shake(1); g.sfx.play('ult'); g.post.shock(h.x, 1, h.z, 3.5, 1); for (const m of h.capes) m.visible = false; }
    if (at(GO)) { g.impHold = false; g.freeze = false; }
    if (t >= GO && t < END) {
      const R = Math.max(1.2, FULL * easeOutBack(k, 1.1) * (1 - Math.pow(sq, 2.2) * .90)); S.set(R, { uSpin: spin, uTwist: 1.9 * (1 - k * .45) + sq * 2.6, uY: 1.7 + h.lift * .5, uRuf: (1.15 + Math.sin(t * 5) * .15) * clamp(R / 9, .12, 1), uAlpha: clamp((t - GO) * 9), uBurst: .34 + .16 * Math.sin(t * 9) }); spin -= dt * (8.5 - 5 * k + sq * 16); h.lift = damp(h.lift, 1.5, 4, dt);
      if ((tick -= dt) <= 0 && !sq) { tick = .10; blast(R * .94); petals(R * .9, 9, 9); g.gfx.shake(.18); g.fx.p.add({ cell: C.shock, x: h.x, y: .4, z: h.z, s: R * 1.9, grow: .2, life: .3, flat: 1, rot: rnd(TAU), c: [1.5, .8, .5], a: .5 }); }
      if (sq) for (let i = 0; i < 3; i++) { const b = rnd(TAU), r = rnd(5, 12); g.fx.p.add({ cell: C.streak, x: h.x + Math.cos(b) * r, y: rnd(.6, 2), z: h.z + Math.sin(b) * r, vx: -Math.cos(b) * r * 4, vz: -Math.sin(b) * r * 4, s: .22, align: .12, life: .22, c: [2, 1.3, .7] }); }
    }
    if (t >= CUT && t < END) h.size = damp(h.size, 1.5, 11, dt);
    if (at(END)) { S.set(0); h.front = 0; g.src = 'ult'; g.fx.boom(h.x, 1, h.z, 7, [2.2, .7, 1.1]); g.wave(h.x, h.z, 19, .5, (150 + g.level * 16) * g.P.dmg, [2.2, 1.1, .6]); petals(2, 70, 26); g.gfx.shake(1); g.stop(.09); g.sfx.play('ultend'); g.eshots = []; u.uImpact.value = 1; for (const m of h.capes) m.visible = true; h.capeK = .35; h.cape.init = false; h.burst = 1.6; g.later(.5, () => g.vacuum()); }
    if (t > END) { u.uUlt.value = damp(u.uUlt.value, 0, 5, dt); h.lift = damp(h.lift, 0, 4, dt); h.capeK = damp(h.capeK, 1, 6, dt); h.size = damp(h.size, 1, 6, dt); }
    if (t > OUT) { u.uUlt.value = 0; h.lift = 0; h.capeK = h.size = 1; g.ulting = 0; g.ultStep = null; g.freeze = false; g.inv = 1; g.gfx.zoomV = 3.5; }
  };
}
export const ultOff = g => { g.skirt?.set(0); g.hero.front = 0; g.hero.size = 1; g.gfx.zoomV = 3.5; for (const m of g.hero.capes) m.visible = true; g.post.u.uUlt.value = 0; g.impHold = false; };

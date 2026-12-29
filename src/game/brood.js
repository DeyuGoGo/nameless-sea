// 大小姐的大招「全員出動」：手一指，一大群小海馬衝出去，自己找敵人撞，最後一起炸開
import { C } from '../engine/particles.js';
import { rnd, TAU, clamp, damp } from '../util.js';
const CUT = 1.35, POUR = 1.0, LAST = 3.5, OUT = 4.1, N = 130, GOLD = [2.2, 1.35, .35], LILAC = [1.2, .55, 2.0];
export function castBrood(g) {
  const h = g.hero, u = g.post.u; let t = 0, out = 0, hum = 0; g.ult = 0; g.ulting = 1; g.freeze = true; g.inv = 6; g.stopT = 0; h.setMood('fierce', 6); g.sfx.play('ultin'); g.ui.cutin(); g.music?.duck(1.2); u.uImpact.value = 1; g.impHold = true; h.swarm = [];
  let purse = (g.boss?.mhp || 0) * (g.skills.has('siege') ? .20 : .10); // 小海馬撞擊共用的傷害額度
  const power = (30 + g.level * 5) * g.P.dmg, done = () => { h.swarm = []; u.uUlt.value = 0; h.lift = 0; h.size = 1; g.ulting = 0; g.ultStep = null; g.freeze = false; g.impHold = false; g.gfx.zoomV = 3.5; };
  /** 一隻一隻噴出來，先轉圈散開，再各自找目標 */
  const born = i => { const a = i * 2.4 + t * 5, v = rnd(17, 30); h.swarm.push({ x: h.x + h.face * .5, y: rnd(.6, 1.6), z: h.z + .5, vx: Math.cos(a) * v, vz: Math.sin(a) * v, a, s: rnd(1.5, 2.4), k: i % 2, ph: rnd(100), r: 0, dis: 0, age: 0, wait: rnd(.16, .42), hits: 0, cd: 0 }); };
  const aim = b => { let best = null, bd = 1e9; for (let i = 0; i < 5; i++) { const e = g.random(17); if (!e) break; const d = Math.hypot(e.x - b.x, e.z - b.z) - (e.boss ? 6 : 0) + (b.old === e ? 7 : 0); if (d < bd) { bd = d; best = e; } } return best; };
  const fly = dt => { for (const b of h.swarm) {
    b.age += dt; b.cd -= dt; if (b.age > b.wait && !(b.to && !b.to.dead && b.cd < .4)) { b.to = aim(b); b.cd = .1; } const e = b.age > b.wait ? b.to : null; let X, Z; if (e) { X = e.x + (e.boss ? Math.sin(b.ph) * e.r * .6 : 0); Z = e.z + (e.boss ? Math.cos(b.ph * 1.7) * e.r * .6 : 0); } else { const a = b.ph + t * 3; X = h.x + Math.cos(a) * 6; Z = h.z + Math.sin(a) * 5; }
    const d = Math.hypot(X - b.x, Z - b.z) || 1; b.vx = damp(b.vx, (X - b.x) / d * 27, b.age > b.wait ? 6 : 1.2, dt); b.vz = damp(b.vz, (Z - b.z) / d * 27, b.age > b.wait ? 6 : 1.2, dt); b.x += b.vx * dt; b.z += b.vz * dt; b.a = Math.atan2(b.vz, b.vx); const s = Math.hypot(b.vx, b.vz) || 1;
    g.fx.lines.add([b.x - b.vx / s * 2.1, .8, b.z - b.vz / s * 2.1, b.x, .8, b.z], f => .02 + f * .20, b.k ? LILAC : GOLD, f => f * .4);
    if (e && d < e.r * (e.boss ? .7 : 1) + .6) { b.old = e; b.to = null; b.cd = .0; b.wait = 0; b.vx = -b.vx * .4 + rnd(-13, 13); b.vz = -b.vz * .4 + rnd(-13, 13); g.src = 'ult'; const dmg = e.boss ? Math.min(power * .4, purse) : power; if (e.boss) purse -= dmg; if (dmg > 0) g.hit(e, dmg, -b.vx, -b.vz, 7, { quiet: 1 }); g.src = null; if (Math.random() < .5) { g.fx.p.add({ cell: C.spark, x: b.x, y: 1.2, z: b.z, s: rnd(1.3, 2.3), life: .14, hot: 1.5, rot: rnd(TAU), c: b.k ? LILAC : GOLD }); g.fx.p.add({ cell: C.ring2, x: b.x, y: .9, z: b.z, s: 1.4, grow: 1, life: .22, flat: 1, rot: rnd(TAU), c: GOLD, a: .8 }); } }
  } };
  g.ultStep = dt => {
    const a = t; t += dt; const at = v => a < v && t >= v; g.gfx.zoomGoal = t < CUT ? .70 : t < LAST ? 1.26 : g.boss ? g.gfx.bossZoom * g.boss.d.zoom : 1; g.gfx.zoomV = t > CUT ? 7.5 : 3.5; if (at(.09)) { u.uImpact.value = 0; g.impHold = false; }
    if (t < CUT) { u.uUlt.value = damp(u.uUlt.value, .8, 8, dt); return; }
    if (at(CUT)) { h.burst = 1.6; u.uImpact.value = 1; g.gfx.shake(1); g.sfx.play('ult'); g.post.shock(h.x, 1, h.z, 3.5, 1); g.fx.boom(h.x, 1, h.z, 4.6, GOLD); g.freeze = false; h.size = 1.35; }
    if (t < CUT + POUR) { const want = N * clamp((t - CUT) / POUR); while (out < want) born(out++); if (Math.random() < dt * 60) { const q = rnd(TAU); g.fx.p.add({ cell: C.lash, x: h.x + Math.cos(q) * 2.4, y: 1, z: h.z + Math.sin(q) * 2.4, s: 5, sy: 1.6, life: .28, hot: .8, flat: 1, rot: -q, c: Math.random() < .5 ? GOLD : LILAC }); } g.gfx.shake(dt * 3); }
    if ((hum -= dt) < 0) { hum = .16; g.sfx.play('blip', .25, rnd(.8, 1.6)); }
    if (t < LAST) { fly(dt); u.uUlt.value = damp(u.uUlt.value, .55, 4, dt); h.size = damp(h.size, 1.15, 4, dt); return; }
    if (at(LAST)) { for (const b of h.swarm) { if (Math.random() < .55) g.fx.p.add({ cell: C.twinkle, x: b.x, y: 1, z: b.z, vx: rnd(-6, 6), vz: rnd(-6, 6), drag: 3, s: rnd(.8, 1.7), life: rnd(.4, .8), c: b.k ? LILAC : GOLD }); if (Math.random() < .18) g.fx.boom(b.x, 1, b.z, rnd(1.4, 2.4), GOLD); } h.swarm = []; g.src = 'ult'; g.fx.boom(h.x, 1, h.z, 7, GOLD, { c2: [.5, .1, .8] }); g.wave(h.x, h.z, 19, .5, (150 + g.level * 16) * g.P.dmg, GOLD); g.src = null; g.gfx.shake(1); g.stop(.09); g.sfx.play('ultend'); g.eshots = []; u.uImpact.value = 1; h.setMood('joy', 1); g.later(.5, () => g.vacuum()); }
    u.uUlt.value = damp(u.uUlt.value, 0, 5, dt); h.size = damp(h.size, 1, 6, dt); if (t > OUT) { done(); g.inv = 1; }
  };
}

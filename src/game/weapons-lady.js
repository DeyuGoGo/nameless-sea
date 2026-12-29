// 大小姐的武器怎麼打。會自己跑的動物放進 g.beasts，每格更新到牠離場
import { rnd, TAU, angDiff, clamp, damp, lerp, easeOut } from '../util.js';
import { SHOW } from './strikes-lady.js';
const at = (h, e) => Math.atan2(e.z - h.z, e.x - h.x);
/** 從 (x,z) 往 a 方向一條長 L、半寬 W 的線，碰到的都算 */
function line(g, x, z, a, L, W, f) { const c = Math.cos(a), s = Math.sin(a); g.near(x + c * L / 2, z + s * L / 2, L / 2 + 1, e => { const dx = e.x - x, dz = e.z - z, u = dx * c + dz * s; if (u > -.2 && u < L + e.r && Math.abs(dz * c - dx * s) < W + e.r * .7) f(e, u); }); }
/** 吸管叼在嘴邊，吸的時候往那個方向伸 */
function straw(g, a) { const h = g.hero; let t = 0; g.beasts.add('sip', dt => { t += dt; const k = Math.sin(clamp(t / .22) * Math.PI), c = Math.cos(a), s = Math.sin(a); g.beasts.side('straw', h.x + c * (1.3 + k * .5), 1.6 + g.heave, h.z + s * (1.2 + k * .5) + .3, 3.1, -c, -s, { edge: 1 }); return t < .22; }); }
/** 每隻敵人隔多久才能再被同一隻動物打到 */
const again = (M, e, now, gap) => { if (now - (M.get(e) ?? -9) < gap) return false; M.set(e, now); return true; };
export const LADY = {
  /** 細長的一道吸力，吸過來再打 */
  sip(w, g, dt, s) {
    const h = g.hero;
    if (w.evo) {
      const R = 7.4 * s.area; if (w.pull > 0) { w.pull -= dt; g.near(h.x, h.z, R, e => { if (e.boss) return; const dx = h.x - e.x, dz = h.z - e.z, d = Math.hypot(dx, dz) || 1, f = 95 * dt / Math.sqrt(e.mass) * Math.min(1, d / 2); e.vx += (dx / d - dz / d * .7) * f; e.vz += (dz / d + dx / d * .7) * f; }); SHOW.gulp(g, R, 1 - w.pull / .42); if (w.pull <= 0) { SHOW.spout(g, R); g.sfx.play('boom', .7); g.gfx.jolt(.22); h.sq = .2; let n = 0; g.near(h.x, h.z, R, e => { g.hit(e, s.dmg * 4.2, e.x - h.x, e.z - h.z, 15); n++; }); g.heal(Math.min(5, n * .3), true); } }
      if ((w.t -= dt) > 0) return; w.t = 1.15 * g.P.cd; w.pull = .42; g.sfx.play('inhale', .35, 1.5); return;
    }
    if ((w.t -= dt) > 0) return; const L = g.closestN(h.x, h.z, 7.6 * s.area, s.n); if (!L.length) { w.t = .08; return; } w.t = s.cd; const R = 6.6 * s.area, used = []; g.sfx.play('snap', .5, 1.5); h.strike(at(h, L[0]), .8);
    for (let i = 0; i < s.n; i++) { let a = at(h, L[i % L.length]); for (const u of used) if (Math.abs(angDiff(a, u)) < .5) a = u + (i % 2 ? .75 : -.75); used.push(a); const c = Math.cos(a), z = Math.sin(a); SHOW.sip(g, a, R); straw(g, a); let n = 0;
      g.near(h.x + c * R * .5, h.z + z * R * .5, R * .62, e => { const dx = e.x - h.x, dz = e.z - h.z, u = dx * c + dz * z, v = Math.abs(dz * c - dx * z); if (u > -.3 && u < R + e.r && v < .75 + u * .20 + e.r * .6) { n++; g.hit(e, s.dmg * (n < 4 ? 1.5 : 1), 0, 0, 0); if (!e.heavy) { const k = Math.max(-12, (u - 3.4) * 7) / Math.sqrt(e.mass); /* 吸到嘴邊停住，已經貼著她的反而噴開 */ e.vx = -c * k - (dx - c * u) * 3; e.vz = -z * k - (dz - z * u) * 3; e.stun = .16; } } }); if (n > 2 && !i) g.gfx.jolt(.10, -c, -z, .08); }
  },
  archer(w, g, dt, s) {
    const h = g.hero, n = w.evo ? 2 : s.n, F = w.F ||= [], L = (w.evo ? 11 : 9.5) * s.area; w.t -= dt; const go = w.t <= 0 && !w.evo, T = go ? g.closestN(h.x, h.z, L, n) : []; if (go) { w.t = T.length ? s.cd : .1; if (T.length) g.sfx.play('snap', .55, 1.25); }
    if (w.evo) w.a = (w.a || 0) + dt * 2.5;
    for (let i = 0; i < n; i++) {
      const f = F[i] ||= { x: h.x, z: h.z, a: 0, on: 0, k: 0 }, q = w.evo ? w.a + i * Math.PI : g.t * .7 + i / n * TAU, R = w.evo ? 1.7 : 2.5; f.x = damp(f.x, h.x + Math.cos(q) * R, w.evo ? 30 : 9, dt); f.z = damp(f.z, h.z + Math.sin(q) * R * .8, w.evo ? 30 : 9, dt);
      if (T.length) { const e = T[i % T.length]; f.d = i % 2 ? -1 : 1; f.a = at(f, e) - f.d * .26; f.on = .40; f.k = 0; } if (w.evo) { f.a = q; f.on = 1; }
      const size = w.evo ? 3.0 : 2.0; if (f.on > 0) { f.on -= dt; if (!w.evo) f.a += f.d * 1.35 * dt; SHOW.jet(g, f.x, f.z, f.a, L, w.evo ? 1.5 : 1, f.on); if ((f.k -= dt) <= 0) { f.k = w.evo ? .11 : .10; line(g, f.x, f.z, f.a, L, w.evo ? .75 : .5, (e, u) => { g.hit(e, s.dmg * (w.evo ? 1.7 : 1), Math.cos(f.a), Math.sin(f.a), 5, { quiet: 1 }); if (Math.random() < .5) SHOW.drip(g, e.x, e.z); void u; }); } }
      const c = f.on > 0 ? Math.cos(f.a) : h.face, z = f.on > 0 ? Math.sin(f.a) : 0; g.beasts.side('archer', f.x - c * (f.on > 0 ? .25 : 0), 1.7 + Math.sin(g.t * 3 + i) * .12 + g.heave, f.z, size, c, z, { ph: i * 2, edge: w.evo ? 1 : .5 });
    }
  },
  sail(w, g, dt, s) {
    if ((w.t -= dt) > 0) return; const h = g.hero, e = g.dense(11); if (!e) { w.t = .15; return; } w.t = s.cd; const a = at(h, e) + (Math.abs(Math.sin(at(h, e))) > .8 ? .5 : 0), c = Math.cos(a), z = Math.sin(a), n = s.n + (w.evo ? 2 : 0); g.sfx.play('dash', .8, .8); g.sfx.play('harpoon', .4, .7); h.strike(a, .6); g.gfx.jolt(.14, c, z, .08);
    for (let i = 0; i < n; i++) { // 排成人字形，中間那隻最前面
      const o = i - (n - 1) / 2, r = 1.15 * s.area, v = 36; let x = h.x - c * (13 + Math.abs(o) * 1.8) - z * o * 2.3, Z = h.z - z * (13 + Math.abs(o) * 1.8) + c * o * 2.3, t = 0, d = 1, hit = new Set(), back = w.evo;
      g.beasts.add('sail', q => {
        t += q; x += c * v * d * q; Z += z * v * d * q; g.near(x, Z, r, m => { if (!hit.has(m)) { hit.add(m); g.hit(m, s.dmg * (w.evo ? 1.25 : 1), c * d, z * d, 13); } }); SHOW.charge(g, x, Z, c * d, z * d, r, t); g.beasts.side('sail', x, 1.35, Z, 4.3 * Math.sqrt(s.area), c * d, z * d, { ph: i * 1.7, edge: w.evo ? 1 : .6 });
        if (t > .80 && back) { back = false; d = -1; t = 0; hit = new Set(); x += -z * 1.1; Z += c * 1.1; } return t < .80;
      });
    }
  },
  urchin(w, g, dt, s) {
    if ((w.t -= dt) > 0) return; const h = g.hero, T = g.closestN(h.x, h.z, 10, s.n); if (!T.length) { w.t = .12; return; } w.t = s.cd; g.sfx.play('harpoon', .5, 1.4); h.strike(at(h, T[0]), .6);
    for (let i = 0; i < s.n; i++) {
      let to = T[i % T.length], x = h.x, z = h.z, left = s.chain + (w.evo ? 3 : 0), t = 0, spin = rnd(TAU), hop = 0, bump = 0; const M = new Map(), sz = 1.7 * (w.evo ? 1.25 : 1); let a = at(h, to) + (i >= T.length ? rnd(-.6, .6) : 0);
      g.beasts.add('urchin', q => {
        t += q; hop += q; bump = damp(bump, 0, 9, q); if (to && !to.dead) { const b = Math.atan2(to.z - z, to.x - x); a += clamp(angDiff(b, a), -14 * q, 14 * q); } x += Math.cos(a) * 21 * q; z += Math.sin(a) * 21 * q; spin -= Math.cos(a) * 15 * q; let got = null; g.near(x, z, .75, e => { if (!got && again(M, e, g.t, .45)) got = e; });
        if (got) { g.near(x, z, 1.35 * s.area, e => { if (e === got || again(M, e, g.t, .2)) g.hit(e, s.dmg, e.x - x, e.z - z, 10); }); SHOW.prick(g, x, z, w.evo); g.sfx.play('blip', .5, rnd(.6, .8)); bump = .4; hop = 0; if (w.evo) { const R = 3.0 * s.area; g.near(x, z, R, e => { if (e !== got) g.hit(e, s.dmg * .7, e.x - x, e.z - z, 8, { quiet: 1 }); }); SHOW.needles(g, x, z, R); g.gfx.jolt(.07); } if (--left < 0) return false;
          to = null; let bd = 81; g.near(x, z, 9, e => { if (e !== got && g.t - (M.get(e) ?? -9) > .5) { const d = (e.x - x) ** 2 + (e.z - z) ** 2; if (d > 3 && d < bd) { bd = d; to = e; } } }); a = to ? Math.atan2(to.z - z, to.x - x) : a + rnd(1.6, 4.6); }
        SHOW.roll(g, x, z, a); g.beasts.front('urchin', x, 1.0 + Math.abs(Math.sin(hop * 9)) * .7, z, sz * (1 + bump * .5), { roll: spin, sq: -bump * .4, edge: w.evo ? 1 : .6 }); return t < 3.5;
      });
    }
  },
  star(w, g, dt, s) {
    if ((w.t -= dt) > 0) return; const h = g.hero, T = g.closestN(h.x, h.z, 11, s.n); if (!T.length) { w.t = .12; return; } w.t = s.cd; g.sfx.play('whip', .6, .8); h.strike(at(h, T[0]), .8);
    /** 飛出去、停在遠處轉、再飛回來 */
    const fly = (x, z, a, r, dmg, far, hang, split) => { let t = 0, v = 0, spin = rnd(TAU); const M = new Map(); g.beasts.add('star', q => {
      t += q; spin += 17 * q; if (t < .42) { const k = far / .42 * 2 * (1 - t / .42); x += Math.cos(a) * k * q; z += Math.sin(a) * k * q; } else if (t > .42 + hang) { if (split) { split = false; SHOW.crack(g, x, z, r); g.sfx.play('punch', .6, 1.3); g.gfx.jolt(.16); for (let i = 0; i < 5; i++) fly(x, z, a + i / 5 * TAU, r * .72, dmg * .8, 4.6, .12, false); return false; } v = damp(v, 34, 5, q); const d = Math.hypot(h.x - x, h.z - z) || 1; x += (h.x - x) / d * v * q; z += (h.z - z) / d * v * q; if (d < 1.2) return false; }
      g.near(x, z, r, e => { if (again(M, e, g.t, .17)) g.hit(e, dmg, e.x - x, e.z - z, 4, { quiet: M.size > 5 }); }); SHOW.saw(g, x, z, r, spin); g.beasts.front('star', x, 1.2, z, r * 1.75, { roll: -spin, edge: .8 }); return t < 3;
    }); };
    for (let i = 0; i < s.n; i++) { const e = T[i % T.length], a = at(h, e) + (i >= T.length ? (i % 2 ? 1 : -1) * .9 : 0); fly(h.x, h.z, a, 1.25 * s.area, s.dmg * (w.evo ? 1.3 : 1), 8, w.evo ? .22 : .34, w.evo); }
  },
  eel(w, g, dt, s) {
    if ((w.t -= dt) > 0) return; const n = w.evo ? 1 + (s.n > 4 ? 1 : 0) : s.n; let any = false;
    for (let i = 0; i < n; i++) {
      const e = (i ? null : g.dense(9)) || g.random(9.5); if (!e) break; any = true; const x = e.x, z = e.z, R = (w.evo ? 3.9 : 1.65) * s.area, m = w.evo ? 9 : 3, life = w.evo ? 2.6 : .62, U = Array.from({ length: m }, (_, k) => { const a = k * 2.4 + rnd(.4), r = R * (w.evo ? Math.sqrt((k + .5) / m) * .85 : .42); return [Math.cos(a) * r, Math.sin(a) * r * .8, rnd(.0, w.evo ? .3 : .06), rnd(.85, 1.2), rnd(TAU)]; });
      g.later(i * .07, () => { let t = -.16, tick = 0; const M = new Map(); SHOW.hole(g, x, z, R, life); g.beasts.add('eel', q => {
        const b = t; t += q; if (b < 0 && t >= 0) { SHOW.burst(g, x, z, R, w.evo); g.sfx.play('splat', .5, 1.5); if (!i) g.gfx.jolt(w.evo ? .22 : .10); g.near(x, z, R, o => g.hit(o, s.dmg * (w.evo ? 1.6 : 1), o.x - x, o.z - z, 13)); }
        if (w.evo && t > .3 && (tick -= q) <= 0) { tick = .24; g.near(x, z, R, o => { if (again(M, o, g.t, .22)) g.hit(o, s.dmg * .62, 0, 0, 0, { quiet: 1 }); o.slow = Math.max(o.slow, o.boss ? .1 : .5); }); }
        if (t > 0) for (const [dx, dz, d, k, ph] of U) { const u = clamp((t - d) / .14), out = clamp((life - t) / .16), up = u * out, S = 2.55 * k * Math.sqrt(s.area); if (up > .02) g.beasts.m.eel.put(x + dx, .05 + S * .5 * (.2 + .8 * up), z + dz, S * (.35 + .65 * up), ph > 3 ? 0 : Math.PI, 0, 0, ph, 0, 0, (1 - u) * .5, .5); }
        return t < life;
      }); });
    }
    w.t = any ? w.evo ? s.cd * 1.9 : s.cd : .15;
  },
  anemone(w, g, dt, s) {
    if ((w.t -= dt) > 0) return; const h = g.hero, e = g.closest(h.x, h.z, 11); if (!e) { w.t = .2; return; } w.t = s.cd; const n = s.n + (w.evo ? 1 : 0), life = 4.6 * s.dur + (w.evo ? 1.5 : 0), a0 = at(h, e);
    for (let i = 0; i < n; i++) {
      const a = a0 + (i - (n - 1) / 2) * 1.5; let x = h.x, z = h.z, t = 0, cd = .2 + i * .1, kick = 0; const X = h.x + Math.cos(a) * 3, Z = h.z + Math.sin(a) * 2.6; g.sfx.play('splat', .35, 1.3);
      g.beasts.add('anemone', q => {
        t += q; kick = damp(kick, 0, 10, q); const j = clamp(t / .28), m = g.closest(x, z, 8.5 * s.area); if (j < 1) { x = lerp(h.x, X, j); z = lerp(h.z, Z, j); } else if (w.evo && m) { const d = Math.hypot(m.x - x, m.z - z) || 1; if (d > 3.5) { x += (m.x - x) / d * 3.6 * q; z += (m.z - z) / d * 3.6 * q; } }
        if (j >= 1 && (cd -= q) <= 0 && m) { cd = .40 * g.P.cd; kick = 1; const b = Math.atan2(m.z - z, m.x - x); for (let k = 0; k < (w.evo ? 3 : 1); k++) pearl(g, x, z, b + (w.evo ? (k - 1) * .24 : 0), s.dmg, s.area); g.sfx.play('blip', .3, rnd(1.2, 1.5)); }
        const S = 2.5 * Math.min(1, .3 + j) * clamp((life - t) * 5); SHOW.nest(g, x, z, S, t); g.beasts.front('anemone', x, S * .42 + Math.sin(j * Math.PI) * 2, z, S, { ph: i * 2, sq: -kick * .22, edge: w.evo ? 1 : .55, roll: w.evo && j >= 1 ? Math.sin(t * 9) * .12 : 0 }); return t < life;
      });
    }
  },
  mola(w, g, dt, s) {
    if ((w.t -= dt) > 0) return; const e0 = g.dense(9.5); if (!e0) { w.t = .15; return; } w.t = w.evo ? s.cd * 1.25 : s.cd; const n = w.evo ? 3 : s.n, R = 2.9 * s.area;
    for (let i = 0; i < n; i++) g.later(i * (w.evo ? .32 : .16), () => {
      const e = i ? g.dense(9.5) || e0 : e0, x = e.x, z = e.z, T = .46, f = Math.random() < .5 ? 1 : -1; let t = 0; g.beasts.add('mola', q => {
        const b = t; t += q; if (t < T) { const k = t / T; SHOW.aim(g, x, z, R, k); g.beasts.side('mola', x - f * (1 - k) * 3, 1.6 + 15 * (1 - k * k), z, 5.6 * Math.sqrt(s.area), f, 0, { tip: -.75 + k * .5, edge: .7, sq: .12 }); return true; }
        if (b < T) { g.near(x, z, R, o => g.hit(o, s.dmg * (w.evo ? 1.35 : 1), o.x - x, o.z - z, 20)); SHOW.slam(g, x, z, R); g.sfx.play('slam', .55, 1.2); g.gfx.jolt(w.evo ? .42 : .34); if (!i) g.stop(.04); if (w.evo) g.wave(x, z, R * 2.1, .42, s.dmg * .55, [.6, 1.0, 1.7]); }
        const k = (t - T) / .62; g.beasts.side('mola', x + f * k * 1.6, 1.5 + easeOut(clamp(k * 1.4)) * 1.6 * k, z, 5.6 * Math.sqrt(s.area), f, 0, { tip: -.25 * (1 - k) + k * .5, sq: -.42 * Math.exp(-k * 9) * Math.cos(k * 16), dis: clamp((k - .5) / .5), edge: .7 }); return k < 1;
      });
    });
  },
};
/** 海葵射的珍珠，碰到第一隻就碎開 */
function pearl(g, x, z, a, dmg, area) { let t = 0; const vx = Math.cos(a) * 23, vz = Math.sin(a) * 23; g.beasts.add('anemone', q => { t += q; x += vx * q; z += vz * q; let b = false; g.near(x, z, .45, () => { b = true; }); if (b) { g.near(x, z, 1.15 * area, e => g.hit(e, dmg, vx, vz, 6)); SHOW.pop(g, x, z); return false; } SHOW.pearl(g, x, z, a); return t < .55; }); }

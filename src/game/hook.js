// 海馬的衝刺「勾尾」：往移動方向找敵人，尾巴勾住就飛過去甩一圈
import { angDiff } from '../util.js';
import { LOOK } from './strikes.js';
const FAR = 12, SPEED = 48, WIDE = .62;
/** 找得到可以勾的就回傳方向與時間，沒有就回傳 null（改用普通衝刺） */
export function aimHook(g) {
  const h = g.hero, i = g.input, a0 = Math.hypot(i.x, i.z) > .1 ? Math.atan2(i.z, i.x) : h.face > 0 ? 0 : Math.PI; let to = null, best = 1e9;
  g.near(h.x, h.z, FAR, e => { const x = e.x - h.x, z = e.z - h.z, L = Math.hypot(x, z), w = Math.abs(angDiff(a0, Math.atan2(z, x))); if (L > 2 && w < WIDE && L + w * 7 < best) { best = L + w * 7; to = { x: e.x, z: e.z, L: L - (e.boss ? Math.min(L - 1, e.r * .7) : 0) }; } });
  if (!to) return null; const a = Math.atan2(to.z - h.z, to.x - h.x); return { ...to, a, dx: Math.cos(a), dz: Math.sin(a), T: Math.max(.07, to.L / SPEED), v: SPEED };
}
export function hooked(g, q) {
  const h = g.hero; g.inv = Math.max(g.inv, q.T + .25); g.dashCd = g.dashFull = .85 * (1 - (g.meta.dash || 0) * .07); LOOK.hook(g, q.x, q.z, q.a); g.sfx.play('whip', .7, 1.3);
  g.later(q.T, () => {
    let n = 0; g.src = 'sip';
    g.near(h.x, h.z, 3.4, e => { g.hit(e, (26 + g.level * 2.2) * g.P.dmg, e.x - h.x, e.z - h.z, 17); n += e.dead ? 1 : 0; });
    if (g.skills.has('sweep')) g.wave(h.x, h.z, 5.2, .32, (26 + g.level * 2.2) * g.P.dmg, [2.1, 1.1, .28]);
    g.src = null; LOOK.tail(g, q.a); g.gfx.jolt(.3, q.dx, q.dz, .12); g.stop(.03); g.sfx.play('punch', .7, 1.2); if (n) g.dashCd = Math.min(g.dashCd, .22); // 打倒了就能馬上再勾
  });
}

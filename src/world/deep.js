// 溝底的生物：純背景，碰不到也打不到。畫在地面以下，只有從海溝才看得到
import { C } from '../engine/particles.js';
import { hash2 } from '../util.js';
/** school 一小群繞圈、solo 單隻、giant 偶爾從很深的地方游過的大傢伙 */
const CAST = [
  { school: 'tang', solo: 'jelly', giant: ['ray', 9.5], boss: ['boss-shark', 11.5], lamp: [.30, .55, 1.1] },
  { school: 'lantern', solo: 'jelly', giant: ['squid', 13], boss: ['boss-squid', 13], lamp: [.35, .75, 1.2] },
  { school: 'viper', solo: 'angler', giant: ['oarfish', 17], boss: ['boss-queen', 12], lamp: [1.4, .7, .2] },
];
export class Deep {
  constructor() { this.wait = 6; this.g = null; }
  reset() { this.wait = 7; this.g = null; }
  /** omen＝頭目快出場了，換牠在底下繞 */
  update(dt, h, act, omen) {
    if (this.g) { const g = this.g; g.t += dt; if (g.t > g.T) { this.g = null; this.wait = omen ? 2.5 : 16 + Math.random() * 14; } return; }
    if ((this.wait -= dt) > 0) return; const [id, s] = CAST[act][omen ? 'boss' : 'giant'], d = Math.random() < .5 ? 1 : -1, tilt = (Math.random() - .5) * .7; this.g = { id, s, d, tilt, t: 0, T: omen ? 7 : 10, x: h.x, z: h.z - 5 + Math.random() * 6 };
  }
  draw(W, crowd, p, t, act) {
    const K = CAST[act], school = crowd[K.school], solo = crowd[K.solo];
    for (const [x, z, h] of W.deeps) {
      if (h < .10) { const n = 5, r = 1.5 + h * 9, w = (h < .05 ? 1 : -1) * (.45 + h * 2), y = -5 - h * 22; for (let i = 0; i < n; i++) { const a = t * w + h * 90 + i * .42, q = r + (hash2(i, h * 1e4 | 0) - .5) * 1.2; school.put(x + Math.cos(a) * q, y + Math.sin(a * 2 + i) * .3, z + Math.sin(a) * q, 1.15, Math.atan2(Math.cos(a) * w, -Math.sin(a) * w), .5, 0, i * 3 + h * 40, 0, 0, 0, 0); } }
      else if (h < .19) { const y = -4.2 - (h - .1) * 50 + Math.sin(t * .4 + h * 80) * .8, a = t * .16 + h * 60, X = x + Math.cos(a) * 1.2, Z = z + Math.sin(a) * 1.2; solo.put(X, y, Z, 1.7, Math.sin(a) * .5, .55, 0, h * 90, 0, 0, 0, 0); p.draw(C.glow, X, y, Z, 5.5, 5.5, 0, K.lamp, .30 + .10 * Math.sin(t * 1.7 + h * 70)); }
    }
    const g = this.g; if (g) { const k = g.t / g.T * 2 - 1; crowd[g.id].put(g.x + k * 27 * g.d, -7.6 + Math.sin(g.t) * .3, g.z + k * 27 * g.tilt, g.s, g.id === 'boss-squid' || g.id === 'boss-queen' ? 0 : Math.atan2(g.tilt * g.d, g.d), .62, 0, 0, 0, 0, 0, 0); }
  }
}
export const swirl = (p, x, z, rnd) => { for (let i = 0; i < 7; i++) p.add({ cell: C.bubble, x: x + rnd(-.6, .6), y: rnd(-2.4, .2), z: z + rnd(-.5, .5), vy: rnd(3, 7), drag: 1.6, s: rnd(.14, .42), life: rnd(.5, .9), c: [.8, 1.05, 1.15], a: .8, wob: .06 }); };

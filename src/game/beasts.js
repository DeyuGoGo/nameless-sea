// 海馬大小姐養的動物。每一隻都是會動的立體模型；出招期間每格把自己畫上去
import { Creatures } from '../engine/creatures.js';
const KIND = {
  sail: ['sailfish', { swim: 'fish', amp: .10, freq: 20, wave: 5 }], archer: ['archer', { swim: 'fish', amp: .10, freq: 9 }], mola: ['mola', { swim: 'fish', amp: .05, freq: 5, max: 16 }], eel: ['eel', { swim: 'eel', amp: .20, freq: 7 }],
  urchin: ['urchin', { swim: 'still' }], star: ['star', { swim: 'still' }], anemone: ['anemone', { swim: 'eel', amp: .10, freq: 5 }], straw: ['straw', { swim: 'still', max: 16 }],
};
export const BEASTS = Object.values(KIND).map(k => k[0]);
const LEAN = .36;
export class Beasts {
  constructor(gfx, models) { this.m = {}; this.live = []; for (const k in KIND) this.m[k] = new Creatures(gfx, models[KIND[k][0]], { max: 60, vary: 0, edge: 0xffd070, burst: [1.8, 1.3, .5], hull: .030, gloss: .7, ...KIND[k][1] }); }
  /** 放一隻出來：up(dt) 回傳 false 就收掉 */
  add(src, up) { this.live.push({ src, up }); }
  clear() { this.live = []; this.begin(); this.end(); }
  begin() { for (const k in this.m) this.m[k].begin(); }
  end() { for (const k in this.m) this.m[k].end(); }
  update(g, dt) { const L = this.live; this.live = []; const keep = L.filter(o => { g.src = o.src; return o.up(dt) !== false; }); this.live = keep.concat(this.live); g.src = null; }
  /** 側面的動物：頭朝 (dx,dz)，永遠看得到側臉 */
  side(k, x, y, z, s, dx, dz, o = {}) { const f = dx >= 0 ? 1 : -1; this.m[k].put(x, y, z, s, f > 0 ? 0 : Math.PI, LEAN * f, Math.atan2(-dz * .6, Math.abs(dx)) + (o.tip || 0), o.ph || 0, 0, o.dis || 0, o.sq || 0, o.edge ?? .55); }
  /** 正面的動物，roll 是在畫面上轉（要轉的不能再往後仰，不然會晃） */
  front(k, x, y, z, s, o = {}) { this.m[k].put(x, y, z, s, o.yaw || 0, o.lie ?? 0, o.roll || 0, o.ph || 0, 0, o.dis || 0, o.sq || 0, o.edge ?? .55); }
}

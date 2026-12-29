// 盯梢：在同一塊地方打轉太久，這一關的頭目會從腳下咬上來。讓人不能站著打，也先預告等一下要打誰
import { C } from '../engine/particles.js';
import { clamp, easeOut, lerp, seaH, smooth } from '../util.js';
const SPAN = 5, GAP = .2, ROOM = 4; // 看最近幾秒走過的地方；多久記一次；都在這個半徑內就算沒離開
const SEEN = .4, BITE = 2.6, AGAIN = 1.7; // 盯上之後：幾秒出現黑影和警告；幾秒鎖定；還不走多久再咬一次
const WARM = .85, OUT = .95, R = 2.7, RED = [1.9, .14, .10]; // 鎖定到咬下去；整隻竄出來再沉回去要多久；最小範圍
/** 每一關從底下上來的東西：模型、大小、竄多高、出手時的力道 */
const WHO = [{ id: 'boss-shark', s: 10, up: 3.4, dmg: 30, c: [.8, 1.0, 1.2], warn: '別停在這裡，底下有東西' }, { id: 'arm', s: 14, up: 4.4, dmg: 40, c: [1.6, .4, .3], warn: '別停在這裡，牠的觸手摸上來了' }, { id: 'angler', s: 11.5, up: 4.6, dmg: 52, c: [1.6, .9, .3], warn: '別停在這裡，燈在你腳下亮了' }];
export class Stalk {
  constructor() { this.reset(); }
  reset() { this.path = []; this.tick = 0; this.t = 0; this.x = this.z = 0; this.wide = 0; this.bites = []; this.told = false; }
  /** 站在那裡 t 秒後會不會被咬（試玩機器人用） */
  risk(x, z, t) { let s = 0; for (const b of this.bites) if (!b.hit && Math.abs(b.t + t - b.warm) < .45 && Math.hypot(x - b.x, z - b.z) < b.r + .5) s++; return s; }
  /** 最近幾秒走過的範圍：中心與半徑 */
  roam(h, dt) {
    if ((this.tick -= dt) <= 0) { this.tick = GAP; this.path.push([h.x, h.z]); if (this.path.length > SPAN / GAP) this.path.shift(); }
    const X = this.path.map(p => p[0]), Z = this.path.map(p => p[1]), x0 = Math.min(...X), x1 = Math.max(...X), z0 = Math.min(...Z), z1 = Math.max(...Z);
    this.x = (x0 + x1) / 2; this.z = (z0 + z1) / 2; this.wide = Math.hypot(x1 - x0, z1 - z0) / 2; return this.path.length >= SPAN / GAP * .6 && this.wide < ROOM;
  }
  update(g, dt) {
    const h = g.hero, on = g.state === 'play' && !g.bossOn && !g.ulting && !g.dropT && !(g.clearT > 0) && g.stageT > 5;
    if (!on) { this.path = []; this.t = 0; } else if (this.roam(h, dt)) this.t += dt; else { this.t = 0; this.told = false; }
    if (this.t > SEEN && !this.told) { this.told = true; g.ui.warn(WHO[g.act].warn, true); }
    if (this.t > BITE) { this.t = BITE - AGAIN; this.lock(g, h); }
    this.bites = this.bites.filter(b => { const a = b.t; b.t += dt; if (g.bossOn && !b.hit) { b.dec.kill = true; return false; } if (a < b.warm && b.t >= b.warm) this.snap(g, b); return b.t < b.warm + OUT; });
  }
  /** 站著就咬腳下；繞小圈就整圈一起咬，圈越大預告越久 */
  lock(g, h) {
    const w = clamp(this.wide / ROOM), r = R + w * 3.6, warm = WARM + w * .4, x = lerp(h.x, this.x, w), z = lerp(h.z, this.z, w); g.sfx.play('alert', .45);
    this.bites.push({ x, z, r, warm, t: 0, w: WHO[g.act], side: h.vx < 0 ? -1 : 1, dec: g.fx.dec.add(2, x, z, r, RED, warm) });
  }
  snap(g, b) {
    const h = g.hero, c = b.w.c; b.hit = true; g.sfx.play('slam', .8); g.gfx.shake(.5); g.fx.boom(b.x, .8, b.z, b.r, c, { ball: 0 }); g.fx.spray(b.x, b.z, b.r * .5, c, 16, 9);
    if (Math.hypot(h.x - b.x, h.z - b.z) < b.r) g.hurt(b.w.dmg, true); g.near(b.x, b.z, b.r, e => { if (!e.boss) g.hit(e, 14 * (1 + g.act), e.x - b.x, e.z - b.z, 5); });
  }
  /** 下沉時沒有海床，黑影不能畫在地上，要自己畫一團墨 */
  shade(p, x, z, r, a) { p.draw(C.ink, x, .12, z, r * 2, r * 2, x + z, [.012, .012, .03], a, 0, true, 0, 0); p.draw(C.ink2, x, .16, z, r * 1.5, r * 1.5, -z, [.012, .006, .02], a, 0, true, 0, 0); }
  draw(g, cr, p) {
    const h = g.hero, k = smooth(SEEN * .5, BITE, this.t), w0 = WHO[g.act];
    if (k > .01) { this.shade(p, h.x, h.z, 1.6 + k * 1.8, .35 + k * .5); if (Math.random() < k * .6) p.add({ cell: C.bubble, x: h.x + (Math.random() - .5) * 4, y: -.6, z: h.z + (Math.random() - .5) * 3, vy: 3.2, s: .25 + Math.random() * .4, life: .8, c: [.8, 1.05, 1.15], a: .85 }); }
    if (k > .05 && !this.bites.length && w0.id !== 'arm') { const a = g.t * 1.5, s = w0.s * (.55 + k * .2); cr[w0.id].put(h.x + Math.cos(a) * 2.6, lerp(-9, -4.4, k), h.z + 1.5 + Math.sin(a) * 1.2, s, Math.sin(a) > 0 ? Math.PI : 0, .3, .15, g.t, 0, 0, 0, 0); } // 牠在腳下繞
    for (const b of this.bites) {
      const w = b.w, s = w.s * (.8 + b.r / R * .2), q = clamp((b.t - b.warm + .10) / OUT), up = q < .3 ? easeOut(q / .3) : 1 - smooth(.45, 1, q); if (b.t < b.warm - .10) { this.shade(p, b.x, b.z, b.r * (.6 + b.t / b.warm * .4), .8); continue; }
      const y = seaH(b.x, b.z) + (up - 1) * s * .95 + w.up * up; if (w.id === 'arm') cr.arm.put(b.x, y, b.z, s, b.side * .4, 0, 0, b.x, 0, 0, up * .14, 0); else cr[w.id].put(b.x, y, b.z, s, b.side > 0 ? 0 : Math.PI, .5 * b.side, 1.32, b.z, 0, 0, .10, 0);
    }
  }
}

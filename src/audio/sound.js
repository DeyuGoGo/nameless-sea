// 播放：音效先算好放進緩衝；同一種聲音限制密度，才不會糊成一片
import { SFX, renderSfx } from './sfx.js';
import { SR } from './dsp.js';
const GAP = { hit: .035, pop: .04, gem: .03, crit: .06, blip: .05, whip: .05, zap: .05, coin: .04, boom: .07, punch: .06 }, PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24], TRACKS = ['title', 'act1', 'act2', 'act3', 'boss'];
export class Sound {
  constructor() { this.buf = {}; this.last = {}; this.live = 0; this.muted = false; this.music = new Music(this);
    // 瀏覽器要有人點過才准出聲，手機是手指放開才算；來電或切走再回來也靠這裡接回聲音
    for (const k of ['pointerdown', 'pointerup', 'click', 'keydown']) addEventListener(k, () => this.unlock());
    document.addEventListener('visibilitychange', () => { if (!this.ctx) return; if (document.hidden) this.ctx.suspend(); else this.unlock(); });
  }
  unlock() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume().catch(e => console.warn('聲音還沒接回來', e)); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.ctx = new A({ latencyHint: 'interactive' });
    this.out = c.createGain(); const comp = c.createDynamicsCompressor(); comp.threshold.value = -13; comp.ratio.value = 5; comp.attack.value = .003; comp.release.value = .16; this.out.connect(comp).connect(c.destination); this.out.gain.value = this.muted ? 0 : .9; this.sg = c.createGain(); this.sg.gain.value = .8; this.sg.connect(this.out); this.mg = c.createGain(); this.mg.gain.value = .55; this.mg.connect(this.out);
    const L = Object.keys(SFX); const next = () => { const n = L.shift(); if (!n) return; const d = renderSfx(n), b = c.createBuffer(1, d.length, SR); b.copyToChannel(d, 0); this.buf[n] = b; setTimeout(next, 0); }; next(); this.music.wake();
  }
  mute(v) { this.muted = v; if (this.out) this.out.gain.setTargetAtTime(v ? 0 : .9, this.ctx.currentTime, .03); }
  play(n, v = 1, rate = 1, pan = 0) {
    const c = this.ctx, b = this.buf[n]; if (!c || !b || this.muted || c.state !== 'running') return; const t = c.currentTime; if (t - (this.last[n] ?? -9) < (GAP[n] ?? .02) || (this.live > 26 && (n === 'hit' || n === 'pop' || n === 'gem'))) return; this.last[n] = t;
    if (n === 'gem') { const s = Math.min(PENTA.length - 1, Math.round(Math.log2(rate) * 24 / 2.4)); rate = Math.pow(2, PENTA[s] / 12); } const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = v * SFX[n][1]; s.connect(g); if (pan) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p).connect(this.sg); } else g.connect(this.sg); this.live++; s.onended = () => { this.live--; }; s.start();
  }
}
/** 音樂：每首都是算好的循環檔，換曲時交叉淡接 */
class Music {
  constructor(s) { this.s = s; this.b = {}; this.want = null; this.idx = null; }
  async wake() { if (!this.idx) { try { this.idx = await (await fetch(new URL('../../assets/music/index.json', import.meta.url))).json(); } catch (e) { console.warn('沒有音樂', e); this.idx = {}; } } if (this.want) this.go(this.want); }
  async load(n) { if (!this.b[n]) this.b[n] = fetch(new URL(`../../assets/music/${n}.m4a`, import.meta.url)).then(r => { if (!r.ok) throw new Error('音樂載入失敗 ' + n); return r.arrayBuffer(); }).then(a => this.s.ctx.decodeAudioData(a)); return this.b[n]; }
  async go(n, fade = 1.2) {
    this.want = n; const c = this.s.ctx; if (!c || !this.idx?.[n] || this.now === n) return; let b; try { b = await this.load(n); } catch (e) { console.warn(e); return; } if (this.want !== n || this.now === n) return; this.kill(fade); this.now = n; const s = c.createBufferSource(), g = c.createGain(), L = this.idx[n].loop; s.buffer = b; s.loop = true; s.loopStart = .3; s.loopEnd = .3 + L; g.gain.value = 0; g.gain.linearRampToValueAtTime(1, c.currentTime + fade * .6); s.connect(g).connect(this.s.mg); s.start(0, .06); this.src = s; this.g = g;
    const i = TRACKS.indexOf(n); if (i > 0 && i < 4) { this.load('boss').catch(() => {}); if (i < 3) this.load(TRACKS[i + 1]).catch(() => {}); }
  }
  kill(f) { if (!this.src) return; const c = this.s.ctx, g = this.g, s = this.src; g.gain.cancelScheduledValues(c.currentTime); g.gain.setValueAtTime(g.gain.value, c.currentTime); g.gain.linearRampToValueAtTime(0, c.currentTime + f); s.stop(c.currentTime + f + .1); this.src = null; this.now = null; }
  title() { this.go('title'); } act(i) { this.cur = 'act' + (i + 1); this.go(this.cur); } boss(on) { this.go(on ? 'boss' : this.cur, on ? .3 : 2.5); } win() { this.go('title', 2); } stop(t) { this.want = null; if (this.s.ctx) this.kill(t); }
  duck(t) { const g = this.s.mg; if (!g) return; const n = this.s.ctx.currentTime; g.gain.cancelScheduledValues(n); g.gain.setTargetAtTime(.16, n, .05); if (t < 1e6) g.gain.setTargetAtTime(.55, n + t, .4); } unduck() { const g = this.s.mg; if (g) { g.gain.cancelScheduledValues(this.s.ctx.currentTime); g.gain.setTargetAtTime(.55, this.s.ctx.currentTime, .15); } }
}

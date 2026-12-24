// 所有音效：每個都是一小段算式，載入時算成緩衝。水裡的感覺來自低通與往上滑的泡泡
import { make, norm, mix, buf, svf, noise, env, saw, osc, clip, verb, hz, TAU } from './dsp.js';
const N = noise(7);
const swish = (d, f0, f1, f2, q = 1.6, pk = .35) => { const s = svf(), s2 = svf(); return make(d, (t, k) => { const f = k < pk ? f0 + (f1 - f0) * (k / pk) : f1 + (f2 - f1) * ((k - pk) / (1 - pk)), a = Math.sin(Math.min(1, k / pk) * 1.57) * Math.pow(1 - k, 1.4); const n = N(); return (s(n, f, q).b + s2(n, f * 1.9, q).b * .4) * a * 1.6; }); };
const thump = (d, f0, f1, sw = .05, dr = 1.6) => { const o = osc(); return make(d, t => clip(o(f1 + (f0 - f1) * Math.exp(-t / sw)) * env(t, .002, d) * dr)); };
const burst = (d, fc, q = .8, c = 5) => { const s = svf(); return make(d, t => s(N(), fc * (0.35 + .65 * Math.exp(-t / d * 3)), q).l * env(t, .001, d, c) * 1.8); };
const tick = (d, fc) => { const s = svf(); return make(d, t => s(N(), fc, 2).b * env(t, .0005, d, 6) * 2); };
const bell = (d, m, r = 3.01, idx = 2.2, c = 4) => { const a = osc(), b = osc(), f = hz(m); return make(d, t => a(f, b(f * r) * idx * env(t, .001, d * .5, c) / TAU) * env(t, .002, d, c)); };
const bub = (d, f0, f1) => { const o = osc(); return make(d, (t, k) => o(f0 * Math.pow(f1 / f0, k * k)) * env(t, .004, d, 4)); };
const brass = (d, notes, fc = 1400, a = .05) => { const V = notes.flatMap(m => [-.08, .07].map(x => ({ s: saw(Math.random()), f: hz(m + x) }))), f = svf(); return make(d, t => { let v = 0; for (const o of V) v += o.s(o.f); return clip(f(v / V.length * 2.4, 200 + fc * env(t, a, d, 3), 1).l * env(t, a, d, 2.6) * 1.5); }); };
const lay = (d, ...L) => { const b = buf(d); for (const [s, at = 0, g = 1] of L) mix(b, s, at, g); return b; };
const arp = (ms, gap, d, r, idx) => lay(gap * ms.length + d, ...ms.map((m, i) => [bell(d, m, r, idx), i * gap, .6]));
/** 名稱 → [產生函式, 音量] */
export const SFX = {
  hit: [() => lay(.12, [thump(.1, 260, 90, .02)], [tick(.05, 1500), 0, .8]), .55],
  crit: [() => lay(.32, [thump(.16, 320, 70, .03)], [tick(.05, 2600), 0, 1], [bell(.3, 88, 2.4, 1.4), 0, .3], [bell(.24, 95, 3.7, 1.2), .012, .2]), .7],
  pop: [() => lay(.16, [bub(.11, 380, 1300), 0, .8], [bub(.08, 620, 1900), .035, .45], [burst(.06, 2400), 0, .35]), .5],
  blip: [() => lay(.24, [tick(.03, 3400), 0, 1], [thump(.14, 520, 120, .02), 0, .7], [bub(.12, 500, 1700), .04, .5], [burst(.12, 3000), 0, .4]), .6],
  gem: [() => lay(.34, [bell(.3, 84, 2, .5, 5), 0, .7], [bell(.22, 96, 2, .3, 6), 0, .25]), .5],
  coin: [() => lay(.4, [bell(.12, 88, 3.5, .6, 5), 0, .5], [bell(.34, 93, 3.5, .6, 5), .06, .6]), .45],
  whip: [() => lay(.32, [swish(.26, 500, 3600, 900, 1.8, .45), 0, 1], [tick(.03, 5200), .1, .5], [bub(.12, 300, 900), .1, .2]), .5],
  snap: [() => lay(.2, [tick(.018, 6200), 0, 1.3], [tick(.05, 1800), .002, .9], [thump(.09, 700, 160, .012), 0, .6]), .6],
  punch: [() => verb(lay(.5, [thump(.42, 230, 44, .035, 2.4), 0, 1], [burst(.16, 5200), 0, .8], [tick(.04, 2900), 0, .8], [burst(.3, 700), .02, .6]), .12, .7, .35), .9],
  harpoon: [() => lay(.28, [swish(.2, 3800, 5200, 1400, 2.2, .12), 0, 1], [bub(.1, 1500, 420), 0, .45], [tick(.02, 3000), 0, .7]), .5],
  chime: [() => verb(arp([86, 90, 93, 98], .05, .7, 2.01, .8), .35, 1.1, .9), .4],
  splat: [() => { const s = svf(); return lay(.45, [make(.4, (t, k) => s(N(), 300 + 900 * Math.abs(Math.sin(t * 34)) * (1 - k), 3).l * env(t, .004, .4) * 1.6)], [bub(.14, 700, 180), 0, .7], [bub(.1, 260, 800), .12, .4]); }, .6],
  zap: [() => { const a = saw(), b = saw(.3), f = svf(); return lay(.36, [make(.3, t => { const j = N() > .3 ? 1 : .25; return clip(f((a(74 + 60 * N()) + b(1170 + 900 * N()) * .6) * j, 900 + 5200 * env(t, .001, .16), 1.2).l * env(t, .001, .28, 4) * 2.2); })], [tick(.02, 7000), 0, 1], [thump(.2, 190, 50, .03), 0, .6]); }, .55],
  boom: [() => verb(lay(.9, [thump(.8, 150, 32, .07, 2.6), 0, 1], [burst(.7, 1700, .7, 4), 0, 1], [burst(.12, 7000), 0, .6], [bub(.3, 120, 420), .18, .3]), .22, 1, .7), .9],
  slam: [() => verb(lay(1.2, [thump(1.1, 120, 26, .1, 3), 0, 1.1], [burst(.9, 1300, .7, 3.4), 0, 1], [swish(.8, 900, 3000, 300, .8, .1), .03, .7]), .3, 1.3, 1), 1],
  dash: [() => lay(.42, [swish(.36, 300, 2100, 400, 1.2, .25), 0, 1], [bub(.16, 260, 800), .06, .35], [bub(.12, 420, 1300), .14, .25]), .6],
  hurt: [() => lay(.4, [thump(.3, 200, 58, .05, 2.4), 0, 1], [brass(.34, [51, 52], 1800, .004), 0, .5], [burst(.1, 3000), 0, .5]), .8],
  alert: [() => verb(lay(.9, [brass(.4, [57, 58, 64], 2600, .01), 0, .7], [brass(.6, [57, 60, 63], 2600, .01), .22, .8]), .25, 1.1, .7), .55],
  whale: [() => { const o = osc(), p = osc(); return verb(make(1.5, (t, k) => { const f = 420 + 380 * Math.sin(k * 5.2) + 24 * Math.sin(t * 38); return (o(f) * .7 + p(f * 2.01) * .3) * Math.sin(k * Math.PI) * .8; }), .5, 1.6, 1.4); }, .5],
  roar: [() => { const a = saw(), b = saw(.4), f = svf(), g = svf(); return verb(make(1.7, (t, k) => { const w = Math.sin(k * Math.PI), x = clip((a(52 + 20 * w) + b(55 + 21 * w)) * (1 + N() * .9) * 1.4); return (f(x, 340 + 500 * w, 2.4).b * 1.4 + g(x, 1100, 3).b * .5) * w; }), .4, 1.6, 1.3); }, .85],
  inhale: [() => { const s = svf(); return make(1.5, (t, k) => s(N(), 200 + 2600 * k * k, 2.4).b * k * k * 2 * (k > .97 ? (1 - k) / .03 : 1)); }, .6],
  level: [() => verb(arp([74, 77, 81, 86, 89], .065, .9, 2, 1.1), .35, 1.2, 1), .55],
  pick: [() => verb(lay(.6, [bell(.5, 81, 2, 1), 0, .7], [bell(.5, 88, 2, .8), .05, .6], [tick(.02, 3000), 0, .5]), .3, 1, .6), .5],
  hover: [() => bell(.09, 93, 2, .3, 6), .2],
  reroll: [() => arp([93, 88, 84, 88, 93], .035, .14, 2, .6), .4],
  heal: [() => verb(arp([81, 85, 88], .07, .5, 2, .4), .35, 1, .7), .45],
  magnet: [() => { const o = osc(), p = osc(); return make(.7, (t, k) => (o(200 * Math.pow(6, k)) + p(301 * Math.pow(6, k)) * .5) * Math.sin(k * Math.PI) * (.6 + .4 * Math.sin(t * 90))); }, .4],
  chest: [() => verb(lay(1.5, [brass(1, [62, 66, 69], 2600, .02), 0, .5], [arp([86, 90, 93, 98, 102], .07, .8, 3, .8), .1, .6], [thump(.3, 140, 60), 0, .7]), .35, 1.2, 1.1), .6],
  prize: [() => verb(lay(.7, [bell(.6, 86, 3, 1), 0, .7], [bell(.6, 93, 3, .8), .03, .5], [thump(.12, 220, 90), 0, .6]), .3, 1, .7), .55],
  evo: [() => verb(lay(2.6, [brass(2, [50, 57, 62, 66, 69], 3600, .04), 0, .8], [arp([74, 78, 81, 86, 90, 93, 98], .08, 1, 3, 1), .05, .5], [thump(.9, 130, 34, .09, 2.4), 0, .8], [burst(1.2, 5200, .7, 3), 0, .35]), .4, 1.4, 1.5), .8],
  ready: [() => verb(lay(.9, [bell(.8, 81, 1.5, 1.6), 0, .6], [bell(.8, 88, 1.5, 1.4), .09, .6], [bell(.8, 93, 1.5, 1.2), .18, .6]), .4, 1.2, 1), .5],
  revive: [() => verb(lay(1.8, [make(.8, (t, k) => N() * k * k * .3), 0, .8], [arp([62, 69, 74, 78, 81, 86], .07, 1, 2, .8), .6, .7]), .4, 1.3, 1.2), .7],
  boss: [() => verb(lay(2.4, [thump(1.6, 90, 28, .16, 3), 0, 1], [brass(2.1, [26, 38, 45, 46], 1500, .03), 0, 1.1], [burst(1, 4200, .7, 3), 0, .4]), .4, 1.6, 1.6), 1],
  bossdown: [() => verb(lay(3, [thump(2.2, 110, 24, .2, 3), 0, 1], [burst(2.4, 5200, .7, 3), 0, .9], [thump(1, 90, 30), .35, .7], [thump(1, 80, 28), .7, .7], [arp([62, 66, 69, 74, 78, 81, 86], .1, 1.4, 2, .8), .8, .45]), .45, 1.6, 1.8), 1],
  fall: [() => { const s = svf(), o = osc(); return verb(make(3.6, (t, k) => (s(N(), 240 + 1500 * Math.sin(k * Math.PI), 1.2).l * 1.3 + o(120 * Math.pow(.4, k)) * .5) * Math.sin(Math.min(1, k * 4) * 1.57) * Math.pow(1 - k, .6)), .3, 1.6, 1); }, .8],
  ultin: [() => verb(lay(1.4, [bell(1, 98, 3.7, 3, 3), 0, .5], [bell(1.1, 93, 5.1, 2, 3), 0, .4], [tick(.05, 8000), 0, 1], [make(1.3, (t, k) => N() * Math.pow(k, 3) * .5), 0, 1]), .4, 1.4, .8), .7],
  ult: [() => verb(lay(2, [thump(1.5, 160, 30, .12, 3), 0, 1.1], [brass(1.7, [38, 50, 57, 62, 65], 3200, .01), 0, .9], [swish(1.3, 300, 4200, 500, .9, .2), 0, .8]), .4, 1.5, 1.4), 1],
  ultend: [() => verb(lay(2.6, [thump(2, 170, 24, .16, 3.4), 0, 1.2], [burst(2, 6500, .7, 3), 0, 1], [brass(1.6, [38, 45, 50, 57], 2400, .005), 0, .7]), .45, 1.6, 1.7), 1],
  down: [() => verb(lay(2.8, [brass(1.1, [62, 65], 900, .1), 0, .5], [brass(1.2, [60, 64], 800, .1), .6, .5], [brass(1.8, [50, 57, 62], 700, .12), 1.2, .7], [thump(1, 80, 30, .1), 0, .8]), .5, 1.6, 1.8), .7],
};
export const renderSfx = n => norm(SFX[n][0]());

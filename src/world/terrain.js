// 地形：台地、斷崖、海溝。每關先算成一張可重複的高度圖，JS 與著色器查的是同一張
import * as THREE from '../../vendor/three.module.min.js';
import { mulberry, seaH, smooth, lerp, TAU } from '../util.js';
export const SPAN = 144;
const N = 512, CELL = SPAN / N;
export const TU = { uTerr: { value: null }, uTerrO: { value: new THREE.Vector2() } };
/** r 大家游動的高度（平滑）、g 真正的海床、b 沒有海溝時的海床、a 台地邊緣 */
export const TERR = `uniform sampler2D uTerr; uniform vec2 uTerrO; vec4 terr(vec2 p){ return textureLod(uTerr,(p-uTerrO)/${SPAN}.,0.); } float lift(vec2 p){ return terr(p).r; }`;
const wrap = i => (i % N + N) % N;
/** 首尾相接的梯度雜訊，size＝一格幾單位（要能整除 SPAN），輸出約 -.7～.7 */
function noise(rng, size) {
  const P = SPAN / size, g = new Float32Array(P * P * 2); for (let i = 0; i < P * P; i++) { const a = rng() * TAU; g[i * 2] = Math.cos(a); g[i * 2 + 1] = Math.sin(a); }
  const dot = (i, j, x, y) => { const k = ((j % P + P) % P * P + (i % P + P) % P) * 2; return g[k] * x + g[k + 1] * y; }, f = t => t * t * t * (t * (t * 6 - 15) + 10);
  return (x, y) => { x /= size; y /= size; const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = f(u), b = f(v); return lerp(lerp(dot(i, j, u, v), dot(i + 1, j, u - 1, v), a), lerp(dot(i, j + 1, u, v - 1), dot(i + 1, j + 1, u - 1, v - 1), a), b); };
}
/** 兩個方向各掃一次；w 給權重就是模糊，沒給就取最大值。邊界先墊好，裡面才不用每次算環繞 */
function sweep(src, r, w) {
  let a = src; const line = new Float32Array(N + r * 2);
  for (const [step, next] of [[1, N], [N, 1]]) { const b = new Float32Array(N * N); for (let l = 0; l < N; l++) { const o = l * next; for (let i = -r; i < N + r; i++) line[i + r] = a[o + wrap(i) * step]; for (let i = 0; i < N; i++) { let v = w ? 0 : -1e9; if (w) for (let k = 0; k <= r * 2; k++) v += line[i + k] * w[k]; else for (let k = 0; k <= r * 2; k++) if (line[i + k] > v) v = line[i + k]; b[o + i * step] = v; } } a = b; }
  return a;
}
const dilate = (s, u) => sweep(s, Math.round(u / CELL));
const blur = (s, u) => { const r = Math.ceil(u * 2.2 / CELL), w = Array.from({ length: r * 2 + 1 }, (_, k) => Math.exp(-(((k - r) * CELL / u) ** 2) / 2)), t = w.reduce((a, b) => a + b); return sweep(s, r, Float32Array.from(w, v => v / t)); };
/** 離等高線多遠（世界單位，正＝內側） */
function toLine(h, level, i, x, y) { const gx = (h[y * N + wrap(x + 1)] - h[y * N + wrap(x - 1)]) / (2 * CELL), gy = (h[wrap(y + 1) * N + x] - h[wrap(y - 1) * N + x]) / (2 * CELL); return (h[i] - level) / Math.max(.014, Math.hypot(gx, gy)); }
/** 每關的長相：steps＝[雜訊門檻, 高度差]、gap＝海溝 */
export const SHAPES = [
  { seed: 11, kind: 'shelf', steps: [[-.20, 2.2], [.13, 2.5], [.33, 2.4]], zero: 1, warp: 5, gap: { size: 48, at: .05, w: [2.8, 7.2], deep: 13 } },
  { seed: 23, kind: 'block', levels: [-2.4, 0, 0, 0, 0, 2.4, 2.4, 4.8], zero: 0, warp: .8, gap: { size: 36, at: .02, w: [2.6, 6.2], deep: 15 } },
  { seed: 37, kind: 'shelf', steps: [[-.26, 1.5], [-.14, 1.3], [.10, 1.6], [.21, 1.5], [.36, 2.2]], zero: 2, warp: 3.4, gap: { size: 36, at: -.03, w: [2.0, 5.2], deep: 10 } },
];
export function build(S) {
  const rng = mulberry(S.seed), big = noise(rng, 36), mid = noise(rng, 18), small = noise(rng, 6), tiny = noise(rng, 3), wx = noise(rng, 24), wy = noise(rng, 24), gA = noise(rng, S.gap.size), gB = noise(rng, 18), wide = noise(rng, 24), keep = noise(rng, 48), ramp = noise(rng, 18);
  const h = new Float32Array(N * N), g = new Float32Array(N * N), sharp = new Float32Array(N * N), sunk = new Float32Array(N * N), lvl = Array.from({ length: 144 }, () => S.levels?.[rng() * S.levels.length | 0] || 0), zero = (S.steps || []).slice(0, S.zero).reduce((a, s) => a + s[1], 0);
  const home = (x, y) => { const a = x > SPAN / 2 ? x - SPAN : x, b = y > SPAN / 2 ? y - SPAN : y; return Math.hypot(a, b); }; // 離出生點多遠：附近留平地
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const X = (x + .5) * CELL, Y = (y + .5) * CELL, i = y * N + x, d = home(X, Y), px = X + wx(X, Y) * S.warp, py = Y + wy(X, Y) * S.warp, rough = small(X, Y) * .07 + tiny(X, Y) * .035;
    h[i] = (big(px, py) * .72 + mid(px, py) * .34 + rough) * smooth(5, 13, d) - (S.kind === 'shelf' ? .03 * (1 - smooth(5, 13, d)) : 0); g[i] = gA(px, py) + gB(px, py) * .30 + rough * .55 - S.gap.at;
    if (S.kind === 'block') { const q = v => (Math.floor(v / 12) % 12 + 12) % 12, bx = X + 6 + rough * 5 + tiny(Y, X) * .3, by = Y + 6 + rough * 4; sharp[i] = d < 8 ? 0 : lvl[q(by) * 12 + q(bx)]; }
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const X = (x + .5) * CELL, Y = (y + .5) * CELL, i = y * N + x, d = home(X, Y); if (S.kind === 'shelf') { let v = -zero; for (const [at, up] of S.steps) v += up * smooth(-.38, .38, toLine(h, at, i, x, y)); sharp[i] = v; }
    const hw = lerp(S.gap.w[0], S.gap.w[1], smooth(-.25, .3, wide(X, Y))) - 9 * (1 - smooth(-.34, -.10, keep(X, Y))) - 12 * (1 - smooth(7.5, 12, d)), e = Math.abs(toLine(g, 0, i, x, y)), k = smooth(.5, 2.2, hw), rag = S.kind === 'block' ? .22 * k : k, a = small(X, Y) * 1.5 * rag, b = tiny(X, Y) * 1.3 * rag, step = (c, half) => smooth(c + half, c - half, e);
    sunk[i] = S.gap.deep * k * (.19 * step(hw + .05 + b * .3, .30) + .26 * step(hw - .62 + a * .7, .26) + .25 * step(hw - 1.35 + b, .28) + .30 * step(hw - 2.05 + a * .5 - b * .4, .32)); // 分四階往下，每一階前後錯開，岩壁才不會像一塊直的布；快收口的地方慢慢變淺，不會冒出單獨的小坑
  }
  const soft = blur(sharp, 1.5), base = sharp.map((v, i) => lerp(v, soft[i], smooth(.12, .26, ramp((i % N + .5) * CELL, ((i / N | 0) + .5) * CELL)))), up = blur(dilate(base, 1.5), 1.05), near = blur(base, .55), lift = up.map((v, i) => Math.max(v, base[i] * .5 + v * .5)), ground = base.map((v, i) => v - sunk[i]);
  const px = new Uint16Array(N * N * 4), H = THREE.DataUtils.toHalfFloat; for (let i = 0; i < N * N; i++) { px[i * 4] = H(lift[i]); px[i * 4 + 1] = H(ground[i]); px[i * 4 + 2] = H(base[i]); px[i * 4 + 3] = H(Math.max(0, base[i] - near[i])); }
  const tex = new THREE.DataTexture(px, N, N, THREE.RGBAFormat, THREE.HalfFloatType); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true; return { lift, ground, base, tex };
}
const made = []; let cur = null;
/** 換成某一關的地形，並把它的出生平地搬到 (ox, oz) */
export function useTerrain(act, ox = 0, oz = 0) { cur = made[act] ||= build(SHAPES[act]); TU.uTerr.value = cur.tex; TU.uTerrO.value.set(ox, oz); }
/** 懸在水裡的時候：大家都在同一個高度，海床在很深的地方看不到 */
const flat = v => new Float32Array(N * N).fill(v), FAR = -60; let water = null;
export function openWater() {
  if (!water) { const H = THREE.DataUtils.toHalfFloat, tex = new THREE.DataTexture(new Uint16Array([H(0), H(FAR), H(0), H(0)]), 1, 1, THREE.RGBAFormat, THREE.HalfFloatType); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.needsUpdate = true; water = { lift: flat(0), ground: flat(FAR), base: flat(0), tex }; }
  cur = water; TU.uTerr.value = water.tex;
}
function at(m, x, z) { const o = TU.uTerrO.value, u = (x - o.x) / CELL - .5, v = (z - o.y) / CELL - .5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, p = (p, q) => m[wrap(j + q) * N + wrap(i + p)]; return lerp(lerp(p(0, 0), p(1, 0), a), lerp(p(0, 1), p(1, 1), a), b); }
/** 游動高度：角色、敵人、特效都加上它 */
export const liftAt = (x, z) => at(cur.lift, x, z);
/** 真正的海床高度（含起伏與海溝） */
export const groundAt = (x, z) => at(cur.ground, x, z) + seaH(x, z);
/** 海溝在這裡有多深；0＝沒有海溝 */
export const depthAt = (x, z) => at(cur.base, x, z) - at(cur.ground, x, z);
export const baseAt = (x, z) => at(cur.base, x, z);

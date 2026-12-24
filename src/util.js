// 小工具：數學、亂數、雜湊
export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export const dampAng = (a, b, k, dt) => a + angDiff(a, b) * (1 - Math.exp(-k * dt));
export const easeOut = t => 1 - (1 - t) ** 3;
export const easeOutBack = (t, s = 1.70158) => 1 + (s + 1) * (t - 1) ** 3 + s * (t - 1) ** 2;
export function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
export const hash2 = (x, y, s = 0) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
/** 走過鏡頭看得到的那塊地（遠處寬、近處窄，見 gfx.reach），pad 是往外多鋪多少 */
export function cells(R, step, pad, fn) {
  const J = Math.ceil((R.down + pad) / step); for (let j = -Math.ceil((R.up + pad) / step); j <= J; j++) { const n = Math.ceil((lerp(R.near, R.far, clamp((R.down - j * step) / (R.up + R.down))) + pad) / step); for (let i = -n; i <= n; i++) fn(i, j); }
}
export const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const pick = arr => arr[Math.random() * arr.length | 0];
/** 海床起伏：JS 與著色器（engine/glsl.js 的 seaH）必須是同一條式子 */
export const seaH = (x, z) => Math.sin(x * .11 + 1.3) * Math.cos(z * .13) * .32 + Math.sin(x * .27 - z * .21) * .12;

// 純數學的合成零件，瀏覽器與 node 都能用
export const SR = 44100, TAU = Math.PI * 2;
export const buf = d => new Float32Array(Math.ceil(d * SR));
/** 狀態變數濾波器：回傳 f(x, 截止頻率, 共振) → { l 低通, b 帶通, h 高通 } */
export function svf() { let a = 0, b = 0; const o = { l: 0, b: 0, h: 0 }; return (x, f, q = .7) => { const g = Math.tan(Math.PI * Math.min(f, 18000) / SR), k = 1 / q, a1 = 1 / (1 + g * (g + k)), v3 = x - b, v1 = a1 * a + g * a1 * v3, v2 = b + g * v1; a = 2 * v1 - a; b = 2 * v2 - b; o.l = v2; o.b = v1; o.h = x - k * v1 - v2; return o; }; }
export function noise(seed = 1) { let s = seed * 2654435761 >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 2147483648 - 1; }; }
export const env = (t, a, d, c = 4) => t < 0 ? 0 : t < a ? t / a : Math.exp(-(t - a) / d * c);
/** 抗鋸齒鋸齒波 */
export function saw(p0 = 0) { let p = p0; return f => { const d = f / SR; p += d; if (p >= 1) p -= 1; let v = 2 * p - 1; if (p < d) { const t = p / d; v -= t + t - t * t - 1; } else if (p > 1 - d) { const t = (p - 1) / d; v -= t * t + t + t + 1; } return v; }; }
export const osc = (p0 = 0) => { let p = p0; return (f, m = 0) => { p += f / SR; if (p > 1) p -= 1; return Math.sin((p + m) * TAU); }; };
export const clip = x => Math.tanh(x);
/** 依時間函式填滿緩衝 */
export function make(d, f) { const b = buf(d), n = b.length, fo = Math.min(n, 400); for (let i = 0; i < n; i++) b[i] = f(i / SR, i / n) * Math.min(1, (n - i) / fo); return b; }
export function norm(b, peak = .9) { let m = 1e-6; for (const v of b) m = Math.max(m, Math.abs(v)); for (let i = 0; i < b.length; i++) b[i] *= peak / m; return b; }
/** 把 src 疊進 dst（秒） */
export function mix(dst, src, at = 0, g = 1) { const o = Math.round(at * SR); for (let i = 0; i < src.length && o + i < dst.length; i++) if (o + i >= 0) dst[o + i] += src[i] * g; return dst; }
/** 小空間殘響（單聲道） */
export function verb(b, wet = .25, size = 1, tail = .8) { const out = new Float32Array(b.length + Math.round(tail * SR)); const D = [1116, 1188, 1277, 1356, 1422, 1491].map(v => Math.round(v * size)), L = D.map(n => new Float32Array(n)), z = D.map(() => 0), P = D.map(() => 0), A = [556, 441, 341].map(n => ({ b: new Float32Array(n), i: 0 })), fb = Math.pow(.001, 1200 * size / SR / Math.max(.2, tail)); for (let i = 0; i < out.length; i++) { const x = b[i] || 0; let s = 0; for (let k = 0; k < D.length; k++) { const y = L[k][P[k]]; z[k] = y * .72 + z[k] * .28; L[k][P[k]] = x * .2 + z[k] * fb; P[k] = (P[k] + 1) % D[k]; s += y; } for (const a of A) { const y = a.b[a.i], v = s + y * .5; a.b[a.i] = v; s = y - v * .5; a.i = (a.i + 1) % a.b.length; } out[i] = x + s * wet; } return out; }
export const hz = m => 440 * Math.pow(2, (m - 69) / 12);

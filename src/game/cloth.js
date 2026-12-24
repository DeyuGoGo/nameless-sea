// 斗篷：Verlet 布料＋「理想形狀」的輕拉力，水裡飄得軟，輪廓又永遠好看。畫的時候用 Catmull-Rom 補細
import * as THREE from '../../vendor/three.module.min.js';
import { seaH, clamp } from '../util.js';
const W = 15, H = 17, SU = 6, SV = 3;
export class Cape {
  constructor() {
    this.n = W * H; this.p = new Float32Array(this.n * 3); this.q = new Float32Array(this.n * 3); this.len = 2.2; this.fan = 2.4; this.init = false;
    const cu = this.cu = (W - 1) * SU + 1, cv = this.cv = (H - 1) * SV + 1, g = this.geo = new THREE.BufferGeometry(), uv = [], ix = [];
    for (let j = 0; j < cv; j++) for (let i = 0; i < cu; i++) { uv.push(i / (cu - 1), 1 - j / (cv - 1)); if (i < cu - 1 && j < cv - 1) { const a = j * cu + i; ix.push(a, a + cu, a + 1, a + 1, a + cu, a + cu + 1); } }
    this.pos = new Float32Array(cu * cv * 3); this.nor = new Float32Array(cu * cv * 3); this.tmp = new Float32Array(cu * H * 3);
    const dyn = a => { const b = new THREE.BufferAttribute(a, 3); b.setUsage(THREE.DynamicDrawUsage); return b; };
    g.setAttribute('position', this.aP = dyn(this.pos)); g.setAttribute('normal', this.aN = dyn(this.nor)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    const w = this.wu = [], wv = this.wv = []; const cr = t => [(-t + 2 * t * t - t * t * t) / 2, (2 - 5 * t * t + 3 * t * t * t) / 2, (t + 4 * t * t - 3 * t * t * t) / 2, (t * t * t - t * t) / 2];
    for (let k = 0; k < SU; k++) w.push(cr(k / SU)); for (let k = 0; k < SV; k++) wv.push(cr(k / SV));
  }
  /** 理想形狀：以脖子為中心的扇形。每一直排各朝一個方向，fan＝張開的角度（弧度） */
  goal(i, j, o, t, out) {
    const u = i / (W - 1) * 2 - 1, v = j / (H - 1), up = o.up || 0, neck = u * 1.95, ph = u * this.fan * .5 + Math.sin(v * 2.6 - t * 1.6) * .11 * v, L = this.len * v * (1 - .10 * u * u) * (1 - .8 * up);
    const back = Math.cos(neck) * .47 - .02 + Math.cos(ph) * L, side = Math.sin(neck) * .52 + Math.sin(ph) * L, wave = Math.sin(v * 5.4 - t * 2.3 + u * 1.9) * .19 * v * (1 + this.len * .15) + Math.cos(u * 7.4 + t * .7) * .08 * v * (1.3 + this.len * .12);
    out[0] = o.x + o.bx * back + o.sx * side; out[2] = o.z + o.bz * back + o.sz * side; out[1] = o.y - .06 * Math.abs(u) + wave + .18 * Math.sin(v * 3.14) * (1 - up) + o.lift * v * (1 - .25 * u * u) + this.len * v * .85 * up;
  }
  step(o, t, dt) {
    const p = this.p, q = this.q, g = [0, 0, 0]; if (!this.init) { for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { this.goal(i, j, o, t, g); p.set(g, (j * W + i) * 3); } q.set(p); this.init = true; }
    const f = dt * 60, drag = Math.pow(.90, f);
    for (let j = 0; j < H; j++) { const v = j / (H - 1), k = j === 0 ? 1 : 1 - Math.exp(-dt * (15 * Math.pow(1 - v, 1.6) + 2.7) * o.stiff); for (let i = 0; i < W; i++) { const a = (j * W + i) * 3; this.goal(i, j, o, t, g); for (let c = 0; c < 3; c++) { let x = p[a + c]; const vel = (x - q[a + c]) * drag; q[a + c] = x; if (j) x += clamp(vel, -.6, .6); p[a + c] = x + (g[c] - x) * k; } } }
    const L = this.len / (H - 1), rest = (j) => { const v = j / (H - 1); return (1.7 * (1 - v) + this.len * v * this.fan) / (W - 1) * 1.12; };
    for (let it = 0; it < 3; it++) { for (let j = 1; j < H; j++) for (let i = 0; i < W; i++) this.link((j - 1) * W + i, j * W + i, L * 1.08, j === 1 ? 0 : .5); for (let j = 1; j < H; j++) { const r = rest(j); for (let i = 0; i < W - 1; i++) this.link(j * W + i, j * W + i + 1, r, .5); } }
    for (let a = W * 3; a < p.length; a += 3) { const m = seaH(p[a], p[a + 2]) + .16; if (p[a + 1] < m) p[a + 1] = m; }
  }
  link(a, b, r, wa) { const p = this.p; a *= 3; b *= 3; const x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], d = Math.sqrt(x * x + y * y + z * z) || 1e-6; if (d < r) return; const k = (d - r) / d, wb = 1 - wa; p[a] += x * k * wa; p[a + 1] += y * k * wa; p[a + 2] += z * k * wa; p[b] -= x * k * wb; p[b + 1] -= y * k * wb; p[b + 2] -= z * k * wb; }
  mesh() {
    const { cu, cv, p, tmp, pos, nor } = this, c = (v, m) => v < 0 ? 0 : v > m ? m : v;
    for (let j = 0; j < H; j++) for (let i = 0; i < cu; i++) { const b = i / SU | 0, w = this.wu[i % SU], o = (j * cu + i) * 3; for (let k = 0; k < 3; k++) tmp[o + k] = w[0] * p[(j * W + c(b - 1, W - 1)) * 3 + k] + w[1] * p[(j * W + b) * 3 + k] + w[2] * p[(j * W + c(b + 1, W - 1)) * 3 + k] + w[3] * p[(j * W + c(b + 2, W - 1)) * 3 + k]; }
    for (let j = 0; j < cv; j++) { const b = j / SV | 0, w = this.wv[j % SV], A = c(b - 1, H - 1) * cu * 3, B = b * cu * 3, C = c(b + 1, H - 1) * cu * 3, D = c(b + 2, H - 1) * cu * 3, o = j * cu * 3; for (let i = 0; i < cu * 3; i++) pos[o + i] = w[0] * tmp[A + i] + w[1] * tmp[B + i] + w[2] * tmp[C + i] + w[3] * tmp[D + i]; }
    this.normals(); const t = this.t || 0; // 六道褶，跟裙襬的六個圓弧對齊，像撐開的傘面
    for (let j = 1; j < cv; j++) { const v = j / (cv - 1), a = Math.min(.26, .055 * this.len) * Math.pow(v, 1.05); for (let i = 0; i < cu; i++) { const u = i / (cu - 1), o = (j * cu + i) * 3, d = a * (-Math.cos(u * 37.7 + Math.sin(v * 3 - t * 1.3) * .45) + .32 * Math.sin(u * 75 + v * 4 + t * 1.1)); pos[o] += nor[o] * d; pos[o + 1] += Math.max(-.12, nor[o + 1] * d); pos[o + 2] += nor[o + 2] * d; } }
    this.normals();
    this.aP.needsUpdate = this.aN.needsUpdate = true;
  }
  normals() {
    const { cu, cv, pos, nor } = this, c = (v, m) => v < 0 ? 0 : v > m ? m : v;
    for (let j = 0; j < cv; j++) for (let i = 0; i < cu; i++) { const l = (j * cu + c(i - 1, cu - 1)) * 3, r = (j * cu + c(i + 1, cu - 1)) * 3, u = (c(j - 1, cv - 1) * cu + i) * 3, d = (c(j + 1, cv - 1) * cu + i) * 3, ax = pos[r] - pos[l], ay = pos[r + 1] - pos[l + 1], az = pos[r + 2] - pos[l + 2], bx = pos[d] - pos[u], by = pos[d + 1] - pos[u + 1], bz = pos[d + 2] - pos[u + 2]; let x = by * az - bz * ay, y = bz * ax - bx * az, z = bx * ay - by * ax; const n = Math.sqrt(x * x + y * y + z * z) || 1, o = (j * cu + i) * 3; nor[o] = x / n; nor[o + 1] = y / n; nor[o + 2] = z / n; }
  }
  shift(dx, dz) { for (const A of [this.p, this.q]) for (let i = 0; i < A.length; i += 3) { A[i] += dx; A[i + 2] += dz; } }
  /** 取布上任一點（u 左右、v 上下），給飄帶當根 */
  at(u, v, out) { const i = clamp(u) * (W - 1), a = Math.min(W - 2, i | 0), f = i - a, j = clamp(v) * (H - 1), b = Math.min(H - 2, j | 0), g = j - b, P = this.p; for (let k = 0; k < 3; k++) { const o = (b * W + a) * 3 + k, r = o + W * 3; out[k] = (P[o] * (1 - f) + P[o + 3] * f) * (1 - g) + (P[r] * (1 - f) + P[r + 3] * f) * g; } return out; }
}
/** 一組繩索（腕足、飄帶共用）：每條 S 節 */
export class Strands {
  constructor(count, seg) { this.c = count; this.s = seg; this.p = new Float32Array(count * seg * 3); this.q = this.p.slice(); }
  at(c, i) { return (c * this.s + i) * 3; }
  reset(c, x, y, z, dx, dy, dz) { for (let i = 0; i < this.s; i++) { const a = this.at(c, i); this.p[a] = x + dx * i; this.p[a + 1] = y + dy * i; this.p[a + 2] = z + dz * i; } this.q.set(this.p.subarray(this.at(c, 0), this.at(c, this.s)), this.at(c, 0)); }
  shift(dx, dz) { for (const A of [this.p, this.q]) for (let i = 0; i < A.length; i += 3) { A[i] += dx; A[i + 2] += dz; } }
}

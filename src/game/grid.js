// 鄰近查詢用的格子（以主角為中心），每格 2 單位
const S = 2, N = 48, H = N / 2;
export class Grid {
  constructor() { this.head = new Int32Array(N * N); this.next = new Int32Array(2048); this.x = this.z = 0; this.list = []; }
  build(list, x, z) { this.x = x; this.z = z; this.list = list; this.head.fill(-1); if (this.next.length < list.length) this.next = new Int32Array(list.length * 2); for (let i = 0; i < list.length; i++) { const e = list[i], a = Math.max(0, Math.min(N - 1, ((e.x - x) / S + H) | 0)), b = Math.max(0, Math.min(N - 1, ((e.z - z) / S + H) | 0)), k = b * N + a; e.cell = k; this.next[i] = this.head[k]; this.head[k] = i; } }
  /** 對圓內每個敵人呼叫 f(e, 距離平方)；自動加上敵人半徑 */
  each(x, z, r, f) { const R = r + 2.8, a0 = Math.max(0, ((x - R - this.x) / S + H) | 0), a1 = Math.min(N - 1, ((x + R - this.x) / S + H) | 0), b0 = Math.max(0, ((z - R - this.z) / S + H) | 0), b1 = Math.min(N - 1, ((z + R - this.z) / S + H) | 0); for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) for (let i = this.head[b * N + a]; i >= 0; i = this.next[i]) { const e = this.list[i]; if (e.dead || e.dive > .3 || e.rise > 0) continue; const dx = e.x - x, dz = e.z - z, d = dx * dx + dz * dz, m = r + e.r; if (d < m * m) f(e, d); } }
  /** 同格與右、下鄰格的互推 */
  separate(dt) { const L = this.list, nx = this.next, h = this.head; for (let b = 0; b < N - 1; b++) for (let a = 0; a < N - 1; a++) { const k = b * N + a; for (let i = h[k]; i >= 0; i = nx[i]) { const e = L[i]; for (let q = 0; q < 4; q++) for (let j = q ? h[k + (q === 1 ? 1 : q === 2 ? N : N + 1)] : nx[i]; j >= 0; j = nx[j]) { const o = L[j], dx = o.x - e.x, dz = o.z - e.z, m = (e.r + o.r) * (e.boss || o.boss ? .82 : 1.02), d = dx * dx + dz * dz; if (d >= m * m || d < 1e-6) continue; const l = Math.sqrt(d), p = (m - l) / l * Math.min(1, dt * 9), t = e.mass + o.mass, a1 = o.mass / t, a2 = e.mass / t; e.x -= dx * p * a1; e.z -= dz * p * a1; o.x += dx * p * a2; o.z += dz * p * a2; } } } }
}

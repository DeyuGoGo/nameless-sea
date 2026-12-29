// 寶箱與繞身的櫛水母
import * as THREE from '../../vendor/three.module.min.js';
import { KEEP, litMaterial } from '../engine/glsl.js';
import { Creatures } from '../engine/creatures.js';
import { seaH } from '../util.js';
export class Chests {
  constructor(gfx, model) { this.c = new Creatures(gfx, model, { max: 8, swim: 'fish', amp: 0, gloss: 1, hull: .05, edge: 0xffb030 }); }
  show(L, t) { this.c.begin(); for (const i of L) { const k = Math.min(1, i.t * 2.2), b = Math.abs(Math.sin(i.t * 5)) * Math.max(0, 1 - i.t) * 2; this.c.put(i.x, seaH(i.x, i.z) + 1.05 + b, i.z, 2.7 * k, Math.sin(t * 1.4) * .16, 0, 0, 0, i.t < .15 ? 1 : 0, 0, Math.sin(t * 5) * .025, .8); } this.c.end(); }
}
/** 透明的長鐘形身體，八排梳板在上面跑彩虹 */
export class Combs {
  constructor(gfx) {
    const N = 30, M = 64, p = [], n = [], uv = [], ix = []; for (let i = 0; i <= N; i++) { const t = i / N, y = .62 - t * 1.24, r = .40 * Math.pow(Math.sin(Math.min(1, t * 1.10) * Math.PI * .90), .55) * (1 - t * .1); for (let j = 0; j <= M; j++) { const a = j / M * Math.PI * 2, k = 1 + .05 * Math.cos(a * 8); p.push(Math.cos(a) * r * k, y, Math.sin(a) * r * k); n.push(Math.cos(a), (t < .4 ? .8 - t * 2 : -.1), Math.sin(a)); uv.push(j / M, t); if (i < N && j < M) { const q = i * (M + 1) + j; ix.push(q, q + 1, q + M + 1, q + 1, q + M + 2, q + M + 1); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    this.m = Array.from({ length: 10 }, () => { const m = new THREE.Mesh(g, litMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, ...KEEP, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertex: 'out vec2 u; out vec3 vN,vP; void main(){ vec3 q=position; q.xz*=1.+.12*sin(uTime*7.+modelMatrix[3].x)*smoothstep(.2,-.6,q.y); vec4 w=modelMatrix*vec4(q,1.); w.y+=lift(modelMatrix[3].xz); u=uv; vN=normalize(mat3(modelMatrix)*normal); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragment: 'in vec2 u; in vec3 vN,vP; void main(){ vec3 N=nz(vN),V=normalize(cameraPosition-vP); float f=pow(1.-abs(dot(N,V)),1.6); float row=abs(fract(u.x*8.)-.5)*2.; float comb=smoothstep(.62,.95,row)*smoothstep(.02,.12,u.y)*smoothstep(.96,.8,u.y); float plate=.55+.45*step(.3,fract(u.y*22.-uTime*2.)); vec3 hue=.5+.5*cos(6.283*(u.y*1.4-uTime*1.7+u.x*2.+vec3(0.,.33,.67))); vec3 c=vec3(.55,.75,1.1)*(.10+f*1.1)+hue*hue*comb*plate*3.0; outC=vec4(c,clamp(.10+f*.5+comb*.5,0.,.8)); }' })); m.renderOrder = 40; m.frustumCulled = false; m.visible = false; gfx.scene.add(m); return m; });
  }
  show(w, t) { const P = w?.on > 0 ? w.pts : null; this.m.forEach((m, i) => { const p = P?.[i]; m.visible = !!p; if (!p) return; const s = (w.evo ? 1.45 : 1.15) * p[3]; m.position.set(p[0], p[1], p[2]); m.rotation.set(Math.cos(p[4]) * -.25 - .22, t, Math.sin(p[4]) * .8, 'XZY'); // 前後少傾一點，才不會整隻正對鏡頭變成一顆六角形
      m.scale.setScalar(s); m.updateMatrixWorld(); }); }
}
/** 可重複的焦散紋理：距離場取次近減最近，亮線自然連成網 */
export function causticTex(S = 256, n = 7) {
  const P = []; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) P.push([(x + Math.random()) / n, (y + Math.random()) / n]); const d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let u = x / S, v = y / S; const w = Math.PI * 2; const uu = u + .018 * Math.sin(v * w * 3) + .012 * Math.sin(u * w * 5 + 1), vv = v + .018 * Math.sin(u * w * 3 + 2) + .012 * Math.sin(v * w * 4); let a = 9, b = 9, cx = Math.floor(((uu % 1) + 1) % 1 * n), cy = Math.floor(((vv % 1) + 1) % 1 * n); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const q = P[((cy + j + n) % n) * n + (cx + i + n) % n]; let dx = Math.abs(q[0] - ((uu % 1) + 1) % 1), dy = Math.abs(q[1] - ((vv % 1) + 1) % 1); dx = Math.min(dx, 1 - dx); dy = Math.min(dy, 1 - dy); const e = Math.hypot(dx, dy) * n; if (e < a) { b = a; a = e; } else if (e < b) b = e; } const k = Math.pow(Math.max(0, 1 - (b - a) * 1.25), 3.2), i = (y * S + x) * 4; d[i] = d[i + 1] = d[i + 2] = Math.min(255, k * 255); d[i + 3] = 255; }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

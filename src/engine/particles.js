// 粒子與特效貼片：一次繪製全部。混色用預乘，add=1 是發光、add=0 是實體煙霧
import * as THREE from '../../vendor/three.module.min.js';
import { rnd, TAU } from '../util.js';
import { G, KEEP, FACE } from './glsl.js';
import { TU, TERR } from '../world/terrain.js';
const MAX = 5000;
/** 特效圖集 4×4 的格子編號 */
export const C = { glow: 0, streak: 1, ring: 2, bubble: 3, slash: 4, star: 5, shock: 6, magic: 7, gem: 8, splash: 9, ink: 10, twinkle: 11, spear: 12, whirl: 13, shards: 14, eye: 15 };
export class Particles {
  constructor(scene, atlas) {
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const at = (n, s) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.aP = at('iP', 4); this.aS = at('iS', 4); this.aC = at('iC', 4); this.list = []; this.pool = []; this.im = new Float32Array(2600 * 12); this.imN = 0;
    this.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...TU, tA: { value: atlas }, uFace: G.uFace }, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...KEEP, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
      vertexShader: `${TERR} in vec4 iP,iS,iC; out vec2 vU; out vec4 vC; out float vA;
        void main(){ float cell=mod(iS.w,16.), flat_=step(16.,iS.w); vec2 p=position.xy; float c=cos(iS.z),s=sin(iS.z); vec2 q=p*iS.xy; q=vec2(q.x*c-q.y*s,q.x*s+q.y*c);
          vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),U=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
          vec3 w=iP.xyz+(flat_>.5?vec3(q.x,0.,-q.y):R*q.x+U*q.y); w.y+=lift(iP.xz); vec4 v=viewMatrix*vec4(w,1.); gl_Position=projectionMatrix*v; float big=max(iS.x,iS.y); v.z+=flat_>.5?.7+.24*big:1.2+.5*big; vec4 n=projectionMatrix*v; gl_Position.z=n.z/n.w*gl_Position.w; // 往鏡頭靠一點，才不會被海床切掉
          vU=(vec2(mod(cell,4.),3.-floor(cell/4.))+clamp(uv0(position.xy),.004,.996))/4.; vC=iC; vA=cell<.5?iP.w:iP.w*.62; }`.replace('void main', 'vec2 uv0(vec2 p){ return p+.5; }\nvoid main'),
      fragmentShader: `precision highp float; uniform sampler2D tA; uniform vec4 uFace; in vec2 vU; in vec4 vC; in float vA; out vec4 o; ${FACE}
        void main(){ vec4 t=texture(tA,vU); float a=t.a*vC.a*faceFade(); if(a<.003) discard; o=vec4(vC.rgb*t.r*a, a*(1.-vA)); }` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 50; scene.add(this.mesh);
  }
  /** o: cell x y z vx vy vz s(大小) sx(長度倍率) grow drag grav life c[r,g,b] a add rot spin flat align fadeIn */
  add(o) {
    if (this.list.length >= MAX) return null;
    const p = this.pool.pop() || {};
    p.cell = o.cell || 0; p.x = o.x; p.y = o.y ?? 1; p.z = o.z; p.vx = o.vx || 0; p.vy = o.vy || 0; p.vz = o.vz || 0; p.s = o.s ?? 1; p.sx = o.sx ?? 1; p.sy = o.sy ?? 1; p.grow = o.grow || 0; p.drag = o.drag ?? 0; p.grav = o.grav || 0; p.life = o.life ?? .5; p.t = 0; p.c = o.c || W; p.a = o.a ?? 1; p.add = o.add ?? 1; p.rot = o.rot || 0; p.spin = o.spin || 0; p.flat = o.flat ? 16 : 0; p.align = o.align || 0; p.fin = o.fin || 0; p.pow = o.pow ?? 1; p.follow = o.follow || null; p.wob = o.wob || 0;
    this.list.push(p); return p;
  }
  /** 只畫這一格（投射物、光球這類每格都會重擺的東西） */
  draw(cell, x, y, z, sx, sy, rot, c, a = 1, add = 1, flat = false) { if (this.imN >= 2600) return; const m = this.im, k = this.imN++ * 12; m[k] = x; m[k + 1] = y; m[k + 2] = z; m[k + 3] = add; m[k + 4] = sx; m[k + 5] = sy; m[k + 6] = rot; m[k + 7] = cell + (flat ? 16 : 0); m[k + 8] = c[0]; m[k + 9] = c[1]; m[k + 10] = c[2]; m[k + 11] = a; }
  burst(n, o, sp = 4, up = 1) { for (let i = 0; i < n; i++) { const a = rnd(TAU), v = sp * rnd(.35, 1); this.add({ ...o, vx: Math.cos(a) * v + (o.vx || 0), vz: Math.sin(a) * v + (o.vz || 0), vy: rnd(-.2, 1) * up, s: (o.s ?? 1) * rnd(.6, 1.25), life: (o.life ?? .5) * rnd(.7, 1.2) }); } }
  update(dt, cam) {
    const L = this.list, P = this.aP.array, S = this.aS.array, K = this.aC.array, e = cam.matrixWorldInverse.elements; let n = 0;
    for (let i = 0; i < L.length; i++) {
      const p = L[i]; p.t += dt; if (p.t >= p.life) { p.follow = null; this.pool.push(p); continue; }
      const d = p.drag ? Math.exp(-p.drag * dt) : 1; p.vx *= d; p.vz *= d; p.vy = p.vy * d + p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.spin * dt;
      const k = p.t / p.life, j = n * 4; let s = p.s * (1 + p.grow * (1 - (1 - k) * (1 - k))), a = p.a * Math.pow(1 - k, p.pow) * (p.fin ? Math.min(1, p.t / p.fin) : 1), r = p.rot, sx = p.sx;
      if (p.align) { const ax = p.flat ? p.vx : p.vx * e[0] + p.vy * e[4] + p.vz * e[8], ay = p.flat ? -p.vz : p.vx * e[1] + p.vy * e[5] + p.vz * e[9]; r = Math.atan2(ay, ax); sx *= 1 + Math.hypot(ax, ay) * p.align; }
      const f = p.follow; P[j] = p.x + (f ? f.x : 0) + (p.wob ? Math.sin(p.t * 7 + p.life * 40) * p.wob : 0); P[j + 1] = p.y; P[j + 2] = p.z + (f ? f.z : 0); P[j + 3] = p.add; S[j] = s * sx; S[j + 1] = s * p.sy; S[j + 2] = r; S[j + 3] = p.cell + p.flat; K[j] = p.c[0]; K[j + 1] = p.c[1]; K[j + 2] = p.c[2]; K[j + 3] = a; L[n++] = p;
    }
    L.length = n; for (let i = 0; i < this.imN && n < MAX; i++, n++) { const k = i * 12, j = n * 4; for (let c = 0; c < 4; c++) { P[j + c] = this.im[k + c]; S[j + c] = this.im[k + 4 + c]; K[j + c] = this.im[k + 8 + c]; } } this.imN = 0; this.geo.instanceCount = n; for (const a of [this.aP, this.aS, this.aC]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
  }
  clear() { this.pool.push(...this.list); this.list.length = 0; }
}
const W = [1, 1, 1];

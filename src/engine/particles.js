// 粒子與特效貼片：一次繪製全部。混色用預乘，add=1 是發光、add=0 是實體煙霧
import * as THREE from '../../vendor/three.module.min.js';
import { rnd, TAU } from '../util.js';
import { G, KEEP, FACE, FADE, PURE } from './glsl.js';
import { TU, TERR } from '../world/terrain.js';
const MAX = 5000;
/** 特效圖集 4×4 的格子編號 */
export const C = { glow: 0, streak: 1, ring: 2, bubble: 3, slash: 4, star: 5, shock: 6, magic: 7, gem: 8, splash: 9, ink: 10, twinkle: 11, spear: 12, whirl: 13, shards: 14, eye: 15,
  // 大圖集（5×4，每格 512）：會燒蝕消散、有白熱芯。boom 是六格連續動作，用 flip 播
  cut: 16, blast: 17, fire: 18, crack: 19, strike: 20, geyser: 21, boom: 22, vortex: 28, harpoon: 29, spark: 30, ring2: 31, lash: 32, halo: 33, splash2: 34, ink2: 35 };
const BIG = 16, FLAT = 64;
export class Particles {
  constructor(scene, atlas, atlas2) {
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const at = (n, s) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.aP = at('iP', 4); this.aS = at('iS', 4); this.aC = at('iC', 4); this.aE = at('iE', 2); this.list = []; this.pool = []; this.im = new Float32Array(2600 * 14); this.imN = 0;
    this.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...TU, tA: { value: atlas }, tB: { value: atlas2 }, uNoise: G.uNoise, ...FADE }, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...KEEP, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
      vertexShader: `${TERR} in vec4 iP,iS,iC; in vec2 iE; out vec2 vU,vV; out vec4 vC; out float vA; flat out vec4 vE;
        void main(){ float cf=mod(iS.w,64.), cell=floor(cf+1e-3), flat_=step(64.,iS.w), big_=step(16.,cell); vec2 p=position.xy; float c=cos(iS.z),s=sin(iS.z); vec2 q=p*iS.xy; q=vec2(q.x*c-q.y*s,q.x*s+q.y*c);
          vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),U=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
          vec3 w=iP.xyz+(flat_>.5?vec3(q.x,0.,-q.y):R*q.x+U*q.y); w.y+=lift(iP.xz); vec4 v=viewMatrix*vec4(w,1.); gl_Position=projectionMatrix*v; float big=max(iS.x,iS.y); v.z+=flat_>.5?.7+.24*big:1.2+.5*big; vec4 n=projectionMatrix*v; gl_Position.z=n.z/n.w*gl_Position.w; // 往鏡頭靠一點，才不會被海床切掉
          vec2 uv=clamp(uv0(position.xy),.004,.996); float b=cell-16., b2=min(b+1.,11.); vV=(vec2(mod(b2,5.),3.-floor(b2/5.))+uv)/vec2(5.,4.); vE=vec4(iE,big_,big_*(cf-cell));
          vU=big_>.5?(vec2(mod(b,5.),3.-floor(b/5.))+uv)/vec2(5.,4.):(vec2(mod(cell,4.),3.-floor(cell/4.))+uv)/4.; vC=iC; vA=cell<.5?iP.w:iP.w*.62; }`.replace('void main', 'vec2 uv0(vec2 p){ return p+.5; }\nvoid main'),
      fragmentShader: `precision highp float; uniform sampler2D tA,tB,uNoise; uniform vec4 uFace; in vec2 vU,vV; in vec4 vC; in float vA; flat in vec4 vE; out vec4 o; ${FACE} ${PURE}
        void main(){ vec3 col=mix(vC.rgb,pure(vC.rgb),smoothstep(.0,.3,vA));
          if(vE.z>.5){ float l=texture(tB,vU).r; if(vE.w>.002) l=mix(l,texture(tB,vV).r,smoothstep(.25,.75,vE.w)); // 大圖集：越暗的地方越早被吃掉，最後只剩最亮的筆觸
            float n=texture(uNoise,vU*vec2(.62,.5)).r*.5+texture(uNoise,vU*vec2(1.7,1.4)).r*.5, th=vE.x*1.08, q=l*mix(1.,.45+n*.9,min(1.,vE.x*2.4)), a=smoothstep(th,th+.10+.22*(1.-vE.x),q)*smoothstep(.015,.10,l)*vC.a*faceFade(); if(a<.004) discard;
            float k=clamp((q-th)/(1.-th*.7),0.,1.); vec3 c=col*(.20+.80*k)+(vC.rgb*.45+vec3(.42))*smoothstep(.80,1.,k)*vE.y; o=vec4(c*a,a*(1.-vA)); return; }
          vec4 t=texture(tA,vU); float a=t.a*vC.a*faceFade(); if(a<.003) discard; o=vec4((col*t.r+vC.rgb*.5*smoothstep(.75,1.,t.r)*step(.01,vA))*a, a*(1.-vA)); }` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 50; scene.add(this.mesh);
  }
  /** o: cell x y z vx vy vz s(大小) sx(長度倍率) grow drag grav life c[r,g,b] a add rot spin flat align fadeIn */
  add(o) {
    if (this.list.length >= MAX) return null;
    const p = this.pool.pop() || {};
    p.cell = o.cell || 0; p.x = o.x; p.y = o.y ?? 1; p.z = o.z; p.vx = o.vx || 0; p.vy = o.vy || 0; p.vz = o.vz || 0; p.s = o.s ?? 1; p.sx = o.sx ?? 1; p.sy = o.sy ?? 1; p.grow = o.grow || 0; p.drag = o.drag ?? 0; p.grav = o.grav || 0; p.life = o.life ?? .5; p.t = 0; p.c = o.c || W; p.a = o.a ?? 1; p.add = o.add ?? 1; p.rot = o.rot || 0; p.spin = o.spin || 0; p.flat = o.flat ? FLAT : 0; p.flip = o.flip || 0; p.hot = o.hot ?? 1; p.ero = o.ero ?? 1; p.hold = o.hold ?? .25; p.align = o.align || 0; p.fin = o.fin || 0; p.pow = o.pow ?? 1; p.follow = o.follow || null; p.wob = o.wob || 0;
    this.list.push(p); return p;
  }
  /** 只畫這一格（投射物、光球這類每格都會重擺的東西） */
  draw(cell, x, y, z, sx, sy, rot, c, a = 1, add = 1, flat = false, ero = 0, hot = 1) { if (this.imN >= 2600) return; const m = this.im, k = this.imN++ * 14; m[k] = x; m[k + 1] = y; m[k + 2] = z; m[k + 3] = add; m[k + 4] = sx; m[k + 5] = sy; m[k + 6] = rot; m[k + 7] = cell + (flat ? FLAT : 0); m[k + 12] = ero; m[k + 13] = hot; m[k + 8] = c[0]; m[k + 9] = c[1]; m[k + 10] = c[2]; m[k + 11] = a; }
  burst(n, o, sp = 4, up = 1) { for (let i = 0; i < n; i++) { const a = rnd(TAU), v = sp * rnd(.35, 1); this.add({ ...o, vx: Math.cos(a) * v + (o.vx || 0), vz: Math.sin(a) * v + (o.vz || 0), vy: rnd(-.2, 1) * up, s: (o.s ?? 1) * rnd(.6, 1.25), life: (o.life ?? .5) * rnd(.7, 1.2) }); } }
  update(dt, cam) {
    const L = this.list, P = this.aP.array, S = this.aS.array, K = this.aC.array, E = this.aE.array, e = cam.matrixWorldInverse.elements; let n = 0;
    for (let i = 0; i < L.length; i++) {
      const p = L[i]; p.t += dt; if (p.t >= p.life) { p.follow = null; this.pool.push(p); continue; }
      const d = p.drag ? Math.exp(-p.drag * dt) : 1; p.vx *= d; p.vz *= d; p.vy = p.vy * d + p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.spin * dt;
      const k = p.t / p.life, j = n * 4; let s = p.s * (1 + p.grow * (1 - (1 - k) * (1 - k))), big = p.cell >= BIG, a = p.a * (big ? Math.min(1, (1 - k) * 5) : Math.pow(1 - k, p.pow)) * (p.fin ? Math.min(1, p.t / p.fin) : 1), r = p.rot, sx = p.sx;
      if (p.align) { const ax = p.flat ? p.vx : p.vx * e[0] + p.vy * e[4] + p.vz * e[8], ay = p.flat ? -p.vz : p.vx * e[1] + p.vy * e[5] + p.vz * e[9]; r = Math.atan2(ay, ax); sx *= 1 + Math.hypot(ax, ay) * p.align; }
      const f = p.follow; P[j] = p.x + (f ? f.x : 0) + (p.wob ? Math.sin(p.t * 7 + p.life * 40) * p.wob : 0); P[j + 1] = p.y; P[j + 2] = p.z + (f ? f.z : 0); P[j + 3] = p.add; S[j] = s * sx; S[j + 1] = s * p.sy; S[j + 2] = r; S[j + 3] = p.cell + p.flat + (p.flip ? Math.min(p.flip - 1.01, k * p.flip) : 0); E[n * 2] = big ? Math.max(0, (k - p.hold) / (1 - p.hold)) * p.ero : 0; E[n * 2 + 1] = p.hot; K[j] = p.c[0]; K[j + 1] = p.c[1]; K[j + 2] = p.c[2]; K[j + 3] = a; L[n++] = p;
    }
    L.length = n; for (let i = 0; i < this.imN && n < MAX; i++, n++) { const k = i * 14, j = n * 4; E[n * 2] = this.im[k + 12]; E[n * 2 + 1] = this.im[k + 13]; for (let c = 0; c < 4; c++) { P[j + c] = this.im[k + c]; S[j + c] = this.im[k + 4 + c]; K[j + c] = this.im[k + 8 + c]; } } this.imN = 0; this.geo.instanceCount = n; for (const a of [this.aP, this.aS, this.aC, this.aE]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
  }
  clear() { this.pool.push(...this.list); this.list.length = 0; }
}
const W = [1, 1, 1];

// 第三關的舞台：慢半拍追著主角的聚光燈、頭目戰從地裡升起的鯨魚肋骨、台前一排腳燈
import * as THREE from '../../vendor/three.module.min.js';
import { G, KEEP, COMMON, litMaterial, depthMaterial } from '../engine/glsl.js';
import { instanced } from '../engine/models.js';
import { TAU, lerp, clamp, damp, smooth } from '../util.js';
import { liftAt } from './terrain.js';
const RIBS = 11, LAMPS = 11, RX = 14.6, RZ = 9.6, LEN = 8.6;
/** 一根肋骨：根部粗、往舞台裡彎、尖端收細 */
function ribGeo() {
  const T = 22, R = 9, pos = [], nor = [], uv = [], idx = []; let x = 0, y = 0;
  for (let i = 0; i <= T; i++) {
    const t = i / T, a = -.34 + 1.72 * t * t, r = .60 * (1 - .84 * t ** 1.5) * (1 + .34 * Math.exp(-((t / .10) ** 2))) + .02;
    for (let j = 0; j <= R; j++) { const b = j / R * TAU, c = Math.cos(b), s = Math.sin(b), l = Math.hypot(c / .7, s / 1.2); pos.push(x + Math.cos(a) * c * r * .7, y - Math.sin(a) * c * r * .7, s * r * 1.2); nor.push(Math.cos(a) * c / .7 / l, -Math.sin(a) * c / .7 / l, s / 1.2 / l); uv.push(t, j / R); if (i < T && j < R) { const k = i * (R + 1) + j; idx.push(k, k + 1, k + R + 1, k + 1, k + R + 2, k + R + 1); } }
    x += Math.sin(a) * LEN / T; y += Math.cos(a) * LEN / T;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
const RIB = /* glsl */`in vec4 iA; uniform vec4 uRing; uniform float uDrop; out vec3 vP,vN; out vec2 vUv; flat out float vS;
vec3 rib(){ float c=cos(iA.x), s=sin(iA.x); vec2 b=uRing.xy+vec2(c*${RX},s*${RZ}), d=normalize(vec2(-c*${RX},-s*${RZ})); float k=clamp(uRing.z*1.75-iA.y*.75,0.,1.), e=1.-pow(1.-k,3.)*(1.-k*1.6), z=iA.z; // 中間的先升起
  vec3 p=position*z, n=normal; vec2 w=d*p.x+vec2(-d.y,d.x)*p.z; vUv=uv; vS=iA.w; vN=vec3(d*n.x+vec2(-d.y,d.x)*n.z,n.y).xzy; float h=seaH(b); return vec3(b.x+w.x,h-.5-(1.-e)*9.+p.y-uDrop-step(k,.001)*40.,b.y+w.y); }`;
const DIR = 'vec3(.20,1.,-.40)';
export class Stage {
  constructor(gfx, root, uDrop) {
    this.lamps = Array.from({ length: LAMPS }, () => ({ x: 0, z: 0, k: 0 })); this.ring = new THREE.Vector4(0, 0, 0, 0); this.goal = 0; this.x = this.z = this.vx = this.vz = 0; this.t = 0; this.k2 = 0;
    const I = instanced(ribGeo(), RIBS, { iA: 4 }); for (let i = 0; i < RIBS; i++) { const u = i / (RIBS - 1); I.arr.iA.array.set([-Math.PI * lerp(-.10, 1.10, u), Math.abs(u - .5) * 2, lerp(.92, 1.10, i * .618 % 1) * (1 - .16 * Math.abs(u - .5) * 2), i * .37 % 1], i * 4); } I.flush(RIBS);
    const un = { uRing: { value: this.ring }, uDrop }; this.m = new THREE.Mesh(I.g, litMaterial({ uniforms: un, vertex: RIB + 'void main(){ vP=rib(); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }', side: THREE.DoubleSide,
      fragment: `in vec3 vP,vN; in vec2 vUv; flat in float vS; void main(){ vec3 N=nz(vN), V=normalize(cameraPosition-vP); float t=vUv.x, up=vP.y-seaH(vP.xz); if(up<vnoise(vP.xz*2.4)*.3-.1) discard;
      float g=vnoise(vec2(vUv.y*22.+vS*40.,t*7.)), pit=smoothstep(.62,.80,vnoise(vec2(vUv.y*9.+vS*70.,t*34.))), crackL=smoothstep(.06,.0,abs(vnoise(vec2(vUv.y*5.+vS*20.,t*15.))-.5));
      if(vS>.72&&t>.50+.14*vnoise(vec2(vUv.y*8.,vS*90.))) discard; /* 有幾根是斷的 */
      vec3 a=1.25*mix(vec3(.30,.22,.20),mix(vec3(.66,.53,.42),vec3(.95,.88,.76),smoothstep(.2,.9,t)),smoothstep(-.1,1.6,up))*(.72+.45*g)*(1.-.45*pit)*(1.-.35*crackL); rimK=.8;
      vec3 c=shade(a,N,V,vP,.25,.1); c*=mix(.30,1.,smoothstep(.10,.42,abs(dot(N,V)))); c*=mix(.35,1.,smoothstep(.0,1.3,up)); outC=vec4(fogged(c,vP)*uDim,0.); }` })); this.m.frustumCulled = false; this.m.visible = false; root.add(this.m); gfx.cast(this.m, depthMaterial(RIB + 'void main(){ gl_Position=projectionMatrix*viewMatrix*vec4(rib(),1.); }', un, { side: THREE.DoubleSide }));
    this.beam(root);
  }
  /** 看得見的光柱：從舞台頂上斜斜打下來 */
  beam(root) {
    const I = instanced(new THREE.PlaneGeometry(1, 1, 1, 8), 2, { iA: 4 }); I.arr.iA.array.set([0, 0, 0, 0, 1, 0, 0, 0]); I.flush(2);
    this.b = new THREE.Mesh(I.g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...KEEP, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { ...G }, vertexShader: COMMON + `in vec4 iA; out vec2 v; flat out vec3 col; void main(){ int i=int(iA.x); vec4 S=uSpot[i]; float y=position.y+.5; vec3 p=vec3(S.x,uSpotC[i].w,S.y-1.6)+${DIR}*y*13.; p.x+=position.x*2.*mix(S.z*.97,.5,pow(y,.85)); v=vec2(position.x*2.,y); col=uSpotC[i].rgb*S.w; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: COMMON + 'in vec2 v; flat in vec3 col; out vec4 o; void main(){ float w=mix(7.,1.,v.y), e=smoothstep(1.,.35,abs(v.x)), n=vnoise(vec2(v.x*w*.42+uTime*.10,v.y*3.-uTime*.22))*.55+vnoise(vec2(v.x*2.1+3.,v.y*.5+uTime*.04))*.45; o=vec4(col*vec3(1.05,.80,1.10)*e*(.62+.50*n)*smoothstep(.0,.34,v.y)*mix(1.,1.7,v.y)*smoothstep(1.,.86,v.y)*.058*uDim,1.); }' })); this.b.frustumCulled = false; this.b.renderOrder = 55; this.b.visible = false; root.add(this.b);
  }
  mood(on, x, z) { this.on = on; this.t = 0; this.x = x; this.z = z; this.vx = this.vz = 0; this.ring.z = this.goal = this.k2 = 0; this.b.visible = on; this.m.visible = false; for (const s of G.uSpot.value) s.w = 0; for (const l of this.lamps) l.k = 0; }
  /** foe 頭目、dark 女王關燈的程度、go 可以開燈了（落地之後） */
  update(dt, x, z, foe, dark, go) {
    if (!this.on) return; if (go) this.t += dt; const t = this.t, on = t < .35 ? 0 : t < .43 ? .9 : t < .60 ? .08 : t < .68 ? .8 : t < .84 ? .2 : 1, off = 1 - smooth(.12, .5, dark); // 開燈時先閃兩下
    const first = foe && foe.rise > .35, tx = first ? foe.x : x, tz = first ? foe.z + .8 : z, h = Math.min(dt, .033), w = first ? 6 : 3.4; this.vx += ((tx - this.x) * w * w - this.vx * 1.5 * w) * h; this.vz += ((tz - this.z) * w * w - this.vz * 1.5 * w) * h; this.x += this.vx * h; this.z += this.vz * h;
    if (Math.hypot(tx - this.x, tz - this.z) > 14) { this.x = tx; this.z = tz; this.vx = this.vz = 0; }
    this.k2 = damp(this.k2, foe && !first ? 1 : 0, 3, dt); const [A, B] = G.uSpot.value, [a, b] = G.uSpotC.value; A.set(this.x, this.z, 7.4, on * off); a.set(1.55, 1.30, 1.12, liftAt(this.x, this.z)); if (foe) this.fx = foe.x, this.fz = foe.z; B.set(this.fx || 0, (this.fz || 0) + .6, 6.2, this.k2 * off); b.set(.42, .66, 1.45, liftAt(B.x, B.y)); this.ribs(dt, x, z, foe, dark);
  }
  ribs(dt, x, z, foe, dark) {
    const r = this.ring; if (foe && r.z <= 0) { r.x = x; r.y = z - 1.6; this.goal = 1; } if (!foe || Math.hypot((x - r.x) / 1.2, z + 1 - r.y) > 11) this.goal = 0; r.z = clamp(r.z + dt * (this.goal ? .75 : -1.6), 0, 1); this.m.visible = r.z > 0;
    this.lamps.forEach((l, i) => { const a = Math.PI * lerp(.06, .94, i / (LAMPS - 1)); l.x = r.x + Math.cos(a) * RX * .86; l.z = r.y + Math.sin(a) * RZ * .98; l.k = damp(l.k, r.z > .55 + Math.abs(i - 5) * .06 ? 1 - .85 * dark : 0, 9, dt); });
  }
}

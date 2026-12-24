// 水裡會動的小東西：隨水流擺的海草、從地縫冒上來的氣泡、鏡頭前失焦的浮游物
import * as THREE from '../../vendor/three.module.min.js';
import { G, KEEP, COMMON, litMaterial, depthMaterial } from '../engine/glsl.js';
import { instanced } from '../engine/models.js';
import { hash2, lerp, clamp, cells } from '../util.js';
import { TU, groundAt } from './terrain.js';
const MAX = 1300, STEP = 1.25, SEG = 5, VENTS = 48, PER = 9, MOTES = 46;
/** 爆炸推出去的水流：x、z、經過幾秒、力道 */
const GUST = { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 9, 0)) }; let last = 0;
export const gust = (x, z, k) => { last = (last + 1) % 4; GUST.value[last].set(x, z, 0, k); };
/** 每一格圖的高度：長草、海帶、矮叢、羽狀、觸手、高的 */
const TALL = [1.25, 1.35, .72, .95, .82, 2.0];
const SHAPE = /* glsl */`in vec4 iA,iB; uniform vec4 uGust[4]; uniform float uDrop; out vec2 vUv; out vec3 vL,vA,vB; flat out vec2 vK;
vec3 weed(){
  float s=iA.w*TALL_(int(iB.x)), k=uv.y, ph=iA.x*.50+iA.z*.32, w=sin(uTime*1.25-ph)*.60+sin(uTime*2.7-ph*2.3+iB.z*6.)*.20+.22; vec2 f=vec2(w*.60,.20*sin(uTime*1.6+iB.z*9.));
  vec2 d=iA.xz-uHero.xz; float r=length(d); f+=d/max(r,.15)*smoothstep(2.4,.3,r)*1.25; // 主角游過會被撥開
  for(int i=0;i<4;i++){ vec4 g=uGust[i]; if(g.w<=0.||g.z>1.6) continue; vec2 e=iA.xz-g.xy; float q=length(e), a=q-g.z*24.; f+=e/max(q,.2)*g.w*exp(-a*a*.06)*exp(-g.z*2.)*1.6; }
  f*=min(1.,1.5/max(length(f),.01)); float b=k*k*s, c=cos(iB.z*1.3-.65), z=sin(iB.z*1.3-.65); vec3 p=vec3((uv.x-.5)*s*iB.y,0.,0.); p=vec3(p.x*c,0.,p.x*z);
  p+=vec3(f.x*b*.62,k*s*.98-dot(f,f)*b*.16,-k*s*.40+f.y*b*.62); return p+iA.xyz-vec3(0.,uDrop+hole(iA.xz),0.); }`.replace('TALL_(int(iB.x))', `(iB.x<.5?${TALL[0]}:iB.x<1.5?${TALL[1]}:iB.x<2.5?${TALL[2].toFixed(2)}:iB.x<3.5?${TALL[3]}:iB.x<4.5?${TALL[4]}:${TALL[5].toFixed(1)})`);
const CELLUV = 'vUv=vec2((mod(iB.x,3.)+mix(.015,.985,uv.x))/3.,1.-(floor(iB.x/3.)+1.-uv.y)/2.);';
const VERT = SHAPE + `void main(){ vec3 P=weed(); ${CELLUV} rimK=0.; vec3 V=normalize(cameraPosition-P), H=uHero+vec3(0.,1.1,0.)-cameraPosition; float hl=length(H); vK.y=farK(iA.xyz); vK.x=smoothstep(-.4,.5,hl-dot(iA.xyz-cameraPosition,H/hl))*smoothstep(2.6,1.2,length((iA.xz-uHero.xz)*vec2(1.,.8)));
  vL=shade(vec3(1.),normalize(vec3(.1,.9,.45)),V,P,0.,.5)*mix(.26,1.06,smoothstep(0.,.9,uv.y))*iB.w; vA=fogged(vec3(0.),P); vB=fogged(vec3(1.),P)-vA; gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`;
const vn = (x, z, s) => { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return lerp(lerp(hash2(i, j, s), hash2(i + 1, j, s), a), lerp(hash2(i, j + 1, s), hash2(i + 1, j + 1, s), a), b); };
export class Weeds {
  constructor(gfx, root, tex, uDrop) {
    this.tex = tex; this.cx = this.cz = 1e9; this.uT = { value: tex[0] }; const q = new THREE.PlaneGeometry(1, 1, 1, SEG), u = { tW: this.uT, uGust: GUST, uDrop }; this.I = instanced(q, MAX, { iA: 4, iB: 4 });
    this.m = new THREE.Mesh(this.I.g, litMaterial({ uniforms: u, vertex: VERT, side: THREE.DoubleSide, transparent: true, ...KEEP, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      fragment: 'uniform sampler2D tW; in vec2 vUv; in vec3 vL,vA,vB; flat in vec2 vK; void main(){ vec4 t=texture(tW,vUv); float a=smoothstep(.30,.62,t.a)*(1.-vK.x*.72)*vK.y; if(a<.05) discard; vec3 c=mix(vec3(dot(t.rgb,vec3(.3,.5,.2))),t.rgb,uMute.x)*uMute.y*vL; outC=vec4((c*vB+vA)*uDim,a); }' }));
    this.m.frustumCulled = false; this.m.renderOrder = 1; root.add(this.m); gfx.cast(this.m, depthMaterial(SHAPE + `void main(){ vec3 P=weed(); ${CELLUV} gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`, u, { side: THREE.DoubleSide }, 'uniform sampler2D tW; in vec2 vUv; void main(){ if(texture(tW,vUv).a<.5) discard; o=vec4(1.); }'));
    this.bubbles(root, uDrop); this.motes(root);
  }
  mood(act) { this.uT.value = this.tex[act]; this.act = act; this.cx = 1e9; this.mu.uCol.value.setRGB(...[[.16, .26, .26], [.13, .20, .34], [.42, .16, .07]][act]); this.bu.uCol.value.setRGB(...[[.55, .85, .9], [.45, .65, 1.05], [1.0, .62, .42]][act]); }
  update(dt, x, y, z, R) {
    for (const g of GUST.value) g.z += dt; this.mu.uC.value.set(x, y, z); const o = TU.uTerrO.value, cx = Math.round((x - o.x) / 5), cz = Math.round((z - o.y) / 5); this.bu.uC.value.set(x, z, R.up, R.down); if (cx === this.cx && cz === this.cz && R === this.R) return; this.cx = cx; this.cz = cz; this.R = R; this.plant(Math.round(cx * 5 / STEP), Math.round(cz * 5 / STEP), o, R);
  }
  /** 照世界座標雜湊種：成片的草地、崖邊往下垂的、崖腳的高草 */
  plant(cx, cz, o, reach) {
    const L = [], V = [], s = this.act * 131 + 400, R = STEP; cells(reach, STEP, 6, (i, j) => {
      const gx = cx + i, gz = cz + j, h = hash2(gx, gz, s), wx = (gx + hash2(gx, gz, s + 1) - .5) * R, wz = (gz + hash2(gx, gz, s + 2) - .5) * R, x = o.x + wx, z = o.y + wz; if (Math.abs(wx) + Math.abs(wz) < 2.5) return;
      const patch = vn(wx / 5.2, wz / 4.2, s + 3), y = groundAt(x, z), n = [groundAt(x + .95, z), groundAt(x - .95, z), groundAt(x, z + .95), groundAt(x, z - .95)], lip = y - Math.min(...n) > 1, foot = Math.max(...n) - y > 1;
      if (h > (lip ? .80 : foot ? .62 : patch > .60 ? .92 : patch > .54 ? .26 : .02)) return; const lv = [groundAt(x + .28, z), groundAt(x - .28, z), groundAt(x, z + .28)]; if (Math.max(...lv, y) - Math.min(...lv, y) > .5) return;
      const k = hash2(gx, gz, s + 4), kind = lip ? (k < .45 ? 2 : k < .75 ? 3 : 4) : foot ? (k < .35 ? 1 : k < .6 ? 5 : 0) : k < .52 ? 0 : k < .78 ? 2 : k < .88 ? 3 : k < .96 ? 1 : 4; L.push([x, y - .05, z, lerp(.78, 1.22, hash2(gx, gz, s + 5)), kind, k * 97 % 1 > .5 ? 1 : -1, hash2(gx, gz, s + 6), lerp(.70, 1.05, hash2(gx, gz, s + 7))]);
      if (!lip && !foot && hash2(gx, gz, s + 8) < .045 && V.length < VENTS) V.push([x, y, z, hash2(gx, gz, s + 9)]);
    });
    L.sort((a, b) => a[2] - b[2]); const n = Math.min(MAX, L.length), A = this.I.arr.iA.array, B = this.I.arr.iB.array; for (let i = 0; i < n; i++) { const w = L[i]; A.set(w.slice(0, 4), i * 4); B.set(w.slice(4), i * 4); } this.I.flush(n);
    const C = this.B.arr.iA.array, D = this.B.arr.iB.array; V.forEach((v, i) => { for (let k = 0; k < PER; k++) { const j = (i * PER + k) * 4; C.set(v, j); D.set([k / PER, hash2(i, k, 5), hash2(i, k, 6), hash2(i, k, 7)], j); } }); this.B.flush(V.length * PER);
  }
  /** 一串一串往上冒的氣泡 */
  bubbles(root, uDrop) {
    this.B = instanced(new THREE.PlaneGeometry(1, 1), VENTS * PER, { iA: 4, iB: 4 }); this.bu = { ...G, uDrop, uCol: { value: new THREE.Color(1, 1, 1) }, uC: { value: new THREE.Vector4() } };
    const m = new THREE.Mesh(this.B.g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, ...KEEP, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: this.bu, vertexShader: COMMON + `in vec4 iA,iB; uniform float uDrop; uniform vec4 uC; out vec2 v; out float a; void main(){ float T=3.2+iA.w*1.6, k=fract(uTime/T+iB.x*.42+iA.w), y=k*T*(1.5+iB.y*.7), s=mix(.05,.17,iB.z*iB.z)*(1.+k*.9); vec3 p=vec3(iA.x+sin(uTime*3.+iB.w*40.)*.07*(1.+k*2.)+(iB.y-.5)*.5*k,iA.y+y-uDrop-hole(iA.xz),iA.z+cos(uTime*2.6+iB.y*40.)*.05+(iB.w-.5)*.4*k); a=smoothstep(0.,.05,k)*smoothstep(1.,.78,k)*step(uFall.w,.01)*smoothstep(uC.w+2.5,uC.w-1.5,iA.z-uC.y); v=position.xy*2.; vec4 m=viewMatrix*vec4(p,1.); m.xy+=position.xy*s*2.; gl_Position=projectionMatrix*m; }`,
      fragmentShader: 'precision highp float; uniform vec3 uCol; in vec2 v; in float a; out vec4 o; void main(){ float r=length(v); if(r>1.) discard; float ring=smoothstep(.62,.88,r)*smoothstep(1.,.90,r), hi=smoothstep(.26,.0,length(v-vec2(-.36,.40))), lo=smoothstep(.5,.0,length(v-vec2(.34,-.42)))*.25; o=vec4(uCol*(ring*(.45+.55*smoothstep(-.6,.9,v.y-v.x*.4))+hi*1.3+lo+.05)*a,1.); }' }));
    m.frustumCulled = false; m.renderOrder = 54; root.add(m);
  }
  /** 靠近鏡頭、失焦的浮游物：跟著世界移動，遠近才分得出來 */
  motes(root) {
    const I = instanced(new THREE.PlaneGeometry(1, 1), MOTES, { iA: 4 }); for (let i = 0; i < MOTES; i++) I.arr.iA.array.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4); I.flush(MOTES); this.mu = { uTime: G.uTime, uC: { value: new THREE.Vector3() }, uCol: { value: new THREE.Color(1, 1, 1) } };
    const m = new THREE.Mesh(I.g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, depthTest: false, ...KEEP, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: this.mu, vertexShader: 'in vec4 iA; uniform vec3 uC; uniform float uTime; out vec2 v; out float a; void main(){ float d=mix(7.,17.,iA.z); vec2 B=vec2(1.7,1.05)*d; vec2 p=iA.xy*B+vec2(-uC.x+uTime*(.10+iA.w*.12)+sin(uTime*.4+iA.w*30.)*.3,uC.z*.643-uTime*.09+cos(uTime*.33+iA.w*20.)*.2); p=mod(p,B)-B*.5; float s=mix(.05,.19,iA.w*iA.w)*mix(1.4,.6,iA.z); a=(.45+.55*sin(uTime*.6+iA.w*40.))*smoothstep(.5,.40,abs(p.x/B.x))*smoothstep(.5,.40,abs(p.y/B.y)); v=position.xy*2.; gl_Position=projectionMatrix*vec4(p+position.xy*s*2.,-d,1.); }',
      fragmentShader: 'precision highp float; uniform vec3 uCol; in vec2 v; in float a; out vec4 o; void main(){ float r=length(v); o=vec4(uCol*smoothstep(1.,.72,r)*(.35+.65*smoothstep(.3,.86,r))*max(a,0.)*.42,1.); }' }));
    m.frustumCulled = false; m.renderOrder = 61; root.add(m);
  }
}

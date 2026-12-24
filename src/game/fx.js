// 特效工具箱：傷害數字、光帶（鞭子與閃電）、墨灘、地面預警、爆點
import * as THREE from '../../vendor/three.module.min.js';
import { gust } from '../world/weeds.js';
import { C } from '../engine/particles.js';
import { G, KEEP, FACE, flashLight, litMaterial } from '../engine/glsl.js';
import { TU, TERR, liftAt } from '../world/terrain.js';
import { rnd, TAU, seaH, clamp, easeOut } from '../util.js';
const LV = 14000, NV = 900;
/** 面向鏡頭的光帶：給一串點就畫一條，每格重建 */
class Lines {
  constructor(scene) {
    this.p = new Float32Array(LV * 3); this.c = new Float32Array(LV * 4); this.u = new Float32Array(LV * 3); const g = this.g = new THREE.BufferGeometry(), ix = new Uint16Array(LV * 3); for (let i = 0; i < LV / 2 - 1; i++) ix.set([i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2], i * 6);
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aC', new THREE.BufferAttribute(this.c, 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aU', new THREE.BufferAttribute(this.u, 3).setUsage(THREE.DynamicDrawUsage)); g.setIndex(new THREE.BufferAttribute(ix, 1));
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...TU, uFace: G.uFace }, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...KEEP, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: TERR + ' in vec4 aC; in vec3 aU; out vec4 c; out vec3 u; void main(){ c=aC; u=aU; gl_Position=projectionMatrix*viewMatrix*vec4(position+vec3(0.,lift(position.xz),0.),1.); }',
      fragmentShader: 'precision highp float; uniform vec4 uFace; in vec4 c; in vec3 u; out vec4 o; ' + FACE + ' void main(){ float e=1.-abs(u.y); float b=u.z>0.?smoothstep(.75,.15,length(vec2((fract(u.x)-.5)*2.,u.y))):0.; float core=smoothstep(.70,1.,e); float a=smoothstep(0.,.5,e)*c.a*faceFade(); vec3 k=c.rgb*(.22+1.35*smoothstep(.25,.75,e))+(c.rgb*.9+.55)*core+b*(c.rgb+.5)*1.6; o=vec4(k*a,a*.35); }' })); this.m.frustumCulled = false; this.m.renderOrder = 52; scene.add(this.m); this.n = 0; this.cam = new THREE.Vector3(0, .643, .766);
  }
  /** pts: [x,y,z,...]；w、a 可為函式 f(0..1) */
  add(pts, w, c, a = 1, beads = 0) {
    const n = pts.length / 3; if (n < 2 || this.n + n * 2 + 4 > LV) return; const { p, c: K, u, cam } = this; let o = this.n;
    const put = (x, y, z, al, uu, e) => { const i = o * 3, j = o * 4; p[i] = x; p[i + 1] = y; p[i + 2] = z; K[j] = c[0]; K[j + 1] = c[1]; K[j + 2] = c[2]; K[j + 3] = al; u[i] = uu; u[i + 1] = e; u[i + 2] = beads ? 1 : 0; o++; };
    if (o) { const q = this.end; for (const v of [q, q, pts, pts]) put(v[0], v[1], v[2], 0, 0, 0); } // 用中心點接頭，面積才會是零
    this.end = pts.slice(-3);
    for (let i = 0; i < n; i++) { const a0 = Math.max(0, i - 1) * 3, b0 = Math.min(n - 1, i + 1) * 3, dx = pts[b0] - pts[a0], dy = pts[b0 + 1] - pts[a0 + 1], dz = pts[b0 + 2] - pts[a0 + 2]; let sx = dy * cam.z - dz * cam.y, sy = dz * cam.x - dx * cam.z, sz = dx * cam.y - dy * cam.x; const f = i / (n - 1), l = Math.hypot(sx, sy, sz) || 1, r = (typeof w === 'function' ? w(f) : w) / l; for (const e of [-1, 1]) put(pts[i * 3] + sx * r * e, pts[i * 3 + 1] + sy * r * e, pts[i * 3 + 2] + sz * r * e, typeof a === 'function' ? a(f) : a, f * beads, e); }
    this.n = o;
  }
  flush() { this.g.setDrawRange(0, Math.max(0, this.n / 2 - 1) * 6); for (const k of ['position', 'aC', 'aU']) { const a = this.g.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, this.n * a.itemSize); a.needsUpdate = true; } this.m.visible = this.n > 0; this.n = 0; }
}
/** 一般白、暴擊橘、補血綠、受傷紅 */
const ROWS = [['#ffffff', '#fff7e6', '#e7d5b4', '#1c1420'], ['#fff6c8', '#ff9a3c', '#e0243c', '#2a0410'], ['#e8fff0', '#7df0a8', '#1fa86a', '#032014'], ['#fff', '#ffb0b8', '#ff3a55', '#30020c']];
const SUM = .5;
class Numbers {
  constructor(scene) {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const c = cv.getContext('2d'); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    ROWS.forEach((r, j) => { for (let i = 0; i < 12; i++) { c.save(); c.translate(i * 80 + 42, j * 128 + 66); c.transform(1, 0, -.16, 1, 0, 0); c.font = '96px Anton, Impact, sans-serif'; const t = '0123456789+!'[i], g = c.createLinearGradient(0, -48, 0, 48); g.addColorStop(.1, r[0]); g.addColorStop(.5, r[1]); g.addColorStop(.95, r[2]); c.strokeStyle = r[3]; c.lineWidth = 15; c.strokeText(t, 0, 4); c.fillStyle = g; c.fillText(t, 0, 4); c.restore(); } });
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.NoColorSpace; tx.anisotropy = 4; const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(NV * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(NV * 4), 4); g.setAttribute('iA', this.a); g.setAttribute('iB', this.b); this.list = [];
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthTest: false, depthWrite: false, uniforms: { ...TU, t: { value: tx } }, vertexShader: TERR + ' in vec4 iA,iB; out vec2 v; out float a; void main(){ vec4 m=viewMatrix*vec4(iA.xyz+vec3(0.,lift(iA.xz),0.),1.); m.xy+=(vec2(iB.x,0.)+(position.xy-vec2(.5,.5))*vec2(.72,1.1))*iA.w; float d=mod(iB.y,16.),r=floor(iB.y/16.); v=vec2((d*80.+position.x*80.+2.)/1024.,1.-(r*128.+(1.-position.y)*128.)/512.); a=iB.z; gl_Position=projectionMatrix*m; a*=smoothstep(.86,.74,gl_Position.y/gl_Position.w); }', fragmentShader: 'precision highp float; uniform sampler2D t; in vec2 v; in float a; out vec4 o; void main(){ vec4 c=texture(t,v); o=vec4(c.rgb,c.a*a); if(o.a<.01) discard; }' })); m.frustumCulled = false; scene.add(m); this.m = m;
  }
  add(x, y, z, v, kind = 0, big = 1) { this.list.push({ x: x + rnd(-.1, .1), y, z, v, s: String(Math.max(1, Math.round(v))), k: kind, t: 0, age: 0, big, vx: rnd(-.12, .12), pre: kind === 2 ? 10 : -1 }); }
  grow(d, v, crit) { d.v += v; d.s = String(Math.round(d.v)); if (crit && !d.k) { d.k = 1; d.big = 1.15; d.t = 0; } else d.t = Math.min(d.t, .09); }
  /** 同一隻、或擠在一起的，都加在同一個數字上，最多累加 SUM 秒；同時最多 7 個一般＋5 個暴擊 */
  stack(e, v, crit, quiet) {
    if (e.nd && e.nd.e === e && e.nd.t < .36 && e.nd.age < SUM) return this.grow(e.nd, v, crit); let n = 0, m = 0;
    for (const d of this.list) { if (d.k > 1) continue; d.k ? m++ : n++; if (!e.boss && d.t < .2 && d.age < SUM && Math.abs(d.x - e.x) < 1.2 && Math.abs(d.z - e.z) < 1) return this.grow(d, v, crit); }
    if (crit ? m >= 5 : n >= 7 || quiet && n > 3) return; const big = (crit ? 1.15 : .58) * (e.boss ? 1.3 : 1), up = (x, y, z, k) => (y + liftAt(x, z) + (k ? 1.5 : .8)) * .77 - z * .64, wide = Math.max(3, String(Math.round(v)).length) * .15 * big; let y = e.y + e.r + .25; // up：停下來時在畫面上多高
    for (let i = 0; i < 5; i++) { const me = up(e.x, y, e.z, crit), at = d => up(d.x, d.y, d.z, d.k), d = this.list.find(d => d.t < .6 && Math.abs(d.x - e.x) < wide + Math.max(3, d.s.length) * .15 * d.big + .2 && Math.abs(at(d) - me) < .31 * (big + d.big)); if (!d) break; y += (at(d) - me + .33 * (big + d.big)) / .77; } // 會疊到別的數字就往上排
    this.add(e.x, y, e.z, v, crit ? 1 : 0, big); const d = this.list.at(-1); d.e = e; e.nd = d;
  }
  /** 自己受傷：連著挨打就加在同一個數字上，放在頭頂旁邊不擋臉 */
  self(h, v) { const d = this.list.find(d => d.k === 3 && d.t < .5); d ? this.grow(d, v) : this.add(h.x + .75, 3.0, h.z, v, 3, .95); }
  update(dt) { let n = 0; const A = this.a.array, B = this.b.array, life = d => d.k ? .78 : .42; this.list = this.list.filter(d => { d.age += dt; return (d.t += dt) < life(d); }); for (const d of this.list) { const k = d.t / life(d), pop = d.t < .06 ? .6 + d.t / .06 * .8 : 1 + Math.max(0, .4 - (d.t - .06) * 5), s = .60 * d.big * pop, y = d.y + easeOut(k) * (d.k ? 1.5 : .8), len = d.s.length + (d.pre >= 0 ? 1 : 0), a = Math.min(1, (1 - k) * 3.2) * (d.k ? 1 : .92); for (let i = 0; i < len && n < NV; i++) { const ch = d.pre >= 0 ? (i ? +d.s[i - 1] : d.pre) : +d.s[i], j = n++ * 4; A[j] = d.x + d.vx * easeOut(k); A[j + 1] = y; A[j + 2] = d.z; A[j + 3] = s; B[j] = (i - (len - 1) / 2) * .50; B[j + 1] = d.k * 16 + ch; B[j + 2] = a; } } this.g.instanceCount = n; this.a.needsUpdate = this.b.needsUpdate = true; }
}
/** 貼片：墨灘、夜幕、預警圈與預警線。畫在大家游動的高度面上，遇到斷崖不會斷 */
class Decals {
  constructor(scene) {
    this.free = []; this.list = []; this.scene = scene; this.geo = new THREE.PlaneGeometry(2, 2, 28, 28); this.geo.rotateX(-Math.PI / 2);
    this.mk = () => { const u = { uK: { value: 0 }, uA: { value: 1 }, uMode: { value: 0 }, uC: { value: new THREE.Color() }, uSeed: { value: 0 }, uAsp: { value: 1 } }; const m = new THREE.Mesh(this.geo, litMaterial({ uniforms: u, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, ...KEEP, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertex: 'uniform float uMode; out vec2 v; out vec3 vP; void main(){ v=position.xz; vec4 w=modelMatrix*vec4(position,1.); w.y=lift(w.xz)+.16; vP=w.xyz; vec4 m=viewMatrix*w; gl_Position=projectionMatrix*m; m.z+=uMode>1.5&&uMode<3.5?1.7:.9; vec4 n=projectionMatrix*m; gl_Position.z=n.z/n.w*gl_Position.w; }',
      fragment: `uniform float uK,uA,uMode,uSeed,uAsp; uniform vec3 uC; in vec2 v; in vec3 vP; void main(){ float r=length(v), an=atan(v.y,v.x); vec3 c=vec3(0.); float a=0.;
        if(uMode<.5){ float sw=uK*6.283; vec2 p=v*2.4+uSeed; float n=vnoise(p*1.7+uTime*.35)*.5+vnoise(p*3.7-uTime*.5)*.3+vnoise(p*8.)*.2; float ed=.80+(n-.5)*.62; a=smoothstep(ed,ed-.10,r); float sheen=pow(vnoise(p*2.6+vec2(uTime*.6,-uTime*.4)),3.)*1.7; c=mix(vec3(.055,.008,.12),uC*.55,sheen); c+=uC*smoothstep(ed-.16,ed-.03,r)*smoothstep(ed+.01,ed-.03,r)*1.5; vec2 sg=v*11.+uSeed, si=floor(sg); float st=step(.90,hash21(si))*smoothstep(.20,.0,length(fract(sg)-.5-(vec2(hash21(si+3.),hash21(si+7.))-.5)*.5)); c+=vec3(.9,.7,1.5)*st*(.5+.5*sin(uTime*3.+hash21(si)*40.)); a*=.93; }
        else if(uMode<1.5){ float s=an+r*3.4-uTime*1.5, t=sin(s*7.)*.5+.5; vec2 q=vec2(cos(an),sin(an)); float n=vnoise(q*2.4+uTime*.30+3.), n2=vnoise(q*6.-uTime*.5+9.), ed=.90+.09*(n-.5)+.03*(n2-.5), th=mix(.012,.10,n*n), in_=smoothstep(ed,ed-.03,r), ring=smoothstep(ed-th,ed-th*.35,r)*in_; a=in_*(.16+.40*smoothstep(.35,.95,r))*(.75+.25*t); c=vec3(.02,.0,.012)*a+uC*(ring*.80+t*smoothstep(.35,.95,r)*.09*in_)*(1.+uK*.6); a=max(a,ring*.7); }
        else if(uMode<2.5){ float in_=smoothstep(1.,.985,r); float fill=step(r,uK); a=in_*(.16+.26*fill); c=uC*a*1.3; float rim=smoothstep(.93,.97,r)*in_, run=smoothstep(.03,.0,abs(r-uK))*in_; c+=mix(uC,vec3(2.2,1.5,.8),.55)*rim*1.5+uC*run*1.4; a=max(a*.8,rim*.7); }
        else if(uMode<3.5){ float x=v.x*.5+.5, y=abs(v.y), end=smoothstep(.0,.05,x)*smoothstep(1.,.80,x), n=vnoise(vec2(v.x*uAsp*1.6-uTime*3.,v.y*2.5)); y+=(n-.5)*.10*x; float in_=smoothstep(1.,.93,y)*end, rail=smoothstep(.80,.90,y)*in_, f=fract((v.x*uAsp-abs(v.y)*.9)*.55-uTime*2.4), ch=smoothstep(.62,.74,f)*smoothstep(1.,.96,f)*smoothstep(.86,.5,y)*in_, fill=smoothstep(.03,.0,x-uK);
          a=in_*(.05+.13*y*y+.13*fill); c=uC*(a*1.1+ch*(.12+.85*fill))+mix(uC,vec3(2.2,1.5,.8),.5)*rail*(.45+.9*fill); a=max(a,max(rail,ch*.5)*.5); }
        else { float lr=log(r+.05), th=lr*2.1+uTime*1.9, ct=cos(th), st=sin(th); vec2 q=mat2(ct,-st,st,ct)*v*(1.+.55/(r+.22)); float n=vnoise(q*2.6+uSeed)*.55+vnoise(q*6.3-uSeed)*.3+vnoise(q*13.)*.15; float ed=.93+(n-.5)*.34, in_=smoothstep(ed,ed-.16,r); float fil=pow(1.-abs(n*2.-1.),9.), band=smoothstep(.42,.75,n);
          vec3 deep=mix(vec3(.012,.0,.04),uC*.16,smoothstep(.1,.9,r)); c=deep+uC*(band*.55*smoothstep(.12,.6,r)+fil*1.5*smoothstep(.10,.45,r)); c+=vec3(1.1,.9,1.5)*fil*fil*smoothstep(.25,.85,r)*.9; c*=smoothstep(.10,.20,r); c+=uC*1.5*smoothstep(.022,.0,abs(r-.145-(n-.5)*.03)); float ring=smoothstep(ed-.10,ed-.04,r)*in_; c+=uC*ring*1.6; a=in_*(.90-.30*smoothstep(.5,1.,r)); c*=in_; }
        outC=vec4(c*uA*step(.001,a),a*uA); }` })); m.frustumCulled = false; m.renderOrder = 5; m.visible = false; scene.add(m); return m; };
  }
  /** mode 0 墨灘 1 夜幕 2 預警圈 3 預警線 4 漩渦；回傳可持續更新的物件 */
  add(mode, x, z, r, c, life, o = {}) { const m = this.free.pop() || this.mk(); m.visible = true; const u = m.material.uniforms; u.uMode.value = mode; u.uC.value.setRGB(...c); u.uSeed.value = rnd(40); u.uK.value = 0; u.uA.value = 0; u.uAsp.value = o.w ? r / o.w : 1; m.renderOrder = 5 + this.list.length % 40 * .01; const d = { m, u, mode, x, z, r, t: 0, life, w: o.w || r, rot: o.rot || 0, grow: o.grow ?? .16, fade: o.fade ?? .3, off: o.off || 0, a: o.a ?? 1 }; this.list.push(d); return d; }
  update(dt) { this.list = this.list.filter(d => { d.t += dt; if (d.t >= d.life || d.kill) { d.m.visible = false; this.free.push(d.m); return false; } const k = d.t / d.life, g = d.grow ? easeOut(clamp(d.t / d.grow)) : 1; d.u.uK.value = d.mode >= 2 && d.mode < 4 ? k : k; d.u.uA.value = Math.min(1, (d.life - d.t) / d.fade) * Math.min(1, d.t / .06) * d.a; d.m.position.set(d.x + Math.cos(d.rot) * d.off, 0, d.z + Math.sin(d.rot) * d.off); d.m.rotation.y = -d.rot; d.m.scale.set(d.r * g, 1, d.w * g); d.m.updateMatrixWorld(); return true; }); }
  clear() { for (const d of this.list) { d.m.visible = false; this.free.push(d.m); } this.list = []; }
}
export class Fx {
  constructor(gfx, parts, post) { this.gfx = gfx; this.p = parts; this.post = post; this.lines = new Lines(gfx.scene); this.num = new Numbers(gfx.overlay); this.dec = new Decals(gfx.scene); this.swings = []; this.bolts = []; this.budget = 0; this.dim = 0; }
  update(dt, x, z) {
    this.budget = Math.max(0, this.budget - dt * 420);
    this.swings = this.swings.filter(s => (s.t += dt) < s.life); for (const s of this.swings) this.swing(s, x, z);
    this.bolts = this.bolts.filter(b => (b.t += dt) < b.life); for (const b of this.bolts) { const k = 1 - b.t / b.life; if (b.t > b.re) { b.re += .04; b.p = this.jag(b.a, b.b, b.j); } const on = b.t < .045 || b.t > .07 ? Math.min(1, k * 1.7) : .35, tip = b.tip ?? .8, sky = b.a[1] > 8 ? 9 : 1e3, al = m => f => on * m * Math.min(1, .02 + f * sky), thin = f => (1 - f * tip) * (.45 + k * .55); this.lines.add(b.p, f => b.w * 2.1 * thin(f), b.c, al(.26)); this.lines.add(b.p, f => b.w * .62 * thin(f), [b.c[0] * 1.7 + .2, b.c[1] * 1.7 + .2, b.c[2] * 1.7 + .2], al(1)); this.lines.add(b.p, f => b.w * .26 * thin(f), [6, 6, 6], al(1)); } // 外光、亮身、白芯三層；tip＝尾端收多尖，天上打下來的上端淡入
    this.dim *= Math.exp(-dt * 5.5); G.uDim.value = 1 - this.dim * .38; this.dec.update(dt); this.num.update(dt); this.lines.flush();
  }
  /** 一束觸手掃過扇形 */
  swing(s, x, z) { const k = easeOut(clamp(s.t / (s.life * .72))), out = 1 - clamp((s.t - s.life * .55) / (s.life * .45)), back = 1 - .62 * (1 - out) ** 1.6; for (let m = 0; m < s.m; m++) { const pts = [], ph = m / s.m, lead = s.a0 + (s.a1 - s.a0) * clamp(k * 1.12 - ph * .10), lag = (s.a1 - s.a0) * (.34 + ph * .28) * (1.15 - k * .8), N = Math.abs(s.a1 - s.a0) > 4 ? 34 : 20; for (let i = 0; i < N; i++) { const f = i / (N - 1), a = lead - f * f * lag * .9 + Math.sin(f * 8 - s.t * 26 + m * 1.7) * .07 * f, r = .45 + f * (s.r - .45) * (.88 + .12 * Math.sin(m * 2.4)) * Math.min(1, .55 + k * .6) * back; pts.push(x + Math.cos(a) * r, 1.0 + Math.sin(f * 3.1) * .30 + (ph - .5) * .3, z + Math.sin(a) * r); } this.lines.add(pts, f => (.02 + .17 * Math.pow(1 - f, .55)) * (.55 + out * .45) * s.w, s.c, out * (.6 + .4 * (1 - ph)), 13); } }
  whip(a0, a1, r, c, o = {}) { this.swings.push({ a0, a1, r, c, t: 0, life: o.life || .34, m: o.m || 6, w: o.w || 1 }); }
  /** 對半切、每次偏移減半，折出大彎裡有小彎的閃電 */
  jag(a, b, j) { let P = [a, b]; for (let l = 0, w = j; l < 4; l++, w *= .58) { const Q = [a]; for (let i = 1; i < P.length; i++) { const A = P[i - 1], B = P[i]; Q.push([(A[0] + B[0]) / 2 + rnd(-w, w), (A[1] + B[1]) / 2 + rnd(-w, w) * .5, (A[2] + B[2]) / 2 + rnd(-w, w)], B); } P = Q; } return P.flat(); }
  bolt(a, b, c, w = .2, life = .24, j = .6, tip = .8) {
    const o = { a, b, c, w: w * .72, life, t: 0, re: .05, j, tip, p: this.jag(a, b, j) }; this.bolts.push(o); if (w < .2) return;
    for (let i = 0; i < 2; i++) { const k = (4 + Math.random() * 7 | 0) * 3, A = [o.p[k], o.p[k + 1], o.p[k + 2]], L = rnd(1.4, 3); this.bolts.push({ a: A, b: [A[0] + rnd(-1, 1) * L, A[1] - L * .7, A[2] + rnd(-.6, .6) * L], c, w: w * .32, life: life * .7, t: 0, re: 9, j: .35, p: this.jag(A, [A[0] + rnd(-1, 1) * L, A[1] - L * .7, A[2] + rnd(-.6, .6) * L], .35) }); }
  }
  light(x, y, z, r, c, life) { flashLight(x, y, z, r, c, life); }
  hit(x, y, z, c, big = 1) { if (this.budget > 90) return; this.budget += 3; const p = this.p; p.add({ cell: C.star, x, y, z, s: 1.15 * big, grow: .7, life: .13, rot: rnd(TAU), c: [c[0] + .8, c[1] + .8, c[2] + .8], a: .95 }); for (let i = 0; i < 3; i++) { const a = rnd(TAU), v = rnd(4, 9); p.add({ cell: C.streak, x, y, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rnd(0, 3), s: .16 * big, align: .32, drag: 5, life: rnd(.16, .3), c }); } }
  /** 擊殺：泡泡＋碎光，用那種生物自己的顏色 */
  pop(x, y, z, c, s = 1) {
    const p = this.p, lite = this.budget > 60; this.budget += lite ? 3 : 9; for (let i = 0; i < (lite ? 1 : 3); i++) { const a = rnd(TAU), v = i ? rnd(1.5, 3.5) : 0; p.add({ cell: C.ink, x, y, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, drag: 5, s: (i ? .75 : 1.25) * s, grow: .55, life: i ? .34 : .24, rot: rnd(TAU), spin: rnd(-2, 2), c: [c[0] * .62, c[1] * .62, c[2] * .62], a: .85, add: 0 }); } p.add({ cell: C.shock, x, y, z, s: 1.0 * s, grow: 1.7, life: .24, rot: rnd(TAU), c, a: .75 }); if (!lite) p.add({ cell: C.shards, x, y, z, s: 1.6 * s, grow: 1.0, life: .26, rot: rnd(TAU), c: [c[0] * 1.5 + .12, c[1] * 1.5 + .12, c[2] * 1.5 + .12], a: .9 });
    for (let i = 0; i < (lite ? 2 : 5); i++) { const a = rnd(TAU), v = rnd(1.5, 5) * s; p.add({ cell: C.bubble, x: x + rnd(-.3, .3), y: y + rnd(-.2, .4), z: z + rnd(-.3, .3), vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rnd(.5, 2), grav: 3.2, drag: 3, s: rnd(.12, .34) * s, life: rnd(.5, 1.1), c: [.75, 1.05, 1.1], a: .85, wob: .05 }); }
    for (let i = 0; i < (lite ? 2 : 4); i++) { const a = rnd(TAU), v = rnd(4, 10); p.add({ cell: C.streak, x, y, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rnd(-1, 4), s: .17 * s, align: .26, drag: 4.5, life: rnd(.2, .42), c }); }
  }
  /** 爆炸：白芯 → 彩色碎光 → 濃煙 → 衝擊環 → 照亮周圍 → 水波折射 */
  boom(x, y, z, r, c, o = {}) {
    const p = this.p, h = o.hot || [2.6, 2.4, 2.1]; p.add({ cell: C.glow, x, y, z, s: r * 1.5, grow: .2, life: .10, c: h, a: .9 }); p.add({ cell: C.star, x, y, z, s: r * 2.2, grow: .35, life: .15, rot: rnd(TAU), c: h }); this.dim = Math.min(1, Math.max(this.dim, (r - .8) * .34)); p.add({ cell: C.shock, x, y: seaH(x, z) + .2, z, s: r * 1.1, grow: 1.25, life: .34, flat: 1, rot: rnd(TAU), c, a: 1 }); p.add({ cell: C.shards, x, y, z, s: Math.min(r * 1.7, 2.7), grow: 1.3, life: .26, rot: rnd(TAU), c: [c[0] * 1.6, c[1] * 1.6, c[2] * 1.6] });
    const n = Math.min(16, 5 + r * 3 | 0); for (let i = 0; i < n; i++) { const a = rnd(TAU), v = rnd(3, 8) * Math.sqrt(r); p.add({ cell: C.streak, x, y, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rnd(-1, 5), s: .2, align: .3, drag: 4, life: rnd(.2, .5), c }); if (i % 2) p.add({ cell: C.bubble, x: x + Math.cos(a) * r * .4, y, z: z + Math.sin(a) * r * .4, vx: Math.cos(a) * 2, vz: Math.sin(a) * 2, vy: rnd(1, 3), grav: 3, drag: 2, s: rnd(.15, .5), life: rnd(.5, 1.2), c: [.8, 1.1, 1.15], a: .8 }); if (i % 3 === 0) p.add({ cell: C.ink, x: x + Math.cos(a) * r * .5, y, z: z + Math.sin(a) * r * .5, vx: Math.cos(a) * 1.4, vz: Math.sin(a) * 1.4, vy: .8, s: r * .9, grow: .5, life: .5, rot: rnd(TAU), spin: rnd(-1, 1), c: o.smoke || [.06, .07, .14], a: .34, add: 0 }); }
    this.light(x, y + 1, z, r * 4.2, [c[0] * 3.2, c[1] * 3.2, c[2] * 3.2], .32); if (r > 1.6) this.post.shock(x, y, z, Math.min(3, r * .5), .45); if (r > 1.2) gust(x, z, Math.min(1.5, r * .3));
  }
  clear() { this.swings = []; this.bolts = []; this.dec.clear(); this.num.list = []; }
}

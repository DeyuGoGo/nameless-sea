// 特效工具箱：傷害數字、光帶（鞭子與閃電）、墨灘、地面預警、爆點
import { PITCH } from '../engine/gfx.js';
import * as THREE from '../../vendor/three.module.min.js';
import { gust } from '../world/weeds.js';
import { C } from '../engine/particles.js';
import { Vfx } from '../engine/vfx.js';
import { G, KEEP, FACE, FADE, flashLight, litMaterial } from '../engine/glsl.js';
import { TU, TERR, liftAt } from '../world/terrain.js';
import { rnd, TAU, seaH, clamp, easeOut } from '../util.js';
const CP = Math.cos(PITCH), SP = Math.sin(PITCH);
const LV = 14000, NV = 900;
/** 面向鏡頭的光帶：給一串點就畫一條，每格重建 */
class Lines {
  constructor(scene) {
    this.p = new Float32Array(LV * 3); this.c = new Float32Array(LV * 4); this.u = new Float32Array(LV * 3); const g = this.g = new THREE.BufferGeometry(), ix = new Uint16Array(LV * 3); for (let i = 0; i < LV / 2 - 1; i++) ix.set([i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2], i * 6);
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aC', new THREE.BufferAttribute(this.c, 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aU', new THREE.BufferAttribute(this.u, 3).setUsage(THREE.DynamicDrawUsage)); g.setIndex(new THREE.BufferAttribute(ix, 1));
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...TU, ...FADE }, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...KEEP, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: TERR + ' in vec4 aC; in vec3 aU; out vec4 c; out vec3 u; void main(){ c=aC; u=aU; gl_Position=projectionMatrix*viewMatrix*vec4(position+vec3(0.,lift(position.xz),0.),1.); }',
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
const ROWS = [['#ffffff', '#fff7e6', '#e7d5b4', '#1c1420'], ['#ffffff', '#ffe89a', '#ffb02a', '#331200'], ['#e8fff0', '#7df0a8', '#1fa86a', '#032014'], ['#fff', '#ffb0b8', '#ff3a55', '#30020c']];
const SUM = .5;
/** 敵人的子彈：白芯、紅圈、深色外框，畫在所有特效上面，也不會因為靠近主角變淡 */
class FoeShots {
  constructor(scene) {
    const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.a = new THREE.InstancedBufferAttribute(new Float32Array(240 * 4), 4); this.a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', this.a); g.instanceCount = 0; this.n = 0;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...TU, uTime: G.uTime }, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, ...KEEP, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
      vertexShader: TERR + ` in vec4 iA; out vec2 v; flat out float dart, lamp; void main(){ v=position.xy; dart=step(-50.,iA.w); lamp=step(iA.w,-199.)*step(-250.,iA.w); float hi=iA.w<-299.?-300.-iA.w:lamp*1.6; vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),U=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); vec2 q=position.xy*iA.z*vec2(1.35,.62); float c=cos(iA.w),s=sin(iA.w);
        vec3 w=vec3(iA.x,1.05+hi+lift(iA.xy),iA.y)+(dart>.5?vec3(q.x*c-q.y*s,0.,q.x*s+q.y*c):(R*position.x+U*position.y)*iA.z); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `precision highp float; uniform float uTime; in vec2 v; flat in float dart, lamp; out vec4 o; void main(){ if(lamp>.5){ float d=length(v), r=length(v*vec2(.75,3.2)), q=length(v*vec2(3.2,.75)); float g=exp(-d*d*5.), s=smoothstep(.75,.0,r)+smoothstep(.75,.0,q), a=clamp(g*1.2+s*.8,0.,1.)*smoothstep(1.,.7,d); o=vec4((vec3(2.6,1.15,.22)*g+vec3(3.4,2.6,1.4)*(s*.7+exp(-d*d*40.)*1.5))*a,a*.75); return; } float d=dart>.5?max(abs(v.y)/max(.02,.5*(1.-smoothstep(-.1,.95,v.x))*(.35+.65*smoothstep(-1.,-.1,v.x))+.02)*.62,abs(v.x)*.8):length(v); float an=atan(v.y,v.x), sw=.5+.5*sin(an*3.-uTime*11.+d*9.), sw2=.5+.5*sin(an*5.+uTime*7.-d*6.);
        float edge=.71+.025*sw2*(1.-dart), body=smoothstep(edge+.05,edge-.03,d), rim=smoothstep(.13,.0,abs(d-edge+.07)), core=exp(-d*d*13.);
        vec3 c=vec3(.10,.0,.02); c=mix(c,mix(vec3(.55,.0,.04),vec3(1.7,.06,.09),sw*smoothstep(.1,.6,d)+.25),body); c+=vec3(2.2,.20,.16)*rim*body; c+=vec3(3.6,2.5,1.9)*core; float a=max(smoothstep(1.,.76,d)*.80,body); if(a<.01) discard; o=vec4(c*a,a); }` }));
    m.frustumCulled = false; m.renderOrder = 60; scene.add(m);
  }
  draw(s, size) { if (this.n >= 240) return; const j = this.n++ * 4, A = this.a.array; A[j] = s.x; A[j + 1] = s.z; A[j + 2] = size; A[j + 3] = s.cell === C.spear ? s.a : -99; }
  put(x, z, size, w) { if (this.n >= 240) return; const j = this.n++ * 4, A = this.a.array; A[j] = x; A[j + 1] = z; A[j + 2] = size; A[j + 3] = w; }
  /** 女王的假燈 */
  lamp(x, z, f) { this.put(x, z, 2.6 * f, -200); }
  /** 飛在半空的墨球，y 是高度 */
  blob(x, y, z) { this.put(x, z, .8, -300 - y); }
  update() { this.g.instanceCount = this.n; this.a.needsUpdate = true; this.n = 0; }
}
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
    if (crit ? m >= 4 : n >= 6 || quiet && n > 3) return; const big = (crit ? 1.15 : .58) * (e.boss ? 1.3 : 1), up = (x, y, z, k) => (y + liftAt(x, z) + (k ? 1.5 : .8)) * CP - z * SP, wide = Math.max(4, String(Math.round(v)).length + 1) * .17 * big; const H = G.uHero.value; let y = e.y + e.r + .25 + (Math.abs(e.x - H.x) < 1.6 && e.z - H.z > -1.4 && e.z - H.z < 2.6 ? 2.1 : 0); // 太靠近她的往上移，不蓋住臉。up：停下來時在畫面上多高
    for (let i = 0; i < 5; i++) { const me = up(e.x, y, e.z, crit), at = d => up(d.x, d.y, d.z, d.k), d = this.list.find(d => d.t < .6 && Math.abs(d.x - e.x) < wide + Math.max(4, d.s.length + 1) * .17 * d.big + .2 && Math.abs(at(d) - me) < .31 * (big + d.big)); if (!d) break; if (i === 4 && !e.boss) return; y += (at(d) - me + .33 * (big + d.big)) / CP; } // 會疊到別的數字就往上排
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
      vertex: 'uniform float uMode; out vec2 v; out vec3 vP; void main(){ v=position.xz; vec4 w=modelMatrix*vec4(position,1.); w.y=lift(w.xz)+.16; vP=w.xyz; vec4 m=viewMatrix*w; gl_Position=projectionMatrix*m; m.z+=uMode>1.5&&abs(uMode-4.)>.5?1.7:.9; vec4 n=projectionMatrix*m; gl_Position.z=n.z/n.w*gl_Position.w; }',
      fragment: `uniform float uK,uA,uMode,uSeed,uAsp; uniform vec3 uC; in vec2 v; in vec3 vP; void main(){ float r=length(v), an=atan(v.y,v.x); vec3 c=vec3(0.); float a=0.;
        if(uMode<.5){ float sw=uK*6.283; vec2 p=v*2.4+uSeed; float n=vnoise(p*1.7+uTime*.35)*.5+vnoise(p*3.7-uTime*.5)*.3+vnoise(p*8.)*.2; float ed=.80+(n-.5)*.62; a=smoothstep(ed,ed-.10,r); float sheen=pow(vnoise(p*2.6+vec2(uTime*.6,-uTime*.4)),3.)*1.7; c=mix(vec3(.055,.008,.12),uC*.55,sheen); c+=uC*smoothstep(ed-.16,ed-.03,r)*smoothstep(ed+.01,ed-.03,r)*1.5; vec2 sg=v*11.+uSeed, si=floor(sg); float st=step(.90,hash21(si))*smoothstep(.20,.0,length(fract(sg)-.5-(vec2(hash21(si+3.),hash21(si+7.))-.5)*.5)); c+=vec3(.9,.7,1.5)*st*(.5+.5*sin(uTime*3.+hash21(si)*40.)); a*=.93; }
        else if(uMode<1.5){ float s=an+r*3.4-uTime*1.5, t=sin(s*7.)*.5+.5; vec2 q=vec2(cos(an),sin(an)); float n=vnoise(q*2.4+uTime*.30+3.), n2=vnoise(q*6.-uTime*.5+9.), ed=.90+.09*(n-.5)+.03*(n2-.5), th=mix(.012,.10,n*n), in_=smoothstep(ed,ed-.03,r), ring=smoothstep(ed-th,ed-th*.35,r)*in_; a=in_*(.16+.40*smoothstep(.35,.95,r))*(.75+.25*t); c=vec3(.02,.0,.012)*a+uC*(ring*.80+t*smoothstep(.35,.95,r)*.09*in_)*(1.+uK*.6); a=max(a,ring*.7); }
        else if(uMode<2.5){ float in_=smoothstep(1.,.985,r); float fill=step(r,uK); a=in_*(.50+.18*fill); c=uC*(.10+.34*fill)*in_; float rim=smoothstep(.93,.965,r)*in_, run=smoothstep(.035,.0,abs(r-uK))*in_, dk=smoothstep(.86,.93,r)*in_; c*=1.-dk; c+=mix(uC,vec3(2.6,1.5,1.1),.45)*rim*1.7+mix(uC,vec3(2.6,1.7,1.2),.35)*run*1.5; a=max(a,max(dk*.75,run*.8)); }
        else if(uMode<3.5){ float x=v.x*.5+.5, y=abs(v.y), end=smoothstep(.0,.05,x)*smoothstep(1.,.80,x), n=vnoise(vec2(v.x*uAsp*1.6-uTime*3.,v.y*2.5)); y+=(n-.5)*.10*x; float in_=smoothstep(1.,.93,y)*end, rail=smoothstep(.80,.90,y)*in_, f=fract((v.x*uAsp+abs(v.y)*.9)*.55-uTime*2.4), ch=smoothstep(.62,.74,f)*smoothstep(1.,.96,f)*smoothstep(.86,.5,y)*in_, fill=smoothstep(.03,.0,x-uK);
          a=in_*(.42+.18*fill); c=uC*(.08*in_+.20*fill*in_+ch*(.18+.85*fill))+mix(uC,vec3(2.6,1.5,1.1),.45)*rail*(.65+.95*fill); a=max(a,max(rail*.85,ch*.6)); }
        else if(uMode>4.5&&uMode<5.5){ float y=abs(v.y), x=v.x*.5+.5, end=smoothstep(.0,.04,x)*smoothstep(1.,.92,x), n=vnoise(vec2(v.x*18.-uTime*16.,v.y*3.)); if(uK>.9){ float e=.62+.10*(n-.5), body=smoothstep(e+.06,e-.04,y)*end, core=smoothstep(.36,.05,y+n*.10)*end; c=(vec3(2.0,.06,.12)*(.55+.6*n)*body+vec3(2.2,2.2,1.5)*core); a=max(body*.95,smoothstep(1.,.70,y)*.55*end); } else { float w=.10+.9*uK, l=smoothstep(w,w-.08,y)*end; c=uC*l*(.35+1.6*uK); a=max(l*.6,smoothstep(.75,.3,y)*.25*end); } }
        else if(uMode>5.5&&uMode<6.5){ float da=abs(mod(an-uSeed+9.42478,6.28318)-3.14159), m=smoothstep(uAsp-.02,uAsp+.16,da), n=vnoise(vec2(an*14.,uTime*5.))*.6+vnoise(vec2(an*37.,-uTime*8.))*.4, q=(r-uK)*21., q0=q/max(.05,m), band=smoothstep(.62+n*.35,.40,q0)*smoothstep(-1.5-n*.9,-.10,q0), hot_=smoothstep(.42,.0,abs(q0)); c=(mix(vec3(.75,.02,.03),vec3(2.1,.07,.12),smoothstep(-1.2,.2,q))*band+vec3(2.2,1.7,1.1)*hot_)*m; a=max(band*.92,smoothstep(1.05,.55,abs(q))*.6)*m; float go_=smoothstep(uAsp,uAsp*.5,da)*smoothstep(-2.4,-.2,q)*smoothstep(.5,-.2,q); c+=vec3(.35,1.25,1.05)*go_*.5; }
        else if(uMode>7.5&&uMode<8.5){ float n=vnoise(v*9.+uTime*.6), out_=smoothstep(uAsp,uAsp+.012,r)*smoothstep(1.,.75,r), fr=mix(1.,uAsp,uK), rim=smoothstep(.016,.0,abs(r-uAsp)), run=smoothstep(.02,.0,abs(r-fr))*out_; a=out_*(.46+.24*step(fr,r)); c=uC*(.10+.22*n+.24*step(fr,r))*out_+mix(uC,vec3(2.6,1.5,1.1),.4)*run*1.6; float in_=1.-smoothstep(uAsp-.02,uAsp,r); c+=vec3(2.6,1.7,.55)*(rim*1.5+in_*.10*(.7+.3*sin(uTime*7.))); a=max(a,max(rim,in_*.12)); }
        else if(uMode>8.5){ float sg=uAsp<0.?-1.:1., w=abs(uAsp), q=(mod((an-uSeed)*sg+3.14159,6.28318)-3.14159)/w, in_=smoothstep(-.01,.0,q)*smoothstep(1.,.99,q)*smoothstep(1.,.97,r)*smoothstep(.06,.10,r), arc=r*w*3., f=fract((q*w*2.6+abs(fract(r*3.)-.5)*.5)-uTime*1.5), ch=smoothstep(.70,.80,f)*smoothstep(1.,.96,f), end=smoothstep(.10/max(arc,.2),.0,1.-q), fill=step(q,uK); a=in_*(.42+.20*fill); c=uC*in_*(.08+.22*fill+ch*(.16+.5*fill))+mix(uC,vec3(2.6,1.5,1.1),.45)*in_*(end*1.6+smoothstep(.955,.965,r)*1.1); a=max(a,in_*end*.9); }
        else if(uMode>6.5){ vec2 p=v*2.2+uSeed; float n=vnoise(p*1.6+uTime*.4)*.55+vnoise(p*4.1-uTime*.6)*.3+vnoise(p*9.)*.15, ed=.90+(n-.5)*.34, in_=smoothstep(ed,ed-.05,r), rim=smoothstep(ed-.15,ed-.04,r)*in_; c=vec3(.030,.004,.018)*in_+uC*(rim*(.75+.25*sin(uTime*5.))+pow(n,5.)*1.2*in_); a=in_*.93; }
        else { float lr=log(r+.05), th=lr*2.1+uTime*1.9, ct=cos(th), st=sin(th); vec2 q=mat2(ct,-st,st,ct)*v*(1.+.55/(r+.22)); float n=vnoise(q*2.6+uSeed)*.55+vnoise(q*6.3-uSeed)*.3+vnoise(q*13.)*.15; float ed=.93+(n-.5)*.34, in_=smoothstep(ed,ed-.16,r); float fil=pow(1.-abs(n*2.-1.),9.), band=smoothstep(.42,.75,n);
          vec3 deep=mix(vec3(.012,.0,.04),uC*.16,smoothstep(.1,.9,r)); c=deep+uC*(band*.55*smoothstep(.12,.6,r)+fil*1.5*smoothstep(.10,.45,r)); c+=vec3(1.1,.9,1.5)*fil*fil*smoothstep(.25,.85,r)*.9; c*=smoothstep(.10,.20,r); c+=uC*1.5*smoothstep(.022,.0,abs(r-.145-(n-.5)*.03)); float ring=smoothstep(ed-.10,ed-.04,r)*in_; c+=uC*ring*1.6; a=in_*(.90-.30*smoothstep(.5,1.,r)); c*=in_; }
        outC=vec4(c*uA*step(.001,a),a*uA); }` })); m.frustumCulled = false; m.renderOrder = 5; m.visible = false; scene.add(m); return m; };
  }
  /** mode 0 墨灘 1 夜幕 2 預警圈 3 預警線 4 漩渦 5 燈光 6 火圈 7 敵人的墨 8 只有圈內安全 9 橫掃的扇形；man＝進度自己設；回傳可持續更新的物件 */
  add(mode, x, z, r, c, life, o = {}) { const m = this.free.pop() || this.mk(); m.visible = true; const u = m.material.uniforms; u.uMode.value = mode; u.uC.value.setRGB(...c); u.uSeed.value = o.seed ?? rnd(40); u.uK.value = 0; u.uA.value = 0; u.uAsp.value = o.asp ?? (o.w ? r / o.w : 1); m.renderOrder = (mode > 1 && mode !== 4 ? 58 : 5) + this.list.length % 40 * .01; /* 會傷人的一律畫在自己的特效上面 */ const d = { m, u, mode, x, z, r, t: 0, life, w: o.w || r, rot: o.rot || 0, grow: o.grow ?? .16, fade: o.fade ?? (mode === 2 || mode === 3 || mode > 7 ? .07 : .3), off: o.off || 0, a: o.a ?? 1, man: o.man, kt: o.kt || life }; this.list.push(d); return d; }
  update(dt) { this.list = this.list.filter(d => { d.t += dt; if (d.t >= d.life || d.kill) { d.m.visible = false; this.free.push(d.m); return false; } const k = d.t / d.life, g = d.grow ? easeOut(clamp(d.t / d.grow)) : 1; if (!d.man) d.u.uK.value = Math.min(1, d.t / d.kt); d.u.uA.value = Math.min(1, (d.life - d.t) / d.fade) * Math.min(1, d.t / .06) * d.a; d.m.position.set(d.x + Math.cos(d.rot) * d.off, 0, d.z + Math.sin(d.rot) * d.off); d.m.rotation.y = -d.rot; d.m.scale.set(d.r * g, 1, d.w * g); d.m.updateMatrixWorld(); return true; }); }
  clear() { for (const d of this.list) { d.m.visible = false; this.free.push(d.m); } this.list = []; }
}
export class Fx {
  constructor(gfx, parts, post) { this.gfx = gfx; this.p = parts; this.v = new Vfx(gfx); this.post = post; this.lines = new Lines(gfx.scene); this.num = new Numbers(gfx.overlay); this.foe = new FoeShots(gfx.scene); this.dec = new Decals(gfx.scene); this.swings = []; this.bolts = []; this.budget = 0; this.dim = 0; this.dimmed = 0; this.rip = 0; }
  update(dt, x, z) {
    this.budget = Math.max(0, this.budget - dt * 420); this.rip = Math.max(0, this.rip - dt);
    this.swings = this.swings.filter(s => (s.t += dt) < s.life); for (const s of this.swings) this.swing(s, x, z);
    this.bolts = this.bolts.filter(b => (b.t += dt) < b.life); for (const b of this.bolts) { const k = 1 - b.t / b.life; if (b.t > b.re) { b.re += .04; b.p = this.jag(b.a, b.b, b.j); } const on = b.t < .045 || b.t > .07 ? Math.min(1, k * 1.7) : .35, tip = b.tip ?? .8, sky = b.a[1] > 8 ? 9 : 1e3, al = m => f => on * m * Math.min(1, .02 + f * sky), thin = f => (1 - f * tip) * (.45 + k * .55); this.lines.add(b.p, f => b.w * 2.1 * thin(f), b.c, al(.26)); this.lines.add(b.p, f => b.w * .62 * thin(f), [b.c[0] * 1.7 + .2, b.c[1] * 1.7 + .2, b.c[2] * 1.7 + .2], al(1)); this.lines.add(b.p, f => b.w * .26 * thin(f), [6, 6, 6], al(1)); } // 外光、亮身、白芯三層；tip＝尾端收多尖，天上打下來的上端淡入
    this.dim *= Math.exp(-dt * 5.5); this.dimmed = Math.max(0, this.dimmed - dt * .45); G.uDim.value = 1 - this.dim * .38; this.dec.update(dt); this.v.update(dt); this.num.update(dt); this.foe.update(); this.lines.flush();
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
  /** 命中：一片尖銳的白芯火花，順著受力方向噴出去 */
  hit(x, y, z, c, big = 1, a = rnd(TAU)) {
    if (this.budget > 90) return; this.budget += 3; const p = this.p;
    p.add({ cell: C.spark, x, y, z, s: 1.75 * big * rnd(.75, 1.2) * (this.budget > 45 ? .7 : 1), grow: .35, life: .14, hold: .2, hot: 1.2, rot: rnd(TAU), c });
    for (let i = 0; i < 4; i++) { const b = a + rnd(-.7, .7), v = rnd(7, 15); p.add({ cell: C.streak, x, y, z, vx: Math.cos(b) * v, vz: Math.sin(b) * v, vy: rnd(-1, 4), s: .17 * big, align: .24, drag: 5, life: rnd(.16, .3), c }); }
  }
  /** 擊殺：泡泡＋碎光，用那種生物自己的顏色 */
  pop(x, y, z, c, s = 1) {
    const p = this.p, lite = this.budget > 60; this.budget += lite ? 3 : 9; for (let i = 0; i < (lite ? 1 : 3); i++) { const a = rnd(TAU), v = i ? rnd(1.5, 3.5) : 0; p.add({ cell: C.ink, x, y, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, drag: 5, s: (i ? .75 : 1.25) * s, grow: .55, life: i ? .34 : .24, rot: rnd(TAU), spin: rnd(-2, 2), c: [c[0] * .62, c[1] * .62, c[2] * .62], a: .85, add: 0 }); } p.add({ cell: C.shock, x, y, z, s: 1.0 * s, grow: 1.7, life: .24, rot: rnd(TAU), c, a: .75 }); if (!lite) p.add({ cell: C.shards, x, y, z, s: 1.6 * s, grow: 1.0, life: .26, rot: rnd(TAU), c: [c[0] * 1.5 + .12, c[1] * 1.5 + .12, c[2] * 1.5 + .12], a: .9 });
    for (let i = 0; i < (lite ? 2 : 5); i++) { const a = rnd(TAU), v = rnd(1.5, 5) * s; p.add({ cell: C.bubble, x: x + rnd(-.3, .3), y: y + rnd(-.2, .4), z: z + rnd(-.3, .3), vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rnd(.5, 2), grav: 3.2, drag: 3, s: rnd(.12, .34) * s, life: rnd(.5, 1.1), c: [.75, 1.05, 1.1], a: .85, wob: .05 }); }
    for (let i = 0; i < (lite ? 2 : 4); i++) { const a = rnd(TAU), v = rnd(4, 10); p.add({ cell: C.streak, x, y, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rnd(-1, 4), s: .17 * s, align: .26, drag: 4.5, life: rnd(.2, .42), c }); }
  }
  /** 爆炸：六格連續的火球 → 破開的球殼 → 貼地的衝擊環 → 噴飛的水珠與碎片 → 照亮周圍 → 水波折射 */
  boom(x, y, z, r, c, o = {}) {
    const p = this.p, lite = this.budget > 150, G0 = seaH(x, z); this.budget += r * 9; this.dark((r - .8) * .34);
    p.add({ cell: C.glow, x, y, z, s: r * 3.4, life: .13, c: [c[0] * .8, c[1] * .8, c[2] * .8], a: .8 }); p.add({ cell: C.boom, flip: 6, x, y: y + r * .12, z, s: r * 2.4, grow: .18, life: .30 + r * .03, hold: .4, hot: 1.0, a: o.a ?? 1, rot: rnd(-.6, .6), c });
    p.add({ cell: C.ring2, x, y: G0 + .2, z, s: r * 1.5, grow: 1.05, life: .34, hold: .12, hot: 1.2, flat: 1, rot: rnd(TAU), c }); if (lite) return this.quake(x, y, z, r, c);
    if (r > 1 && o.ball !== 0) this.v.add('ball', { x, y, z, r: r * 1.02, r0: r * .35, life: .30 + r * .03, in: .16, c, c2: o.c2 }); p.add({ cell: C.shards, x, y, z, s: Math.min(r * 1.9, 3.4), grow: 1.2, life: .28, rot: rnd(TAU), c: [c[0] * 1.5, c[1] * 1.5, c[2] * 1.5] });
    const n = Math.min(18, 6 + r * 3 | 0); for (let i = 0; i < n; i++) { const a = rnd(TAU), v = rnd(5, 11) * Math.sqrt(r); p.add({ cell: C.streak, x, y, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rnd(-1, 7), grav: -8, s: .2, align: .22, drag: 3.4, life: rnd(.22, .5), c });
      if (i % 2) p.add({ cell: C.bubble, x: x + Math.cos(a) * r * .4, y, z: z + Math.sin(a) * r * .4, vx: Math.cos(a) * 3, vz: Math.sin(a) * 3, vy: rnd(1, 4), grav: 3, drag: 2, s: rnd(.15, .5), life: rnd(.5, 1.2), c: [.8, 1.1, 1.15], a: .8 });
      if (i % 4 === 0) p.add({ cell: C.ink2, x: x + Math.cos(a) * r * .55, y, z: z + Math.sin(a) * r * .55, vx: Math.cos(a) * 2, vz: Math.sin(a) * 2, vy: .9, s: r * 1.1, grow: .6, life: .6, hold: .1, hot: 0, rot: rnd(TAU), spin: rnd(-1, 1), c: o.smoke || [c[0] * .10 + .03, c[1] * .08 + .03, c[2] * .10 + .07], a: .55, add: 0 }); }
    this.quake(x, y, z, r, c);
  }
  /** 爆炸那一下把四周壓暗。連著來就只暗一點，不然整個畫面會一直閃 */
  dark(v) { const k = Math.exp(-this.dimmed * 1.4); if (v * k > this.dim) { this.dim = Math.min(1, v * k); this.dimmed = Math.min(1.5, this.dimmed + v); } }
  quake(x, y, z, r, c) { this.light(x, y + 1, z, r * 4.6, [c[0] * 3.6, c[1] * 3.6, c[2] * 3.6], .34); if (r > 1.6 && !this.rip) { this.rip = .6; this.post.shock(x, y, z, Math.min(1.8, r * .45), .45); } if (r > 1.2) gust(x, z, Math.min(1.5, r * .3)); }
  /** 地上留一塊焦痕和發燙的裂縫，慢慢冷掉 */
  scar(x, z, r, c, life = 1.5) { const y = seaH(x, z) + .1, rot = rnd(TAU); this.p.add({ cell: C.ink2, x, y, z, s: r * 2.3, life: life * 1.2, hold: .35, hot: 0, flat: 1, rot, c: [.012, .008, .02], a: .62, add: 0 }); this.p.add({ cell: C.crack, x, y: y + .04, z, s: r * 1.9, grow: .12, life, hold: .08, hot: 1.3, flat: 1, rot, c }); }
  /** 往四周濺開的水花 */
  spray(x, z, r, c, n = 12, v = 8) { for (let i = 0; i < n; i++) { const a = i / n * TAU + rnd(-.2, .2), s = rnd(.6, 1.2) * v; this.p.add({ cell: i % 3 ? C.streak : C.bubble, x: x + Math.cos(a) * r, y: .5, z: z + Math.sin(a) * r, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: rnd(3, 8), grav: -14, drag: 1.5, s: i % 3 ? .2 : rnd(.2, .42), align: i % 3 ? .16 : 0, life: rnd(.3, .6), c }); } }
  clear() { this.swings = []; this.bolts = []; this.dec.clear(); this.v.clear(); this.num.list = []; }
}

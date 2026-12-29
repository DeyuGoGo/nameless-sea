// 有厚度的立體特效：水刃（一片掃過去的弧）、水牆（往外推的一圈浪）、爆球（會破掉的球殼）、光柱
// 每種共用一份幾何與著色器，用完收回池子重複使用
import * as THREE from '../../vendor/three.module.min.js';
import { G, KEEP, FACE, FADE, PURE } from './glsl.js';
import { TU, TERR } from '../world/terrain.js';
import { clamp, easeOut, TAU } from '../util.js';

const NOISE = 'float nz2(vec2 p){ return texture(uNoise,p/64.).r; } float fbm(vec2 p){ return nz2(p)*.5+nz2(p*2.1+7.)*.3+nz2(p*4.3+3.)*.2; }';
const HEAD = `precision highp float; uniform sampler2D uNoise; uniform vec4 uFace; uniform vec3 uC,uC2; uniform float uK,uT,uA,uSeed,uIn,uSun; in vec2 u; in vec3 vN,vP; out vec4 o; ${FACE} ${PURE} ${NOISE}`;
/** 三段上色：暗部濃、中段亮、最亮處燒白 */
const OUT = 'void put(float d,float hot,float body){ float a=clamp(d,0.,1.)*uA*faceFade(); if(a<.004) discard; vec3 c=mix(uC2,pure(uC),smoothstep(.05,.60,d))*(.40+d*.70)+(uC*.45+vec3(.5))*hot; o=vec4(c*a,a*body); }';
const VERT = body => `${TERR} uniform float uK,uT,uR,uH,uIn,uA0,uA1,uTilt,uSeed; uniform vec3 uPos; uniform vec2 uDir; out vec2 u; out vec3 vN,vP; void main(){ u=uv; vec3 p; vec3 n=vec3(0.,1.,0.); ${body} vN=n; vP=p; float lc=lift(uPos.xz), dl=lift(p.xz)-lc; p.y+=lc+dl/(1.+abs(dl)*.75); vec4 v=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; v.z+=1.6; vec4 q=projectionMatrix*v; gl_Position.z=q.z/q.w*gl_Position.w; }`;

const KINDS = {
  /** 水刃：u 沿著弧、v 由內到外；頭跑在前面，尾巴被雜訊吃掉 */
  arc: {
    geo: () => new THREE.PlaneGeometry(1, 1, 56, 5),
    vert: `float a=mix(uA0,uA1,u.x), sh=sin(clamp(u.x,0.,1.)*3.1416), wid=mix(.30,1.,pow(sh,.6)); float r=mix(mix(uR,uIn,wid),uR,u.y)*(.86+.14*min(1.,uK*4.)); p=uPos+vec3(cos(a)*r,(u.y-.35)*uTilt*sh+.12*sin(u.x*9.+uSeed),sin(a)*r);`,
    frag: `void main(){ float hd=uK*1.75, back=hd-u.x; if(back<0.) discard; float tip=mix(.88,0.,smoothstep(0.,.42,back)), nib=smoothstep(tip-.04,tip+.10,u.y)*smoothstep(0.,.05,back); float len=1.05, tail=clamp(back/len,0.,1.);
      float st=fbm(vec2(u.x*7.+uSeed-uT*13.,u.y*52.+uSeed*3.)), st2=fbm(vec2(u.x*15.-uT*26.,u.y*110.)); float edge=nib*smoothstep(0.,.10,u.y)*smoothstep(1.,.93,u.y), ends=smoothstep(0.,.10,u.x)*smoothstep(1.,.90,u.x);
      float body=pow(u.y,2.4)*1.05, d=body*smoothstep(.34,.72,st)*1.15*edge*ends; float th=tail*tail*.95+max(0.,uK-.45)*1.1; d=smoothstep(th,th+.28,d)*(1.-tail*.55);
      float rim=smoothstep(.70,.90,u.y)*edge*ends*smoothstep(.75,.0,tail), front=smoothstep(.16,.0,back)*edge*ends*.9; put(d*.80+rim*.45,(rim*.85+front*.35*u.y)*(1.-smoothstep(.5,.95,uK))*(.4+st2*.9)+pow(d,5.)*.25,.40); }`,
  },
  /** 水牆：往外推的一圈浪，上緣是破碎的浪花 */
  wall: {
    geo: () => new THREE.CylinderGeometry(1, 1, 1, 96, 6, true),
    vert: `float a=u.x*6.28318; float r=uR*(1.+.22*u.y*(.4+uK)); p=uPos+vec3(cos(a)*r,u.y*uH,sin(a)*r); n=vec3(cos(a),0.,sin(a));`,
    frag: `void main(){ float ar=u.x*uIn; float n=fbm(vec2(ar*3.+uSeed,u.y*5.-uT*9.)), m=fbm(vec2(ar*9.+uSeed*2.,u.y*12.-uT*20.)); float top=1.-u.y; float d=top*(.55+n*1.0)+m*.25*top; float th=.34+uK*uK*.78; d=smoothstep(th,th+.34,d); float foot=smoothstep(.16,.0,u.y)*(1.-uK);
      if(uSun>1.5){ float cil=max(0.,.5+.5*sin(u.x*6.28318*96.+n*3.)); cil*=cil; float, w=smoothstep(.02,.16,u.y)*smoothstep(1.,.35,u.y); vec3 rb=max(vec3(0.),.5+.5*cos(6.28318*(u.y*1.15+u.x*2.-uT*.8+n*.22+vec3(0.,.33,.67)))); float e=(w*(.22+.95*cil*(.4+m))+foot*.8)*(1.-uK*uK)*uA*faceFade(); if(e<.004) discard; o=vec4((pow(rb,vec3(1.5))*1.9+foot*.6+cil*w*.25)*e,e*.18); return; } // 虹冠：櫛水母纖毛那種一絲一絲的彩光
      put(d*.85+foot*.5,foot*.9+pow(d,3.)*.45*(1.-uK),.30); }`,
  },
  /** 爆球：先是一顆實心亮球，接著從裡面破開，只剩邊緣的殼 */
  ball: {
    geo: () => new THREE.SphereGeometry(1, 40, 24),
    vert: `n=normalize(position); vec3 d=n; float b=texture(uNoise,(vec2(atan(d.z,d.x)*3.,d.y*6.)+uSeed+uT*2.)/40.).r; p=uPos+d*uR*(.90+.22*b)*vec3(1.,uH,1.);`,
    frag: `void main(){ vec3 V=normalize(cameraPosition-vP); float f=1.-abs(dot(normalize(vN),V)); float ang=u.x*14.; float n=fbm(vec2(ang+uSeed+uT*1.5,u.y*12.-uT*3.)), m=fbm(vec2(ang*2.7-uT*5.,u.y*31.+uSeed)); float fil=pow(1.-abs(n*2.-1.),5.);
      if(uSun>.5){ float s=smoothstep(1.,.80,f), z=pow(1.-f,1.4), gr=smoothstep(.35,.75,n*.6+m*.4); vec3 q=mix(vec3(1.5,.16,.02),vec3(2.7,.95,.10),clamp(z*1.1+gr*.35-.1,0.,1.)); q=mix(q,vec3(3.4,2.6,1.3),smoothstep(.55,1.,z+gr*.18)); float a=s*uA*faceFade(); if(a<.004) discard; o=vec4(q*a,a*.9); return; }
      float d=mix(.55,.05+pow(f,2.6)*.95+fil*.38*f,smoothstep(0.,uIn,uK)); float th=smoothstep(.30,1.,uK)*1.02; d*=smoothstep(th,th+.20,n*.7+m*.3+f*.18+.06); put(d*.8,mix(.35,pow(f,4.)*.8+fil*.25*f,smoothstep(0.,uIn+.05,uK))*(1.-uK*.7),.25); }`,
  },
  /** 光柱：從上面劈到地上，中間白、兩側散開 */
  beam: {
    geo: () => new THREE.PlaneGeometry(1, 1, 1, 24),
    vert: `vec3 R=vec3(viewMatrix[0][0],0.,viewMatrix[2][0]); float w=uR*(.7+.5*pow(1.-u.y,3.)); p=uPos+normalize(R)*(u.x-.5)*2.*w+vec3(uDir.x*u.y,u.y*uH,uDir.y*u.y);`,
    frag: `void main(){ float x=abs(u.x-.5)*2.; float n=fbm(vec2(u.x*8.+uSeed,u.y*16.+uT*40.)); float w=(1.-uK)*(.75+n*.5); float core=smoothstep(w*.34,w*.10,x), glow=pow(max(0.,1.-x),2.6)*(1.-uK); float up=smoothstep(1.,.70,u.y); put((core+glow*.55)*up,core*up*1.6*(1.-uK*.6),.25); }`,
  },
};

export class Vfx {
  constructor(gfx) { this.scene = gfx.scene; this.list = []; this.pool = Object.fromEntries(Object.keys(KINDS).map(k => [k, []])); this.geo = {}; }
  make(kind) {
    const K = KINDS[kind], u = Object.fromEntries(['uK', 'uT', 'uR', 'uH', 'uIn', 'uA0', 'uA1', 'uTilt', 'uSeed', 'uA', 'uSun'].map(n => [n, { value: 0 }]));
    Object.assign(u, TU, { uNoise: G.uNoise, ...FADE, uPos: { value: new THREE.Vector3() }, uDir: { value: new THREE.Vector2() }, uC: { value: new THREE.Color() }, uC2: { value: new THREE.Color() } });
    const m = new THREE.Mesh(this.geo[kind] ||= K.geo(), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...KEEP, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: (kind === 'ball' ? 'uniform sampler2D uNoise; ' : '') + VERT(K.vert), fragmentShader: HEAD + OUT + K.frag }));
    m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = 51; this.scene.add(m); return { m, u };
  }
  /** 先把每種各畫一次，第一次放招才不會卡一下 */
  warm(r, cam) { for (const k in KINDS) this.pool[k].push(this.make(k)); r.compile(this.scene, cam); for (const k in KINDS) this.pool[k][0].m.visible = false; }
  /** o: x y z c c2(暗部顏色) r r0(起始半徑) h life in a0 a1 tilt a follow size(k)=>倍率 */
  add(kind, o) {
    const P = this.pool[kind].pop() || this.make(kind), u = P.u, c = o.c; P.m.visible = true;
    u.uC.value.setRGB(...c); u.uC2.value.setRGB(...(o.c2 || [c[0] * .22, c[1] * .18, c[2] * .42])); u.uSeed.value = Math.random() * 40; u.uTilt.value = o.tilt ?? 0; u.uSun.value = +(o.sun || 0); u.uIn.value = o.in ?? .4; u.uA0.value = o.a0 || 0; u.uA1.value = o.a1 ?? TAU; u.uDir.value.set(o.dx || 0, o.dz || 0);
    const f = { kind, P, o, t: 0, life: o.life || .4 }; this.list.push(f); this.step(f, 0); return f;
  }
  step(f, dt) {
    const { o, P: { u } } = f; f.t += dt; const k = clamp(f.t / f.life), g = o.lin ? k : easeOut(k), F = o.follow; u.uK.value = k; u.uT.value = f.t; u.uA.value = (o.a ?? 1) * Math.min(1, (1 - k) * 4);
    u.uR.value = (o.r0 ?? o.r * .25) + (o.r - (o.r0 ?? o.r * .25)) * g; u.uH.value = (o.h ?? 1) * (f.kind === 'wall' ? Math.sin(Math.min(1, k * 1.5 + .12) * 1.75) : 1); u.uPos.value.set(F ? F.x : o.x, o.y ?? .1, F ? F.z : o.z);
  }
  update(dt) { this.list = this.list.filter(f => { this.step(f, dt); if (f.t < f.life && !f.kill) return true; f.P.m.visible = false; this.pool[f.kind].push(f.P); return false; }); }
  clear() { for (const f of this.list) { f.P.m.visible = false; this.pool[f.kind].push(f.P); } this.list = []; }
}

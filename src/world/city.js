// 第二關：沉在海溝裡的大樓。從上往下看得到屋頂與亮著的窗；主角游到上方，底下的燈會一盞盞熄掉，離開再亮
import * as THREE from '../../vendor/three.module.min.js';
import { litMaterial } from '../engine/glsl.js';
import { instanced } from '../engine/models.js';
import { hash2, lerp, cells } from '../util.js';
import { TU, baseAt, depthAt } from './terrain.js';
const MAX = 520, STEP = 2.9;
const VERT = /* glsl */`in vec4 iA,iB; uniform float uDrop; out vec3 vP,vQ; flat out vec3 vN,vI; flat out vec2 vH;
void main(){
  float lean=iB.z>.70?(iB.w-.5)*.36:(iB.w-.5)*.05, c=cos((iB.w-.5)*.46), k=sin((iB.w-.5)*.46); vH=vec2(iA.w,iB.x)*.5; vQ=vec3(position.x*iA.w,(position.y-.5)*iB.y,position.z*iB.x); // vQ：從屋頂往下量
  vec3 q=vec3(vQ.x+lean*vQ.y,vQ.y-lean*vQ.x,vQ.z); vP=iA.xyz+vec3(q.x*c-q.z*k,q.y,q.x*k+q.z*c)-vec3(0.,uDrop,0.); vN=vec3(normal.x*c-normal.z*k,normal.y,normal.x*k+normal.z*c); vI=vec3(iB.z,iB.w,normal.y>.5?1.:abs(normal.x)>.5?2.:0.);
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
const FRAG = /* glsl */`uniform sampler2D tG,tW; uniform vec3 uStone; in vec3 vP,vQ; flat in vec3 vN,vI; flat in vec2 vH;
void main(){
  vec3 V=normalize(cameraPosition-vP), a, glow=vec3(0.); float dn=lift(uHero.xz)-vP.y, inside=gl_FrontFacing?0.:1.; bool roof=vI.z==1., sx=vI.z>1.5; rimK=.25;
  // 有些樓頂崩掉一角，看得到裡面的樓板
  float edge=1.; if(vI.x<.40){ vec2 d=normalize(vec2(vI.y-.5,vI.x*2.5-.42)); edge=.35-max(0.,dot(vQ.xz,d)+.30)*2.1+(vnoise(vQ.xz*2.6+vI.x*90.)-.5)*1.1-vQ.y; if(edge<0.) discard; }
  float broken=smoothstep(.16,.02,edge); vec3 moon=vec3(.10,.17,.34);
  if(roof){ vec2 e=vH-abs(vQ.xz); float b=min(e.x,e.y); a=texture(tG,vP.xz*.22+vI.x).rgb*vec3(1.1,1.35,1.8)*mix(.55,1.,smoothstep(.13,.42,b)); glow=vec3(.08,.15,.29)*smoothstep(.13,.08,b)*(.6+.8*vnoise(vP.xz*3.)); if(inside>.5) a*=.2; } // 女兒牆的亮邊
  else {
    float W=sx?vH.y*2.:vH.x*2., n=floor(W/.50), u=((sx?vQ.z:vQ.x)/W+.5)*n, v=-vQ.y/.68; vec2 i=vec2(floor(u),floor(v)), f=vec2(fract(u),fract(v)); a=texture(tW,vec2((sx?vP.z:vP.x)*.21+vI.x*3.,vP.y*.21)).rgb*uStone*vec3(1.15,1.4,1.85);
    vec2 w=vec2((f.x-.5)*W/n,(.5-f.y)*.68); float arch=max(w.y>.06?length(vec2(w.x,w.y-.06))-.115:abs(w.x)-.115,-w.y-.20), win=smoothstep(.014,-.010,arch), frame=smoothstep(.055,.030,arch)*(1.-win), sill=smoothstep(.02,.0,abs(w.y+.235))*step(abs(w.x),.17), band=step(3.5,mod(i.y,5.))*smoothstep(.16,.10,f.y);
    a*=1.+.55*frame+.9*sill+.8*band-.45*smoothstep(.10,.30,f.y)*step(f.y,.32)*step(3.5,mod(i.y,5.)); a*=mix(1.35,1.,smoothstep(.0,.12,min(u,n-u)*W/n)); // 窗框、窗台、腰線、牆角
    float h=hash21(i+vI.xy*91.+(sx?37.:0.)), fl=hash21(vec2(i.y,vI.x*57.)); vec2 c=vec2(vP.x-uHero.x,vP.z-uHero.z+dn*1.19); float r=length(c)-h*3.2, on=step(h,.05+.26*vI.y+.34*step(.80,fl))*step(.4,v)*(1.-inside); on*=clamp((r-3.6)*2.+(hash21(vec2(floor(uTime*17.),h*99.))-.5)*2.4*step(abs(r-3.9),.7),0.,1.); // 正下方的燈會先閃再熄
    a=mix(a,vec3(.006,.012,.032),win); glow=uMagma*win*on*(.38+.62*h)*(.55+.45*smoothstep(.012,.022,abs(w.x)))*(.55+.45*smoothstep(-.25,.12,w.y))+uMagma*on*.085*exp(-length(w)*5.5);
    if(inside>.5){ float slab=smoothstep(.80,.86,f.y); a=mix(vec3(.012,.018,.040),vec3(.16,.21,.34),slab)*(.5+.8*vnoise(vP.xz*2.+vP.y)); glow=vec3(0.); } } // 裡面只看得到一層一層的樓板
  a=mix(a,vec3(.42,.52,.70),broken*(1.-inside)*.75); vec3 c=shade(a,vN,V,vP,.0,0.)+a*moon*(roof?1.:sx?.34:.60);
  float fk=farK(vP), k=exp(-max(dn-2.5,0.)*.13)*fk; vec3 haze=mix(uAbyss,vec3(.012,.036,.105),smoothstep(2.,9.,dn)); haze=mix(haze,uFog,smoothstep(uFogR.x+4.,uFogR.y+6.,length((vP.xz-uHero.xz)*vec2(.8,1.)))*.6);
  outC=vec4((mix(haze,c,k)+glow*fk*mix(k,1.,roof?0.:.25))*uDim,0.); }`;
export class City {
  constructor(root, u) {
    const g = new THREE.BoxGeometry(1, 1, 1); this.I = instanced(g, MAX, { iA: 4, iB: 4 }); this.cx = this.cz = 1e9;
    this.m = new THREE.Mesh(this.I.g, litMaterial({ uniforms: { tG: u.tG, tW: u.tW, uStone: u.uStone, uDrop: u.uDrop }, vertex: VERT, fragment: FRAG, side: THREE.DoubleSide })); this.m.frustumCulled = false; this.m.renderOrder = -9; root.add(this.m);
  }
  mood(on) { this.on = on; this.m.visible = on; this.cx = 1e9; }
  update(x, z, R) {
    if (!this.on) return; const o = TU.uTerrO.value, cx = Math.round((x - o.x) / STEP), cz = Math.round((z - o.y) / STEP); if (Math.abs(cx - this.cx) < 2 && Math.abs(cz - this.cz) < 2 && R === this.R) return; this.R = R; this.cx = cx; this.cz = cz;
    const A = this.I.arr.iA.array, B = this.I.arr.iB.array; let n = 0; cells(R, STEP, 12, (i, j) => {
      const gx = cx + i, gz = cz + j, h = k => hash2(gx, gz, 900 + k), px = o.x + (gx + (h(0) - .5) * .30) * STEP, pz = o.y + (gz + (h(1) - .5) * .30) * STEP, w = lerp(1.5, 2.5, h(2)), d = lerp(1.4, 2.3, h(3)); if (n >= MAX || depthAt(px, pz) < 13.5 || h(4) < .12) return;
      const y = baseAt(px, pz) - lerp(3.4, 10, h(5) ** .8); A.set([px, y, pz, w], n * 4); B.set([d, 26, h(6), h(7)], n * 4); n++;
      if (h(6) > .40 && h(6) < .70 && n < MAX) for (let k = 1, up = lerp(.7, 1.5, h(8)); k <= (h(9) > .5 ? 2 : 1) && n < MAX; k++) { A.set([px, y + up * k, pz, w * (1 - k * .28)], n * 4); B.set([d * (1 - k * .28), up * k, h(6), h(7)], n * 4); n++; } // 階梯狀的頂
    });
    this.I.flush(n);
  }
}

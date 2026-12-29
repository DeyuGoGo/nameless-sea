// 大量生物：每種一次繪製，游動全部在頂點著色器裡算
import * as THREE from '../../vendor/three.module.min.js';
import { litMaterial, depthMaterial } from './glsl.js';
import { instanced } from './models.js';
/** 動作種類：0 魚（左右擺）1 鯨豚（上下擺）2 水母（一收一放）3 魟（拍翅）4 蟹（抖腳）5 龜（划水）6 直立（海馬）7 大王烏賊（腕足擺動）8 女王（裙邊飄）9 觸手（底部固定）10 花園鰻、海葵（底部固定、不壓扁）11 不動 */
export const SWIM = { fish: 0, whale: 1, jelly: 2, ray: 3, crab: 4, turtle: 5, upright: 6, kraken: 7, gown: 8, arm: 9, eel: 10, still: 11 };
const VERT = /* glsl */`
in vec4 iA, iB, iC; uniform float uHull, uSwim, uAmp, uFreq, uWave; out vec2 vUv; out vec3 vN, vP, vL; out vec4 vC; out float vH;
vec3 swim(vec3 p, float ph){
  float t=uTime*uFreq+ph;
  if(uSwim<.5){ float k=.5-p.x, w=.12+k*k*1.1; p.z+=sin(p.x*uWave+t)*uAmp*w; }
  else if(uSwim<1.5){ float k=.5-p.x, w=.08+k*k*1.2; p.y+=sin(p.x*uWave+t)*uAmp*w; }
  else if(uSwim<2.5){ float s=sin(t), up=smoothstep(-.1,.5,p.y); float r=1.+(s*.16)*(1.-up*.6); p.xz*=r; p.y*=1.-s*.09; p.x+=sin(t*.6+p.y*7.)*.06*smoothstep(.1,-.5,p.y); }
  else if(uSwim<3.5){ float w=abs(p.z); p.y+=sin(t-w*3.2-p.x*1.2)*w*w*uAmp*4.; float k=max(0.,-p.x-.1); p.z+=sin(p.x*6.+t)*k*.18; }
  else if(uSwim<4.5){ float l=smoothstep(.16,.42,abs(p.z)); p.y+=abs(sin(t*2.+p.x*26.+step(0.,p.z)*1.57))*l*.10; p.x+=sin(t*2.+p.x*26.)*l*.05; }
  else if(uSwim<5.5){ float l=smoothstep(.2,.45,abs(p.z)); p.y+=sin(t+p.x*2.)*l*l*uAmp*3.; p.x+=cos(t+p.x*2.)*l*.07; }
  else if(uSwim<6.5){ p.z+=sin(p.y*5.+t)*.06*(.5-p.y); p.x+=sin(p.y*4.+t*.8)*.03*(.5-p.y); }
  else if(uSwim<7.5){ float s=p.x<0.?-1.:1., w=smoothstep(-.04,-.42,p.y)+smoothstep(.20,.34,abs(p.x)); p.x+=sin(t+p.y*9.+s*.8)*w*uAmp; p.z+=sin(t*.8+abs(p.x)*9.+p.y*5.)*w*uAmp*1.3; p.x*=1.+.045*sin(t*1.3)*smoothstep(.0,.2,p.y); }
  else if(uSwim<8.5){ float r=length(p.xy), w=smoothstep(.24,.50,r), a=atan(p.y,p.x); p.z+=sin(t+a*3.)*w*uAmp; p.xy*=1.+sin(t*.9+a*2.)*w*uAmp*.7; p.y+=smoothstep(.02,-.3,p.y)*sin(t*.5)*.012; }
  else if(uSwim>9.5){ if(uSwim<10.5){ float k=p.y+.5; p.x+=sin(t+p.y*4.)*k*k*uAmp; p.z+=cos(t*.8+p.y*3.)*k*k*uAmp; } }
  else { float k=p.y+.5; p.xz*=vec2(.62,.42); p.x+=sin(t+p.y*4.)*k*k*uAmp; p.z+=cos(t*.8+p.y*3.)*k*k*uAmp; }
  return p;
}
vec3 rot(vec3 p){ float c=cos(iB.y),s=sin(iB.y); p=vec3(p.x,p.y*c+p.z*s,-p.y*s+p.z*c); c=cos(iB.z);s=sin(iB.z); p=vec3(p.x*c-p.y*s,p.x*s+p.y*c,p.z); c=cos(iB.x);s=sin(iB.x); return vec3(p.x*c-p.z*s,p.y,p.x*s+p.z*c); }
vec3 place(out vec3 N){
  vec3 p=swim(position,iB.w), n=normal; float q=iC.z; p*=vec3(1.-q*.45,1.+q,1.-q*.45);
  if(uSwim<.5){ float e=.02; vec3 p2=swim(position+vec3(e,0,0),iB.w); vec2 d=normalize(vec2(e+0.,p2.z-swim(position,iB.w).z)); n=vec3(n.x*d.x-n.z*d.y,n.y,n.x*d.y+n.z*d.x); }
  N=rot(n); return rot(p*iA.w)+iA.xyz+vec3(0.,lift(iA.xz),0.);
}`;
const MAIN = VERT + `void main(){ vec3 N; vec3 P=place(N); vL=position; P+=N*uHull*(1.+iC.w*.35); vUv=SIDE_UV; vN=N; vP=P; vC=iC; vH=fract(iB.w*.137); gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`;
export class Creatures {
  constructor(gfx, model, o) {
    const m = this.max = o.max || 300, I = instanced(model.geo, m, { iA: 4, iB: 4, iC: 4 }); this.I = I; this.n = 0;
    const main = MAIN.replace('SIDE_UV', model.kind === 'top' ? 'uv' : 'uv+vec2(-normal.x,normal.y)*abs(position.z)*.8*smoothstep(.45,.08,abs(normal.z))'); // 側面往內取貼圖，避免被拉成條紋
    const un = { uSwim: { value: SWIM[o.swim] }, uAmp: { value: o.amp ?? .16 }, uFreq: { value: o.freq ?? 9 }, uWave: { value: o.wave ?? 5 }, tM: { value: model.tex }, uTint: { value: new THREE.Color(...(o.tint ?? [1, 1, 1])) }, uVary: { value: o.vary ?? .4 }, uGloss: { value: o.gloss ?? .5 }, uThru: { value: o.thru ?? 0 }, uBright: { value: o.boss ? 1.12 : 1 }, uRimS: { value: new THREE.Vector3(...(o.boss ? [4.6, .55, .12] : [2.6, .55, .4])) }, uBoss: { value: o.boss ? 1 : 0 }, uBurst: { value: new THREE.Vector3(...(o.burst || [1.2, .8, .6])).multiplyScalar(1.7) }, uEdge: { value: new THREE.Color(o.edge ?? (o.boss ? 0xffb030 : 0xff4a3a)) } };
    const mat = litMaterial({ uniforms: { ...un, uHull: { value: 0 } }, vertex: main, fragment: `uniform sampler2D tM; uniform vec3 uTint,uEdge; uniform float uGloss,uThru,uVary,uBright; uniform vec3 uRimS,uBurst; uniform float uBoss; in vec2 vUv; in vec3 vN,vP,vL; in vec4 vC; in float vH;
      void main(){ float dn=vnoise(vL.xy*17.+vC.y*3.)*.75+vnoise(vL.xy*43.)*.25; if(vC.y>0.&&dn<vC.y) discard;
        vec3 a=texture(tM,vUv).rgb*uTint*mix(vec3(1.),mix(vec3(.74,.96,1.12),vec3(1.10,.94,.80),vH),uVary)*mix(uFoeDim,vec3(1.),max(uBoss,vC.w)); /* 小怪壓暗一階，讓主角最亮 */ vec3 N=nz(vN), V=normalize(cameraPosition-vP); rimK=uRimS.z;
        float gold=smoothstep(.62,.9,a.r)*smoothstep(.45,.8,a.g)*smoothstep(.06,.32,a.r-a.b), cy=smoothstep(.45,.8,a.b)*smoothstep(.12,.4,a.b-a.r)*smoothstep(.4,.7,a.g);
        vec3 c=shade(a,N,V,vP,uGloss,uThru)+a*uLift*(.55+.45*N.y)+a*(gold*1.5+cy*2.2);
        float nv=1.-clamp(dot(N,V),0.,1.), fr=pow(nv,2.2); c+=uFoeRim*pow(nv,uRimS.x)*uRimS.y*smoothstep(-.1,.8,N.y)+uEdge*vC.w*fr*.55; /* 邊光只在朝上的那一側，像水面照下來 */
        { float dn=smoothstep(.25,-.75,N.y); vec3 env=mix(uFogDeep,uShade,.5); env/=max(max(env.r,env.g),max(env.b,.01)); c=mix(c,dot(c,vec3(.34,.50,.16))*env*1.35,(.09+.26*dn)*(1.-.5*uBoss)); c*=1.-.28*dn; } /* 混一點周圍的水色，肚子那面混多一點、也暗一點 */
        c=fogged(c*uBright,vP); { float f=clamp(vC.x,0.,1.); c=mix(c,mix(a*2.4+.30,vec3(1.7,1.75,1.8),smoothstep(.8,1.,f)*.55),f*.9); float w=clamp(-vC.x,0.,1.); c=mix(c,a*vec3(1.6,.5,.5)+vec3(1.1,.05,.12)*(.35+fr),w); } /* 正值＝受擊發白，負值＝出招前發紅 */
        if(vC.y>0.) c+=uBurst*smoothstep(.13,.0,dn-vC.y);
        outC=vec4(c,0.); }` });
    const hull = litMaterial({ uniforms: { ...un, uHull: { value: o.hull ?? .027 } }, vertex: main, side: THREE.BackSide, fragment: `uniform vec3 uEdge; in vec2 vUv; in vec3 vN,vP,vL; in vec4 vC;
      void main(){ float dn=vnoise(vL.xy*17.+vC.y*3.)*.75+vnoise(vL.xy*43.)*.25; if(vC.y>0.&&dn<vC.y) discard; vec3 c=mix(fogged(uFoeInk,vP),(uEdge*3.4+vec3(0.,.3,.3))*(.8+.35*sin(uTime*7.+vL.x*6.)),clamp(vC.w,0.,1.)); c=mix(c,vec3(2.4,.12,.2),clamp(-vC.x*2.,0.,1.)); outC=vec4(mix(c,vec3(1.6),clamp(vC.x,0.,1.)*.8),0.); }` });
    this.mesh = new THREE.Mesh(I.g, mat); this.hull = new THREE.Mesh(I.g, hull); this.u = un;
    for (const x of [this.mesh, this.hull]) { x.frustumCulled = false; gfx.scene.add(x); }
    this.dm = depthMaterial(VERT + 'void main(){ vec3 N; vec3 P=place(N); if(iC.y>0.) P=vec3(0.,-90.,0.); gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }', un, { side: THREE.DoubleSide }); // 死掉的當下影子就消失
    this.cast = gfx.cast(this.mesh, this.dm);
  }
  begin() { this.n = 0; }
  put(x, y, z, s, yaw, roll, pitch, ph, flash, dis, sq, edge) { if (this.n >= this.max) return; const j = this.n++ * 4, { iA, iB, iC } = this.I.arr; const a = iA.array, b = iB.array, c = iC.array; a[j] = x; a[j + 1] = y; a[j + 2] = z; a[j + 3] = s; b[j] = yaw; b[j + 1] = roll; b[j + 2] = pitch; b[j + 3] = ph; c[j] = flash; c[j + 1] = dis; c[j + 2] = sq; c[j + 3] = edge; }
  end() { this.I.flush(this.n); const v = this.n > 0; this.mesh.visible = this.hull.visible = v; }
}

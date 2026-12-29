// 後製：柔光暈、移軸模糊、分區調色、衝擊格（兩色剪影）、水波折射
import * as THREE from '../../vendor/three.module.min.js';
import { G } from './glsl.js';
const VS = 'out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const quadMat = (fs, uniforms, vs = VS) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: 'precision highp float; in vec2 vUv; out vec4 o;\n' + fs, uniforms, depthTest: false, depthWrite: false });
/** 用最小的縮圖算整張畫面有多亮，特效炸太多時自動把曝光壓下來 */
const VS_AV = `uniform sampler2D tS; out vec2 vUv; flat out float vAv; void main(){ vUv=uv; float a=0.; for(int y=0;y<4;y++) for(int x=0;x<6;x++) a+=dot(min(textureLod(tS,(vec2(x,y)+.5)/vec2(6.,4.),0.).rgb,vec3(3.)),vec3(.3,.55,.15)); vAv=a/24.; gl_Position=vec4(position.xy,0.,1.); }`;
/** 高解析時不做多重取樣，改在最後修掉鋸齒：沿著邊緣兩頭找端點，照離端點多遠去混 */
const FXAA = `uniform sampler2D t; uniform vec2 px; const vec3 W=vec3(.299,.587,.114); float L(vec2 u){ return dot(textureLod(t,u,0.).rgb,W); }
void main(){
  vec4 M=textureLod(t,vUv,0.); float m=dot(M.rgb,W), n=L(vUv+vec2(0.,px.y)), s=L(vUv-vec2(0.,px.y)), e=L(vUv+vec2(px.x,0.)), w=L(vUv-vec2(px.x,0.)), hi=max(m,max(max(n,s),max(e,w))), rg=hi-min(m,min(min(n,s),min(e,w)));
  if(rg<max(.045,hi*.11)){ o=M; return; }
  float ne=L(vUv+px), sw=L(vUv-px), nw=L(vUv+vec2(-px.x,px.y)), se=L(vUv+vec2(px.x,-px.y));
  bool H=abs(n+s-2.*m)*2.+abs(ne+se-2.*e)+abs(nw+sw-2.*w)>=abs(e+w-2.*m)*2.+abs(ne+nw-2.*n)+abs(se+sw-2.*s);
  float a=H?n:e, b=H?s:w, ga=abs(a-m), gb=abs(b-m), av=.5*((gb>ga?b:a)+m), g=max(ga,gb)*.25; vec2 st=(H?vec2(0.,px.y):vec2(px.x,0.))*(gb>ga?-1.:1.), al=H?vec2(px.x,0.):vec2(0.,px.y), p=vUv+st*.5;
  float d1=0., d2=0., l1=0., l2=0.; bool f1=false, f2=false;
  for(int i=0;i<8;i++){ float k=i<3?1.:i<5?2.:4.; if(!f1){ d1+=k; l1=L(p-al*d1)-av; f1=abs(l1)>=g; } if(!f2){ d2+=k; l2=L(p+al*d2)-av; f2=abs(l2)>=g; } if(f1&&f2) break; }
  float off=(m<av)!=((d1<d2?l1:l2)<0.)?.5-min(d1,d2)/(d1+d2):0., sub=smoothstep(0.,1.,clamp(abs((2.*(n+s+e+w)+ne+nw+se+sw)/12.-m)/rg,0.,1.));
  o=textureLod(t,vUv+st*max(off,sub*sub*.55),0.); }`;
const LV = 6;
export const SHOCKS = 4;
export class Post {
  constructor(gfx) {
    this.g = gfx; this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.s = new THREE.Scene(); this.s.add(this.q); this.c = new THREE.Camera();
    this.down = quadMat(`uniform sampler2D t; uniform vec2 px; uniform float first;
      vec3 S(vec2 d){ vec3 c=min(texture(t,vUv+d*px).rgb,vec3(24.)); return c; }
      void main(){ vec3 a=S(vec2(0)),b=S(vec2(-1,-1))+S(vec2(1,-1))+S(vec2(-1,1))+S(vec2(1,1)),c=S(vec2(-2,0))+S(vec2(2,0))+S(vec2(0,-2))+S(vec2(0,2)),d=S(vec2(-2,-2))+S(vec2(2,-2))+S(vec2(-2,2))+S(vec2(2,2));
      o=vec4(a*.125+b*.125+c*.0625+d*.03125,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.up = quadMat(`uniform sampler2D t, u; uniform vec2 px; uniform float k;
      vec3 S(vec2 d){ return texture(t,vUv+d*px).rgb; }
      void main(){ vec3 c=S(vec2(0))*4.+(S(vec2(1,0))+S(vec2(-1,0))+S(vec2(0,1))+S(vec2(0,-1)))*2.+S(vec2(1,1))+S(vec2(-1,1))+S(vec2(1,-1))+S(vec2(-1,-1)); o=vec4(mix(texture(u,vUv).rgb,c/16.,k),1.); }`,
      { t: { value: null }, u: { value: null }, px: { value: new THREE.Vector2() }, k: { value: .6 } });
    this.u = {
      uFace: G.uFace,
      tS: { value: null }, uKeyAv: { value: .13 }, uEdgeC: { value: new THREE.Color(1, .90, .74) }, uEdgeA: { value: .8 }, uGhost: { value: new THREE.Color(1.25, .34, .72) }, tC: { value: null }, tB: { value: null }, tH: { value: null }, tD: { value: null }, uPx: { value: new THREE.Vector2() }, uT: { value: 0 }, uAsp: { value: 1 }, uNF: { value: new THREE.Vector4() },
      uExp: { value: 1 }, uBloom: { value: .16 }, uGlow: { value: .22 }, uSat: { value: 1 }, uCon: { value: 1 }, uLo: { value: new THREE.Color(.0, .02, .05) }, uHi: { value: new THREE.Color(1, .97, .9) }, uVig: { value: new THREE.Color(.01, .03, .06) }, uVigA: { value: .8 },
      uImpact: { value: 0 }, uImpA: { value: new THREE.Color(.03, .0, .04) }, uImpB: { value: new THREE.Color(1, .93, .84) }, uCa: { value: 0 }, uHurt: { value: 0 }, uUlt: { value: 0 }, uFade: { value: 0 }, uDof: { value: 1 }, uFocus: { value: 35 },
      uShock: { value: Array.from({ length: SHOCKS }, () => new THREE.Vector4(0, 0, 0, 0)) },
    };
    this.final = quadMat(`uniform vec4 uFace; flat in float vAv; uniform float uKeyAv,uEdgeA; uniform vec3 uEdgeC,uGhost; uniform sampler2D tC,tB,tH,tD; uniform vec2 uPx; uniform float uT,uAsp,uExp,uBloom,uGlow,uSat,uCon,uVigA,uImpact,uCa,uHurt,uUlt,uFade,uDof,uFocus; uniform vec3 uLo,uHi,uVig,uImpA,uImpB; uniform vec4 uNF; uniform vec4 uShock[${SHOCKS}];
      float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      float vd(vec2 u){ float z=texture(tD,u).r*2.-1.; return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x)); }
      vec3 tone(vec3 x){ x*=.62; return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      void main(){
        vec2 u=vUv, c=u-.5; float e=dot(c,c);
        u+=vec2(sin(u.y*17.+uT*1.1),cos(u.x*15.+uT*.9))*.0011*(.3+e*2.);
        for(int i=0;i<${SHOCKS};i++){ vec4 s=uShock[i]; if(s.w<=0.) continue; vec2 d=(vUv-s.xy)*vec2(uAsp,1.); float r=length(d), w=smoothstep(.09,.0,abs(r-s.z))*smoothstep(.02,.10,r)*smoothstep(.04,.13,s.z); u-=d/max(r,.001)*w*s.w*vec2(1./uAsp,1.); }
        float D=vd(u), near=smoothstep(uFocus-7.5,uFocus-16.,D), far=smoothstep(uFocus+6.5,uFocus+17.,D);
        float tilt=smoothstep(.30,.56,abs(vUv.y-.52)); float coc=clamp(max(max(near,far),tilt*.55)*uDof,0.,1.);
        vec2 ca=c*(.0010+uCa*.012)*(.3+e*3.);
        vec4 mid=texture(tC,u); float hm=clamp(mid.a,0.,1.), hid=clamp(mid.a-1.,0.,1.), hot=smoothstep(1.1,3.2,max(mid.r,max(mid.g,mid.b))); coc*=1.-hot*.9; // 很亮的特效（閃電、爆炸芯）不跟著背景一起糊
        vec3 s=vec3(texture(tC,u+ca).r,mid.g,texture(tC,u-ca).b);
        float key=1./(1.+max(0.,vAv-uKeyAv)*2.3); // 主角比其他東西少壓一點，亂戰裡才看得到她
        vec3 hb=texture(tH,u).rgb, bl=texture(tB,u).rgb; bl/=1.+max(0.,dot(bl,vec3(.3,.55,.15))-.10)*2.6; // 光暈壓上限，特效再多也不起霧
        s=mix(s,hb,coc*.92);
        // 柔光暈：把模糊版以濾色疊回去，亮部會暈開、暗部保住墨色
        vec3 g=1.-(1.-min(s,vec3(1.)))*(1.-min(bl,vec3(1.))); s=mix(s,max(s,g),uGlow);
        s+=bl*uBloom*(1.-hm*.6); s*=uExp*mix(key,1.,hm*.7);
        if(length(gl_FragCoord.xy-uFace.xy)<uFace.z*7.){ vec2 q=uPx*1.6; float g=0.,up=0.; for(int i=0;i<8;i++){ float n=float(i)*.785+.39,k=min(1.,texture(tC,u+vec2(cos(n),sin(n))*q).a); g+=k; up-=sin(n)*k; } g=clamp(g*.34,0.,1.)-hm; s=mix(s,mix(vec3(.02,.01,.05),uEdgeC*1.15,smoothstep(-.6,1.2,up)),clamp(g,0.,1.)*uEdgeA); } // 主角外圈：上緣一道光、下緣一道深色
        s=mix(s,uGhost*(.55+.9*dot(s,vec3(.3,.55,.15))),hid*.46); // 被擋住的部分：蓋一層淡粉色，連同外圈一起看得出她在哪
        float l0=dot(s,vec3(.3,.55,.15));
        vec3 t=tone(s); float l=dot(t,vec3(.3,.59,.11));
        t=max(mix(vec3(l),t,uSat),0.); t=pow(t,vec3(uCon)); if(uUlt>0.){ float ch=t.r-max(t.g,t.b*.92), keep=clamp(smoothstep(.05,.20,ch)+smoothstep(.62,.88,l),0.,1.); vec3 duo=mix(vec3(.012,.004,.035),vec3(.30,.16,.46),smoothstep(.02,.7,l)); t=mix(t,mix(duo,t*1.08,keep),uUlt*(1.-hm)); } 
        t=t*mix(vec3(1.),uHi,smoothstep(.25,.95,l))+uLo*(1.-smoothstep(0.,.5,l));
        float v=smoothstep(.18,.98,length(c*vec2(1.12,1.18))*1.28); t=mix(t,uVig,v*uVigA*(1.-hot*.75));
        t=mix(t,vec3(.55,.02,.05)*(.4+l),uHurt*smoothstep(.28,.90,length(c)*1.3));
        if(uImpact>0.){ vec3 av=s; for(int i=0;i<12;i++){ float n=float(i)*2.4,r=1.5+float(i)*.75; av+=min(texture(tC,u+vec2(cos(n),sin(n))*uPx*r).rgb,vec3(1.5))*uExp; } av/=13.; float lb=dot(av,vec3(.3,.55,.15)), k=smoothstep(.20,.24,l0+(texture(tH,u).r-.3)*.1)*mix(smoothstep(.17,.21,lb),1.,hm); vec3 im=mix(uImpA,uImpB,k); im=mix(im,vec3(.92,.10,.24),smoothstep(.10,.13,min(s.r-max(s.g,s.b),mix(av.r-max(av.g,av.b)+.04,9.,hm)))*.95); t=mix(t,im,uImpact); }
        t=mix(t,vec3(0.),uFade);
        t=pow(max(t,0.),vec3(1./2.2)); t+=(h(vUv*vec2(911.,733.)+fract(uT)*7.)-.5)*.018;
        o=vec4(t,1.); }`, this.u, VS_AV);
    this.fxaa = quadMat(FXAA, { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.shocks = Array.from({ length: SHOCKS }, () => ({ t: 1, life: 0 })); this.v = new THREE.Vector3();
  }
  /** aa：true 用 4 倍取樣，false 用後製修邊（快四成） */
  size(aa = this.aa) {
    this.aa = aa; const { w, h, pr } = this.g, W = Math.max(2, Math.round(w * pr)), H = Math.max(2, Math.round(h * pr));
    this.rt?.dispose(); this.ldr?.dispose(); this.dn?.forEach(r => r.dispose()); this.us?.forEach(r => r.dispose());
    const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false };
    this.rt = new THREE.WebGLRenderTarget(W, H, { ...o, depthBuffer: true, samples: aa ? 4 : 0, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) });
    this.ldr = aa ? null : new THREE.WebGLRenderTarget(W, H, { depthBuffer: false, generateMipmaps: false });
    const sz = i => [Math.max(2, W >> i + 1), Math.max(2, H >> i + 1)];
    this.dn = Array.from({ length: LV }, (_, i) => new THREE.WebGLRenderTarget(...sz(i), o)); this.us = Array.from({ length: LV - 1 }, (_, i) => new THREE.WebGLRenderTarget(...sz(i), o));
  }
  pass(mat, target) { this.q.material = mat; const r = this.g.r; r.setRenderTarget(target); r.render(this.s, this.c); }
  /** 世界座標打一圈水波折射 */
  shock(x, y, z, power = 1, life = .5) { const s = this.shocks.reduce((a, b) => a.life - a.t < b.life - b.t ? a : b); Object.assign(s, { t: 0, life, x, y, z, power }); }
  update(dt) {
    this.shocks.forEach((s, i) => { s.t += dt; const k = s.life ? s.t / s.life : 1, v = this.u.uShock.value[i]; if (k >= 1) return v.set(0, 0, 0, 0); this.g.screen(this.v, s.x, s.y, s.z); v.set(this.v.x * .5 + .5, this.v.y * .5 + .5, .03 + k * .34 * Math.sqrt(s.power), (1 - k) ** 2 * .02 * s.power); });
  }
  render(t) {
    const { r, scene, cam, overlay } = this.g, u = this.u;
    r.info.reset(); this.g.renderShadow();
    r.setRenderTarget(this.rt); r.clear(true, true, false); r.render(scene, cam);
    let src = this.rt.texture; this.dn.forEach((d, i) => { this.down.uniforms.t.value = src; const p = i ? this.dn[i - 1] : this.rt; this.down.uniforms.px.value.set(1 / p.width, 1 / p.height); this.pass(this.down, d); src = d.texture; });
    for (let i = LV - 2; i >= 0; i--) { const m = this.up.uniforms; m.t.value = i === LV - 2 ? this.dn[LV - 1].texture : this.us[i + 1].texture; m.u.value = this.dn[i].texture; const p = this.dn[i + 1]; m.px.value.set(1 / p.width, 1 / p.height); m.k.value = i === 0 ? .45 : .66; this.pass(this.up, this.us[i]); }
    u.tC.value = this.rt.texture; u.tS.value = this.dn[LV - 1].texture; u.uPx.value.set(this.g.pr / this.rt.width, this.g.pr / this.rt.height); u.tB.value = this.us[0].texture; u.tH.value = this.dn[1].texture; u.tD.value = this.rt.depthTexture; u.uT.value = t; u.uAsp.value = this.g.w / this.g.h; u.uNF.value.set(cam.near, cam.far, 0, 0); u.uFocus.value = this.g.dist * this.g.zoom;
    this.pass(this.final, this.ldr); if (this.ldr) { this.fxaa.uniforms.t.value = this.ldr.texture; this.fxaa.uniforms.px.value.set(1 / this.ldr.width, 1 / this.ldr.height); this.pass(this.fxaa, null); } r.setRenderTarget(null); r.clearDepth(); r.render(overlay, cam);
  }
}

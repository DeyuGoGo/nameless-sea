// 海床：近處細、遠處粗的兩張網格，高度全部查地形圖。斷崖換成岩壁貼圖，海溝越深越沉進暗色
import * as THREE from '../../vendor/three.module.min.js';
import { G, litMaterial, depthMaterial } from '../engine/glsl.js';
const FINE = .3, IN = [66, 57], COARSE = 1.5, OUT = [138, 114];
const grid = ([w, h], c) => { const g = new THREE.PlaneGeometry(w, h, Math.round(w / c), Math.round(h / c)); g.rotateX(-Math.PI / 2); return g; };
const VERT = /* glsl */`uniform vec2 uOff; uniform float uDrop; out vec3 vP,vN; out vec2 vL,vQ;
void main(){ vec3 p=position; vL=p.xz; p.xz+=uOff; float e=.28; vec2 g=vec2(seaH(p.xz-vec2(e,0))-seaH(p.xz+vec2(e,0)),seaH(p.xz-vec2(0,e))-seaH(p.xz+vec2(0,e)))/(2.*e);
  // 斜坡中間的頂點推到崖頂線或崖腳線上：斜著走的崖邊才是一條順的線，不會沿著格子變成階梯
  float sl=length(g); if(sl>.8){ vec2 o=g/sl; float h=seaH(p.xz), hi=seaH(p.xz-o*.46), lo=seaH(p.xz+o*.46), s=h*2.>hi+lo?-1.:1., goal=s<0.?hi:lo, band=(hi-lo)*.10, a=0., d=.36; for(int i=0;i<3;i++){ float m=(a+d)*.5; if(abs(seaH(p.xz+o*s*m)-goal)<band) d=m; else a=m; } p.xz+=o*s*d*smoothstep(.8,1.6,sl); }
  vQ=p.xz; p.y=seaH(p.xz)-uDrop; vN=normalize(vec3(g.x,1.,g.y)); float st=smoothstep(.7,1.8,length(g)); vec2 w=p.xz*.85+p.y*.55; p.xz+=st*(vec2(vnoise(w),vnoise(w+17.))-.5)*.8; // 岩壁左右凹凸，不會像切出來的
  vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const FRAG = /* glsl */`uniform sampler2D tG,tW; uniform float uDrop,uTile,uEm,uDes,uDeep,uDrape; uniform vec3 uWarm,uCool,uStone,uCrackC; uniform vec2 uHole; uniform vec4 uScar; in vec3 vP,vN; in vec2 vL,vQ;
// 重擊裂痕：以落點為中心的放射狀碎塊，回傳到裂縫的距離，id 是這一塊的亂數
float scarE(vec2 q, float r, out float id){ const float N=12.; vec2 u=vec2(atan(q.y,q.x)/6.28318*N,log(max(r,.25))*1.25),n=floor(u),f=fract(u),mr=vec2(0.),mg=vec2(0.); float m=9.,e=9.;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g=vec2(i,j),c=n+g; c.x=mod(c.x,N); vec2 d=g+cellAt(c+31.)-f; float l=dot(d,d); if(l<m){ m=l; mr=d; mg=g; } }
  for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){ vec2 g=mg+vec2(i,j),c=n+g; c.x=mod(c.x,N); vec2 d=g+cellAt(c+31.)-f,k=d-mr; if(dot(k,k)>1e-4) e=min(e,dot(.5*(mr+d),normalize(k))); }
  vec2 c=n+mg; c.x=mod(c.x,N); id=hash21(c+5.); return e*r*6.28318/N; }

vec3 tileAt(vec2 p){ vec2 q=p*uTile; float n=vnoise(p*.09+3.)*.65+vnoise(p*.33)*.35; vec2 r=mat2(.8,-.6,.6,.8)*q*.83+.41; vec3 a=texture(tG,q).rgb,b=texture(tG,r).rgb; float la=dot(a,vec3(.33)),lb=dot(b,vec3(.33)); return mix(a,b,smoothstep(.40,.60,n+(lb-la)*.35)); }
// 岩壁貼圖：三角格上每一點混三塊，每塊到自己的邊界時份量剛好是 0，看不到接縫
vec3 wallAt(vec2 p, vec2 uv, vec2 gx, vec2 gy){
  vec2 s=vec2(p.x-p.y*.57735,p.y*1.1547)/5.6+(vec2(vnoise(p*.9),vnoise(p*.9+40.))-.5)*.30, i=floor(s), f=s-i; float up=step(1.,f.x+f.y); vec3 k=up>0.?vec3(f.x+f.y-1.,1.-f.y,1.-f.x):vec3(1.-f.x-f.y,f); mat3 W; k*=k; k*=k*k; // 份量拉開：混合帶窄一點，紋路才清楚
  for(int j=0;j<3;j++){ vec2 c=i+(j==0?vec2(up):j==1?vec2(1.,0.):vec2(0.,1.)); W[j]=textureGrad(tW,uv+vec2(hash21(c)*7.,0.),gx,gy).rgb; float l=dot(W[j],vec3(.33)); k[j]*=.02+l*l; }
  return W*(k/(k.x+k.y+k.z+1e-5)); }
void main(){
  if(uHole.x>0.&&abs(vL.x)<uHole.x&&abs(vL.y)<uHole.y) discard;
  vec2 p=vP.xz; vec4 T=terr(p); vec3 M=nz(vN); vec3 fn=normalize(cross(dFdx(vP),dFdy(vP))); fn*=sign(fn.y+1e-5); // 這個面真正的方向：貼岩壁還是貼地面要照它決定，邊緣才不會拉出條紋
  float wn=vnoise(p*.7+vP.y*.4), steep=smoothstep(.20,.42,1.-mix(M.y,fn.y,.85)+(wn-.5)*.16), dn=T.r-vP.y; vec2 sp=p; vec3 w=vec3(0.), wc=w, qx=dFdx(vP)*.112, qy=dFdy(vP)*.112;
  if(steep>.01||M.y<.93){ // 崖頂的沙往下披一點、崖腳的沙往上堆一點，交界用雜訊決定，才不會沿著三角形變成鋸齒。高低看周圍一圈，不看方向，細石柱才不會整根變成沙
    vec2 g=vec2(terr(vQ-vec2(1.1,0.)).g-terr(vQ+vec2(1.1,0.)).g,terr(vQ-vec2(0.,1.1)).g-terr(vQ+vec2(0.,1.1)).g)*.45+M.xz, o=g/(length(g)+1e-3); float y=vP.y-ripple(vQ)+hole(vQ), hi=y, lo=y, n1=vnoise(p*1.9+5.)*.7+vnoise(p*5.3)*.3, n2=vnoise(p*2.3+31.);
    for(int i=0;i<6;i++){ float n=float(i)*1.0472+.3; vec2 d=vec2(cos(n),sin(n)); float s=terr(vQ+d*.5).g, t=terr(vQ+d).g; hi=max(hi,max(s,t)); lo=min(lo,min(s,t)); }
    float drop=hi-y, rise=y-lo; steep=max(steep,smoothstep(.8,1.4,drop)*smoothstep(.8,1.4,rise)); // 卡在牆中間的小平台也算岩石
    // 朝鏡頭的牆照 x 投影、側面的牆照 z 投影，中間混過去；直向沿著表面量，平一點的地方才不會拉絲
    float wy=.13*vnoise(p*.30), sx=o.x<0.?-.4:.4, kx=smoothstep(.44,.60,abs(o.x)/(abs(o.x)+abs(o.y)+1e-4)); vec3 wq=vP*.112;
    if(kx<.99) w=wallAt(p,vec2(wq.x,wq.z*.4-wq.y+wy),vec2(qx.x,qx.z*.4-qx.y),vec2(qy.x,qy.z*.4-qy.y));
    if(kx>.01){ vec3 e=wallAt(p,vec2(wq.z,wq.x*sx-wq.y+wy),vec2(qx.z,qx.x*sx-qx.y),vec2(qy.z,qy.x*sx-qy.y)); w=mix(w,e,kx); }
    float sl=p.x*.6+p.y*.8, bk=vnoise(vec2(sl*.42,vP.y*.95+sl*.10)), sm=vnoise(vec2(sl*1.3,vP.y*2.6)); wc=w*uStone*1.15*mix(.50,1.55,smoothstep(.22,.80,bk*.72+sm*.28)); // 大塊的明暗：有的岩塊凸出來亮、有的凹進去暗
    float top=.06+uDrape*n1, low=.03+uDrape*.6*n2, a=smoothstep(top+.07,top,drop), b=smoothstep(low+.07,low,rise); sp+=o*(a>b?drop:-rise)*max(a,b); steep*=1.-max(a,b); }
  // 平地
  vec3 a=tileAt(sp); float e=.05,l=dot(a,vec3(.33)),lx=dot(tileAt(sp+vec2(e,0)),vec3(.33)),lz=dot(tileAt(sp+vec2(0,e)),vec3(.33));
  float m=vnoise(p*.055+11.)*.6+vnoise(p*.16)*.4; float raw=a.r-a.b*1.4, hot=smoothstep(.22,.55,a.r)*smoothstep(.12,.4,raw); vec3 lava=a;
  a=mix(a,vec3(dot(a,vec3(.34,.46,.20))),uDes); a*=mix(uCool,uWarm,smoothstep(.3,.7,m+T.b*.05))*mix(.74,1.14,smoothstep(.2,.8,vnoise(p*.028+5.)))*mix(.72,1.22,smoothstep(-2.4,4.8,T.b));
  float whot=smoothstep(.45,.8,w.r)*smoothstep(.30,.55,w.r-w.g);
  vec3 N=normalize(mix(normalize(M+vec3(l-lx,0.,l-lz)*2.2),M,steep)); a=mix(a,wc,steep); rimK=.18; spotK=mix(4.2,1.6,steep);
  float lip=smoothstep(.05,.32,T.a)*(1.-steep*.6), foot=smoothstep(.12,1.5,T.r-T.b)*(1.-steep*.5); a*=1.+lip*.38;
  vec3 V=normalize(cameraPosition-vP); vec3 c=shade(a,N,V,vP,.12,0.); c*=mix(1.,.46,foot); c*=mix(1.,.62,smoothstep(.4,3.,dn)*steep); // 崖腳與溝壁上方的暗處
  c+=(lava*hot*(1.-steep)+w*vec3(.62,.24,.16)*whot*steep)*uEm*(1.+.4*sin(uTime*1.7+p.x*.6+p.y*.4)); vec3 o=fogged(c,vP)*uDim;
  // 第三關溝底的岩漿河
  if(uDeep>1.5){ vec2 q=p*.42+vec2(uTime*.11,uTime*.05); float n=vnoise(q+vnoise(q*2.1-uTime*.12)*1.3)*.62+vnoise(q*3.1+uTime*.2)*.38, r=smoothstep(7.2,9.2,dn)*(1.-steep)*mix(1.,.4,smoothstep(0.,8.,uDrop)); o+=uMagma*r*(pow(n,2.)*1.6+smoothstep(.56,.74,n)*2.6)+a*uMagma*.55*exp(-abs(dn-8.5)*.30)*smoothstep(1.2,4.,dn); }
  if(uScar.w>0.){ vec2 q=p-uScar.xy; float r=length(q); if(r<uScar.z){ float id, e=scarE(q,r,id), k=1.-r/uScar.z, on=min(1.,uScar.w*1.6), w=.15*k*k*(.45+1.1*hash21(floor(q*1.3)))+.012*k, L=uScar.z*(.35+.65*id), ck=smoothstep(w,w*.35,e)*smoothstep(L,L*.8,r), lip=smoothstep(w+.09,w,e)*(1.-ck)*smoothstep(L,L*.8,r); o*=1.+on*(id-.5)*1.1*smoothstep(4.6,1.2,r); o*=1.-on*(.93*ck+.30*smoothstep(2.0,.4,r)); o+=o*lip*on*.9+uCrackC*ck*smoothstep(w*.5,0.,e)*pow(uScar.w,4.)*.5; } } // 重擊的裂痕：碎成一塊塊、每塊歪一點
  // 要塌之前沿著裂縫發光；塌的時候塊與塊之間被拉長的面只留上緣一截當斷面，其餘挖空
  if(uFall.z>0.){ vec2 cr=crack(p); float wd=mix(2.6,.6,smoothstep(0.,13.,cr.y)), g=(smoothstep(.055*wd,.012*wd,cr.x)+.22*exp(-cr.x*11.))*smoothstep(uFall.z*26.,uFall.z*26.-5.,cr.y), q=0.;
    if(uFall.w>0.){ vec3 gn=normalize(cross(dFdx(vP),dFdy(vP))); if(abs(gn.y)<.42){ vec4 hs=vec4(hole(p+vec2(.42,0.)),hole(p-vec2(.42,0.)),hole(p+vec2(0.,.42)),hole(p-vec2(0.,.42))); float top=min(min(hs.x,hs.y),min(hs.z,hs.w)), low=max(max(hs.x,hs.y),max(hs.z,hs.w)), d=T.g+ripple(p)-vP.y-top; if(low-top>.4){ if(d>1.3+vnoise(p*2.6+vP.y*.7)*1.5) discard; q=1.; o=fogged(wc*(.30+.25*vnoise(vec2(p.x+p.y,vP.y*2.6)*2.)),vP)+uCrackC*exp(-abs(d)*8.)*exp(-uFall.w*1.6)*.6*smoothstep(1.2,.5,abs(seaH(p+vec2(.5,0.))-seaH(p-vec2(.5,0.))-hs.y+hs.x)+abs(seaH(p+vec2(0.,.5))-seaH(p-vec2(0.,.5))-hs.w+hs.z)); } } }
    o+=uCrackC*g*(1.-q)*(1.-.9*smoothstep(.93,.72,M.y))*exp(-uFall.w*2.2)*(1.3+.6*sin(uTime*30.+cr.y)); } // 垂直岩壁不吃裂縫光，否則會被拉成一整片
  outC=vec4(o,0.);
}`;
export class Ground {
  constructor(gfx, root, tex) {
    this.tex = tex; const V = (x, y) => ({ value: new THREE.Vector2(x, y) }), C = (r, g, b) => ({ value: new THREE.Color(r, g, b) });
    this.u = { tG: { value: null }, tW: { value: null }, uTile: { value: .078 }, uWarm: C(1, 1, 1), uCool: C(1, 1, 1), uStone: C(1, 1, 1), uCrackC: C(1, 1, 1), uEm: { value: 0 }, uDes: { value: 0 }, uDrop: { value: 0 }, uDeep: { value: 0 }, uDrape: { value: .6 } };
    this.parts = [[IN, FINE, V(0, 0)], [OUT, COARSE, V(IN[0] / 2 - 1.8, IN[1] / 2 - 1.8)]].map(([size, cell, uHole], i) => {
      const u = { ...this.u, uOff: V(0, 0), uHole }, m = new THREE.Mesh(grid(size, cell), litMaterial({ uniforms: u, vertex: VERT, fragment: FRAG })); m.frustumCulled = false; m.renderOrder = -10; root.add(m); if (!i) gfx.cast(m, depthMaterial(VERT, u, { side: THREE.DoubleSide })); return { u, cell };
    });
  }
  mood(A) {
    const u = this.u; u.tG.value = this.tex[A.ground]; u.tW.value = this.tex[A.cliff]; u.uTile.value = A.tile; u.uWarm.value.setRGB(...A.warm); u.uCool.value.setRGB(...A.cool); u.uStone.value.setRGB(...A.stone); u.uCrackC.value.setRGB(...A.crack); u.uEm.value = A.em || 0; u.uDes.value = A.des || 0; u.uDeep.value = A.deepMode || 0; u.uDrape.value = A.deepMode === 1 ? .16 : .62; // 第二關是切過的石板，邊緣乾淨一點
    G.uAbyss.value.setRGB(...A.abyss); G.uMagma.value.setRGB(...(A.magma || [0, 0, 0]));
  }
  /** 網格跟著鏡頭走，但永遠對齊格子，地面才不會抖 */
  update(x, z) { for (const { u, cell } of this.parts) u.uOff.value.set(Math.round(x / cell) * cell, Math.round((z - 7) / cell) * cell); }
}

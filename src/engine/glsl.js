// 全場共用的光照：所有實體、地面、布料都走同一套，畫面才會是同一張圖
import * as THREE from '../../vendor/three.module.min.js';
import { TU, TERR, liftAt } from '../world/terrain.js';
/** 頂點程式用：主角的深度往鏡頭拉近一點。鏡頭壓低後，貼在她前面的魚才不會整隻蓋住她 */
export const NEARER = 'uniform float uPull; float nearer(vec3 P,float k,float w){ vec4 q=projectionMatrix*viewMatrix*vec4(P+normalize(cameraPosition-P)*k*uPull,1.); return q.z/q.w*w; } ';
export const LIGHTS = 8;
/** 256×256 的亂數圖：雜訊用查表，比每次現算快很多 */
function noiseTex(n = 256) {
  const a = new Uint8Array(n * n); let s = 20261; for (let i = 0; i < a.length; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; a[i] = s >>> 24; }
  const t = new THREE.DataTexture(a, n, n, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
export const G = {
  ...TU, uAbyss: { value: new THREE.Color() }, uMagma: { value: new THREE.Color(0, 0, 0) }, // 海溝深處的顏色、從溝底往上照的光
  uFall: { value: new THREE.Vector4(0, 0, 0, 0) }, uPit: { value: new THREE.Vector4(0, 0, 0, 0) }, // 地板塌落（中心、裂縫進度、塌落秒數）與頭目撞出來的洞（中心、半徑、深度）
  uScar: { value: new THREE.Vector4(0, 0, 6, 0) }, // 重擊在地上留下的裂痕：中心、半徑、還剩多少
  uTime: { value: 0 }, uNoise: { value: noiseTex() }, uSunDir: { value: new THREE.Vector3(-.45, .8, .4).normalize() },
  uSun: { value: new THREE.Color() }, uShade: { value: new THREE.Color() }, uSky: { value: new THREE.Color() }, uRim: { value: new THREE.Color() },
  uFog: { value: new THREE.Color() }, uFogDeep: { value: new THREE.Color() }, uFogR: { value: new THREE.Vector2(14, 34) }, uFar: { value: new THREE.Vector3(0, 40, 44) }, // 佈景鋪到多遠：中心 z、開始變淡、完全看不到
  uShadow: { value: null }, uShadowM: { value: new THREE.Matrix4() }, uCaustic: { value: null }, uCausticAmt: { value: 1 },
  uHero: { value: new THREE.Vector3() }, uHeroGlow: { value: new THREE.Color(0, 0, 0) }, uSee: { value: 1 }, // uSee：斗篷越大，擋路的佈景淡出的範圍越大
 
  uLP: { value: Array.from({ length: LIGHTS }, () => new THREE.Vector4(0, 0, 0, 1)) }, uLC: { value: Array.from({ length: LIGHTS }, () => new THREE.Vector3()) },
  uSpot: { value: [0, 1].map(() => new THREE.Vector4(0, 0, 7, 0)) }, uSpotC: { value: [0, 1].map(() => new THREE.Vector4(0, 0, 0, 0)) }, // 聚光燈：x、z、半徑、強度；顏色與地面高度
  uPull: { value: 1 }, // 頭目戰時主角往鏡頭拉多近
  uInk: { value: 0 }, uLift: { value: new THREE.Color(0, 0, 0) },
  uDim: { value: 1 }, uMute: { value: new THREE.Vector2(1, 1) }, uArena: { value: 0 }, // 爆發時壓暗場景、佈景的彩度與亮度、頭目戰清場
  uFoeRim: { value: new THREE.Color() }, uFoeDim: { value: new THREE.Color(1, 1, 1) }, uFoeInk: { value: new THREE.Color() }, uFace: { value: new THREE.Vector4(0, 0, 1, 1) }, uFoe: { value: new THREE.Vector4(-9e3, 0, 1, 1) }, uFoeK: { value: new THREE.Vector2(1, 1) }, // 敵人的邊光、描線、整體壓暗的顏色、主角臉在畫面上的位置
};
export const COMMON = /* glsl */`
precision highp float; precision highp sampler2DShadow;
uniform float uTime, uCausticAmt, uInk, uDim, uArena, uSee; uniform vec2 uMute; uniform vec3 uFoeRim, uFoeInk, uFoeDim; uniform vec4 uFace; uniform vec3 uLift, uSunDir, uSun, uShade, uSky, uRim, uFog, uFogDeep, uHero, uHeroGlow; uniform vec2 uFogR;
uniform sampler2D uCaustic, uNoise; uniform sampler2DShadow uShadow; uniform mat4 uShadowM;
uniform vec4 uLP[${LIGHTS}]; uniform vec3 uLC[${LIGHTS}]; uniform vec4 uSpot[2], uSpotC[2];
${TERR} uniform vec3 uAbyss, uMagma, uFar;
float ripple(vec2 p){ return sin(p.x*.11+1.3)*cos(p.y*.13)*.32 + sin(p.x*.27-p.y*.21)*.12; }

vec3 nz(vec3 v){ float l=length(v); return l>1e-4?v/l:vec3(0.,1.,0.); }
float hash21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return textureLod(uNoise,(i+f+.5)/256.,0.).r; }
uniform vec4 uFall, uPit;
/** 地板裂成一塊一塊：回傳塊的編號，r＝到那塊中心的向量 */
vec2 cellAt(vec2 g){ return vec2(hash21(g+3.1),hash21(g+17.7))*.86+.07; }
vec2 slabQ(vec2 p){ return p/2.7+(vec2(vnoise(p*1.7),vnoise(p*1.7+9.))-.5)*.16; }
vec2 slab(vec2 p, out vec2 r){ vec2 q=slabQ(p),n=floor(q),f=fract(q),id=n; float m=9.; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g=vec2(i,j),d=g+cellAt(n+g)-f; float l=dot(d,d); if(l<m){ m=l; r=d; id=n+g; } } return id; }
/** 到最近一條裂縫的距離、到塌落中心的距離 */
vec2 crack(vec2 p){ vec2 r, id=slab(p,r), q=slabQ(p); float e=9.; for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){ vec2 g=id+vec2(i,j),d=g+cellAt(g)-q; vec2 k=d-r; if(dot(k,k)>1e-4) e=min(e,dot(.5*(r+d),normalize(k))); } return vec2(e,length(p-uFall.xy)); }
float hole(vec2 p){ float h=0.; if(uFall.w>0.){ vec2 f, c=slab(p,f); f+=.5; float t=uFall.w-length(p-uFall.xy)*.045-hash21(c)*.5; h=t>0.?t*t*20.+t*dot(f-.5,vec2(hash21(c+3.),hash21(c+7.))-.5)*7.:0.; } if(uPit.z>0.) h+=uPit.w*smoothstep(uPit.z,uPit.z-1.4,length(p-uPit.xy)+(vnoise(p*.9)-.5)*2.2); return h; }
float seaH(vec2 p){ return terr(p).g+ripple(p)-hole(p); }
float shadowAt(vec3 P, vec3 N){
  vec4 s = uShadowM * vec4(P + N*.06, 1.); vec3 c = s.xyz/s.w*.5+.5;
  if(c.x<.01||c.x>.99||c.y<.01||c.y>.99||c.z>1.) return 1.;
  float o=1./2048., r=0.; c.z-=.0016;
  r+=texture(uShadow, c+vec3(-1.0*o,-2.4*o,0)); r+=texture(uShadow, c+vec3(2.4*o,-1.0*o,0));
  r+=texture(uShadow, c+vec3(1.0*o,2.4*o,0)); r+=texture(uShadow, c+vec3(-2.4*o,1.0*o,0));
  return mix(.20,1.,r*.25); // 水會散光，影子不會全黑
}
float caustic(vec3 P){
  vec2 q = P.xz + uSunDir.xz/uSunDir.y*-P.y; float t=uTime*.045;
  float a=texture(uCaustic, q*.085+vec2(t,t*.7)).r, b=texture(uCaustic, q*.071-vec2(t*.8,-t*.6)+.37).r;
  return min(a,b);
}
float farK(vec3 P){ return smoothstep(uFar.z,uFar.y,uFar.x-P.z); } // 溝底看得比較遠，最遠的佈景慢慢淡掉
vec3 fogged(vec3 c, vec3 P){
  vec3 d=P-uHero; float r=length(d.xz*vec2(.8,1.));
  float f=smoothstep(uFogR.x,uFogR.y,r); c=mix(c,uFog,f*.82);
  float back=smoothstep(4.,26.,-d.z); c=mix(c,uFogDeep,back*.42);
  float lf=lift(P.xz), dn=lf-P.y, k=1.-exp(-max(dn-1.1,0.)*.20); c=mix(c,uAbyss,k); // 越往下越沉進深色
  c=mix(c,uFogDeep*1.25,clamp((uHero.y-.8-lf)*.085,0.,.42)); // 比主角低的地方又藍又霧
  return c;
}
float rimK=1., spotK=1.; // 邊光強度（海床要壓低）、聚光燈照在上面多亮（海床要加強）
/** alb 反照率、N 法線、V 視線、P 世界座標、gloss 光澤、thru 透光 */
vec3 shade(vec3 alb, vec3 N, vec3 V, vec3 P, float gloss, float thru){
  float nl=dot(N,uSunDir), hl=nl*.5+.5, sh=shadowAt(P,N);
  float lit=smoothstep(.40,.66,hl)*mix(.0,1.,sh); lit=mix(lit,1.,thru*.35*sh);
  float ca=caustic(P)*uCausticAmt*clamp(N.y*.7+.4,0.,1.)*lit;
  vec3 c=alb*mix(uShade,uSun*(1.+ca*1.5),lit);
  c+=alb*uSky*(N.y*.5+.5);
  float fr=pow(1.-clamp(dot(N,V),0.,1.),3.);
  c+=uRim*rimK*fr*(.25+.75*smoothstep(-.2,.6,N.y))*(.35+.65*sh);
  vec3 H=normalize(uSunDir+V); c+=uSun*pow(max(dot(N,H),0.),mix(18.,90.,gloss))*gloss*.6*sh;
  for(int i=0;i<${LIGHTS};i++){ vec3 L=uLP[i].xyz-P; float d=length(L), a=max(0.,1.-d/uLP[i].w); if(a<=0.) continue; a*=a;
    float w=dot(N,L/max(d,.001))*.5+.5; c+=(alb*.85+.04)*uLC[i]*a*w; }
  for(int i=0;i<2;i++){ if(uSpot[i].w<=0.) continue; float h=P.y-uSpotC[i].w, r=length(P.xz-uSpot[i].xy-h*vec2(.20,-.40))/uSpot[i].z; if(r>=1.) continue; c+=alb*spotK*uSpotC[i].rgb*uSpot[i].w*smoothstep(1.,.88,r)*(.72+.40*smoothstep(1.,.1,r)+.30*smoothstep(.10,.0,abs(r-.86)))*(.34+.66*clamp(dot(N,vec3(.18,.91,-.36))*.6+.4,0.,1.))*mix(.30,1.,sh); }
  { vec3 L=uHero+vec3(0,1.2,0)-P; float d=length(L), a=max(0.,1.-d/9.); c+=alb*uHeroGlow*a*a*(dot(N,L/max(d,.001))*.4+.6); }
  return c;
}
`;
/** 畫面的透明度頻道拿來記「這裡是主角」，半透明的東西都不准動它 */
export const KEEP = { blending: THREE.CustomBlending, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, blendEquationAlpha: THREE.AddEquation };
/** 特效經過主角的臉、頭目的身體就變淡，兩個都永遠看得到。uFoe＝頭目在畫面上的橢圓，uFoeK＝身上剩多少、其他地方剩多少 */
export const FACE = 'uniform vec4 uFoe; uniform vec2 uFoeK; float faceFade(){ return mix(uFace.w,1.,smoothstep(.95,2.6,length((gl_FragCoord.xy-uFace.xy)/uFace.z)))*mix(uFoeK.x,uFoeK.y,smoothstep(.80,1.30,length((gl_FragCoord.xy-uFoe.xy)*uFoe.zw))); }';
export const FADE = { get uFace() { return G.uFace; }, get uFoe() { return G.uFoe; }, get uFoeK() { return G.uFoeK; } };
/** 把顏色拉純：調色會把亮橘、亮黃壓成米白，發光的特效先過這裡，只有最亮的芯才留白 */
export const PURE = 'vec3 pure(vec3 c){ float m=max(max(c.r,c.g),max(c.b,1e-3)); return m*pow(c/m,vec3(1.75)); }';
/** 建一個接上共用光照的材質 */
export function litMaterial({ uniforms = {}, vertex, fragment, ...rest }) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: { ...G, ...uniforms },
    vertexShader: COMMON + vertex, fragmentShader: COMMON + 'layout(location=0) out vec4 outC;\n' + fragment, ...rest,
  });
}
export const depthMaterial = (vertex, uniforms = {}, extra = {}, fragment = 'void main(){ o=vec4(1.); }') => new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3, uniforms: { ...G, ...uniforms }, vertexShader: COMMON + vertex,
  fragmentShader: 'precision highp float; out vec4 o; ' + fragment, ...extra,
});
const lights = Array.from({ length: LIGHTS }, () => ({ t: 1, life: 0, x: 0, y: 0, z: 0, r: 1, c: [0, 0, 0] }));
/** 打一盞會自己熄掉的光（爆炸、閃電用），照亮地面與附近所有東西 */
export function flashLight(x, y, z, r, c, life = .3) {
  let l = lights[0]; for (const k of lights) if (k.life - k.t < l.life - l.t) l = k;
  Object.assign(l, { t: 0, life, x, y: y + liftAt(x, z), z, r, c });
}
export function updateLights(dt) {
  lights.forEach((l, i) => {
    l.t += dt; const k = l.life > 0 ? Math.max(0, 1 - l.t / l.life) : 0;
    G.uLP.value[i].set(l.x, l.y, l.z, l.r); G.uLC.value[i].set(l.c[0] * k * k, l.c[1] * k * k, l.c[2] * k * k);
  });
}
export const clearLights = () => lights.forEach(l => { l.life = 0; });

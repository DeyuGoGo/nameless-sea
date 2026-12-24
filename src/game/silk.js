// 毯子章魚的薄膜：遊戲中的斗篷與大招的裙襬共用同一塊布
/** 裙襬：六個圓弧，每個圓弧中間剛好是一顆眼斑 */
export const HEM = `float hemAt(float u){ float f=abs(fract(u*6.)-.5)*2.; return .985-.10*pow(f,2.2); }`;
export const hemV = u => .985 - .10 * Math.pow(Math.abs((u * 6) % 1 - .5) * 2, 2.2);
/** u.x 左右、u.y 從脖子 0 到裙襬 1；回傳顏色與不透明度 */
export const SILK = /* glsl */`uniform sampler2D tC; uniform float uXp,uBurst,uWake,uAlpha;
vec4 silk(vec2 u, vec3 n, vec3 P){ vec3 N=nz(n),V=normalize(cameraPosition-P); if(dot(N,V)<0.) N=-N; float ir=dot(N,V),v=u.y; vec3 t=texture(tC,vec2(u.x,1.-v)).rgb;
  float mx=max(t.r,max(t.g,t.b)),mn=min(t.r,min(t.g,t.b)), gold=smoothstep(.945,.955,v), spot=smoothstep(.24,.34,mn)*smoothstep(.44,.32,(mx-mn)/(mx+.01))*smoothstep(.42,.46,v)*(1.-gold);
  vec3 iri=.5+.5*cos(6.283*(ir*1.3+v*.8+u.x*.7+vec3(.0,.33,.62))); vec3 a=mix(vec3(dot(t,vec3(.3,.5,.2))),t,1.45)*mix(vec3(.62,.46,.60),vec3(1.02,.80,1.05),smoothstep(.1,.85,v)); a=mix(a,t,gold);
  float d=length(vec2((fract(u.x*6.)-.5)/.215,(v-.735)/.092)), iris=smoothstep(1.02,.94,d), rim=smoothstep(1.26,1.18,d)*(1.-iris), pup=smoothstep(.46,.34,d); // 六顆大眼斑：金圈、深紫、藍綠虹彩、白色瞳
  vec3 eye=mix(vec3(.10,.01,.13),mix(vec3(.02,.34,.42),vec3(.22,.16,.62),iri.r),smoothstep(.98,.70,d)); a=mix(a,vec3(.70,.42,.14),rim); a=mix(a,mix(eye,vec3(.88,.92,1.),pup),iris); spot=max(spot*step(1.26,d),iris*smoothstep(.96,.70,d));
  vec3 c=shade(a,N,V,P,.6,1.);
  float th=pow(clamp(dot(-N,uSunDir)*.5+.5,0.,1.),1.4); c+=a*vec3(1.,.55,.72)*uSun*th*.5; c+=iri*vec3(.62,.48,.85)*pow(1.-ir,2.)*.22*(uSun+.35); // 背光透亮、側面泛虹光
  float on=smoothstep(.06,-.02,v-uXp*.96)+uBurst, edge=smoothstep(.05,.0,abs(v-uXp*.96))*step(.01,uXp); vec3 opal=mix(vec3(.55,1.15,1.25),iri*1.4+.2,.5); c+=opal*spot*(.10+on*(.75+.3*sin(uTime*3.+v*12.+u.x*9.))+edge*1.4);
  c+=gold*t*(.35+pow(max(dot(N,normalize(uSunDir+V)),0.),20.)*2.6); c*=1.-.5*smoothstep(.945,.93,v)*smoothstep(.90,.93,v); c+=a*(uBurst*.8+uWake*v*v*.25);
  float op=mix(.97,.60,smoothstep(.12,.80,v)); op=max(op,max(spot,max(iris,rim))*.96); op=max(op,gold); op=min(1.,op+.42*pow(1.-ir,1.5)); return vec4(c,op*uAlpha); }
`;

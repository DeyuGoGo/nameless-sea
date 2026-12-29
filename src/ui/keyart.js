// 標題主圖：一張墨線插畫加上遮罩，做成手繪動畫的樣子：線條一格一格抖、披風擺動、深處的眼睛會睜開眨眼，滑鼠移動有遠近
// 遮罩（tools/art/title.py 產生）：紅＝披風飄多少、綠＝離鏡頭多近
import { clamp, damp } from '../util.js';
const FS = `#version 300 es
precision highp float; uniform sampler2D T,M; uniform vec2 R,P; uniform vec4 F; uniform float t,k; out vec4 o;
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
/* 往上飄的顏料點，邊緣用雜訊咬破，不是亮亮的泡泡 */
float dab(vec2 s,float sc,float sp,float par,float T){ s.x*=R.x/R.y; s+=P*par*vec2(-1,-1); vec2 g=s*sc; g.y+=T*sp; vec2 c=floor(g); float a=h(c+sc); if(a>.24) return 0.; vec2 q=fract(g)-.5; q.x+=sin(T*1.1+a*60.)*.12-(h(c+3.)-.5)*.5; float r=.018+.034*h(c+7.); return smoothstep(r,r*.72,length(q*vec2(1.,.8))+(n(q*46.+c+floor(T*2.))-.5)*r*.35); }
void main(){ vec2 s=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)/R, uv=F.xy+s*F.zw; float mir=uv.x<0.?-1.:1.; uv.x=abs(uv.x); float T8=floor(t*8.)/8., T12=floor(t*12.)/12.; vec3 m=texture(M,uv).rgb; uv+=P*vec2(mir,1.)*(m.g-.2)*vec2(.018,.012); m=texture(M,uv).rgb;
  float w=sin(uv.x*9.+uv.y*5.-T12*1.25), w2=sin(uv.y*13.-uv.x*4.-T12*1.7); vec2 q=uv+vec2(w2*.0042,w*.0060)*m.r+(vec2(n(uv*70.+T8*31.),n(uv*70.-T8*17.))-.5)*.0019; /* 披風擺動＋一格一格重畫的線條抖動 */
  vec2 e=(uv-vec2(.1465,.3885))*vec2(1.5,1.); float near=smoothstep(.155,.05,length(e*vec2(1.,1.9))), cyc=mod(T12,7.4), lid=smoothstep(.9,2.6,T12)*(1.-smoothstep(6.6,6.75,cyc)*(1.-smoothstep(6.95,7.25,cyc))); q.y+=(q.y-.3885)*near*(1./max(lid,.12)-1.)*step(.02,near); /* 深處那隻眼睛：慢慢睜開，偶爾眨一下 */
  vec3 c=texture(T,q).rgb; c*=1.+near*(lid*.75-.35*(1.-lid)); c=mix(c,c*vec3(1.25,.95,.55),near*lid*.6);
  float d=dab(s,8.,.32,.02,T12)*.38+dab(s+4.3,4.6,.40,.05,T12)*.6; c=mix(c,vec3(.90,.83,.70),d*(1.-m.g*.9)*.8);
  c*=.955+.09*n(gl_FragCoord.xy*.55+floor(t*6.)*13.); float i=smoothstep(0.,1.,k), ink=smoothstep(.0,.16,i*1.25-.1-n(uv*vec2(5.,9.))*.55-(1.-uv.x)*.30+i*.35); c*=mix(ink,1.,smoothstep(.9,1.,i)); o=vec4(c,1.); }`;
const VS = '#version 300 es\nvoid main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); gl_Position=vec4(p,0.,1.); }';
const url = n => new URL(`../../assets/ui/${n}.webp`, import.meta.url).href;
const img = async n => { const i = new Image(); i.src = url(n); await i.decode(); return i; };

export class KeyArt {
  /** 圖先載好，標題一出現就是完整的 */
  static async load() { const k = new KeyArt(); [k.key, k.mask] = await Promise.all([img('title-key'), img('title-mask')]); k.init(); return k; }
  init() {
    const c = this.el = document.createElement('canvas'); c.className = 'key'; c.setAttribute('aria-hidden', 'true'); this.px = this.py = this.tx = this.ty = 0; this.t = 0; this.k = 0; this.still = matchMedia('(prefers-reduced-motion:reduce)').matches;
    const g = this.g = c.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' }); if (!g) return this.plain();
    const p = this.p = g.createProgram(); for (const [ty, src] of [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, FS]]) { const s = g.createShader(ty); g.shaderSource(s, src); g.compileShader(s); g.attachShader(p, s); } g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) { console.warn('標題著色器', g.getProgramInfoLog(p)); return this.plain(); }
    g.useProgram(p); this.u = Object.fromEntries(['R', 'P', 'F', 't', 'k', 'T', 'M'].map(n => [n, g.getUniformLocation(p, n)]));
    for (const [i, im] of [this.key, this.mask].entries()) { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, g.createTexture()); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, im); for (const [a, b] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.MIRRORED_REPEAT], [g.TEXTURE_WRAP_T, g.MIRRORED_REPEAT]]) g.texParameteri(g.TEXTURE_2D, a, b); }
    g.uniform1i(this.u.T, 0); g.uniform1i(this.u.M, 1);
  }
  /** 沒有 WebGL2 就放靜態圖 */
  plain() { this.g = null; const d = this.el = document.createElement('div'); d.className = 'key'; d.style.background = `#04080f url(${url('title-key')}) 72% 20%/cover`; }
  point(x, y) { this.tx = clamp(x, -1, 1); this.ty = clamp(y, -1, 1); }
  /** 高度永遠剛好放滿，手和臉才不會被切掉。太寬的螢幕左邊用鏡射補（深處的眼睛會變成一對），直的裁到主角身上 */
  fit(w, h) { const W = w / h / 1.5; return [W > 1 ? 1 - W : clamp((W < .6 ? .665 : .60) - W / 2, 0, 1 - W), 0, W, 1]; }
  frame(dt) {
    const g = this.g; if (!g || !this.el.isConnected) return; const e = this.el, s = Math.min(devicePixelRatio || 1, 1.5), w = Math.round(e.clientWidth * s), h = Math.round(e.clientHeight * s); if (!w || !h) return; if (e.width !== w || e.height !== h) { e.width = w; e.height = h; g.viewport(0, 0, w, h); }
    if (!this.still) this.t += dt; this.k = Math.min(1, this.k + dt / 1.1); this.px = damp(this.px, this.tx + Math.sin(this.t * .37) * .35, 3, dt); this.py = damp(this.py, this.ty + Math.cos(this.t * .29) * .35, 3, dt);
    const u = this.u; g.uniform2f(u.R, w, h); g.uniform2f(u.P, this.px, this.py); g.uniform4f(u.F, ...this.fit(w, h)); g.uniform1f(u.t, this.t); g.uniform1f(u.k, this.k); g.drawArrays(g.TRIANGLES, 0, 3);
  }
}

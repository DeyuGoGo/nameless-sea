// 海床、佈景、光束、海雪、接觸陰影。佈景依世界座標雜湊擺放，走到哪長到哪、回頭還在原地
import * as THREE from '../../vendor/three.module.min.js';
import { Shaft } from './shaft.js';
import { Descent } from './descent.js';
import { Passing } from './passing.js';
import { G, KEEP, COMMON, litMaterial, depthMaterial } from '../engine/glsl.js';
import { instanced } from '../engine/models.js';
import { clamp, damp, hash2, TAU, lerp, cells } from '../util.js';
import { TU, openWater, useTerrain, groundAt, liftAt, depthAt, baseAt } from './terrain.js';
import { Ground } from './ground.js';
import { Weeds } from './weeds.js';
import { City } from './city.js';
import { Stage } from './stage.js';
import { ACTS } from './acts.js';
const CELL = 7.5, EDGE = 2.4, MAXP = 220;
export class World {
  constructor(gfx, models, tex, post) {
    this.gfx = gfx; this.post = post; this.models = models; this.cx = this.cz = 1e9; this.cols = []; this.deeps = []; this.anchors = []; this.root = new THREE.Group(); this.land = new THREE.Group(); gfx.scene.add(this.root); this.root.add(this.land);
    this.floor = new Ground(gfx, this.land, tex); this.gu = this.floor.u; this.props(); this.blobs(); this.snow(); this.shafts(); this.weeds = new Weeds(gfx, this.land, tex.weeds, this.gu.uDrop); this.city = new City(this.land, this.gu); this.shaft = new Shaft(this.root, [tex['cliff-reef'], tex['cliff-ruin'], tex['cliff-vent']]); this.passing = new Passing(this.root, models, gfx.cam); this.descent = new Descent(this.root, models, tex, gfx.cam); this.open = false; this.flow = this.speed = 0; this.stage = new Stage(gfx, this.root, this.gu.uDrop);
  }
  props() {
    this.pi = {}; this.lava = { value: 0 }; const names = [...new Set(ACTS.flatMap(a => a.props.map(p => p.m)))].filter(n => this.models[n]);
    const vert = `in vec4 iA,iB; uniform float uSway,uDrop; out vec2 vUv; out vec3 vN,vP; flat out vec2 vK; void main(){ vK.y=farK(iA.xyz); vec3 H=uHero+vec3(0.,1.1,0.)-cameraPosition; float hl=length(H); vK.x=smoothstep(-2.6*uSee,-.9,hl-dot(vec3(iA.x,iA.y-uDrop+.4*iA.w,iA.z)-cameraPosition,H/hl)); vec3 p=position; p.y+=uHalf; float s=sin(uTime*1.1+iA.x*.7+iA.z*.4+p.y*2.2)*uSway*p.y*p.y; p.x*=iB.y; p.x+=s; vec3 n=normal; n.x*=iB.y; float c=cos(iB.x),k=sin(iB.x); p=vec3(p.x*c-p.z*k,p.y,p.x*k+p.z*c); n=vec3(n.x*c-n.z*k,n.y,n.x*k+n.z*c); float t=.44; p=vec3(p.x,p.y*cos(t)+p.z*sin(t),-p.y*sin(t)+p.z*cos(t)); n=vec3(n.x,n.y*cos(t)+n.z*sin(t),-n.y*sin(t)+n.z*cos(t)); p.y*=1.2; float gone=1.-uArena*smoothstep(15.,9.,length((iA.xz-uHero.xz)*vec2(.78,1.))); vec3 P=p*iA.w*gone+iA.xyz; P.y-=uDrop+hole(iA.xz)+(1.-gone)*.6; vUv=uv+vec2(-normal.x,normal.y)*abs(position.z)*.9*smoothstep(.45,.08,abs(normal.z)); vN=nz(n); vP=P; gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`;
    for (const n of names) {
      const m = this.models[n], I = instanced(m.geo, MAXP, { iA: 4, iB: 4 }), sway = ACTS.flatMap(a => a.props).find(p => p.m === n).sway || 0;
      const un = { tM: { value: m.tex }, uSway: { value: sway }, uDrop: this.gu.uDrop, uLava: this.lava }, V = vert.replace('uHalf', (m.h / 2 - .03).toFixed(4));
      const mesh = new THREE.Mesh(I.g, litMaterial({ uniforms: un, vertex: V, side: THREE.DoubleSide, transparent: true, ...KEEP, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, fragment: `uniform sampler2D tM; uniform float uLava,uDrop; in vec2 vUv; in vec3 vN,vP; flat in vec2 vK; void main(){ vec3 t=texture(tM,vUv).rgb, a=mix(vec3(dot(t,vec3(.3,.5,.2))),t,uMute.x)*uMute.y; vec3 N=nz(vN); vec3 V=normalize(cameraPosition-vP);
      /* 擋在鏡頭和主角之間的佈景，越靠近她越透明 */
      vec3 H=uHero+vec3(0.,1.1,0.)-cameraPosition, Q=vP-cameraPosition; float hl=length(H), off=length(Q-H/hl*dot(Q,H/hl))+(vnoise(vP.xy*1.9)-.5)*.5, see=(1.-vK.x*smoothstep(3.7*uSee,2.3*uSee,off))*vK.y; if(see<.02) discard;
      float em=smoothstep(.5,.9,t.r)*smoothstep(.25,.6,t.r-t.b)*smoothstep(.1,.4,t.g)*uLava, cy=smoothstep(.4,.8,t.b)*smoothstep(.1,.4,t.b-t.r); vec3 c=shade(a,N,V,vP,.25,${sway ? '.6' : '.1'}); c+=a*(em+cy)*uInk; /* 底部不規則地沒入海床 */
      float up=vP.y+uDrop-seaH(vP.xz); if(up<vnoise(vP.xz*2.3+vP.y)*.34) discard; float foot=smoothstep(.1,1.1,up); c*=mix(.30,1.,foot); outC=vec4(fogged(c,vP)*uDim,see); }` }));
      mesh.frustumCulled = false; this.land.add(mesh); this.gfx.cast(mesh, depthMaterial(V + '', un, { side: THREE.DoubleSide })); this.pi[n] = { I, mesh, n: 0 };
    }
  }
  /** 重新鋪滿附近的佈景（只在跨格時做）。座標以這一關的出生點為準 */
  layout(act, x, z, force) {
    const o = TU.uTerrO.value, cx = Math.round((x - o.x) / CELL), cz = Math.round((z - o.y) / CELL), R = this.gfx.reach; if (!force && cx === this.cx && cz === this.cz && R === this.R) return; this.cx = cx; this.cz = cz; this.R = R;
    for (const k in this.pi) this.pi[k].n = 0; this.cols = []; this.anchors = []; this.deeps = []; const A = ACTS[act], tot = A.props.reduce((s, p) => s + p.w, 0), s = act * 97 + 7, small = (gx, gz, k, px, pz, big = 1) => { const q = A.small[hash2(gx, gz, s + 20 + k) * A.small.length | 0]; this.prop(q, px, pz, lerp(q.s[0], q.s[1], hash2(gx, gz, s + 30 + k)) * big, hash2(gx, gz, s + 40 + k)); };
    cells(R, CELL, 9, (i, j) => {
      const gx = cx + i, gz = cz + j, h = hash2(gx, gz, s); if (h > A.density || Math.abs(gx) + Math.abs(gz) < 1) return;
      let r = hash2(gx, gz, s + 1) * tot, p = A.props[0]; for (const q of A.props) { p = q; if ((r -= q.w) <= 0) break; }
      const px = o.x + (gx + (hash2(gx, gz, s + 2) - .5) * .8) * CELL, pz = o.y + (gz + (hash2(gx, gz, s + 3) - .5) * .8) * CELL, sc = lerp(p.s[0], p.s[1], hash2(gx, gz, s + 4)), deep = depthAt(px, pz); if (deep > .6 && deep < 7) return;
      this.prop(p, px, pz, sc * (deep > 6 ? 1.7 : 1), hash2(gx, gz, s + 5), deep > 6); const kids = 1 + (hash2(gx, gz, s + 6) * 3 | 0); for (let k = 0; k < kids; k++) { const a = hash2(gx, gz, s + 10 + k) * TAU; small(gx, gz, k, px + Math.cos(a) * sc * .62, pz + Math.sin(a) * sc * .42 + .25); }
    });
    // 台地邊緣與溝邊長小東西，把崖線打散；順便記下溝底的位置
    const ex = Math.round((x - o.x) / EDGE), ez = Math.round((z - o.y) / EDGE); cells(R, EDGE, 6, (i, j) => {
      const gx = ex + i, gz = ez + j, px = o.x + (gx + hash2(gx, gz, s + 60) - .5) * EDGE, pz = o.y + (gz + hash2(gx, gz, s + 61) - .5) * EDGE, d = depthAt(px, pz); if (d > 7) this.deeps.push([px, pz, hash2(gx, gz, s + 62)]);
      const b = [[1.1, 0], [-1.1, 0], [0, 1.1], [0, -1.1]].map(([a, c]) => groundAt(px + a, pz + c)), top = Math.max(...b), low = Math.min(...b); if (d < .5 && top - low > 1.1 && hash2(gx, gz, s + 63) < .62) small(gx, gz, 50, px, pz, .95);
    });
    for (const k in this.pi) { const p = this.pi[k]; p.I.flush(p.n); p.mesh.visible = p.n > 0; }
  }
  prop(p, x, z, s, h, deep) {
    const P = this.pi[p.m]; if (!P || P.n >= MAXP) return; const w = s * .22, y = Math.min(groundAt(x, z), groundAt(x + w, z), groundAt(x - w, z), groundAt(x, z + w)); if (!deep && groundAt(x, z) - y > 1.4) return; // 會懸空的就不放
    const j = P.n++ * 4, a = P.I.arr.iA.array, b = P.I.arr.iB.array; a[j] = x; a[j + 1] = y - .05 * s; a[j + 2] = z; a[j + 3] = s; b[j] = (h - .5) * .7; b[j + 1] = h * 7 % 1 > .5 ? 1 : -1; const m = this.models[p.m]; if (p.r && !deep) this.cols.push({ x, z, r: p.r * s }); this.anchors.push({ x, z: z - .1, r: s * m.w * .62 });
  }
  blobs() {
    const q = new THREE.PlaneGeometry(1, 1, 5, 5); q.rotateX(-Math.PI / 2); this.bl = instanced(q, 900, { iA: 4 });
    this.bm = new THREE.Mesh(this.bl.g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, ...KEEP, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...G, uDrop: this.gu.uDrop }, vertexShader: COMMON + `in vec4 iA; uniform float uDrop; out vec2 v; out float a; void main(){ v=position.xz*2.; a=iA.w; vec3 p=vec3(iA.x,0.,iA.y)+position*vec3(iA.z,1.,iA.z*.8); p.y=seaH(p.xz)+.06-uDrop; a*=smoothstep(4.5,.4,lift(p.xz)-p.y)*farK(p); vec4 m=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; m.z+=.45; vec4 n=projectionMatrix*m; gl_Position.z=n.z/n.w*gl_Position.w; }`, fragmentShader: `precision highp float; in vec2 v; in float a; out vec4 o; void main(){ float d=1.-dot(v,v); if(d<=0.) discard; o=vec4(.01,.015,.04,smoothstep(0.,.9,d)*a); }` }));
    this.bm.frustumCulled = false; this.bm.renderOrder = -5; this.land.add(this.bm); this.bn = 0;
  }
  blob(x, z, d, a) { if (this.bn >= 900) return; const j = this.bn++ * 4, b = this.bl.arr.iA.array; b[j] = x; b[j + 1] = z; b[j + 2] = d; b[j + 3] = a; }
  snow() {
    const N = 520, q = new THREE.PlaneGeometry(1, 1), I = instanced(q, N, { iA: 4 }); for (let i = 0; i < N; i++) I.arr.iA.array.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4); I.flush(N);
    this.su = { uTime: G.uTime, uC: { value: new THREE.Vector3() }, uCol: { value: new THREE.Color(1, 1, 1) }, uRise: { value: 0 }, uSz: { value: 1 }, uFlow: { value: 0 }, uB: { value: new THREE.Vector3(38, 13, 34) } };
    this.sm = new THREE.Mesh(I.g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, ...KEEP, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: this.su, vertexShader: `in vec4 iA; uniform float uTime,uRise,uSz,uFlow; uniform vec3 uC,uB; out vec2 v; out float a; void main(){ vec3 B=uB; vec3 p=iA.xyz*B; p.y+=(uTime*uRise*1.2+uFlow)*(.35+iA.w*.65); p.x+=sin(uTime*.5+iA.w*30.)*.6+uTime*.18; p.z+=cos(uTime*.4+iA.w*50.)*.5; p=mod(p-uC,B)-B*.5; vec2 e=abs(p.xz)/B.xz; p+=uC; p.y=mod(p.y,13.); float fy=p.y; p.y+=uC.y-3.; vec4 m=viewMatrix*vec4(p,1.); float s=mix(.025,.085,iA.w*iA.w)*uSz; m.xy+=position.xy*s; v=position.xy*2.; a=(.35+.65*sin(uTime*1.3+iA.w*60.)*sin(uTime*.7+iA.x*40.))*smoothstep(0.,1.5,fy)*smoothstep(13.,10.,fy)*smoothstep(.5,.44,e.x)*smoothstep(.5,.44,e.y); gl_Position=projectionMatrix*m; }`, fragmentShader: `precision highp float; uniform vec3 uCol; in vec2 v; in float a; out vec4 o; void main(){ float d=max(0.,1.-dot(v,v)); o=vec4(uCol*d*d*max(a,0.),1.); }` }));
    this.sm.frustumCulled = false; this.sm.renderOrder = 60; this.root.add(this.sm);
  }
  shafts() {
    const q = new THREE.PlaneGeometry(1, 1), n = 9, I = instanced(q, n, { iA: 4 }); for (let i = 0; i < n; i++) I.arr.iA.array.set([(i + .5) / n, Math.random(), Math.random(), Math.random()], i * 4); I.flush(n);
    this.hu = { uTime: G.uTime, uC: { value: new THREE.Vector3() }, uCol: { value: new THREE.Color(1, 1, 1) }, uAmt: { value: 1 } };
    this.hm = new THREE.Mesh(I.g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...KEEP, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: this.hu, vertexShader: `in vec4 iA; uniform vec3 uC; uniform float uTime; out vec2 v; out float s; void main(){ float W=44.; float x=mod(iA.x*W+iA.y*6.-uC.x*1.0+uTime*.12,W)-W*.5; vec3 b=vec3(uC.x+x,uC.y-1.5,uC.z-9.+iA.z*13.); float w=mix(1.6,4.6,iA.w); vec3 p=b+vec3(position.x*w,(position.y+.5)*17.,0.); p.x-=(position.y+.5)*9.; p.z-=(position.y+.5)*3.; v=position.xy+.5; s=iA.w*9.+iA.y*4.; float ed=smoothstep(.5,.3,abs(x/W)); s=floor(s*10.)+ed*.99; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, fragmentShader: `precision highp float; uniform float uTime,uAmt; uniform vec3 uCol; in vec2 v; in float s; out vec4 o; void main(){ float k=floor(s),ed=fract(s); float e=smoothstep(0.,.45,v.x)*smoothstep(1.,.55,v.x); float r=.55+.45*sin(v.x*13.+uTime*.35+k)*sin(v.x*7.-uTime*.23+k*1.7); float y=smoothstep(0.,.28,v.y)*smoothstep(1.02,.55,v.y); o=vec4(uCol*e*r*y*uAmt*ed*(.7+.3*sin(uTime*.5+k)),1.); }` }));
    this.hm.frustumCulled = false; this.hm.renderOrder = 55; this.root.add(this.hm);
  }
  /** 套用某一幕的光線與色調；k<1 時從上一組顏色漸變 */
  mood(act, x = 0, z = 0) {
    const A = ACTS[act], L = A.light, u = this.post.u; this.act = act; this.descent.mood(act); useTerrain(act, x, z); this.floor.mood(A); this.weeds.mood(act); this.city.mood(A.deepMode === 1); this.stage.mood(A.deepMode === 2, x, z); this.cx = 1e9;
    G.uSun.value.setRGB(...L.sun); G.uShade.value.setRGB(...L.shade); G.uSky.value.setRGB(...L.sky); G.uRim.value.setRGB(...L.rim); G.uFog.value.setRGB(...L.fog); G.uFogDeep.value.setRGB(...L.deep); G.uFogR.value.set(...L.fogR); G.uCausticAmt.value = L.caustic; G.uSunDir.value.set(...L.dir).normalize(); G.uInk.value = L.glow; G.uHeroGlow.value.setRGB(...L.hero); G.uLift.value.setRGB(...(L.lift || [0, 0, 0]));
    this.hu.uAmt.value = L.shaft; this.hu.uCol.value.setRGB(...L.shaftC); this.su.uCol.value.setRGB(...L.snow); this.su.uRise.value = L.rise; this.su.uSz.value = L.snowS || 1;
    this.tk = -1; this.shaft.mood(act, A); const P = A.post; u.uExp.value = P.exp; u.uBloom.value = P.bloom; u.uGlow.value = P.glow; u.uSat.value = P.sat; u.uCon.value = P.con; u.uLo.value.setRGB(...P.lo); u.uHi.value.setRGB(...P.hi); u.uVig.value.setRGB(...P.vig); u.uVigA.value = P.vigA; this.gfx.r.setClearColor(new THREE.Color(...L.fog), 0); this.lava.value = A.em ? 1 : 0; G.uMute.value.set(...(A.mute || [1, 1])); G.uFoeRim.value.setRGB(...A.foe.rim); G.uFoeInk.value.setRGB(...A.foe.ink); G.uFoeDim.value.setRGB(...A.foe.dim);
  }
  /** 懸在水裡往下沉：收掉地板 */
  float() { this.open = true; this.land.visible = false; this.cols = []; this.deeps = []; this.anchors = []; this.gu.uDrop.value = 0; openWater(); }
  /** 到底了：在 (x,z) 底下準備好一塊真的海床，先藏在很深的地方 */
  ground(x, z) { this.open = false; this.land.visible = true; useTerrain(this.act, x, z); this.layout(this.act, x, z, true); this.weeds.cx = this.city.cx = 1e9; }
  /** 整片地板離平常的位置有多低 */
  set drop(v) { this.gu.uDrop.value = v; }
  /** 越往下沉，光越往下一個深度的顏色靠。k：這一關沉到哪了 */
  tint(act, k) {
    k = Math.round(clamp(k) * 200) / 200; if (k === this.tk) return; this.tk = k; const A = ACTS[act].light, B = ACTS[act + 1]?.light, q = k * (B ? .62 : 1), f = (u, n, dim) => { const a = A[n], b = B ? B[n] : a.map(v => v * dim); u.value.setRGB(...a.map((v, i) => lerp(v, b[i], q))); };
    f(G.uSun, 'sun', .62); f(G.uShade, 'shade', .8); f(G.uSky, 'sky', .7); f(G.uRim, 'rim', 1.1); f(G.uFog, 'fog', .45); f(G.uFogDeep, 'deep', .6); G.uCausticAmt.value = lerp(A.caustic, B ? B.caustic : 0, q); this.hu.uAmt.value = lerp(A.shaft, B ? B.shaft : 0, q); this.gfx.r.setClearColor(new THREE.Color(G.uFog.value.r, G.uFog.value.g, G.uFog.value.b), 0);
  }
  update(x, z, y, dt) {
    this.gfx.floating = this.open;
    this.descent.update(x, y, z, this.flow, this.speed, this.open || this.gu.uDrop.value > 0); this.shaft.m.visible = !this.open; this.shaft.update(x, z, y, this.flow, this.speed); this.passing.update(this.act, this.flow, !this.arena, this.speed, dt); this.su.uFlow.value = this.flow;
    G.uScar.value.w = Math.max(0, G.uScar.value.w - dt * .16); G.uArena.value = this.arena || 0; if (!this.open) { this.floor.update(x, z); this.layout(this.act, x, z); this.weeds.update(dt, x, y, z, this.gfx.reach); this.city.update(x, z, this.gfx.reach); } this.stage.update(dt, G.uHero.value.x, G.uHero.value.z, this.foe, this.dark || 0, this.ready !== false); { const d = this.gfx.dist * 1.35, a = this.gfx.cam.aspect; this.su.uB.value.set(Math.max(38, d * a + 6), 13, d * 1.1 + 6); this.su.uC.value.set(x, y, z - d * .2); } this.hu.uC.value.set(x, y, z);
    for (const a of this.anchors) this.blob(a.x, a.z, a.r * 2.5, .55); this.bl.flush(this.bn); this.bn = 0;
  }
  /** 把圓形物體推出大型佈景 */
  collide(o, r) { if (this.arena > .05) return; for (const c of this.cols) { const dx = o.x - c.x, dz = o.z - c.z, d = Math.hypot(dx, dz), m = c.r + r; if (d < m && d > 1e-4) { o.x = c.x + dx / d * m; o.z = c.z + dz / d * m; } } }
}

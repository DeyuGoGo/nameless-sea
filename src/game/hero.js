// 主角「霓裳」：毯子章魚。身體、五官、八隻腕足、斗篷、武器飄帶
import * as THREE from '../../vendor/three.module.min.js';
import { G, KEEP, NEARER, litMaterial, depthMaterial } from '../engine/glsl.js';
import { HEM, SILK, hemV } from './silk.js';
import { Cape, Strands } from './cloth.js';
import { clamp, damp, dampAng, TAU, seaH, lerp } from '../util.js';
const ARMS = 8, LOCKS = 2, AS = 14, RIB = 6, RS = 14, RF = 3, RP = (RS - 1) * RF + 1, ROOTS = [5, 7, 3, 9, 1, 11].map(v => v / 12); // 尾羽從眼斑的位置長出來
// 身體整個一起上下，離身體遠的斗篷與飄帶才貼著地形走
const FRONT = '1.8', BEHIND = '2.3'; // 主角往鏡頭拉近多少；再近一點還被擋住才描邊
const RISE = NEARER + 'float rise(vec3 P){ return mix(lift(uHero.xz),lift(P.xz),smoothstep(.8,3.4,length(P.xz-uHero.xz))); } ';
const MESH_V = RISE + 'uniform float uHull; out vec2 vUv; out vec3 vN,vP,vL,vO; void main(){ vec4 w=modelMatrix*vec4(position,1.); vec3 n=normalize(mat3(modelMatrix)*normal); vL=position; vO=normal; vN=n; vUv=uv; w.xyz+=n*uHull; w.y+=rise(w.xyz); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; gl_Position.z=nearer(w.xyz,FRONT_K,gl_Position.w); }'.replace('FRONT_K', FRONT);
const DEP_V = RISE + 'void main(){ vec4 w=modelMatrix*vec4(position,1.); w.y+=rise(w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }';
// 被珊瑚、石頭、魚群擋住時：往鏡頭挪半格還是在後面才算被擋住，標記寫 2，由後製描出來
const HID_V = RISE + 'void main(){ vec4 w=modelMatrix*vec4(position,1.); w.y+=rise(w.xyz); gl_Position=projectionMatrix*viewMatrix*w; gl_Position.z=nearer(w.xyz,BACK_K,gl_Position.w); }'.replace('BACK_K', BEHIND);
const HID = { depthFunc: THREE.GreaterDepth, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.ZeroFactor };
const INK = 'in vec2 vUv; in vec3 vN,vP,vL; uniform float uFlash; void main(){ outC=vec4(mix(fogged(vec3(.045,.006,.03),vP),vec3(1.6,.3,.35),uFlash),1.); }';
export class Hero {
  constructor(gfx, tex) {
    this.gfx = gfx; this.x = this.z = 0; this.vx = this.vz = 0; this.y = 1.0; this.yaw = 0; this.back = Math.PI; this.t = 0; this.mood = 'calm'; this.moodT = 0; this.blink = 2; this.level = 1; this.xp = 0; this.size = 1; this.flash = 0; this.burst = 0; this.ribbons = []; this.sq = 0; this.capeK = 1; this.lift = 0; this.lean = [0, 0, 0, 0]; this.reach = 0; this.reachA = 0; this.up = 0; this.flip = 0; this.heave = 0; this.all = []; this.hurtT = -9; this.v3 = new THREE.Vector3();
    const one = { uFlash: this.uF = { value: 0 }, uHull: { value: 0 } }, hull = { uFlash: this.uF, uHull: { value: .032 } };
    this.g = new THREE.Group(); gfx.scene.add(this.g);
    const add = (geo, frag, un = {}, { world, noHull, ...o } = {}) => { const m = new THREE.Mesh(geo, litMaterial({ uniforms: { ...one, ...un }, vertex: MESH_V, fragment: 'uniform float uFlash; in vec2 vUv; in vec3 vN,vP,vL,vO;\n' + frag, ...o })), h = noHull ? null : new THREE.Mesh(geo, litMaterial({ uniforms: hull, vertex: MESH_V, fragment: INK, side: THREE.BackSide })); (world ? gfx.scene : this.g).add(m); if (h) (world ? gfx.scene : this.g).add(h); m.frustumCulled = false; if (h) h.frustumCulled = false; gfx.cast(m, depthMaterial(DEP_V, {}, { side: THREE.DoubleSide }));
      const q = new THREE.Mesh(geo, litMaterial({ vertex: HID_V, fragment: 'void main(){ outC=vec4(0.,0.,0.,2.); }', ...HID })); q.frustumCulled = false; q.renderOrder = 10; (world ? gfx.scene : this.g).add(q); m.renderOrder = 12; if (h) h.renderOrder = 12; this.all.push(m, q); if (h) this.all.push(h); return m; };
    const FIN = 'outC=vec4(mix(fogged(c,vP),vec3(1.9,.5,.55),uFlash),1.);';
    const M = tex.heads, geo = M[0].geo.clone(); geo.scale(2.5, 2.5, 2.2); geo.translate(0, 1.04, .04); this.uHead = { tM: { value: M[0].tex } }; this.heads = M.map(m => m.tex);
    this.body = add(geo, `uniform sampler2D tM; void main(){ vec3 N=nz(vN),V=normalize(cameraPosition-vP); vec3 a=texture(tM,vUv).rgb;
      // 側面與背面畫不到，用同色的皮膚與金圈斑點接上去
      float y=vL.y*.54+.0, side=smoothstep(.50,.24,normalize(vO+1e-4).z)*smoothstep(.10,.18,y); vec3 sk=mix(vec3(.80,.42,.36),vec3(.46,.035,.075),smoothstep(.30,.85,y)); vec2 q=vec2(atan(vL.x,vL.z)*2.6,y*7.5); q.x+=step(1.,mod(q.y,2.))*.5; float d=length(fract(q)-.5); sk=mix(sk,vec3(.78,.46,.14),smoothstep(.30,.27,d)); sk=mix(sk,vec3(.34,.01,.03),smoothstep(.22,.19,d)); a=mix(a,sk,side);
      float gold=smoothstep(.55,.85,a.r)*smoothstep(.35,.7,a.g)*smoothstep(.18,.5,a.r-a.b), cy=smoothstep(.35,.7,a.g)*smoothstep(.08,.3,a.b-a.r); vec3 c=shade(a,N,V,vP,.35,.4); float L=dot(uSun+uShade,vec3(.33));
      c=mix(c,a*(.62+.42*L),.42*smoothstep(.2,.8,N.z)); float g=pow(max(dot(reflect(-V,N),normalize(vec3(sin(uTime*.7)*.5-.2,.8,.5))),0.),10.); c+=gold*a*(.35+2.4*g)+cy*a*(1.1+.8*sin(uTime*2.4)); ${FIN} }`, this.uHead);
    // 八隻腕足，加上頭兩側兩條白色長髮束（末端也是腕足）
    const NA = ARMS + LOCKS; this.arms = new Strands(NA, AS); const RN = 7, ap = this.ap = new Float32Array(NA * AS * (RN + 1) * 3), an = this.an = new Float32Array(ap.length), au = [], ai = []; this.RN = RN;
    for (let a = 0; a < NA; a++) for (let i = 0; i < AS; i++) for (let j = 0; j <= RN; j++) { au.push(j / RN + (a < ARMS ? 0 : 2), i / (AS - 1)); if (i < AS - 1 && j < RN) { const k = (a * AS + i) * (RN + 1) + j; ai.push(k, k + RN + 1, k + 1, k + 1, k + RN + 1, k + RN + 2); } }
    const ag = this.ag = new THREE.BufferGeometry(); ag.setAttribute('position', new THREE.BufferAttribute(ap, 3)); ag.setAttribute('normal', new THREE.BufferAttribute(an, 3)); ag.setAttribute('uv', new THREE.Float32BufferAttribute(au, 2)); ag.setIndex(ai);
    add(ag, `void main(){ vec3 N=nz(vN),V=normalize(cameraPosition-vP); float t=vUv.y,hair=step(1.5,vUv.x),ux=vUv.x-hair*2.; vec3 a=mix(vec3(.80,.62,.60),vec3(.66,.06,.16),smoothstep(.0,.55,t)); a=mix(a,vec3(.98,.62,.34),smoothstep(.80,1.,t)); float tail=smoothstep(.46,.62,t+.05*sin(ux*31.)); vec3 lock=mix(vec3(.93,.90,.95),vec3(.70,.66,.80),smoothstep(.35,.9,sin(ux*44.+t*5.)*.5+.5)); a=mix(a,mix(lock,mix(vec3(.62,.05,.17),vec3(.86,.22,.28),smoothstep(.7,1.,t)),tail),hair); vec2 q=vec2((ux-.5)*7.,t*13.); q.y=fract(q.y)-.5; float su=smoothstep(.36,.26,length(q))*mix(1.,tail,hair); a=mix(a,vec3(1.,.86,.78),su*.9); a=mix(a,vec3(.45,.04,.12),smoothstep(.44,.36,length(q))*(1.-su)*.6*mix(1.,tail,hair)); vec3 c=shade(a,N,V,vP,.5,.3); ${FIN} }`, {}, { world: true });
    // 斗篷：先寫深度與「這是主角」的標記，再疊上半透明的顏色，布料自己折到才不會透出兩層
    this.cape = new Cape(); this.uCape = { tC: { value: tex.cape }, uXp: { value: 0 }, uBurst: { value: 0 }, uWake: { value: 0 }, uAlpha: { value: 1 } };
    const veil = (order, fragment, o) => { const m = new THREE.Mesh(this.cape.geo, litMaterial({ uniforms: { ...one, ...this.uCape }, vertex: MESH_V, fragment: HEM + 'uniform float uFlash; in vec2 vUv; in vec3 vN,vP;\n' + fragment, side: THREE.DoubleSide, transparent: true, blending: THREE.CustomBlending, ...o })); m.frustumCulled = false; m.renderOrder = order; gfx.scene.add(m); return m; };
    this.capes = [veil(20, 'void main(){ if(1.-vUv.y>hemAt(vUv.x)) discard; outC=vec4(0.,0.,0.,1.); }', { blendSrc: THREE.ZeroFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.ZeroFactor }),
      veil(21, SILK + `void main(){ float hem=hemAt(vUv.x),v=(1.-vUv.y)/hem; if(v>1.) discard; vec4 c=silk(vec2(.5+(vUv.x-.5)*.937,v),vN,vP); outC=vec4(mix(fogged(c.rgb,vP),vec3(1.9,.5,.55),uFlash),c.a); }`, { ...KEEP, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor })];
    gfx.cast(this.capes[0], depthMaterial(RISE + 'out vec2 vUv; void main(){ vUv=uv; vec4 w=vec4(position,1.); w.y+=rise(w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }', {}, { side: THREE.DoubleSide }, 'in vec2 vUv; ' + HEM + ' void main(){ if(1.-vUv.y>hemAt(vUv.x)) discard; o=vec4(1.); }'));
    // 尾羽：每把武器一根，從眼斑長出來。細金桿，末端是那把武器顏色的眼斑
    this.rib = new Strands(RIB, RS); const rp = this.rp = new Float32Array(RIB * RP * 2 * 3), rn = this.rn = new Float32Array(rp.length), ru = [], ri = []; for (let a = 0; a < RIB; a++) for (let i = 0; i < RP; i++) { ru.push(0, i / (RP - 1), 1, i / (RP - 1)); if (i < RP - 1) { const k = (a * RP + i) * 2; ri.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
    this.rc = new Float32Array(RIB * RP * 2 * 4); const rg = this.rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3)); rg.setAttribute('normal', new THREE.BufferAttribute(rn, 3)); rg.setAttribute('uv', new THREE.Float32BufferAttribute(ru, 2)); rg.setAttribute('aC', new THREE.BufferAttribute(this.rc, 4)); rg.setIndex(ri);
    this.rm = new THREE.Mesh(rg, litMaterial({ side: THREE.DoubleSide, vertex: RISE + 'in vec4 aC; out vec4 vC; out vec2 vUv; out vec3 vN,vP; void main(){ vC=aC; vUv=uv; vN=normal; vP=position; vP.y+=rise(vP); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); gl_Position.z=nearer(vP,FRONT_K,gl_Position.w); }'.replace('FRONT_K', FRONT), fragment: `in vec4 vC; in vec2 vUv; in vec3 vN,vP; void main(){ if(vC.a<0.) discard; vec3 N=nz(vN),V=normalize(cameraPosition-vP); if(dot(N,V)<0.) N=-N; float e=abs(vUv.x-.5)*2., l=(vUv.y-.52)/.48, d=length(vec2(e,(l-.52)*2.1)), tip=smoothstep(.0,.12,l); vec3 dye=min(vC.rgb,vec3(1.2));
      vec3 a=mix(vec3(.72,.45,.17),mix(vec3(.30,.05,.17),dye*.55,smoothstep(.95,.55,d)),tip); a=mix(a,vec3(.95,.93,1.),smoothstep(.36,.26,d)*tip); a=mix(a,vec3(.80,.52,.20),smoothstep(.74,.84,e)*tip); float fw=fwidth(vUv.x)*2.; a=mix(a,vec3(.12,.01,.05),smoothstep(1.-2.4*fw,1.-1.2*fw,e)*clamp(.20/fw-.8,0.,1.)); /* 不到一個像素寬就不畫，免得變成虛線 */
      vec3 c=shade(a,N,V,vP,.8,1.); c+=vC.rgb*tip*(smoothstep(.74,.56,d)*smoothstep(.28,.44,d)*(.45+.55*vC.a)+smoothstep(.34,.0,d)*(.25+.35*sin(uTime*4.+vP.x))); outC=vec4(fogged(c,vP),0.); }` })); this.rm.frustumCulled = false; gfx.scene.add(this.rm); this.all.push(this.rm, ...this.capes);
    this.warm = 0;
  }
  /** 兩隻主角都在場上，沒選到的那隻藏起來 */
  show(on) { for (const m of this.all) m.visible = on; }
  setMood(m, t = .5) { if (m === 'hurt' && t < 5) { if (this.t - this.hurtT < 1.3) return; this.hurtT = this.t; } this.mood = m; this.moodT = t; }
  /** 出招：身體往那個方向甩、最近的腕足伸過去、眼神變兇 */
  strike(a, k = 1) { this.lean[2] += Math.sin(a) * 6.4 * k; this.lean[3] -= Math.cos(a) * 6.4 * k; this.reach = Math.min(1.2, this.reach + .9 * k); this.reachA = a; this.sq = .10 * k; if (this.mood !== 'hurt' || this.moodT <= 0) this.setMood('fierce', .35); }
  teleport(x, z) { const dx = x - this.x, dz = z - this.z; this.x = x; this.z = z; this.cape.shift(dx, dz); this.arms.shift(dx, dz); this.rib.shift(dx, dz); }
  root(a, out) { const an = (a + .5) / ARMS * TAU + this.yaw, r = .22 * this.size; out[0] = this.x + Math.sin(an) * r; out[1] = this.by + .20 * this.size; out[2] = this.z + Math.cos(an) * r; return an; }
  update(dt, t) {
    this.t += dt; const sp = Math.hypot(this.vx, this.vz), mv = clamp(sp / 5), s = this.size;
    if (sp > .4) { const a = Math.atan2(this.vx, this.vz), lim = .95; this.goalYaw = clamp(Math.abs(a) > 2.6 ? Math.sign(this.yaw || 1) * lim : a, -lim, lim); this.goalBack = Math.atan2(-this.vx, -this.vz); } else { this.goalYaw = (this.goalYaw || 0) * .985; this.goalBack = Math.PI + (this.goalYaw || 0) * .6; }
    if (this.front) this.goalYaw = 0; this.yaw = dampAng(this.yaw, this.goalYaw || 0, 9, dt); this.back = dampAng(this.back, this.goalBack ?? Math.PI, 6.5, dt); this.sq = damp(this.sq, 0, 9, dt); this.flash = Math.max(0, this.flash - dt * 7); this.uF.value = this.flash; this.burst = damp(this.burst, 0, 2.2, dt);
    const L = this.lean; for (let k = 0; k < 2; k++) { L[2 + k] += (-230 * L[k] - 15 * L[2 + k]) * Math.min(dt, .03); L[k] += L[2 + k] * Math.min(dt, .03); } this.reach = damp(this.reach, 0, 6, dt);
    const pulse = Math.sin(this.t * (2.6 + mv * 5)), by = this.by = seaH(this.x, this.z) * .5 + this.y + Math.sin(this.t * 2.1) * .07 + this.lift + this.heave; this.g.position.set(this.x, by, this.z);
    const lx = clamp(this.vz * .055, -.34, .34), lz = clamp(-this.vx * .055, -.34, .34), q = this.sq + pulse * .030; this.g.rotation.set(lx - .43 + L[0] + this.flip, 0, lz + L[1]); this.g.rotateY(this.yaw * .8); this.g.scale.set(s * (1 - q * .6), s * (1 + q), s * (1 - q * .6)); this.g.updateMatrixWorld();
    this.moodT -= dt; this.blink -= dt; let m = this.moodT > 0 ? this.mood : 'calm'; if (m === 'calm' && this.blink < .1) m = 'blink'; if (this.blink < 0) this.blink = 2.4 + Math.random() * 3; this.uHead.tM.value = this.heads[{ calm: 0, blink: 1, joy: 1, fierce: 2, hurt: 3 }[m]];
    const n = Math.min(3, Math.max(1, Math.round(dt * 90))), h = dt / n; if (dt > 0) for (let k = 0; k < n; k++) this.sim(h, t - dt + h * (k + 1), mv, sp);
    this.cape.t = this.t; this.cape.mesh(); this.meshArms(); this.meshRibbons(); this.uCape.uXp.value = damp(this.uCape.uXp.value, this.xp, 8, dt); this.uCape.uBurst.value = this.burst; this.uCape.uWake.value = mv * .3;
  }
  sim(h, t, mv, sp) {
    const s = this.size, bx = Math.sin(this.back), bz = Math.cos(this.back), C = this.cape, lv = Math.min(this.level, 45), far = clamp(-bz), near = clamp(bz); // 斗篷朝畫面上方時立起來像背光，朝鏡頭時往下斜，正面才看得到
    C.len = (2.3 + lv * .056) * this.capeK * s * (1 + clamp((sp - 8) / 13) * .3); C.fan = damp(C.fan, sp > 9 ? .95 : lerp(2.9, 2.35, mv), 7, h);
    C.step({ x: this.x, y: this.by + .46 * s, z: this.z, bx, bz, sx: bz, sz: -bx, lift: C.len * (.06 + far * (.50 - .18 * mv) - near * .13) + clamp(this.lift, 0, 2) * .3, up: this.up, stiff: 1 }, t, h);
    this.simArms(h, t); this.simPlumes(h, t, lv);
    this.warm = 1;
  }
  /** 腕足與髮束：每一節往「理想位置」拉。拉回去的位移大半不算進速度，在水裡才不會抖 */
  simArms(h, t) {
    const s = this.size, A = this.arms, P = A.p, Q = A.q, r = [0, 0, 0], T = [0, 0, 0], g = Math.pow(.86, h * 60);
    for (let a = 0; a < ARMS + LOCKS; a++) {
      const lock = a >= ARMS, an = lock ? this.lockRoot(a - ARMS, r) : this.root(a, r), L = (lock ? 2.0 : Math.cos(an - this.yaw) > .3 ? 1.15 : 1.5) * s / (AS - 1); if (!this.warm) A.reset(a, r[0], r[1], r[2], Math.sin(an) * L * .6, -L * .6, Math.cos(an) * L * .6);
      for (let i = 0; i < AS; i++) {
        const k = A.at(a, i); if (!i) { for (let c = 0; c < 3; c++) P[k + c] = Q[k + c] = r[c]; continue; }
        const f = i / (AS - 1), pl = 1 - Math.exp(-h * lerp(lock ? 18 : 26, lock ? 5 : 7, f)); (lock ? this.lockGoal : this.armGoal).call(this, a, an, f, t, r, T);
        for (let c = 0; c < 3; c++) { const x = P[k + c], v = (x - Q[k + c]) * g, d = (T[c] - x) * pl; Q[k + c] = x + d * .82; P[k + c] = x + clamp(v, -.5, .5) + d; }
        this.hold(A, k - 3, k, L); const m = seaH(P[k], P[k + 2]) + .07; if (P[k + 1] < m) P[k + 1] = m;
      }
    }
  }
  armGoal(a, an, f, t, r, T) {
    const s = this.size, curl = Math.sin(t * 2.3 + a * 1.9 - f * 4.2), rc = this.reach * Math.pow(Math.max(0, Math.cos(Math.PI / 2 - this.reachA - an)), 5), out = (.22 + .62 * f + curl * .16 * f + rc * f * 1.05) * s, ga = an + Math.sin(t * 1.7 + a * 2.3 - f * 3.) * .34 * f;
    T[0] = r[0] + Math.sin(ga) * out - this.vx * .075 * f; T[2] = r[2] + Math.cos(ga) * out - this.vz * .075 * f; T[1] = r[1] - (.44 * Math.sin(Math.min(1, f * 1.25) * 1.57) - Math.pow(f, 3) * .26 - curl * .07 * f - rc * f * .5 - this.up * f * 1.3) * s;
  }
  /** 髮束：從臉頰兩側垂下來，尾巴往外捲 */
  lockGoal(a, an, f, t, r, T) {
    const s = this.size, sway = Math.sin(t * 1.8 + a * 2.6 - f * 3.4), out = (.10 + 1.15 * f + sway * .10 * f) * s, ga = an + sway * .20 * f;
    T[0] = r[0] + Math.sin(ga) * out - this.vx * .16 * f; T[2] = r[2] + Math.cos(ga) * out - this.vz * .16 * f; T[1] = r[1] + (-.42 * Math.sin(f * 2.6) + Math.pow(f, 2.4) * .62 + sway * .10 * f + this.up * f * 1.6) * s;
  }
  lockRoot(i, out) { const e = i ? 1 : -1, v = this.v3.set(e * .92, .56, -.06).applyMatrix4(this.g.matrixWorld); out[0] = v.x; out[1] = v.y; out[2] = v.z; return this.yaw * .8 + e * 1.75; }
  /** 尾羽：順著它那一排斗篷的方向往外伸 */
  simPlumes(h, t, lv) {
    const R = this.rib, P = R.p, Q = R.q, C = this.cape, hm = [0, 0, 0], F = [0, 0, 0];
    for (let a = 0; a < RIB; a++) {
      const w = this.ribbons[a]; if (!w) continue; C.at(ROOTS[a], hemV(ROOTS[a]) - .03, hm); const ox = hm[0] - this.x, oz = hm[2] - this.z, ol = Math.hypot(ox, oz) || 1, dx = ox / ol, dz = oz / ol, L = (1.25 + lv * .018) * (w.evo ? 1.3 : 1) * Math.min(1.6, this.capeK) / (RS - 1);
      if (!w.on) { w.on = true; R.reset(a, hm[0], hm[1], hm[2], dx * L, 0, dz * L); }
      for (let i = 0; i < RS; i++) {
        const k = R.at(a, i); if (!i) { for (let c = 0; c < 3; c++) P[k + c] = Q[k + c] = hm[c]; continue; }
        const f = i / (RS - 1), sway = Math.sin(t * 2.0 + a * 2 - f * 4) * .8 * f; F[0] = dx * 4.2 - dz * sway; F[1] = Math.sin(t * 1.7 + a - f * 3) * .5 * f + .12 + this.up * 5; F[2] = dz * 4.2 + dx * sway;
        for (let c = 0; c < 3; c++) { const x = P[k + c], v = (x - Q[k + c]) * .90; Q[k + c] = x; P[k + c] = x + clamp(v, -.5, .5) + F[c] * h * h * 9; }
        this.hold(R, k - 3, k, L); const m = seaH(P[k], P[k + 2]) + .2; if (P[k + 1] < m) P[k + 1] = m;
      }
    }
  }
  hold(S, a, b, L) { const p = S.p, x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], d = Math.sqrt(x * x + y * y + z * z) || 1e-6, k = d > L ? L / d : 1; p[b] = p[a] + x * k; p[b + 1] = p[a + 1] + y * k; p[b + 2] = p[a + 2] + z * k; }
  meshArms() {
    const A = this.arms, { ap, an, RN } = this; let o = 0;
    for (let a = 0; a < ARMS + LOCKS; a++) { const lock = a >= ARMS, ang = lock ? this.yaw * .8 + (a > ARMS ? 1.75 : -1.75) : (a + .5) / ARMS * TAU + this.yaw; let ux = Math.sin(ang), uy = 1, uz = Math.cos(ang); for (let i = 0; i < AS; i++) { const k = A.at(a, i), k0 = A.at(a, Math.max(0, i - 1)), k1 = A.at(a, Math.min(AS - 1, i + 1)); let tx = A.p[k1] - A.p[k0], ty = A.p[k1 + 1] - A.p[k0 + 1], tz = A.p[k1 + 2] - A.p[k0 + 2]; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l; const d = ux * tx + uy * ty + uz * tz; ux -= tx * d; uy -= ty * d; uz -= tz * d; const m = Math.hypot(ux, uy, uz) || 1; ux /= m; uy /= m; uz /= m; const vx = ty * uz - tz * uy, vy = tz * ux - tx * uz, vz = tx * uy - ty * ux, f = i / (AS - 1), r = (lock ? .088 * Math.pow(1 - f, .55) * (1 + .35 * Math.sin(f * 4.2)) + .02 : .165 * Math.pow(1 - f, .85) + .018) * this.size * (i === AS - 1 ? .15 : 1); for (let j = 0; j <= RN; j++) { const b = j / RN * TAU, c = Math.cos(b), s = Math.sin(b), nx = -ux * c + vx * s, ny = -uy * c + vy * s, nz = -uz * c + vz * s; ap[o] = A.p[k] + nx * r; ap[o + 1] = A.p[k + 1] + ny * r; ap[o + 2] = A.p[k + 2] + nz * r; an[o] = nx; an[o + 1] = ny; an[o + 2] = nz; o += 3; } } }
    this.ag.attributes.position.needsUpdate = this.ag.attributes.normal.needsUpdate = true;
  }
  /** 繩子用曲線補成帶子，才不會有折角；前半是細桿，後半張開成眼斑 */
  meshRibbons() {
    const R = this.rib, P = R.p, { rp, rn, rc } = this; let o = 0, q = 0; const pt = [0, 0, 0], tn = [0, 0, 0];
    for (let a = 0; a < RIB; a++) { const w = this.ribbons[a], c = w ? w.c : [0, 0, 0], al = w ? (w.evo ? 1.7 : .8) : -1, wide = w ? (w.evo ? .25 : .19) * this.size : 0;
      for (let i = 0; i < RP; i++) { const b = Math.min(RS - 2, i / RF | 0), t = i / RF - b, K = [b - 1, b, b + 1, b + 2].map(v => R.at(a, clamp(v, 0, RS - 1))); for (let k = 0; k < 3; k++) { const [A, B, C, D] = K.map(v => P[v + k]); pt[k] = .5 * (2 * B + (C - A) * t + (2 * A - 5 * B + 4 * C - D) * t * t + (3 * B - A - 3 * C + D) * t * t * t); tn[k] = .5 * (C - A + 2 * (2 * A - 5 * B + 4 * C - D) * t + 3 * (3 * B - A - 3 * C + D) * t * t); }
        const l = Math.hypot(tn[0], tn[2]) || 1, tx = tn[0] / l, tz = tn[2] / l, f = i / (RP - 1), tw = Math.sin(this.t * 1.5 + f * 2.5 + a * 1.7) * .3 - .4, eye = clamp((f - .52) / .48), wd = wide * (.17 + .83 * Math.sin(Math.PI * Math.pow(eye, .85))) * (1 - Math.pow(eye, 8)), sx = -tz * wd, sz = tx * wd, sy = tw * wd;
        for (const e of [-1, 1]) { rp[o] = pt[0] + sx * e; rp[o + 1] = pt[1] + sy * e; rp[o + 2] = pt[2] + sz * e; rn[o] = tw * tz; rn[o + 1] = 1; rn[o + 2] = -tw * tx; o += 3; rc[q++] = c[0]; rc[q++] = c[1]; rc[q++] = c[2]; rc[q++] = al; } } }
    for (const n of ['position', 'normal', 'aC']) this.rg.attributes[n].needsUpdate = true;
  }
}

// 第二隻主角：海馬大小姐。介面跟 game/hero.js 的 Hero 一樣，遊戲核心不用知道換了人
import * as THREE from '../../vendor/three.module.min.js';
import { NEARER, litMaterial, depthMaterial } from '../engine/glsl.js';
import { Creatures } from '../engine/creatures.js';
import { liftAt } from '../world/terrain.js';
import { clamp, damp, dampAng, seaH, TAU } from '../util.js';
const MOOD = { calm: 0, joy: 1, fierce: 2, hurt: 3 }, TALL = 3.35, LEAN = -.40, TRAIL = 90;
// 捲捲的雙馬尾一甩一甩、耳鰭快快抖、裙襬飄、尾巴慢慢捲
const BEND = `uniform float uHull,uCurl; uniform vec2 uSway; vec3 bend(vec3 p){ float s=p.x<0.?-1.:1., ax=abs(p.x);
  float tail=smoothstep(.27,.34,ax)*(1.-smoothstep(.30,.42,p.y)*.8), low=clamp(.34-p.y,0.,.8); p.x+=(sin(uTime*2.6+s*.6+p.y*3.)*.045+uSway.x)*tail*low*1.7; p.y+=(abs(sin(uTime*2.6+s))*.02+uSway.y)*tail*low; p.z+=sin(uTime*2.1+p.y*4.+s)*.07*tail*low;
  float ear=smoothstep(.19,.27,ax)*smoothstep(.33,.28,ax)*smoothstep(-.02,.06,p.y)*smoothstep(.26,.18,p.y); p.z+=sin(uTime*19.+s)*.05*ear;
  float hem=smoothstep(.04,-.20,p.y)*smoothstep(-.34,-.26,p.y)*smoothstep(.08,.2,ax)*smoothstep(.33,.26,ax); p.y+=sin(uTime*4.2+p.x*22.)*.022*hem+uSway.y*.5*hem; p.x+=uSway.x*.5*hem;
  float d=max(0.,-.22-p.y); p.x+=(sin(uTime*2.3-d*6.)*.11+uCurl+uSway.x)*d*1.4; return p; }
`;
const V = NEARER + BEND + 'uniform vec3 uS; out vec2 vUv; out vec3 vN,vP; void main(){ vec4 w=modelMatrix*vec4(bend(position)*uS,1.); vec3 n=normalize(mat3(modelMatrix)*normal); vN=n; vUv=uv+vec2(-normal.x,normal.y)*abs(position.z)*.7*smoothstep(.45,.08,abs(normal.z)); w.xyz+=n*uHull; vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; gl_Position.z=nearer(w.xyz,1.8,gl_Position.w); }';
export class Lady {
  constructor(gfx, models) {
    Object.assign(this, { x: 0, z: 0, by: 1, vx: 0, vz: 0, yaw: 0, t: 0, mood: 'calm', moodT: 0, blink: 2, level: 1, xp: 0, size: 1, flash: 0, burst: 0, ribbons: [], sq: 0, capeK: 1, lift: 0, up: 0, flip: 0, front: 0, lean: [0, 0, 0, 0], hurtT: -9, cape: { len: 2.4, init: true }, capes: [], face: 1, tilt: 0, kick: 0, heave: 0, swarm: [], path: [], all: [] });
    const M = [0, 1, 2, 3].map(i => models['lady' + i]); this.maps = M.map(m => m.tex); this.u = { tM: { value: this.maps[0] }, uFlash: { value: 0 }, uCurl: { value: 0 }, uSway: { value: new THREE.Vector2() }, uBurst: { value: 0 }, uS: { value: new THREE.Vector3(TALL, TALL, TALL * .82) }, uHull: { value: 0 } };
    this.g = new THREE.Group(); this.st = new THREE.Group(); this.st.add(this.g); this.st.rotation.x = LEAN; this.g.rotation.order = 'YXZ'; gfx.scene.add(this.st); const geo = M[0].geo;
    const body = litMaterial({ uniforms: this.u, vertex: V, fragment: `uniform sampler2D tM; uniform float uFlash,uBurst; in vec2 vUv; in vec3 vN,vP; void main(){ vec3 N=nz(vN),V=normalize(cameraPosition-vP), a=texture(tM,vUv).rgb; a=mix(vec3(dot(a,vec3(.3,.5,.2))),a,1.12);
      float gold=smoothstep(.55,.85,a.r)*smoothstep(.35,.7,a.g)*smoothstep(.22,.55,a.r-a.b), vio=smoothstep(.12,.35,a.b-a.g)*smoothstep(.4,.8,a.b); vec3 c=shade(a,N,V,vP,.4,.25); float L=dot(uSun+uShade,vec3(.33)); c=mix(c,a*(.62+.42*L),.42*smoothstep(.2,.8,N.z));
      float g=pow(max(dot(reflect(-V,N),normalize(vec3(sin(uTime*.7)*.5-.2,.8,.5))),0.),10.); c+=gold*a*(.12+1.5*g); vec3 iri=.5+.5*cos(6.283*(dot(N,V)*1.2+vUv.y*1.4+uTime*.12+vec3(0.,.33,.62))); c+=vio*a*iri*.55; c+=a*uBurst*.5; outC=vec4(mix(fogged(c,vP),vec3(1.9,.5,.55),uFlash),1.); }` });
    const hull = litMaterial({ uniforms: { ...this.u, uHull: { value: .034 } }, vertex: V, side: THREE.BackSide, fragment: 'uniform float uFlash; in vec2 vUv; in vec3 vN,vP; void main(){ outC=vec4(mix(fogged(vec3(.055,.018,.03),vP),vec3(1.6,.3,.35),uFlash),1.); }' });
    // 被岩石、魚群擋住時描一圈出來（跟霓裳同一套標記）
    const hid = litMaterial({ uniforms: this.u, vertex: V.replace('1.8,', '2.3,'), fragment: 'void main(){ outC=vec4(0.,0.,0.,2.); }', depthFunc: THREE.GreaterDepth, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.ZeroFactor });
    for (const [mat, o] of [[hid, 10], [body, 12], [hull, 12]]) { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = o; this.g.add(m); this.all.push(m); if (mat === body) gfx.cast(m, depthMaterial(BEND + 'uniform vec3 uS; void main(){ gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(bend(position)*uS,1.); }', this.u, { side: THREE.DoubleSide })); }
    const kid = (m, max) => new Creatures(gfx, m, { swim: 'upright', max, amp: .1, freq: 7, vary: 0, edge: 0xffc860, burst: [1.8, 1.2, .4], hull: .034 }); this.kids = [kid(models.horse0, 160), kid(models.horse1, 160)]; this.sway = [0, 0, 0, 0];
  }
  show(on) { this.on = on; for (const m of this.all) m.visible = on; if (!on) for (const k of this.kids) { k.begin(); k.end(); } }
  setMood(m, t = .5) { if (m === 'hurt' && t < 5) { if (this.t - this.hurtT < 1.3) return; this.hurtT = this.t; }
    if (m === 'fierce' && t < 5) { if (this.t < (this.grinT || 0)) return; this.grinT = this.t + 2.6; t = .8; } this.mood = m; this.moodT = t; } // 攻擊時偶爾咧嘴笑一下，不要整場同一個表情
  /** 出招：頭往那個方向快速點一下 */
  strike(a, k = 1) { if (Math.abs(Math.cos(a)) > .25) { this.face = Math.sign(Math.cos(a)); this.hold = .35; } this.kick = Math.min(1.2, .8 * k); this.kickA = a; this.sq = .12 * k; if (this.mood !== 'hurt' || this.moodT <= 0) this.setMood('fierce', .35); }
  teleport(x, z) { this.x = x; this.z = z; this.path = []; }
  update(dt, t) {
    this.t += dt; const s = this.size, sp = Math.hypot(this.vx, this.vz); if ((this.hold = (this.hold || 0) - dt) < 0 && Math.abs(this.vx) > 1) this.face = Math.sign(this.vx);
    // 臉一直朝著鏡頭，走哪邊就往哪邊斜一點，不會轉到看不見表情
    const look = this.front ? 0 : clamp(this.vx * .075, -.5, .5) + (this.hold > 0 ? this.face * .22 : 0); this.yaw = dampAng(this.yaw, look, 10, dt); this.kick = damp(this.kick, 0, 9, dt); this.sq = damp(this.sq, 0, 9, dt); this.flash = Math.max(0, this.flash - dt * 7); this.burst = damp(this.burst, 0, 2.2, dt);
    this.tilt = damp(this.tilt, clamp(-this.vx * .042, -.34, .34) + Math.sin(this.t * 1.7) * .03, 7, dt); this.by = seaH(this.x, this.z) * .5 + 1.75 + (s - 1) * 1.4 + Math.sin(this.t * 2.1) * .10 + this.lift + this.heave;
    const W = this.sway, h = Math.min(dt, .03), gx = clamp(-this.vx * .035, -.26, .26), gy = clamp(-this.vz * .016 + this.up * .55, -.12, .5); W[2] += ((gx - W[0]) * 90 - W[2] * 8) * h; W[3] += ((gy - W[1]) * 90 - W[3] * 9) * h; W[0] += W[2] * h; W[1] += W[3] * h; this.u.uSway.value.set(W[0], W[1]); // 頭髮慢半拍才跟上
    const ka = this.kickA || 0, k = this.kick * .42; this.st.position.set(this.x + Math.cos(ka) * k, this.by + liftAt(this.x, this.z), this.z + Math.sin(ka) * k); this.st.rotation.x = LEAN + clamp(this.vz * .03, -.2, .2); this.g.rotation.set(0, this.yaw, this.tilt + this.flip); const q = 1 + this.sq + Math.sin(this.t * (2.6 + clamp(sp / 5) * 5)) * .022; this.g.scale.set(s / Math.sqrt(q), s * q, s); this.st.updateMatrixWorld(true);
    if ((this.moodT -= dt) <= 0 && this.mood !== 'calm') this.mood = 'calm'; if ((this.blink -= dt) < -.6) this.blink = 4 + Math.random() * 4; /* 閒著時偶爾瞇眼笑 */ this.u.tM.value = this.maps[this.mood === 'calm' && this.blink < 0 ? 1 : MOOD[this.mood]]; this.u.uFlash.value = this.flash; this.u.uBurst.value = this.burst; this.u.uCurl.value = damp(this.u.uCurl.value, clamp(this.vx * -.03, -.25, .25) + this.sq * 1.4, 6, dt);
    if (this.on) this.family(dt, t);
  }
  /** 每把武器一隻小海馬，排成一串跟在後面；大招噴出來的也畫在這裡 */
  family(dt, t) {
    const P = this.path, last = P[0]; if (!last || Math.hypot(last[0] - this.x, last[1] - this.z) > .12) { P.unshift([this.x, this.z]); P.length = Math.min(P.length, TRAIL); } for (const k of this.kids) k.begin();
    const n = this.ribbons.length; for (let i = 0; i < n; i++) { const R = this.ribbons[i], p = P[Math.min(P.length - 1, 15 + i * 9)], a = t * 1.3 + i * TAU / Math.max(1, n), k = clamp((P.length - 15 - i * 9) / 14), hx = this.x - this.face * 1.7 + Math.cos(a) * .9, hz = this.z + .3 + Math.sin(a) * 1.1, tx = p[0] * k + hx * (1 - k), tz = p[1] * k + hz * (1 - k) + Math.sin(t * 3 + i * 1.7) * .16; R.x = damp(R.x ?? this.x, tx, 9, dt); R.z = damp(R.z ?? this.z, tz, 9, dt); this.kids[i % 2].put(R.x, 1.0 + this.heave + Math.sin(t * 2.6 + i) * .12, R.z, (R.evo ? 1.75 : 1.35) * this.size, this.face > 0 ? 0 : Math.PI, -LEAN * this.face, -.10, i * 2.1, 0, 0, 0, R.evo ? 1 : .25); }
    for (const b of this.swarm) this.kids[b.k].put(b.x, b.y, b.z, b.s, Math.cos(b.a) >= 0 ? 0 : Math.PI, Math.cos(b.a) >= 0 ? -LEAN : LEAN, -Math.abs(Math.cos(b.a)) * .35 + b.r, b.ph, 0, b.dis, 0, .45); for (const k of this.kids) k.end();
  }
}

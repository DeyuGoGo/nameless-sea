// 深溝：沒有地板，大家懸在水裡往下沉，後面一整面岩壁一直往上退。
// 岩壁與岩架先算成一塊可以上下左右重複的立體網格，珊瑚長在岩架上，跟著一起往上走
import * as THREE from '../../vendor/three.module.min.js';
import { litMaterial } from '../engine/glsl.js';
import { instanced } from '../engine/models.js';
import { mulberry, lerp, clamp, smooth } from '../util.js';
import { ACTS } from './acts.js';
const W = 96, P = 96, NX = 160, NY = 192, CX = W / NX, CY = P / NY, BACK = 22; // 一塊多寬、多高、格數；岩壁離鏡頭焦點多遠
const LOW = -58, MAXP = 260; // 最低畫到哪、每種佈景最多幾個
/** 每關岩架的樣子：幾層、多寬、往外伸多遠、多厚 */
const LEDGES = [{ n: 34, w: [10, 26], d: [3.5, 9], t: [3, 7], rag: 1, rib: 2.2 }, { n: 30, w: [12, 30], d: [4, 9], t: [2, 4], rag: .25, rib: .5 }, { n: 32, w: [7, 20], d: [3, 8], t: [4, 10], rag: 1.3, rib: 2.4 }];
const wrap = (v, n) => ((v % n) + n) % n, BAND = 12, ROWS = NY / BAND; // 岩壁分幾條，看不到的那幾條不畫
const V = new THREE.Vector3(), curve = (dx, dy) => (dx / 34) ** 2 * 8 + clamp((dy + 8) * .42, -22, 5); // 跟下面 BEND 同一條式子
/** 兩側往鏡頭這邊彎，像在一個深井裡；下面退得遠、上面靠得近，岩架從小小的暗處浮上來，越來越大 */
const BEND = `uniform vec3 uAt; uniform float uFlow; float bend(vec2 p){ float k=(p.x-uAt.x)/34.; return k*k*8.+clamp((p.y-uAt.y+8.)*.42,-22.,5.); } `;
/** 越深越暗，越遠越藍；rush 時整面稍微提亮 */
const SINK = `uniform vec3 uGlow; vec3 deepen(vec3 c, vec3 P){ float k=smoothstep(3.,-46.,P.y-uAt.y); c=mix(c,uFog*1.1+uFogDeep*.35,.20); c=mix(c,uAbyss*1.15,k*.86); c+=uGlow*k*k*(.6+.4*vnoise(P.xy*.12+uTime*.1)); return c*uDim; } `;
function noise(rng, nx, ny) { const g = Float32Array.from({ length: nx * ny }, () => rng() * 2 - 1), f = t => t * t * (3 - 2 * t); return (x, y) => { x = x / W * nx; y = y / P * ny; const i = Math.floor(x), j = Math.floor(y), a = f(x - i), b = f(y - j), q = (u, v) => g[wrap(v, ny) * nx + wrap(u, nx)]; return lerp(lerp(q(i, j), q(i + 1, j), a), lerp(q(i, j + 1), q(i + 1, j + 1), a), b); }; }
/** 算出一關的岩壁：每一格往外凸多少，還有長東西的位置 */
function carve(act) {
  const L = LEDGES[act], rng = mulberry(act * 71 + 5), r = ([a, b]) => lerp(a, b, rng()), big = noise(rng, 8, 7), mid = noise(rng, 26, 22), small = noise(rng, 80, 70), rib = noise(rng, 17, 3), D = new Float32Array(NX * NY), at = (i, j) => D[wrap(j, NY) * NX + wrap(i, NX)];
  const ledges = Array.from({ length: L.n }, (_, i) => ({ x: rng() * W, y: (i + rng() * .7) / L.n * P, w: r(L.w), d: r(L.d), t: r(L.t) }));
  const out = (x, y) => { let v = big(x, y) * 1.6 + mid(x, y) * .7 * L.rag + (1 - Math.abs(rib(x, y)) * 2) * L.rib; // rib：一根一根直的岩柱
    for (const q of ledges) { const dx = Math.abs(wrap(x - q.x + W / 2, W) - W / 2) / (q.w / 2) + mid(x, q.y) * .22 * L.rag; if (dx > 1.05) continue; const dy = wrap(q.y - y, P); if (dy > q.t + 2) continue; const e = q.d * smooth(1.05, .55, dx) * (1 + small(x, q.y) * .16 * L.rag); v = Math.max(v, e * Math.pow(clamp(1 - dy / (q.t * (.7 + .5 * Math.abs(mid(x, y))))), .75)); } return v + small(x, y) * .45 * L.rag; };
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) D[j * NX + i] = out(i * CX, j * CY);
  const n = (NX + 1) * (NY + 1), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), ao = new Float32Array(n), idx = [];
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
    const k = j * (NX + 1) + i, d = at(i, j), gx = (at(i + 1, j) - at(i - 1, j)) / (2 * CX), gy = (at(i, j + 1) - at(i, j - 1)) / (2 * CY), l = Math.hypot(gx, gy, 1); pos.set([i * CX, j * CY, d], k * 3); nor.set([-gx / l, -gy / l, 1 / l], k * 3);
    let over = 0; for (let q = 1; q <= 16; q++) over = Math.max(over, (at(i, j + q) - d) * (1 - q / 18)); ao[k] = 1 - clamp(over / 5) * .82;
    if (i < NX && j < NY) idx.push(k, k + 1, k + NX + 2, k, k + NX + 2, k + NX + 1);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('aO', new THREE.BufferAttribute(ao, 1)); geo.setIndex(idx);
  // 岩架上長東西：大的一兩個，旁邊圍小的
  const A = ACTS[act], spots = []; for (const q of ledges) for (let i = 0, m = Math.round(q.w / 1.9); i < m; i++) { const x = wrap(q.x + ((i + rng()) / m - .5) * q.w * .86, W), edge = out(x, q.y - .3); if (edge < 1.6) continue; const large = rng() < .42, K = large ? A.props : A.small, p = K[rng() * K.length | 0]; spots.push({ m: p.m, x, y: q.y - .25, z: edge * (large ? .45 : .35 + rng() * .5), s: lerp(p.s[0], p.s[1], rng()) * (large ? .92 : 1.15), h: rng() }); }
  return { geo, spots };
}
export class Descent {
  constructor(root, models, tex, cam) {
    this.cam = cam; this.models = models; this.tex = tex; this.g = new THREE.Group(); root.add(this.g); this.act = -1; this.made = []; this.u = { uAt: { value: new THREE.Vector3() }, uFlow: { value: 0 }, uGlow: { value: new THREE.Color() }, uRush: { value: 0 }, uSat: { value: 1 }, tC: { value: null }, tT: { value: null }, uTop: { value: new THREE.Color() }, uRock: { value: new THREE.Color() } };
    const wall = litMaterial({ uniforms: this.u, vertex: `${BEND} in float aO; out vec3 vP,vN,vL; out float vA; void main(){ vec3 p=(modelMatrix*vec4(position,1.)).xyz; vL=vec3(p.x,position.y,position.z); p.z+=bend(p.xy); vP=p; vN=normal; vA=aO; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragment: `${BEND}${SINK} uniform sampler2D tC,tT; uniform vec3 uTop,uRock; uniform float uRush,uSat; in vec3 vP,vN,vL; in float vA; void main(){ vec3 N=nz(vN); float up=smoothstep(.45,.80,N.y+(vnoise(vL.xy*1.3)-.5)*.22); vec2 q=(vL.xy+vec2(vnoise(vL.xy*.10)-.5,vnoise(vL.xy*.10+9.)-.5)*3.)*.0416667; float st=uRush*.035;
        vec3 r=texture(tC,q).rgb; if(st>.0005) r=(r+texture(tC,q+vec2(.0,st)).rgb+texture(tC,q-vec2(.0,st)).rgb)/3.; vec3 r2=texture(tC,q*.31+.2).rgb, raw=r; r=r*(.55+1.1*dot(r2,vec3(.5)))*uRock; float lum=dot(r,vec3(.33)); r=mix(vec3(lum),r,uSat); vec3 t=texture(tT,vec2(vL.x,vL.z*1.3+vL.y)*.07).rgb*uTop*(.35+1.5*dot(texture(tC,vec2(vL.x,vL.z*1.7+3.)*.055).rgb,vec3(.4))); vec3 a=mix(r,t,up);
        float nl=clamp(dot(N,normalize(vec3(-.25,.80,.52))),0.,1.), lip=smoothstep(2.,7.,vL.z); vec3 c=a*(uShade*1.5+uSun*(.10+1.05*nl)*(.50+.50*lip))*mix(.22,1.,vA); c+=a*uRim*up*lip*.55; float hotK=smoothstep(.22,.55,raw.r-raw.g)*step(raw.b,raw.r*.5); c+=raw*vec3(1.7,.55,.25)*hotK*uGlow*7.; outC=vec4(deepen(c,vP),0.); }` });
    this.tiles = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(new THREE.BufferGeometry(), wall); m.frustumCulled = false; m.renderOrder = -12; this.g.add(m); return m; });
    this.props = {}; for (const n of new Set(ACTS.flatMap(a => [...a.props, ...a.small].map(p => p.m)))) if (models[n]) this.props[n] = this.kind(models[n]);
  }
  kind(m) {
    const I = instanced(m.geo, MAXP, { iA: 4, iB: 2 }), mat = litMaterial({ uniforms: { ...this.u, tM: { value: m.tex } }, side: THREE.DoubleSide, vertex: `${BEND} in vec4 iA; in vec2 iB; out vec2 vUv; out vec3 vN,vP; out float vS; void main(){ float c=cos(iB.x),s=sin(iB.x); vec3 p=position; p.x*=iB.y; p.y+=${(m.h / 2 - .04).toFixed(3)}; p.x+=sin(uTime*1.1+iA.x+p.y*3.)*.03*p.y; p*=iA.w; p=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c);
      vec3 o=vec3(mod(iA.x-uAt.x+${W / 2}.,${W}.)-${W / 2}.+uAt.x, mod(iA.y+uFlow-(${LOW}.),${P}.)+(${LOW}.)+uAt.y, uAt.z+iA.z); p+=o; p.z+=bend(o.xy); vec3 n=normal; n.x*=iB.y; vN=vec3(n.x*c+n.z*s,n.y,-n.x*s+n.z*c); vUv=uv; vP=p; vS=position.y; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragment: `${BEND}${SINK} uniform sampler2D tM; in vec2 vUv; in vec3 vN,vP; in float vS; void main(){ vec3 t=texture(tM,vUv).rgb, a=mix(vec3(dot(t,vec3(.3,.5,.2))),t,mix(uMute.x,1.,.45))*uMute.y; vec3 N=nz(vN); float nl=clamp(dot(N,normalize(vec3(-.25,.80,.52)))*.6+.4,0.,1.); vec3 c=a*(uShade*1.4+uSun*nl*1.15)*mix(.45,1.,smoothstep(-.5,.1,vS)); c+=a*uInk*(smoothstep(.45,.85,t.b)*smoothstep(.1,.35,t.b-t.r)+smoothstep(.5,.9,t.r)*smoothstep(.25,.6,t.r-t.b)*uGlow.r*3.); outC=vec4(deepen(c,vP),0.); }` });
    const mesh = new THREE.Mesh(I.g, mat); mesh.frustumCulled = false; mesh.renderOrder = -11; this.g.add(mesh); return { I, mesh, all: [] };
  }
  mood(act) {
    const A = ACTS[act], M = this.made[act] ||= carve(act), u = this.u; if (this.act === act) return; this.act = act; u.tC.value = this.tex[A.cliff]; u.tT.value = this.tex[A.ground]; u.uRock.value.setRGB(...A.stone).multiplyScalar([1.45, 1.7, 4.2][act]); u.uSat.value = [1.25, 1.2, .62][act]; u.uTop.value.setRGB(...[[.34, .62, .62], [.92, 1.0, 1.2], [1.25, .92, 1.35]][act]); u.uGlow.value.setRGB(...[[0, .010, .016], [.004, .008, .030], [.16, .030, .006]][act]);
    for (const t of this.tiles) { t.geometry.dispose(); const g = t.geometry = new THREE.BufferGeometry(); for (const k in M.geo.attributes) g.setAttribute(k, M.geo.attributes[k]); g.setIndex(M.geo.index); } for (const k in this.props) this.props[k].all = []; for (const s of M.spots) { const p = this.props[s.m]; if (p && p.all.length < MAXP) p.all.push([s.x, s.y, s.z, s.s, (s.h - .5) * .9, s.h * 7 % 1 > .5 ? 1 : -1]); }
  }
  update(x, y, z, flow, speed, on) {
    this.g.visible = on; if (!on) return; const u = this.u, zz = z - BACK; u.uAt.value.set(x, y, zz); u.uFlow.value = flow; u.uRush.value = clamp((speed - 5) / 14);
    const x0 = Math.floor((x - W / 2) / W) * W, y0 = wrap(flow - LOW, P) + LOW; this.tiles.forEach((t, i) => t.position.set(x0 + (i & 1) * W, y + y0 - (i >> 1) * P, zz)); this.cull(x, y, zz, flow);
  }
  /** 只畫鏡頭看得到的：岩壁一條一條檢查，岩架上的東西一個一個檢查 */
  cull(x, y, z, flow) {
    const c = this.cam, tan = Math.tan(c.fov * Math.PI / 360), half = Math.min(W / 2, 78 * tan * c.aspect + 8), ny = (X, Y, Z) => V.set(X, Y, Z + curve(X - x, Y - y)).project(c).y;
    for (const t of this.tiles) {
      let a = BAND, b = -1; if (t.position.x < x + half && t.position.x + W > x - half) for (let k = 0; k < BAND; k++) { const lo = t.position.y + k * ROWS * CY, hi = lo + ROWS * CY; let min = 9, max = -9; for (const X of [x - half, x, x + half]) for (const Z of [z - 3, z + 11]) for (const Y of [lo, hi]) { const v = ny(X, Y, Z); min = Math.min(min, v); max = Math.max(max, v); } if (min < 1.1 && max > -1.1) { a = Math.min(a, k); b = k; } }
      t.visible = b >= 0; t.geometry.setDrawRange(a * ROWS * NX * 6, Math.max(0, b - a + 1) * ROWS * NX * 6);
    }
    for (const k in this.props) {
      const p = this.props[k], A = p.I.arr.iA.array, B = p.I.arr.iB.array; let n = 0;
      for (const s of p.all) { const X = wrap(s[0] - x + W / 2, W) - W / 2 + x, Y = wrap(s[1] + flow - LOW, P) + LOW + y; V.set(X, Y, z + s[2] + curve(X - x, Y - y)).applyMatrix4(c.matrixWorldInverse); const h = -V.z * tan, r = s[3] * 1.8; if (Math.abs(V.y) > h + r || Math.abs(V.x) > h * c.aspect + r) continue; A.set(s.slice(0, 4), n * 4); B[n * 2] = s[4]; B[n * 2 + 1] = s[5]; n++; }
      p.I.flush(n); p.mesh.visible = n > 0;
    }
  }
}

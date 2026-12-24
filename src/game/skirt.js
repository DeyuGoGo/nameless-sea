// 大招的裙襬：以主角為中心往四周轉開的一整片薄膜，十二片圓瓣，蓋住整個戰場
import * as THREE from '../../vendor/three.module.min.js';
import { KEEP, litMaterial, depthMaterial } from '../engine/glsl.js';
import { HEM, SILK } from './silk.js';
import { TAU } from '../util.js';
const NR = 44, NT = 336;
const SHAPE = /* glsl */`uniform float uR,uSpin,uTwist,uY,uRuf;
vec3 cloth(float a, float r){ float th=a+uSpin-uTwist*(1.-(1.-r)*(1.-r)), f=a*12., R=uR*r; float w=smoothstep(.12,1.,r);
  float y=uY+.35*r-1.05*r*r+uRuf*w*(.55*sin(f+.6*sin(r*7.-uTime*9.))+.22*sin(f*2.+r*9.-uTime*13.)+.30*sin(a*3.-uTime*6.+r*4.));
  R*=1.+.05*w*sin(f*.5+uTime*5.); vec3 p=vec3(uHero.x+cos(th)*R,y,uHero.z+sin(th)*R); p.y+=mix(lift(uHero.xz),lift(p.xz),smoothstep(2.,8.,R)); return p; }`;
const VERT = SHAPE + ' out vec2 vUv; out vec3 vN,vP; void main(){ float a=position.x,r=position.y,e=.012; vec3 p=cloth(a,r); vN=normalize(cross(cloth(a,r+e)-cloth(a,max(0.,r-e)),cloth(a+e,r)-cloth(a-e,r)))*-1.; vP=p; vUv=vec2(fract(a/6.28318*2.),r); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }';
export class Skirt {
  constructor(gfx, tex) {
    const p = [], ix = []; for (let j = 0; j <= NR; j++) for (let i = 0; i < NT; i++) for (const k of [i, i + 1]) p.push(k / NT * TAU + (k === i ? 1e-5 : -1e-5), .015 + j / NR * .985, 0); // 每格自己的左右邊，貼圖重複處才不會糊
    const W = NT * 2; for (let j = 0; j < NR; j++) for (let i = 0; i < NT; i++) { const a = j * W + i * 2; ix.push(a, a + W, a + 1, a + 1, a + W, a + W + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
    const u = this.u = { tC: { value: tex }, uXp: { value: 0 }, uBurst: { value: .3 }, uWake: { value: 0 }, uAlpha: { value: 1 }, uR: { value: 0 }, uSpin: { value: 0 }, uTwist: { value: 1 }, uY: { value: 1.6 }, uRuf: { value: 1 } };
    const mk = (order, fragment, o) => { const m = new THREE.Mesh(g, litMaterial({ uniforms: u, vertex: VERT, fragment, side: THREE.DoubleSide, transparent: true, blending: THREE.CustomBlending, ...o })); m.frustumCulled = false; m.renderOrder = order; m.visible = false; gfx.scene.add(m); return m; };
    this.m = [mk(22, HEM + 'in vec2 vUv; void main(){ if(vUv.y>hemAt(vUv.x)) discard; outC=vec4(0.,0.,0.,1.); }', { blendSrc: THREE.ZeroFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.ZeroFactor }),
      mk(23, HEM + SILK + 'in vec2 vUv; in vec3 vN,vP; void main(){ float hem=hemAt(vUv.x),v=vUv.y/hem; if(v>1.) discard; vec4 c=silk(vec2(vUv.x,v),vN,vP); outC=vec4(c.rgb,c.a*smoothstep(1.,1.-fwidth(v)*1.6,v)); }', { ...KEEP, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor })];
    gfx.cast(this.m[0], depthMaterial(VERT, u, { side: THREE.DoubleSide }, 'in vec2 vUv; ' + HEM + ' void main(){ if(vUv.y>hemAt(vUv.x)) discard; o=vec4(1.); }'));
  }
  set(R, o = {}) { const on = R > .2; for (const m of this.m) m.visible = on; this.u.uR.value = R; for (const k in o) this.u[k].value = o[k]; }
}

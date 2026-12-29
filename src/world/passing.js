// 貼近鏡頭、從兩側往上掠過的石頭與珊瑚：海床一直在往下沉，近的東西退得最快
import * as THREE from '../../vendor/three.module.min.js';
import { G, KEEP } from '../engine/glsl.js';
import { clamp, hash2 } from '../util.js';
const KINDS = [['boulder', 'staghorn', 'table', 'fan'], ['column', 'head', 'gate', 'lily'], ['smoker', 'basalt', 'ribs', 'worms']], N = 6, NEAR = 12, GAP = 3.1; // 同時幾個、離鏡頭多遠、上下間隔
export class Passing {
  constructor(root, models, cam) {
    this.models = models; this.cam = cam; this.amt = 0; this.act = -1; this.v = new THREE.Vector3();
    this.list = Array.from({ length: N }, () => {
      const u = { ...G, tM: { value: null }, uA: { value: 0 } }, m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, ...KEEP, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: u,
        vertexShader: 'out vec2 vU; out vec3 vN; void main(){ vU=uv; vN=normalize((modelMatrix*vec4(normal,0.)).xyz); vec4 p=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); p.z=-p.w*.98+p.z*.001; gl_Position=p; }',
        fragmentShader: 'precision highp float; uniform sampler2D tM; uniform vec3 uFog,uFogDeep,uRim,uSun; uniform float uA; in vec2 vU; in vec3 vN; out vec4 o; void main(){ vec3 t=texture(tM,vU,2.5).rgb, n=normalize(vN); float up=clamp(n.y*.6+.4,0.,1.); o=vec4(t*(uSun*.36*up+uRim*.22)+mix(uFog,uFogDeep,.6)*.5,uA); }' }));
      m.frustumCulled = false; m.renderOrder = 55; m.visible = false; root.add(m); return { m, u, id: null };
    });
  }
  /** flow：到現在一共沉了多少；speed：現在沉多快 */
  update(act, flow, show, speed, dt) {
    this.amt = clamp(this.amt + (show ? dt : -dt * 2)); const c = this.cam, hh = NEAR * Math.tan(c.fov * Math.PI / 360), hw = hh * c.aspect, span = N * GAP, wide = c.aspect > 1 ? 1 : .36, solid = .72 + .28 * clamp(speed / 14);
    this.list.forEach((q, i) => {
      const y = flow * .9 + i * GAP, turn = Math.floor(y / span), id = act * 1e4 + turn * N + i; q.m.visible = this.amt > .01; if (!q.m.visible) return;
      if (q.id !== id) { const h = hash2(turn * 7 + i, act, 5), k = KINDS[act].filter(n => this.models[n]), M = this.models[k[h * k.length | 0]]; q.id = id; q.m.geometry = M.geo; q.u.tM.value = M.tex; q.side = i % 2 ? 1 : -1; q.s = (4 + 2.4 * hash2(turn, i, 9)) * wide; q.w = M.w || 1; q.roll = -q.side * (.5 + .5 * hash2(i, turn, 3)); q.yaw = (hash2(turn, i, 4) - .5) * 1.4; }
      this.v.set(q.side * (hw + q.s * .16), (y - turn * span) - span / 2, -NEAR).applyMatrix4(c.matrixWorld); q.m.position.copy(this.v); q.m.quaternion.copy(c.quaternion); q.m.rotateZ(q.roll); q.m.rotateY(q.yaw); q.m.scale.setScalar(q.s); q.u.uA.value = this.amt * solid;
    });
  }
}

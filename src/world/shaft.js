// 遠處的岩壁：整片海床一直往下沉，所以岩壁一直往上退。只畫後半圈，跟著鏡頭走
import * as THREE from '../../vendor/three.module.min.js';
import { G, KEEP } from '../engine/glsl.js';
const R = 21, TOP = 20, FOOT = -1, TILE = 8;
export class Shaft {
  constructor(root, cliffs) {
    this.cliffs = cliffs; this.u = { ...G, tC: { value: cliffs[0] }, uFlow: { value: 0 }, uSide: { value: 0 }, uLamp: { value: new THREE.Color() }, uRush: { value: 0 }, uGain: { value: 1 } };
    const g = new THREE.CylinderGeometry(R, R, TOP - FOOT, 72, 1, true, Math.PI * .5, Math.PI); g.translate(0, (TOP + FOOT) / 2, 0);
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...KEEP, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: this.u,
      vertexShader: 'out vec3 vL; void main(){ vL=position; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }',
      fragmentShader: `precision highp float; uniform sampler2D tC; uniform float uFlow,uSide,uTime,uRush,uGain; uniform vec3 uFog,uFogDeep,uRim,uLamp; in vec3 vL; out vec4 o;
      float h1(vec2 p){ return fract(sin(dot(p,vec2(41.7,289.3)))*43758.5453); }
      void main(){ float a=atan(vL.x,-vL.z)*${R}.+uSide, y=vL.y-uFlow; vec2 q=vec2(a,y)/${TILE}.;
        float st=uRush*.05; vec3 t=(texture(tC,q).rgb+texture(tC,q+vec2(0.,st)).rgb+texture(tC,q-vec2(0.,st)).rgb)/3.; float l=dot(t,vec3(.3,.55,.15)); /* 掉得快的時候上下糊開 */
        float big=texture(tC,q*vec2(.21,.13)+.37).g; vec3 rock=(uFogDeep*3.6+uRim*.30)*(.06+5.*l*l+1.1*l)*(.25+1.9*big);
        float s=y/5.2+(big-.5)*1.5+sin(a*.31)*.22, k=floor(s), n=fract(s); /* 一層層岩架：上緣受光，底下是陰影，往上退的時候最看得出來 */
        float cut=step(.28,h1(vec2(floor(a*.13+k*2.7),k))); rock*=mix(1.,.45+.9*smoothstep(.0,.8,n),cut); rock+=(uRim*.42+uFogDeep*2.2)*cut*smoothstep(.80,.97,n)*(.35+2.2*l);
        vec2 c=floor(vec2(a*.42,y*.36)), f=fract(vec2(a*.42,y*.36))-.5; float r=h1(c); vec2 e=(f-vec2(h1(c+3.)-.5,h1(c+7.)-.5)*.6)*vec2(1.,1./(1.+uRush*5.)); float lamp=step(.80,r)*smoothstep(.16,.0,length(e))*(.6+.4*sin(uTime*2.+r*60.));
        rock*=uGain; float al=smoothstep(.0,2.6,vL.y+big*.8)*smoothstep(1.,.55,abs(atan(vL.x,-vL.z))/1.5708); o=vec4(mix(uFog,rock,.86)+uLamp*lamp,al); }` }));
    this.m.frustumCulled = false; this.m.renderOrder = -6; root.add(this.m);
  }
  mood(act, A) { this.u.tC.value = this.cliffs[act]; this.u.uLamp.value.setRGB(...A.crack).multiplyScalar([.75, .85, 1.25][act]); this.u.uGain.value = [1.2, 1.25, 2.4][act]; }
  update(x, z, base, flow, speed) { this.m.position.set(x, base, z); this.u.uFlow.value = flow; this.u.uSide.value = x * .55; this.u.uRush.value = Math.min(1, speed / 24); }
}

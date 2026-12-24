// 渲染器、鏡頭、影子、兩個場景（主場景與投影場景）
import * as THREE from '../../vendor/three.module.min.js';
import { G } from './glsl.js';
import { clamp, damp } from '../util.js';
import { liftAt } from '../world/terrain.js';
export const PITCH = 40 * Math.PI / 180; // 壓低才看得出高低與遠近
const FOV = 34, DIST = 28;
const RAY = new THREE.Vector3();
export class Gfx {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, premultipliedAlpha: false }); // 清除色的 alpha 是 0，預乘的話會變成黑色
    r.autoClear = false; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.info.autoReset = false;
    this.scene = new THREE.Scene(); this.casters = new THREE.Scene(); this.overlay = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(FOV, 1, 4, 120);
    this.sun = new THREE.OrthographicCamera(-22, 22, 20, -20, 1, 80);
    const d = new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter;
    this.shadow = new THREE.WebGLRenderTarget(2048, 2048, { depthTexture: d, depthBuffer: true }); G.uShadow.value = d;
    this.focus = new THREE.Vector3(); this.look = new THREE.Vector3(); this.dist = DIST; this.base = 0; this.zoom = 1; this.zoomGoal = 1; this.zoomV = 3.5; this.bx = this.bz = 0; this.reach = {};
    this.trauma = 0; this.kick = new THREE.Vector2(); this.pr = 1; this.maxPr = 2; this.w = this.h = 0; this.shakeOn = 1; this.roll = 0;
  }
  size(w, h, pr) {
    if (w === this.w && h === this.h && pr === this.pr) return false;
    this.w = w; this.h = h; this.pr = pr; this.r.setPixelRatio(pr); this.r.setSize(w, h, false);
    const a = w / h; this.cam.aspect = a;
    // 直拿時拉遠鏡頭，左右至少看得到 14 單位；頭目戰再拉遠一點
    this.dist = a > 1.25 ? DIST : clamp(DIST * Math.pow(1.25 / a, .62), DIST, DIST * 1.74); this.bossZoom = a > .8 ? 1.22 : 1.32;
    return true;
  }
  shake(v) { this.trauma = Math.min(1, this.trauma + v * this.shakeOn); }
  punch(x, z, v) { this.kick.x += x * v * this.shakeOn; this.kick.y += z * v * this.shakeOn; }
  /** 看得到的地面：往遠、往近、遠端與近端的半寬。佈景照這塊鋪，邊緣才不會憑空冒出東西 */
  span(dt) {
    const d = this.dist * Math.ceil(Math.max(this.zoom, this.zoomGoal) * 5 - .05) / 5, a = this.cam.aspect; this.far = damp(this.far || d, d, 2.4, dt); G.uFar.value.set(this.focus.z, this.far * .75 + 3.2, this.far * .75 + 6);
    if (this.reach.a === a && (this.reach.d === d || d < this.far - .3)) return; // 鏡頭拉近時，等最遠的淡掉才收
    this.reach = { d, a, up: d * .75 + 4, down: d * .35 + 1, far: d * .5 * a + 2.5, near: d * .25 * a + 1 }; // 係數由 PITCH、FOV 算出來，改鏡頭角度要重算
  }
  follow(x, z, vx, vz, dt, t) {
    const k = dt ? 1 : 0;
    this.focus.x = damp(this.focus.x, x + vx * .22 + this.bx, 7, dt); this.focus.z = damp(this.focus.z, z + vz * .22 - 1.2 + this.bz, 7, dt); this.base = damp(this.base, liftAt(this.focus.x, this.focus.z), 3.2, dt);
    this.zoom = damp(this.zoom, this.zoomGoal, this.zoomV, dt); this.trauma = Math.max(0, this.trauma - dt * 1.9);
    this.kick.multiplyScalar(Math.exp(-dt * 11) || k);
    const s = this.trauma * this.trauma, d = this.dist * this.zoom, p = PITCH; this.span(dt);
    const ox = (Math.sin(t * 61) + Math.sin(t * 37 + 2)) * .34 * s + this.kick.x, oy = (Math.sin(t * 53 + 1) + Math.sin(t * 43)) * .34 * s + this.kick.y;
    const y = this.base + .6; this.look.set(this.focus.x + ox, y, this.focus.z + oy);
    this.cam.position.set(this.look.x, y + Math.sin(p) * d, this.look.z + Math.cos(p) * d);
    this.cam.up.set(Math.sin(this.roll + Math.sin(t * 47) * .012 * s), 1, 0); this.cam.lookAt(this.look); this.cam.near = Math.max(1, d - 26); this.cam.far = d + 60; this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
  }
  snap(x, z) { this.focus.set(x, 0, z); this.base = liftAt(x, z); }
  /** 頭目戰：畫面往頭目那邊偏一點，兩個都看得到 */
  bias(dx, dz, dt) { this.bx = damp(this.bx, clamp(dx * .32, -5, 5), 2.4, dt); this.bz = damp(this.bz, clamp(dz * (dz > 0 ? .5 : .34), -4, 6), 2.4, dt); }
  /** 倒下時：主角讓到畫面右邊（直拿時讓到上面），另一邊放結算 */
  aside(dt) { const h = this.dist * this.zoom * Math.tan(this.cam.fov * Math.PI / 360), tall = this.w < this.h; this.bx = damp(this.bx, tall ? 0 : -h * this.cam.aspect * .46, 3, dt); this.bz = damp(this.bz, tall ? h * .62 / Math.sin(PITCH) : 0, 3, dt); }
  /** 畫面座標 -1～1 對到游動面上的哪一點 */
  ground(nx, ny) { const c = this.cam.position, v = RAY.set(nx, ny, .5).unproject(this.cam).sub(c), k = (this.base + .6 - c.y) / Math.min(-.05, v.y); return [c.x + v.x * k, c.z + v.z * k]; }
  /** 遊戲座標（高度從游動面算起）換成畫面座標 -1～1 */
  screen(v, x, y, z) { return v.set(x, y + liftAt(x, z), z).project(this.cam); }
  /** 投影場景：和主場景共用幾何與實例資料，只換成寫深度的材質 */
  cast(src, mat) { const m = new THREE.Mesh(src.geometry, mat); m.frustumCulled = false; m.matrixAutoUpdate = false; m.userData.src = src; this.casters.add(m); return m; }
  uncast(m) { this.casters.remove(m); }
  renderShadow() {
    const s = this.sun, d = G.uSunDir.value, half = 23 * Math.max(1, this.dist * this.zoom / 31), tx = half * 2 / 2048;
    s.left = -half; s.right = half; s.top = half; s.bottom = -half;
    s.position.set(0, 0, 0).addScaledVector(d, 40); s.up.set(0, 0, -1); s.lookAt(0, 0, 0); s.updateMatrixWorld();
    // 對齊影子貼圖的格子，鏡頭移動時影子邊緣才不會閃
    const c = new THREE.Vector3(this.focus.x, this.base, this.focus.z - 4).applyMatrix4(s.matrixWorldInverse);
    c.x = Math.round(c.x / tx) * tx; c.y = Math.round(c.y / tx) * tx; c.applyMatrix4(s.matrixWorld);
    s.position.copy(c).addScaledVector(d, 0); s.updateMatrixWorld(); s.position.addScaledVector(d, 0); s.near = -60; s.far = 60; s.updateProjectionMatrix();
    G.uShadowM.value.multiplyMatrices(s.projectionMatrix, s.matrixWorldInverse);
    for (const m of this.casters.children) { const o = m.userData.src; if (!o) continue; m.visible = o.visible && (!o.parent || o.parent.visible) && !(this.lite && o.geometry.isInstancedBufferGeometry); m.matrixWorld.copy(o.matrixWorld); m.matrix.copy(o.matrixWorld); if (o.count !== undefined) m.count = o.count; }
    const r = this.r; G.uShadow.value = null; r.setRenderTarget(this.shadow); r.clear(true, true, false); this.casters.matrixWorldAutoUpdate = false; r.render(this.casters, s); G.uShadow.value = this.shadow.depthTexture;
  }
}

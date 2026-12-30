// 讀取烘焙好的立體模型；俯視圖（top）的模型在這裡轉成「背朝上、頭朝 +x」
import * as THREE from '../../vendor/three.module.min.js';
import { again, fresh, take } from './files.js';
const base = new URL('../../assets/models/', import.meta.url).href;
const tl = new THREE.TextureLoader();
const grab = url => again(n => new Promise((ok, no) => tl.load(fresh(url, n), ok, undefined, () => no(new Error('圖片載入失敗：' + url)))));
export const loadTex = async (url, o = {}) => { const t = await grab(url); t.colorSpace = o.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = 8; if (o.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; if (o.flipY === false) t.flipY = false; return t; };
export async function loadModels(names, onStep = () => {}) {
  const idx = await take(base + 'index.json', 'json'), out = {};
  await Promise.all(names.map(async n => {
    const m = idx[n]; if (!m) throw new Error('沒有這個模型：' + n);
    const [buf, tex] = await Promise.all([take(`${base}${n}.bin`, 'arrayBuffer'), loadTex(`${base}${n}.webp`, { flipY: false })]);
    const g = new THREE.BufferGeometry(), nv = m.nv, raw = new Int16Array(buf, 0, nv * 3), p = new Float32Array(nv * 3), nr = new Int8Array(buf, nv * 6, nv * 4), q = new Float32Array(nv * 3);
    for (let i = 0; i < nv; i++) { let [x, y, z] = [raw[i * 3], raw[i * 3 + 1], raw[i * 3 + 2]].map(v => v / 32767), [a, b, c] = [nr[i * 4], nr[i * 4 + 1], nr[i * 4 + 2]].map(v => v / 127); if (m.kind === 'top') { [y, z] = [z, -y]; [b, c] = [c, -b]; } p.set([x, y, z], i * 3); q.set([a, b, c], i * 3); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(buf, nv * 10, nv * 2), 2, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, nv * 14, m.ni), 1));
    out[n] = { geo: g, tex, ...m }; onStep();
  }));
  return out;
}
/** 共用同一份幾何，另開一組實例資料 */
export function instanced(geo, max, attrs) {
  const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k of ['position', 'normal', 'uv']) if (geo.attributes[k]) g.setAttribute(k, geo.attributes[k]);
  const arr = {}; for (const [n, s] of Object.entries(attrs)) { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); arr[n] = a; }
  g.instanceCount = 0; return { g, arr, flush(n) { g.instanceCount = n; for (const a of Object.values(arr)) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } } };
}

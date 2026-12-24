// 鍵盤、滑鼠按住、觸控搖桿、手把，統一成一個方向向量
import { clamp } from '../util.js';
const KEYS = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
export class Input {
  constructor(canvas, act) {
    this.x = this.z = 0; this.down = new Set(); this.ptr = null; this.act = act; this.stick = document.querySelector('#stick'); this.pads = {};
    addEventListener('keydown', e => { if (KEYS[e.code]) { this.down.add(e.code); if (act.playing()) e.preventDefault(); } if (e.repeat) return; if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') act.dash(); if (e.code === 'Space' && act.playing()) { e.preventDefault(); act.ult(); } if (e.code === 'Escape' || e.code === 'KeyP') act.pause(); });
    addEventListener('keyup', e => this.down.delete(e.code)); addEventListener('blur', () => { this.down.clear(); this.ptr = null; act.blur(); });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    canvas.addEventListener('pointerdown', e => { if (e.button === 2) { act.dash(); return; } if (this.ptr) return; this.ptr = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, touch: e.pointerType !== 'mouse' }; try { canvas.setPointerCapture(e.pointerId); } catch { /* 合成事件沒有可捕捉的指標 */ } this.draw(); });
    canvas.addEventListener('pointermove', e => { if (this.ptr?.id === e.pointerId) { this.ptr.x = e.clientX; this.ptr.y = e.clientY; } });
    const up = e => { if (this.ptr?.id === e.pointerId) { this.ptr = null; this.draw(); } }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  }
  /** 方向：觸控看拖曳量；滑鼠看游標相對主角的位置 */
  read(hx, hy) {
    let x = 0, z = 0; for (const k of this.down) { x += KEYS[k][0]; z += KEYS[k][1]; } const p = this.ptr;
    if (p?.touch) { const dx = p.x - p.x0, dy = p.y - p.y0, l = Math.hypot(dx, dy); if (l > 6) { const k = clamp(l / 46) / l; x += dx * k; z += dy * k; } if (l > 62) { p.x0 = p.x - dx / l * 62; p.y0 = p.y - dy / l * 62; } }
    else if (p) { const dx = p.x - hx, dy = (p.y - hy) * 1.25, l = Math.hypot(dx, dy); if (l > 16) { const k = clamp(l / 70) / l; x += dx * k; z += dy * k; } }
    for (const g of navigator.getGamepads?.() || []) { if (!g) continue; const [a, b] = g.axes; if (Math.hypot(a, b) > .22) { x += a; z += b; } const was = this.pads[g.index] || [], now = g.buttons.map(v => v.pressed); if (now[0] && !was[0]) this.act.dash(); if ((now[2] || now[3]) && !(was[2] || was[3])) this.act.ult(); if (now[9] && !was[9]) this.act.pause(); this.pads[g.index] = now; }
    const l = Math.max(1, Math.hypot(x, z)); this.x = x / l; this.z = z / l; this.draw(); return this;
  }
  draw() { const p = this.ptr, on = !!p?.touch; this.stick.hidden = !on; if (!on) return; this.stick.style.left = p.x0 + 'px'; this.stick.style.top = p.y0 + 'px'; const dx = p.x - p.x0, dy = p.y - p.y0, l = Math.hypot(dx, dy) || 1, k = Math.min(1, 42 / l); this.stick.firstElementChild.style.transform = `translate(${dx * k}px,${dy * k}px)`; }
}

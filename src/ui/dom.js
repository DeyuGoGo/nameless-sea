// 介面共用的小工具
/** 手機平板：不提鍵盤 */
export const TOUCH = matchMedia('(pointer:coarse)').matches;
export const $ = s => document.querySelector(s);
export const art = n => `url(assets/ui/${n}.webp)`;
export const show = (el, on = true) => { el.hidden = !on; };
export const replay = el => { el.hidden = true; void el.offsetWidth; el.hidden = false; };
/** 圖示都排成 4x2 一張：第幾欄、第幾列，位置由 CSS 算，不是正方形的框也不會壓扁 */
export const icon = (sheet, i) => `background-image:${art(sheet)};--x:${i % 4 / 3 * 100}%;--r:${i / 4 | 0}`;
const SHEET = { evo: 'icons-evo', p: 'icons-passive' };
export const pic = o => o.def?.icon > 7 ? `background:url(assets/card/${o.kind === 'evo' ? 'e' : 'w'}${o.def.icon}.webp) center 22%/125%;` : o.def ? icon(SHEET[o.kind] || 'icons-weapon', o.def.icon) : icon('icons-passive', 7);
/** 大數字用萬、億 */
export const num = v => v >= 1e8 ? `${+(v / 1e8).toFixed(1)} 億` : v >= 1e4 ? `${+(v / 1e4).toFixed(v >= 1e6 ? 0 : 1)} 萬` : String(Math.round(v));
export const clock = s => `${s / 60 | 0}:${String((s | 0) % 60).padStart(2, '0')}`;
/** 只在標點後面換行，詞才不會被切成兩半 */
export const seg = t => t.split(/(?<=[，；。、])/).map(v => `<span class="nb">${v}</span>`).join('');
export const beads = (n, max) => `<span class="beads">${Array.from({ length: max }, (_, k) => `<i class="bead${k < n ? '' : ' off'}"></i>`).join('')}</span>`;

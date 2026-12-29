// 選角畫面，與遊戲中右邊的深度尺
import { $, art, seg } from './dom.js';
import { progress } from '../game/skills.js';
import { HEROES } from '../game/heroes.js';
import { FLOOR, LAIR } from '../game/depth.js';
/** 兩張大立繪並排，點誰就用誰出發 */
export function pick(ui, last, go, back) {
  const e = $('#title'), o = document.createElement('section'); o.className = 'veil picks';
  o.innerHTML = `<h2>誰要下去？</h2><div class="pair">${Object.values(HEROES).map(k => `<button class="pal ${k.id}" type="button" data-id="${k.id}"><i style="--a:${art(k.pick)};--b:${art(k.tall)}"></i><span class="who"><small>${k.kind}</small><b>${k.name}</b><span class="s-rank">${progress(ui.save, k.id).level} 級</span></span><span class="bio">${k.bio.map(t => `<span>${seg(t)}</span>`).join('')}</span></button>`).join('')}</div><button class="btn ghost" id="undo" type="button">返回</button>`;
  e.append(o); const B = [...o.querySelectorAll('.pal')]; for (const b of B) b.onclick = () => { if (o.classList.contains('gone')) return; o.classList.add('gone'); b.classList.add('on'); ui.sfx.play('prize'); setTimeout(() => { o.remove(); go(b.dataset.id); }, ui.fast ? 0 : 420); };
  o.querySelector('#undo').onclick = () => { o.remove(); back(); }; o.onkeydown = v => { const k = B.indexOf(document.activeElement); if (/^Arrow(Left|Right)$|^[ad]$/i.test(v.key)) B[k ? 0 : 1].focus(); }; (B.find(b => b.dataset.id === last) || B[0]).focus({ preventScroll: true });
}
/** 深度尺：自己沉到哪、頭目在哪個深度 */
export class Gauge {
  constructor() { const e = this.e = document.createElement('div'); e.id = 'gauge'; e.innerHTML = '<div class="tube"></div><div class="marks"></div><i class="me"></i>'; $('#hud').append(e); this.kv = {}; }
  set(k, v, f) { if (this.kv[k] !== v) { this.kv[k] = v; f(v); } }
  frame(g) {
    const beat = g.act + (g.clearT > 0 || g.win ? 1 : 0); this.set('y', (g.m / FLOOR * 100).toFixed(1), v => this.e.style.setProperty('--y', v + '%')); this.set('kit', g.hero.kit.face, v => { this.e.querySelector('.me').style.backgroundImage = art(v + '0'); });
    this.set('beat', beat, () => { this.e.querySelector('.marks').innerHTML = LAIR.map((m, i) => `<s class="${i < beat ? 'off' : ''}" style="top:${m / FLOOR * 100}%;background-image:${art('boss' + i)}"><u>${m} m</u></s>`).join(''); });
  }
}

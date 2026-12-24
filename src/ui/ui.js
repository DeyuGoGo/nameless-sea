// 遊戲中的介面：抬頭資訊、升級卡、寶箱、頭目登場。遊戲核心只呼叫這裡的方法
import { ACTS } from '../world/acts.js';
import { WEAPONS, WLV, PLV, STAGES } from '../game/data.js';
import { clamp, damp } from '../util.js';
import { Vector3 } from '../../vendor/three.module.min.js';
import { $, art, pic, replay, seg, show } from './dom.js';
import * as menus from './menus.js';
export class UI {
  constructor(sfx) { this.sfx = sfx; this.kv = {}; this.v = new Vector3(); this.hpL = 1; this.bhpL = 1; $('#ultB').style.backgroundImage = art('ult-btn'); $('#dashB').style.backgroundImage = art('dash-btn'); $('#cut .art').style.backgroundImage = art('hero-ult'); this.face(0); addEventListener('keydown', e => this.key(e)); }
  face(i) { if (this.fi === i) return; this.fi = i; $('#face').style.backgroundImage = art('face' + i); }
  set(id, v) { if (this.kv[id] !== v) { this.kv[id] = v; return true; } return false; }
  icons(g) { const k = g.weapons.map(w => w.id + w.lv + w.evo).join() + g.passives.map(p => p.id + p.lv).join(); if (!this.set('icons', k)) return; const mk = (o, s, evo) => `<span class="ic${evo ? ' evo' : ''}" style="${pic(o)}"><s>${s}</s></span>`; $('#wrow').innerHTML = g.weapons.map(w => mk({ kind: w.evo ? 'evo' : 'w', def: w.def }, w.evo ? '' : w.lv, w.evo)).join(''); $('#prow').innerHTML = g.passives.map(p => mk({ kind: 'p', def: p.def }, p.lv)).join(''); }
  frame(g, dt) {
    const xp = g.hero.xp; $('#xp i').style.width = `${clamp(xp) * 100}%`; if (this.set('lv', g.level)) $('#lv').textContent = g.level; const hp = clamp(g.hp / g.mhp); this.hpL = Math.max(hp, damp(this.hpL, hp, 3, dt)); $('#hp i').style.transform = `scaleX(${hp})`; $('#hp u').style.transform = `scaleX(${this.hpL})`; if (this.set('hp', Math.ceil(g.hp) + '/' + g.mhp)) $('#hp span').textContent = `${Math.max(0, Math.ceil(g.hp))} / ${Math.round(g.mhp)}`;
    if (this.set('kills', g.kills)) $('#kills').textContent = g.kills.toLocaleString(); if (this.set('coins', g.coins)) $('#coins').textContent = g.coins; const A = ACTS[g.act].depth, d = Math.round(A[0] + (A[1] - A[0]) * clamp(g.stageT / STAGES[g.act].len)); if (this.set('depth', d)) $('#depth b').textContent = '−' + d; const T = (g.t | 0), s = `${T / 60 | 0}:${String(T % 60).padStart(2, '0')}`; if (this.set('time', s)) $('#depth small').textContent = s;
    const k = Math.round(g.ult); if (this.set('ult', k)) { $('#ultB').style.setProperty('--k', g.ult / 100); $('#ultB').classList.toggle('ready', g.ult >= 100); if (g.ult >= 100) this.sfx.play('ready', .6); } $('#dashB').style.setProperty('--k', clamp(1 - g.dashCd / g.dashFull)); this.icons(g); this.face(g.t - g.lastHurt < .5 || g.hp < g.mhp * .25 ? 2 : g.state === 'level' || g.state === 'chest' ? 3 : g.ulting || g.boss ? 1 : 0);
    if (g.boss) { const b = clamp(g.boss.hp / g.boss.mhp); this.bhpL = Math.max(b, damp(this.bhpL, b, 2, dt)); $('#boss i').style.transform = `scaleX(${b})`; $('#boss u').style.transform = `scaleX(${this.bhpL})`; }
    this.point(g);
  }
  /** 頭目整隻都在畫面外時，邊緣放一個牠的頭像指方向 */
  point(g) {
    const e = $('#foe'), B = g.boss, live = !!B && !(B.rise > 0) && g.state === 'play' && !g.ulting, top = live ? $('#boss').getBoundingClientRect().bottom : 0, at = (x, z) => g.gfx.screen(this.v, x, B.y, z), out = v => Math.abs(v.x) > 1 || v.y < -1 || v.y > 1 - top * 2 / innerHeight; // 躲在血條後面也算看不到
    // 看的是身體靠近她的那一側，不是中心點，不然半隻在畫面裡時會蓋在牠臉上
    const off = live && out(at(B.x + clamp(g.hero.x - B.x, -B.d.size * .42, B.d.size * .42), B.z + clamp(g.hero.z - B.z, -B.d.size * .2, B.d.size * .2))); if (this.set('foe', off)) show(e, off); if (!off) return;
    const v = at(B.x, B.z);
    const w = innerWidth / 2, h = innerHeight / 2, r = h < 260 ? 38 : 60, x = v.x * w, y = -v.y * h, k = 1 / Math.max(Math.abs(x) / (w - r), y < 0 ? -y / (h - top - r) : y / (h - r)), px = x * k, low = h - Math.min(190, h * .8); // 右下角有按鈕，往上讓開
    e.style.transform = `translate(${w + px}px,${h + (px > w - Math.min(300, w * .5) ? Math.min(low, y * k) : y * k)}px)`; e.style.setProperty('--a', Math.atan2(y, x) + 'rad'); if (this.set('foeArt', B.d.art)) { const b = e.querySelector('b').style; b.backgroundImage = art(B.d.art); b.backgroundPosition = B.d.bust; }
  }
  hud(on) { show($('#hud'), on); } warn(t) { const e = $('#warn'); e.textContent = t; replay(e); clearTimeout(this.wt); this.wt = setTimeout(() => show(e, false), 1750); }
  combo(n) { const e = $('#combo'); e.querySelector('b').textContent = n; replay(e); clearTimeout(this.ct); this.ct = setTimeout(() => show(e, false), 1500); }
  banner(a, b) { const e = $('#banner'); e.innerHTML = `<b>${a}</b><span>${b}</span>`; replay(e); clearTimeout(this.bt); this.bt = setTimeout(() => show(e, false), 2850); }
  act(i) { const A = ACTS[i], e = $('#actcard'); e.innerHTML = `<em>−${A.depth[0]} m</em><b>${A.name}</b><span>${['第一關', '第二關', '第三關'][i]}</span>`; replay(e); clearTimeout(this.at); this.at = setTimeout(() => show(e, false), 4300); }
  descend() { show($('#warn'), false); show($('#actcard'), false); this.banner('地板塌了', '掉到下一關'); }
  bossIn(d) { show($('#actcard'), false); show($('#banner'), false); const e = $('#bossin'); e.innerHTML = `<div class="shot"></div><div class="shot" style="animation-delay:.24s"></div><div class="shot" style="animation-delay:.62s"></div><div class="who" style="background-image:${art(d.art)}"></div><div class="bar"><em>${d.fame}</em><b>${d.title}</b><span>${d.sub}</span></div>`; replay(e); clearTimeout(this.bi); this.bi = setTimeout(() => show(e, false), 2950); const b = $('#boss'), m = b.querySelector('s').style; b.querySelector('b').textContent = d.title; b.querySelector('em').textContent = d.fame; m.backgroundImage = art(d.art); m.backgroundPosition = d.bust; b.style.setProperty('--lo', d.hue[0]); b.style.setProperty('--hi', d.hue[1]); b.classList.toggle('half', d.ai === 'queen'); this.bhpL = 1; show(b); }
  bossOut() { show($('#boss'), false); }
  cutin() { const e = $('#cut'); replay(e); clearTimeout(this.cu); this.cu = setTimeout(() => show(e, false), 1420); }
  key(e) { if (this.keys && !e.repeat) { const i = '123'.indexOf(e.key); if (i >= 0 && e.key) this.keys(i); else if (/^(Arrow(Left|Right)|[adAD])$/.test(e.key)) { const B = [...document.querySelectorAll('#level .card')], k = B.indexOf(document.activeElement), n = /Left|a/i.test(e.key) ? -1 : 1; B[(k + n + B.length) % B.length]?.focus(); } } }
  level(opts, done) {
    const e = $('#level'), g = this.game, draw = L => {
      const evo = o => o.kind === 'w' ? g.passives.some(p => p.id === o.def.need) : g.weapons.some(w => w.def.need === o.id && !w.evo), partner = o => { if (o.kind === 'w') { const n = this.pn(o.def.need); return `升滿後搭配「${n}」可以進化`; } const w = WEAPONS.find(v => v.need === o.id); return w ? `讓「${w.name}」能進化` : ''; };
      e.innerHTML = `<h2>升級，選一個</h2><div class="cards">${L.map((o, i) => { if (!o.def) return `<button class="card" style="--i:${i}" type="button"><div class="pic" style="${pic(o)}"></div><div class="in"><h3>${o.kind === 'heal' ? '補血' : '珍珠'}</h3><p>${o.kind === 'heal' ? '回復 40 血' : '得到 25 顆珍珠'}</p></div></button>`; const max = o.kind === 'w' ? WLV : PLV, nw = o.lv === 1; return `<button class="card" type="button" style="--i:${i};--cc:${evo(o) ? '#ffb45a' : 'rgba(233,180,90,.45)'}"><div class="pic" style="${pic(o)}"></div><div class="in"><h3 class="${nw ? 'new' : ''}">${o.def.name}<em>${nw ? '新' : o.lv + ' 級'}</em></h3><div class="pips">${Array.from({ length: max }, (_, k) => `<i class="${k < o.lv - 1 ? 'on' : k === o.lv - 1 ? 'up' : ''}"></i>`).join('')}</div><p>${seg(o.kind === 'w' ? o.def.lv[o.lv - 1] : o.def.desc)}</p>${evo(o) || nw ? `<p class="evoh">${partner(o)}</p>` : ''}<p class="fact">${o.def.fact}</p></div></button>`; }).join('')}</div><div class="row"><button class="btn ghost" id="rr" type="button" ${g.rerolls ? '' : 'disabled'}>換一批（剩 ${g.rerolls} 次）</button></div>`;
      const B = [...e.querySelectorAll('.card')]; let used = false; const t0 = performance.now(), choose = i => { if (used || !L[i] || performance.now() - t0 < 260) return; used = true; this.keys = null; this.sfx.play('pick', .8); B[i].classList.add('sel'); setTimeout(() => { show(e, false); done(L[i]); }, this.fast ? 0 : 230); }; B.forEach((b, i) => { b.onclick = () => choose(i); b.onpointerenter = () => this.sfx.play('hover', .25); }); this.keys = choose; $('#rr').onclick = () => { if (g.rerolls > 0 && performance.now() - t0 > 400) { g.rerolls--; this.sfx.play('reroll', .6); draw(g.options(3)); } }; this.auto = () => choose(0); this.choose = choose; this.opts = L;
    }; draw(opts); show($('#actcard'), false); show(e); e.scrollTop = 0; }
  pn(id) { return this.names[id]; }
  chest(L, done) { const e = $('#chest'), big = L[0].kind === 'evo'; const txt = o => o.kind === 'evo' ? [o.def.evo, o.def.evoDesc] : o.kind === 'heal' ? ['補血', '回復 40 血'] : o.kind === 'coin' ? ['珍珠', '+25'] : [o.def.name, o.kind === 'w' ? o.def.lv[o.lv - 1] : o.def.desc]; e.innerHTML = `<div class="rays"></div><h2>${big ? '進化' : L.length >= 5 ? '開到 5 個' : L.length >= 3 ? '開到 3 個' : '寶箱'}</h2><div class="loot">${L.map((o, i) => { const [a, b] = txt(o); return `<div class="prize${o.kind === 'evo' ? ' big' : ''}" style="--i:${i}"><div class="pic" style="${pic(o)}"></div><b>${a}${o.n > 1 ? ` ×${o.n}` : ''}</b><span>${b}</span></div>`; }).join('')}</div><button class="btn" type="button">收下</button>`; L.forEach((o, i) => setTimeout(() => this.sfx.play(o.kind === 'evo' ? 'evo' : 'prize', .8, 1 + i * .12), 550 + i * 240)); let used = false; const fin = () => { if (used) return; used = true; this.keys = null; show(e, false); done(); }; const b = e.querySelector('button'); b.onclick = fin; show(e); setTimeout(() => b.focus({ preventScroll: true }), 700); this.auto = fin; }
  pause(g, resume, quit, opt) { menus.pause(g, resume, quit, opt); }
  over(g) { menus.over(this, g); }
  title(save, start, buy) { menus.title(this, save, start, buy); }
  hideTitle() { show($('#title'), false); }
}

// 遊戲中的介面：抬頭資訊、升級卡、寶箱、頭目登場。遊戲核心只呼叫這裡的方法
import { ACTS } from '../world/acts.js';
import { PASSIVES } from '../game/data.js';
import { FROM } from '../game/depth.js';
import { clamp, damp } from '../util.js';
import { Vector3 } from '../../vendor/three.module.min.js';
import { $, art, pic, replay, show } from './dom.js';
import * as cards from './cards.js';
import * as menus from './menus.js';
/** 寬螢幕的頭目血條放在下面，才不會擋住站在上方的頭目；和 style.css 同一個條件 */
const LOWBAR = '(min-height:561px)';
export class UI {
  constructor(sfx) { this.sfx = sfx; this.kv = {}; this.v = new Vector3(); this.hpL = 1; this.bhpL = 1; addEventListener('keydown', e => this.key(e)); }
  /** 換角色：頭像、大招、衝刺的圖與名字 */
  dress(k) { this.kit = k; $('#cut').dataset.hero = k.id; this.fi = -1; this.face(0); $('#ultB').style.backgroundImage = art(k.btn); $('#dashB').style.backgroundImage = art(k.dash); $('#cut').style.setProperty('--w', art(k.cut)); $('#cut').style.setProperty('--h', art(k.cutTall)); $('#cut p b').textContent = $('#ultB span').textContent = k.ult; $('#dashB span').textContent = k.dashName; $('#ultB').ariaLabel = '大招 ' + k.ult; $('#dashB').ariaLabel = k.dashName; }
  face(i) { if (this.fi === i) return; this.fi = i; $('#face').style.backgroundImage = art(this.kit.face + i); }
  set(id, v) { if (this.kv[id] !== v) { this.kv[id] = v; return true; } return false; }
  icons(g) { const k = g.weapons.map(w => w.id + w.lv + w.evo).join() + g.passives.map(p => p.id + p.lv).join(); if (!this.set('icons', k)) return; const mk = (o, s, evo) => `<span class="ic${evo ? ' evo' : ''}" style="${pic(o)}"><s>${s}</s></span>`; $('#wrow').innerHTML = g.weapons.map(w => mk({ kind: w.evo ? 'evo' : 'w', def: w.def }, w.evo ? '' : w.lv, w.evo)).join(''); $('#prow').innerHTML = g.passives.map(p => mk({ kind: 'p', def: p.def }, p.lv)).join(''); }
  frame(g, dt) {
    const xp = g.hero.xp; $('#xp i').style.width = `${clamp(xp) * 100}%`; if (this.set('lv', g.level)) $('#lv').textContent = g.level; const hp = clamp(g.hp / g.mhp); this.hpL = Math.max(hp, damp(this.hpL, hp, 3, dt)); $('#hp i').style.transform = `scaleX(${hp})`; $('#hp u').style.transform = `scaleX(${this.hpL})`; if (this.set('hp', Math.ceil(g.hp) + '/' + g.mhp)) $('#hp span').textContent = `${Math.max(0, Math.ceil(g.hp))} / ${Math.round(g.mhp)}`;
    if (this.set('kills', g.kills)) $('#kills').textContent = g.kills.toLocaleString(); if (this.set('coins', g.coins)) $('#coins').textContent = g.coins; const d = Math.floor(g.m * 10); if (this.set('depth', d)) { $('#depth b').textContent = '−' + (d / 10 | 0); $('#depth u').textContent = '.' + d % 10; } const T = (g.t | 0), s = `${T / 60 | 0}:${String(T % 60).padStart(2, '0')}`; if (this.set('time', s)) $('#depth small').textContent = s;
    const k = Math.round(g.ult); if (this.set('ult', k)) { $('#ultB').style.setProperty('--k', g.ult / 100); $('#ultB').classList.toggle('ready', g.ult >= 100); if (g.ult >= 100) this.sfx.play('ready', .6); } $('#dashB').style.setProperty('--k', clamp(1 - g.dashCd / g.dashFull)); this.icons(g); this.face(g.t - g.lastHurt < .5 || g.hp < g.mhp * .25 ? 2 : g.state === 'level' || g.state === 'chest' ? 3 : g.ulting || g.boss ? 1 : 0);
    if (g.boss) { const b = clamp(g.boss.hp / g.boss.mhp); this.bhpL = Math.max(b, damp(this.bhpL, b, 2, dt)); $('#boss i').style.transform = `scaleX(${b})`; $('#boss u').style.transform = `scaleX(${this.bhpL})`; const B = g.boss, v = g.gfx.screen(this.v, B.x, B.y, B.z - B.d.size * .3), thin = Math.abs(v.x) * innerWidth / 2 < 330 + B.d.size * 30 && (1 - v.y) * innerHeight / 2 < 285 && !B.d.giant && !matchMedia(LOWBAR).matches; if (this.set('thin', thin)) $('#boss').classList.toggle('thin', thin); }
    this.point(g);
  }
  /** 頭目整隻都在畫面外時，邊緣放一個牠的頭像指方向 */
  point(g) {
    const e = $('#foe'), B = g.boss, live = !!B && !(B.rise > 0) && g.state === 'play' && !g.ulting, top = live && !matchMedia(LOWBAR).matches ? $('#boss').getBoundingClientRect().bottom : 0, at = (x, z) => g.gfx.screen(this.v, x, B.y, z), out = v => Math.abs(v.x) > 1 || v.y < -1 || v.y > 1 - top * 2 / innerHeight; // 躲在血條後面也算看不到
    // 看的是身體靠近她的那一側，不是中心點，不然半隻在畫面裡時會蓋在牠臉上
    const off = live && out(at(B.x + clamp(g.hero.x - B.x, -B.d.size * .42, B.d.size * .42), B.z + clamp(g.hero.z - B.z, -B.d.size * .2, B.d.size * .2))); if (this.set('foe', off)) show(e, off); if (!off) return;
    const v = at(B.x, B.z);
    const w = innerWidth / 2, h = innerHeight / 2, r = h < 260 ? 38 : 60, x = v.x * w, y = -v.y * h, k = 1 / Math.max(Math.abs(x) / (w - r - (x > 0 ? 62 : 0)), y < 0 ? -y / (h - top - r) : y / (h - r)), px = x * k, low = h - Math.min(190, h * .8); // 右下角有按鈕，往上讓開
    e.style.transform = `translate(${w + px}px,${h + (px > w - Math.min(300, w * .5) ? Math.min(low, y * k) : y * k)}px)`; e.style.setProperty('--a', Math.atan2(y, x) + 'rad'); if (this.set('foeArt', B.d.art)) { const b = e.querySelector('b').style; b.backgroundImage = art(B.d.art); b.backgroundPosition = B.d.bust; }
  }
  hud(on) { show($('#hud'), on); } /** 大字一次只出一個：排隊等前一個收掉；換關、頭目登場直接插隊並清空 */
  say(id, html, ms, cut) { if (cut) this.hush(); (this.says ||= []).push([id, html, ms, performance.now()]); if (!this.saying) this.next(); }
  hush() { clearTimeout(this.st); this.says = []; this.saying = null; for (const id of ['#warn', '#banner', '#actcard']) show($(id), false); }
  next() { this.says = this.says.filter(s => performance.now() - s[3] < 3200); const s = this.saying = this.says.shift(); if (!s) return; const e = $(s[0]); e.innerHTML = s[1]; replay(e); this.st = setTimeout(() => { show(e, false); this.next(); }, s[2]); }
  warn(t, cut) { this.say('#warn', t, 1750, cut); }
  combo(n) { const e = $('#combo'); e.querySelector('b').textContent = n; replay(e); clearTimeout(this.ct); this.ct = setTimeout(() => show(e, false), 1500); }
  banner(a, b, cut) { $('#banner').classList.toggle('low', !!$('#boss') && !$('#boss').hidden); this.say('#banner', `<b>${a}</b><span>${b}</span>`, 2300, cut); }
  act(i) { const A = ACTS[i]; this.say('#actcard', `<em>−${FROM[i]} m</em><b>${A.name}</b><span>${['第一關', '第二關', '第三關'][i]}</span>`, 3000, true); }
  descend() { this.banner('地板塌了', '繼續往下掉', true); }
  bossIn(d) { this.hush(); const e = $('#bossin'); e.innerHTML = `<div class="shot"></div><div class="who" style="background-image:${art(d.art)}"></div><div class="bar"><em>${d.fame}</em><b>${d.title}</b><span>${d.sub}</span></div>`; replay(e); clearTimeout(this.bi); this.bi = setTimeout(() => show(e, false), 1600); const b = $('#boss'), m = b.querySelector('s').style; b.querySelector('b').textContent = d.title; b.querySelector('em').textContent = d.fame; m.backgroundImage = art(d.art); m.backgroundPosition = d.bust; b.style.setProperty('--lo', d.hue[0]); b.style.setProperty('--hi', d.hue[1]); b.classList.add('half'); this.fame = d.fame; this.bhpL = 1; show(b); }
  /** 頭目名字旁邊寫牠正在用哪一招；good＝可以趁機打 */
  cast(t, good) { const e = $('#boss em'); e.textContent = t || this.fame || ''; e.className = t ? good ? 'good' : 'move' : ''; if (t) replay(e); }
  bossOut() { this.hush(); show($('#boss'), false); }
  /** 重新開始、回標題：上一局留在畫面上的全部收掉 */
  clear() { this.bossOut(); for (const [id, k] of [['#bossin', 'bi'], ['#cut', 'cu'], ['#combo', 'ct'], ['#foe']]) { clearTimeout(this[k]); show($(id), false); } this.kv.foe = false; }
  cutin() { const e = $('#cut'); replay(e); clearTimeout(this.cu); this.cu = setTimeout(() => show(e, false), 1420); }
  key(e) { if (this.keys && !e.repeat) { const i = '123'.indexOf(e.key); if (i >= 0 && e.key) this.keys(i); else if (/^(Arrow(Left|Right)|[adAD])$/.test(e.key)) { const B = [...document.querySelectorAll('#level .card')], k = B.indexOf(document.activeElement), n = /Left|a/i.test(e.key) ? -1 : 1; B[(k + n + B.length) % B.length]?.focus(); } } }
  level(opts, done) { cards.level(this, opts, done); }
  chest(L, done) { cards.chest(this, L, done); }
  passive(id) { return PASSIVES.find(p => p.id === id); }
  pause(g, resume, quit, opt) { menus.pause(g, resume, quit, opt); }
  over(g) { menus.over(this, g); }
  title(save, start, buy) { menus.title(this, save, start, buy); }
  hideTitle() { show($('#title'), false); }
}

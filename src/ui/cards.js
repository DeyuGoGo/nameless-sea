// 卡片：升級三選一、寶箱、進化。每樣東西有自己的插畫和顏色
import { take } from '../engine/files.js';
import { WLV, PLV, MAX_W, MAX_P } from '../game/data.js';
import { $, TOUCH, pic, replay, seg, show } from './dom.js';

// [亮色, 暗色]：外圈的光、插畫下面壓字的底色
const HUE = {
  whip: ['#4a9bff', '#061640'], pistol: ['#35e3dc', '#03292f'], mantis: ['#ff6a35', '#3a0a08'], cone: ['#ffb43c', '#331a05'], comb: ['#ab8bff', '#1c1148'], hare: ['#b257ff', '#1f0a40'], torpedo: ['#ffe14a', '#2c2004'], vampire: ['#ff4263', '#2f0612'],
  sip: ['#ffc65a', '#2a1244'], archer: ['#5fe6b0', '#04302a'], sail: ['#6d8cff', '#0a1348'], urchin: ['#ff6fc0', '#3d0730'], star: ['#ff9a3c', '#3a1404'], eel: ['#4fe0cf', '#04302f'], anemone: ['#ff7fb0', '#3f0828'], mola: ['#8fc4ff', '#0c1f45'],
  leaf: ['#8ce04f', '#0e2a0c'], medusa: ['#ff7f95', '#380d1c'], barrel: ['#3fe08d', '#04291b'], hagfish: ['#d7aed8', '#26162c'], bone: ['#a9c4ee', '#131d33'], feather: ['#ffc23f', '#301c04'], glaucus: ['#6a98ff', '#0a1640'], snow: ['#d2f1f7', '#0e2933'], heal: ['#ff8fae', '#3a0f22'], coin: ['#e6bdf2', '#28102f'],
};
const file = o => o.def ? `${o.kind[0]}${o.def.icon}` : o.kind;
const url = n => `assets/card/${n}.webp`;
const tint = o => { const [c, d] = HUE[o.def?.id || o.kind]; return `--c:${c};--c5:${c}73;--d:${d};--d0:${d}00;--a:url(${url(file(o))})`; };
/** 插畫先在背景抓好，第一次升級就看得到。more 是其他也要先抓的網址 */
export const preload = (more = []) => { const no = n => Array.from({ length: n }, (_, i) => i); const card = ['frame', 'inside', 'corner', ...'we'.split('').flatMap(t => no(16).map(i => t + i)), ...no(8).map(i => 'p' + i), 'heal', 'coin'].map(url); for (const u of [...card, ...more]) take(u, 'blob').catch(e => console.warn('先抓沒抓到，用到時再抓', e)); };

const nums = t => seg(t).replace(/([+-]?\d[\d.]*%?)/g, '<b>$1</b>');
const PLAIN = { heal: ['補血', '回復 40 血'], coin: ['珍珠', '得到 25 顆珍珠'] };
/** 升到這一級會怎樣 */
const effect = o => o.kind === 'evo' ? o.def.evoDesc : o.kind === 'w' ? o.def.lv[o.lv - 1] : o.kind === 'p' ? o.def.desc : PLAIN[o.kind][1];
const title = o => o.kind === 'evo' ? o.def.evo : o.def ? o.def.name : PLAIN[o.kind][0];
const pearls = o => `<span class="beads">${Array.from({ length: o.kind === 'w' ? WLV : PLV }, (_, k) => `<i class="bead${k < o.lv - 1 ? '' : k === o.lv - 1 ? ' up' : ' off'}"></i>`).join('')}</span>`;
const body = (o, more = '', tag = '') => `<span class="face"><i class="art"></i><i class="sheen"></i></span><i class="rim"></i>${tag}<span class="in">${more}</span>`;

/** 進化要湊的兩樣東西，湊到了就亮 */
function recipe(g, o) {
  const w = o.kind === 'w' ? o.def : g.arms.find(v => v.need === o.id); if (!w) return ''; const own = g.weapons.find(v => v.id === w.id); if (own?.evo) return '';
  const hasP = o.kind === 'p' || g.passives.some(p => p.id === w.need), hasW = o.kind === 'w' || !!own, dot = (k, def, on) => `<i class="ic${on ? '' : ' no'}" style="${pic({ kind: k, def })}"></i>`, P = g.ui.passive(w.need);
  return `<span class="mix${hasP && hasW ? ' on' : ''}">${dot('w', w, hasW)}${dot('p', P, hasP)}<span>${hasP && hasW ? '武器升滿就進化' : `進化要有：${hasW ? P.name : w.name}`}</span></span>`;
}

function choice(g, o, i) {
  const nw = o.def && o.lv === 1, ready = o.def && recipe(g, o).includes('mix on');
  const tag = o.def ? `<span class="kind${nw ? ' new' : ''}">${nw ? '新' : ''}${o.kind === 'w' ? '武器' : '能力'}</span>` : '';
  return `<button class="card ${o.kind}${ready ? ' ready' : ''}${nw ? ' fresh' : ''}" type="button" style="--i:${i};${tint(o)}">${body(o, `<span class="name"><b>${title(o)}</b>${o.def ? `<em>${o.lv}<small>級</small></em>` : ''}</span>${o.def ? pearls(o) : ''}<span class="does">${nums(effect(o))}</span>${o.def ? recipe(g, o) : ''}`, tag)}<kbd>${i + 1}</kbd></button>`;
}

/** 滑鼠在卡片上移動時，卡片跟著傾斜 */
function tilt(b) { b.onpointermove = v => { const r = b.getBoundingClientRect(), x = (v.clientX - r.left) / r.width - .5, y = (v.clientY - r.top) / r.height - .5; b.style.setProperty('--tx', x.toFixed(3)); b.style.setProperty('--ty', y.toFixed(3)); }; b.onpointerleave = () => { b.style.setProperty('--tx', 0); b.style.setProperty('--ty', 0); }; }

/** 暫停時看的裝備：小張的卡，還空著的位置也畫出來 */
export const owned = g => {
  const one = o => `<li class="tile ${o.kind}" style="${tint(o)}"><b>${title(o)}</b>${o.kind === 'evo' ? '<small>已進化</small>' : pearls({ ...o, lv: o.lv + 1 }).replace(' up', ' off')}<span>${o.kind === 'p' ? nums(o.def.desc) : ''}</span></li>`, part = (name, L, max) => `<h3>${name}<small>${L.length} / ${max}</small></h3>${L.length ? `<ul>${L.join('')}</ul>` : '<p>還沒拿到</p>'}`;
  return `<div class="build">${part('武器', g.weapons.map(w => one({ kind: w.evo ? 'evo' : 'w', def: w.def, lv: w.lv })), MAX_W)}${part('能力', g.passives.map(p => one({ kind: 'p', def: p.def, lv: p.lv })), MAX_P)}</div>`;
};

export function level(ui, opts, done) {
  const e = $('#level'), g = ui.game, draw = L => {
    e.innerHTML = `<h2>升到 ${g.level} 級，選一個</h2><div class="hand">${L.map((o, i) => choice(g, o, i)).join('')}</div><p class="learn"></p><div class="row"><button class="btn ghost" id="rr" type="button" ${g.rerolls ? '' : 'disabled'}>換一批（剩 ${g.rerolls} 次）</button></div>`;
    const B = [...e.querySelectorAll('.card')], note = e.querySelector('.learn'), t0 = performance.now(); let used = false;
    const say = i => { const d = L[i].def; note.innerHTML = d ? `<b>${d.name}</b>　${d.fact}` : ''; }; say(g.level % L.length);
    const choose = i => { if (used || !L[i] || performance.now() - t0 < 220) return; used = true; ui.keys = null; ui.sfx.play('pick', .8); e.classList.add('done'); B[i].classList.add('sel'); setTimeout(() => { e.classList.remove('done'); show(e, false); done(L[i]); }, ui.fast ? 0 : 210); };
    B.forEach((b, i) => { b.onclick = () => choose(i); b.onfocus = () => say(i); b.onpointerenter = () => { say(i); ui.sfx.play('hover', .25); }; if (!TOUCH) tilt(b); });
    $('#rr').onclick = () => { if (g.rerolls > 0 && performance.now() - t0 > 400) { g.rerolls--; ui.sfx.play('reroll', .6); draw(g.options(3)); } };
    ui.keys = ui.choose = choose; ui.auto = () => choose(0); ui.opts = L;
  };
  draw(opts); show($('#actcard'), false); replay(e); e.scrollTop = 0;
}

const prize = (o, i) => `<div class="card mini ${o.kind}" style="--i:${i};${tint(o)}">${body(o, `<span class="name"><b>${title(o)}</b>${o.def ? `<em>${o.n > 1 ? `+${o.n}` : `${o.lv}<small>級</small>`}</em>` : ''}</span><span class="does">${nums(effect(o))}</span>`)}</div>`;

export function chest(ui, L, done) {
  const e = $('#chest'), evo = L[0].kind === 'evo' ? L[0] : null, rest = evo ? L.slice(1) : L, wait = ui.fast ? 0 : evo ? 640 : 120;
  const half = (o, c) => `<div class="card mini half ${c}" style="${tint(o)}">${body(o)}</div>`;
  e.className = `veil${evo ? ' evolve' : ''} n${rest.length}`; e.style.cssText = tint(L[0]);
  e.innerHTML = `<div class="rays"></div>${evo ? '' : `<h2>${L.length > 1 ? `開到 ${L.length} 個` : '開到寶物'}</h2>`}
    ${evo ? `<div class="stage">${half({ kind: 'w', def: evo.def }, 'l')}${half({ kind: 'p', def: ui.passive(evo.def.need) }, 'r')}<div class="card evo">${body(evo)}</div><i class="ringwave"></i><div class="won"><small>${evo.def.name} 進化</small><h2>${evo.def.evo}</h2><p>${nums(evo.def.evoDesc)}</p>${rest.length ? `<small>也拿到了 ${rest.map(o => title(o) + (o.def ? ` ${o.lv} 級` : '')).join('、')}</small>` : ''}</div></div>` : ''}
    ${rest.length && !evo ? `<div class="hand loot">${rest.map(prize).join('')}</div>` : ''}<div class="row"><button class="btn" type="button">收下</button></div>`;
  if (evo) setTimeout(() => ui.sfx.play('evo', .8), wait); rest.forEach((o, i) => setTimeout(() => ui.sfx.play('prize', .8, 1 + i * .12), wait + (evo ? 500 : 0) + i * 110));
  let used = false; const fin = () => { if (used) return; used = true; ui.keys = null; show(e, false); done(); }, b = e.querySelector('button'); b.onclick = fin; ui.auto = fin; replay(e); setTimeout(() => b.focus({ preventScroll: true }), 420);
}

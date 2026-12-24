// 標題、商店、暫停、結算
import { ACTS } from '../world/acts.js';
import { ENEMIES, SHOP, STAGES } from '../game/data.js';
import { clamp } from '../util.js';
import { $, TOUCH, art, beads, clock, icon, num, pic, seg, show } from './dom.js';

export function title(ui, save, start, buy) {
  const e = $('#title');
  const home = () => {
    e.innerHTML = `<div class="bg" style="background-image:${art('hero-title')}"></div><div class="shade"></div>
      <div class="menu"><h1>無名之海</h1><p class="tag"><span>你是一隻毯子章魚。</span><span>打倒滿海的明星魚。</span></p>
      <button class="btn" id="play" type="button">開始</button>
      <button class="btn ghost" id="shop" type="button">珍珠強化<i class="bead"></i>${save.coins}</button>
      <p class="hint">${save.best ? `最深紀錄 −${save.best} m` : TOUCH ? '手指拖曳移動，攻擊是自動的' : '用 WASD 或拖曳移動，攻擊是自動的'}</p></div>`;
    $('#play').onclick = start; $('#shop').onclick = () => shop(ui, e, save, buy, home); $('#play').focus({ preventScroll: true });
    e.onpointermove = v => { const b = e.querySelector('.bg'); if (b) b.style.transform = `translate(${(.5 - v.clientX / innerWidth) * 1.6}%,${(.5 - v.clientY / innerHeight) * 1.2}%)`; };
  };
  home(); show(e);
}

/** 商店：買得起的亮著，買不起的暗掉，滑過去看冷知識 */
function shop(ui, e, save, buy, home) {
  const o = document.createElement('section'); o.className = 'veil store'; e.querySelector('.menu').remove();
  o.innerHTML = `<div class="top"><h2>珍珠強化</h2><p class="purse"><i class="bead"></i><b></b><span>買了每局都有效</span></p></div><div class="wares"></div><div class="foot"><p class="learn note"></p><button class="btn" id="back" type="button">返回</button></div>`;
  const box = o.querySelector('.wares'), note = o.querySelector('.note'), state = s => { const lv = save.up[s.id] || 0, cost = s.cost * (lv + 1); return { lv, cost, full: lv >= s.max, poor: lv < s.max && save.coins < cost }; };
  const say = s => { note.innerHTML = `<b>${s.name}</b>　${s.fact}`; };
  const draw = () => {
    o.querySelector('.purse b').textContent = save.coins;
    box.innerHTML = SHOP.map(s => { const { lv, cost, full, poor } = state(s); return `<button class="ware${full ? ' full' : poor ? ' poor' : ''}" type="button" data-id="${s.id}"><span class="pic" style="${icon('icons-shop', s.icon)}"></span><b>${s.name}</b><span class="fx">${s.desc}</span>${beads(lv, s.max)}<em>${full ? '滿級' : `<i class="bead"></i>${cost}`}</em></button>`; }).join('');
    for (const b of box.children) { const s = SHOP.find(v => v.id === b.dataset.id); b.onpointerenter = b.onfocus = () => say(s); b.onclick = () => pay(b, s); }
  };
  const pay = (b, s) => {
    const { cost, full } = state(s);
    if (buy(s.id)) { ui.sfx.play('prize'); draw(); say(s); const n = box.querySelector(`[data-id=${s.id}]`); n.classList.add('got'); n.focus({ preventScroll: true }); return; }
    ui.sfx.play('hover', .5); b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); note.innerHTML = full ? `<b>${s.name}</b>　已經滿級` : `<b>${s.name}</b>　還差 ${cost - save.coins} 顆珍珠`;
  };
  o.querySelector('#back').onclick = () => { o.remove(); home(); };
  draw(); say(SHOP[0]); e.append(o);
}

const kit = g => {
  const cell = (o, name, lv) => `<li><span class="ic${o.kind === 'evo' ? ' evo' : ''}" style="${pic(o)}"></span><span>${name}<small>${lv}</small></span></li>`;
  return `<ul class="kit">${g.weapons.map(w => cell({ kind: w.evo ? 'evo' : 'w', def: w.def }, w.evo ? w.def.evo : w.def.name, w.evo ? '已進化' : `${w.lv} 級`)).join('')}${g.passives.map(p => cell({ kind: 'p', def: p.def }, p.def.name, `${p.lv} 級`)).join('')}</ul>`;
};

export function pause(g, resume, quit, opt) {
  const e = $('#pause'), sound = () => `聲音：${opt.mute ? '關' : '開'}`, shake = () => `畫面震動：${opt.shake ? '開' : '關'}`;
  e.innerHTML = `<h2>暫停</h2>${kit(g)}<div class="row"><button class="btn" id="go" type="button">繼續</button><button class="btn ghost" id="mu" type="button">${sound()}</button><button class="btn ghost" id="sk" type="button">${shake()}</button><button class="btn ghost" id="qu" type="button">放棄這局</button></div>
    <p class="learn mid">${seg(TOUCH ? '手指拖曳移動，右下兩顆按鈕是衝刺和大招。攻擊全自動。' : '移動用 WASD、方向鍵或按住滑鼠。Shift 或右鍵衝刺，空白鍵放大招。攻擊全自動。')}</p>`;
  show(e); $('#go').onclick = () => { show(e, false); resume(); }; $('#qu').onclick = () => { show(e, false); quit(); };
  $('#mu').onclick = () => { opt.toggleMute(); $('#mu').textContent = sound(); }; $('#sk').onclick = () => { opt.toggleShake(); $('#sk').textContent = shake(); }; $('#go').focus();
}

/** 離下一個目標還差多少，讓人想再來一局 */
const nextGoal = g => {
  const S = STAGES[g.act], name = ENEMIES.find(d => d.id === S.boss).title;
  return g.boss ? `${name}還剩 ${Math.max(1, Math.ceil(g.boss.hp / g.boss.mhp * 100))}% 的血` : g.stageT < S.len ? `再撐 ${clock(S.len - g.stageT)} 就會遇到${name}` : `${name}已經打倒了`;
};

export function over(ui, g) {
  const e = $('#over'), k = clamp(g.stageT / STAGES[g.act].len), A = ACTS[g.act].depth, deep = Math.round(A[0] + (A[1] - A[0]) * k), at = g.win ? 1 : (g.act + k * .94 + .03) / 3;
  const own = Object.fromEntries(g.weapons.map(w => [w.id, w])), hits = Object.entries(g.dmgBy).sort((a, b) => b[1] - a[1]).slice(0, 6), top = hits[0]?.[1] || 1;
  const line = ([id, v]) => { const w = own[id], evo = w?.evo; return `<div><span class="ic${evo ? ' evo' : ''}" style="${w ? pic({ kind: evo ? 'evo' : 'w', def: w.def }) : `background:${art('ult-btn')} center/cover`}"></span><span>${w ? evo ? w.def.evo : w.def.name : '霓裳羽衣'}</span><u style="--w:${Math.max(3, v / top * 100)}%"></u><b>${num(v)}</b></div>`; };
  const fact = [...g.facts].map(id => ui.facts[id]).filter(Boolean).sort(() => Math.random() - .5)[0];
  e.classList.toggle('win', !!g.win); e.style.setProperty('--art', art('hero-title'));
  e.innerHTML = `<h2>${g.win ? '通關了！' : '你倒下了'}</h2>
    <p class="deep"><b>${g.win ? clock(g.t) : `−${deep}<small>m</small>`}</b>${g.win ? '<span>通關時間</span>' : ''}</p>${g.win ? '' : `<p class="goal">${nextGoal(g)}</p>`}
    <div class="dive" style="--at:${at * 100}%"><u></u>${ACTS.map((a, i) => `<span class="${g.win || i < g.act ? 'done' : i === g.act ? 'now' : ''}">${a.name}</span>`).join('')}</div>
    <div class="stats"><div><b>${g.kills.toLocaleString()}</b>擊倒</div>${g.win ? '' : `<div><b>${clock(g.t)}</b>時間</div>`}<div><b>${g.best}</b>最長連殺</div><div><b>+${g.coins}</b>珍珠</div></div>
    <div class="dps">${hits.map(line).join('')}</div>${fact ? `<p class="learn"><b>${fact[0]}</b>　${fact[1]}</p>` : ''}
    <div class="row"><button class="btn" id="again" type="button">再玩一次</button><button class="btn ghost" id="home" type="button">回標題</button></div>`;
  ui.hud(false); show(e); ui.onOver(g); $('#again').onclick = () => { show(e, false); ui.onAgain(); }; $('#home').onclick = () => { show(e, false); ui.onHome(); }; $('#again').focus({ preventScroll: true });
}

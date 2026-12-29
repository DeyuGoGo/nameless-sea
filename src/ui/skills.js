// 看技能時可以切人，按出戰才換角色。按返回則回到原本的結算或標題。
import { SKILLS, learn, progress, refund } from '../game/skills.js';
import { HEROES } from '../game/heroes.js';
import { art } from './dom.js';

const ids = Object.keys(SKILLS);
const check = '<path d="m5 12 5 5 9-10" fill="none" stroke="currentColor" stroke-width="3"/>';
const lock = '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3" stroke="currentColor" stroke-width="2.4" fill="none"/>';
const plus = '<path d="M12 4v16M4 12h16" stroke="currentColor" stroke-width="3"/>';
const symbol = path => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">${path}</svg>`;
const targetRing = `<svg class="s-aim" viewBox="-80 -80 160 160" fill="currentColor" aria-hidden="true">
  <path d="M-63 0l-14 -7 4 7-4 7zM63 0l14 -7-4 7 4 7z"/>
  <g fill="none" stroke="currentColor" stroke-width="3">${[0,90,180,270].map(a => `<path transform="rotate(${a})" d="M14 -58 A60 60 0 0 1 58 -14"/>`).join('')}</g>
</svg>`;
const rim = `<svg class="rim" viewBox="-60 -60 120 120" aria-hidden="true" fill="none" stroke="currentColor">
  <circle r="46" stroke-width="2"/><circle r="50" stroke-dasharray="66.5 12.04" stroke-dashoffset="-6"/>
  <path fill="currentColor" stroke="none" d="M-13 -48Q-3 -51 0 -59Q3 -51 13 -48L0 -50ZM-46 -11Q-51 -1 -58 0Q-50 3 -46 11L-49 0ZM46 -11Q51 -1 58 0Q50 3 46 11L49 0Z"/>
  <g class="rays" stroke-width="1.5">${[0,90,180,270].map(a => `<path transform="rotate(${a})" d="M9 -54 A55 55 0 0 1 54 -9 M35 -35l8 -8"/>`).join('')}</g></svg>`;
const point = s => s.parent ? [50 + (s.col - 1) * [30, 34, 32][s.row], 35 + s.row * 25] : [50, 10];
const unlocked = (p, s) => !s.parent || p.known.has(s.parent);
const state = (p, s) => p.known.has(s.id) ? 'known' : !unlocked(p, s) ? 'locked' : p.points ? 'ready' : 'open';
const status = { known: '已學會', ready: '可學習', locked: '未解鎖', open: '需要 1 點' };
const percent = p => p.need ? 100 * p.current / p.need : 100;
const meter = p => `<span class="s-meter"><i style="width:${percent(p)}%"></i></span>`;
const texture = s => (s.icon.includes('-') ? art(s.icon) : `url(assets/card/${s.icon}.webp)`);

// 每條線跟著節點座標走。橫拿手機時交換軸，根部在左邊。
function branches(list) {
  return `<svg aria-hidden="true" class="s-lines" viewBox="0 0 100 100" preserveAspectRatio="none">${list.slice(1).map(s => {
    const [x, y] = point(list.find(v => v.id === s.parent)), [u, v] = point(s);
    const d = !s.row && x !== u ? `M${x} ${y} C${x + (u-x)*.42} ${y - 1},${u} ${y - 4},${u} ${v}` :
      `M${x} ${y} C${x} ${y + 13},${u} ${v - 15},${u} ${v}`;
    return `<path data-to="${s.id}" d="${d}" vector-effect="non-scaling-stroke"/>`;
  }).join('')}</svg>`;
}

export function titleSkills(ui, button) {
  const refresh = () => {
    const n = ids.reduce((sum, id) => sum + progress(ui.save, id).points, 0);
    button.innerHTML = '技能樹' + (n ? `<b class="s-count">${n}</b>` : '');
    button.ariaLabel = n ? `技能樹，兩人共有 ${n} 點可用` : '技能樹';
  };
  refresh();
  button.onclick = () => {
    const last = ui.save.hero, id = progress(ui.save, last).points ? last : ids.find(v => progress(ui.save, v).points) || last;
    showSkills(ui, id, refresh);
  };
}

export function resultSkills(ui, button, reward) {
  const id = ui.kit.id;
  const refresh = () => {
    const p = progress(ui.save, id);
    button.innerHTML = `<span class="s-run"><span><strong>${ui.kit.name} ${reward.levels ? reward.before.level + ' → ' : ''}${p.level} 級</strong>
      ${reward.gained ? `<em>經驗 +${reward.gained}</em>` : ''}
      <small>${p.need ? `${p.current} / ${p.need}` : '已滿級'}</small></span>${meter(p)}</span>
      <span class="s-link">技能樹${p.points ? `<b class="s-count">${p.points}</b>` : ''} ›</span>`;
    button.classList.toggle('available', !!p.points);
  };
  refresh();
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const bar = button.querySelector('.s-meter i'), p = progress(ui.save, id);
    const frames = [{width: percent(reward.before) + '%'}];
    if (reward.levels && p.need) frames.push({width: '100%', offset: .56}, {width: '0%', offset: .57});
    frames.push({width: percent(p) + '%'});
    bar.animate(frames, { duration: 900, delay: 360, fill: 'backwards', easing: 'ease-out' });
  }
  button.onclick = () => showSkills(ui, id, refresh);
}

function showSkills(ui, initial, onClose) {
  const save = ui.save, dialog = document.createElement('dialog');
  dialog.className = 'skills'; dialog.setAttribute('aria-labelledby', 'skill-title');
  dialog.innerHTML = `<div class="s-layout">
    <div class="s-art" aria-hidden="true">${ids.map(id => `<img data-id="${id}" src="assets/ui/${HEROES[id].cutTall}.webp" alt="">`).join('')}</div>
    <nav class="s-nav" aria-label="選擇角色">
      <button class="s-back">${symbol('<path d="m15 4-8 8 8 8" fill="none" stroke="currentColor" stroke-width="2"/>')}返回</button>
      ${ids.map(id => `<button class="s-tab" data-id="${id}"><i style="background-image:${art(HEROES[id].face + '0')}"></i>${HEROES[id].name}<b class="s-count"></b></button>`).join('')}
    </nav>
    <div class="s-info"></div>
    <header class="s-head"><h2 id="skill-title">技能樹</h2><div class="s-wallet"></div><button class="s-reset">重置</button></header>
    <div class="s-map" role="group" aria-label="選擇技能"></div>
    <footer class="s-details"><div aria-live="polite" aria-atomic="true"></div><button class="btn s-learn"></button></footer>
    </div>`;
  const find = q => dialog.querySelector(q), map = find('.s-map'), action = find('.s-learn'), reset = find('.s-reset');
  const tabs = [...dialog.querySelectorAll('.s-tab')];
  let id, list, selected, nodes, lastLearned = -Infinity;

  function describe() {
    const p = progress(save, id), s = selected, mode = state(p, s);
    for (const b of nodes) {
      const yes = b.dataset.skill === s.id;
      b.setAttribute('aria-pressed', yes); b.tabIndex = yes ? 0 : -1;
    }
    const prev = list.find(v => v.id === s.parent);
    const hint = mode === 'locked' ? '先學「' + prev.name + '」' : mode === 'open' ? '還差 ' + (p.need - p.current) + ' 經驗升級' :
      mode === 'known' ? '已學會，下局生效' : '需要 1 點';
    find('.s-details div').innerHTML = `<h3>${s.name}<small>${hint}</small></h3><p>${s.desc.replace(/[0-9]+(?:[.][0-9]+)?%?/g, '<b>$&</b>')}</p>`;
    action.textContent = mode === 'ready' ? '學習' : mode === 'locked' ? '看前一招' : '用' + HEROES[id].name + '出戰';
    action.classList.toggle('ghost', mode === 'locked' || mode === 'open');
  }

  function refresh() {
    const p = progress(save, id);
    dialog.dataset.hero = id;
    for (const b of tabs) {
      b.setAttribute('aria-pressed', id === b.dataset.id);
      const points = progress(save, b.dataset.id).points;
      b.querySelector('b').textContent = points || '';
      b.ariaLabel = HEROES[b.dataset.id].name + '，可用技能點 ' + points;
    }
    find('.s-info').innerHTML = `<h3>${HEROES[id].name}<small>${p.level} 級</small></h3>
      <p>角色經驗 <span>${p.need ? p.current + ' / ' + p.need : '已滿級'}</span></p>${meter(p)}
      <div>${p.need ? '用' + HEROES[id].name + '出戰，每升一級獲得 1 點。' : '所有技能點都拿到了。'}</div>`;
    find('.s-wallet').innerHTML = `技能點 <b>${p.points}</b>`;
    reset.disabled = !p.known.size;
    list.forEach((s, i) => {
      const b = nodes[i], mode = state(p, s);
      b.ariaLabel = s.name + '，' + status[mode];
      if (b.dataset.state === mode) return;
      b.dataset.state = mode;
      b.querySelector('em').innerHTML = mode === 'open' ? '' : symbol(mode === 'locked' ? lock : mode === 'ready' ? plus : check);
      if (i) map.querySelector(`[data-to="${s.id}"]`).dataset.state = mode;
    });
    describe();
  }

  function select(s, focus = false) {
    selected = s; describe();
    if (focus) nodes[list.indexOf(s)].focus({preventScroll:true});
  }

  function switchHero(next) {
    id = next; list = SKILLS[id];
    const p = progress(save, id);
    selected = list.find(s => unlocked(p, s) && !p.known.has(s.id)) || list[0];
    map.innerHTML = branches(list) + list.map(s => {
      const [x,y] = point(s);
      return `<button class="s-node" data-skill="${s.id}" style="--x:${x}%;--y:${y}%">
        <span class="s-orb"><i style="background-image:${texture(s)}"></i>${rim}${targetRing}<em></em></span><b>${s.name}</b></button>`;
    }).join('');
    nodes = [...map.querySelectorAll('button')];
    nodes.forEach((b,i) => { b.onclick = () => select(list[i]); });
    refresh();
  }

  map.onkeydown = e => {
    if (!e.key.startsWith('Arrow')) return;
    e.preventDefault();
    const sideways = matchMedia('(max-height: 520px) and (orientation: landscape)').matches;
    const across = /Left|Right/.test(e.key) !== sideways, dir = /Left|Up/.test(e.key) ? -1 : 1;
    const { row, col } = selected;
    if (!selected.parent && !across && dir < 0) return;
    const target = !selected.parent ? list.find(s => s.row === 0 && s.col === (across ? 1 + dir : 1)) :
      across ? list.find(s => s.row === row && s.col === col + dir) :
      !row && dir < 0 ? list[0] : list.find(s => s.row === row + dir && s.col === col);
    if (target) select(target, true);
  };
  action.onclick = () => {
    const p = progress(save, id);
    if (!unlocked(p, selected)) return select(list.find(v => v.id === selected.parent), true);
    if (!p.points || p.known.has(selected.id)) {
      // 連點學習時，第二下不能直接開局。
      if (performance.now() - lastLearned < 450) return;
      dialog.close('play'); ui.onPlay(id); return;
    }
    if (!learn(save, id, selected.id)) return;
    lastLearned = performance.now();
    ui.store(); ui.sfx.play('prize'); refresh();
    const b = nodes[list.indexOf(selected)];
    b.focus({preventScroll:true}); b.classList.add('s-bloom');
    list.forEach((s, i) => {
      if (s.parent !== selected.id) return;
      const line = map.querySelector(`[data-to="${s.id}"]`);
      // 連線的筆寬不跟著 SVG 縮放，虛線長度也要按畫面上的像素算。
      const bounds = line.getBoundingClientRect();
      line.style.setProperty('--length', Math.ceil(bounds.width + bounds.height + 6) + 'px');
      line.classList.add('s-draw'); nodes[i].classList.add('s-reveal');
    });
  };
  reset.onclick = () => {
    const confirm = document.createElement('dialog');
    confirm.className = 's-confirm'; confirm.setAttribute('aria-labelledby', 's-question');
    confirm.innerHTML = `<h3 id="s-question">重置${HEROES[id].name}的技能？</h3><p>退回 ${progress(save, id).known.size} 點技能點，保留等級和經驗。</p>
      <form method="dialog"><button class="btn ghost" value="cancel" autofocus>取消</button><button class="btn" value="yes">重置</button></form>`;
    dialog.append(confirm);
    confirm.onclose = () => {
      confirm.remove();
      if (confirm.returnValue === 'yes' && refund(save, id)) {
        ui.store(); switchHero(id); nodes[0].focus({preventScroll:true});
      }
    };
    confirm.showModal();
  };
  tabs.forEach(b => { b.onclick = () => { if (id !== b.dataset.id) switchHero(b.dataset.id); }; });
  find('.s-back').onclick = () => dialog.close();
  dialog.onclose = () => { dialog.remove(); if (dialog.returnValue !== 'play') onClose(); };
  document.body.append(dialog); switchHero(initial); dialog.showModal();
  nodes[list.indexOf(selected)].focus({preventScroll:true});
}

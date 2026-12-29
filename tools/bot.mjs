// 自動試玩：會躲敵人、撿目光、會放大招的機器人，整局快轉，每 20 秒印一行。用法：node tools/bot.mjs [局數] [最長秒數] [技巧 0-1，-1＝新手，2＝站著不動，不填就四種各一局]
import { open } from './play.mjs';
import { brain } from './brain.mjs';
const [n = 2, max = 900, skill = 0] = process.argv.slice(2).map(Number);
const one = async (k, skill) => {
  const g = await open({ w: 1280, h: 720, q: 'debug&manual&pr=.5' });
  if (process.env.HERO) await g.page.evaluate(id => D.choose(id), process.env.HERO); // HERO=horse 用海馬
  await g.page.evaluate(brain, [skill, !!process.env.LOG]);
  // 畫出去的位置、大小只要有一個不是數字，那隻就會整隻看不見，所以連畫面也要查
  await g.page.evaluate(() => { const C = Object.values(D.game.crowd)[0].constructor.prototype, put = C.put; C.put = function (...a) { if (a.slice(0, 11).some(v => v !== undefined && !isFinite(v))) { const id = '看不見-' + Object.keys(D.game.crowd).find(k => D.game.crowd[k] === this); (window.BAD ||= {})[id] = (window.BAD[id] || 0) + 1; } return put.apply(this, a); }; });
  const rows = []; let wall = Date.now(), firstLv = 0, lastK = -1;
  for (let t = 0; t < max; t += 20) {
    const r = await g.page.evaluate(() => { const G = D.game; let mx = 0, f = 0; const t0 = performance.now(); for (let i = 0; i < 600 && !window.OVER; i++) { D.tick(1 / 30); if (i % 60 === 0) D.draw(); mx = Math.max(mx, G.enemies.length); for (const e of G.enemies) if (!isFinite(e.x + e.z + e.vx + e.vz + e.hp)) { (window.BAD ||= {})[e.id] = (window.BAD[e.id] || 0) + 1; } if (!window.FL && G.level > 1) window.FL = G.t; f++; } return { t: G.t | 0, act: G.act, st: G.stageT | 0, lv: G.level, k: G.kills, n: mx, hp: Math.round(G.hp) + '/' + Math.round(G.mhp), boss: G.boss && !G.boss.dead ? Math.round(G.boss.hp / G.boss.mhp * 100) : '', w: G.weapons.map(w => w.id.slice(0, 4) + (w.evo ? '★' : w.lv)).join(' '), ms: ((performance.now() - t0) / f).toFixed(1), over: window.OVER, coins: G.coins, st8: G.state, fl: window.FL }; });
    firstLv = r.fl; if (t % 60 === 40 || r.over || r.boss) rows.push(`${String(r.t).padStart(4)}s 幕${r.act + 1}/${r.st} Lv${r.lv} 殺${r.k} 場${r.n} 血${r.hp} 頭目${r.boss} ${r.ms}ms ${r.w}`); if (r.t > 1 && r.k === lastK && r.st8 === 'play') { rows.push('⚠ 卡住 ' + r.t + 's'); break; } lastK = r.k; if (r.over) { rows.push(r.over.win ? '★ 通關' : '✕ 倒下'); break; }
  }
  const d = await g.page.evaluate(() => '頭目 ' + BT.map(b => (b.d ? b.d.toFixed(0) + '秒' : '沒打完') + '[' + b.m.join('、') + ']').join(' ') + '\n' + (window.BAD ? '壞值 ' + JSON.stringify(BAD) + '\n' : '') + (window.LOG ? HL.slice(-14).join('\n') + '\n' : '') + `大招 ${D.game.ults} 次，平均 ${(D.game.t / Math.max(1, D.game.ults)).toFixed(0)} 秒一次\n` + '受傷 ' + Object.entries(HURT).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => k + ':' + Math.round(v)).join(' ') + '\n傷害 ' + Object.entries(D.game.dmgBy).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ':' + Math.round(v)).join(' ')); console.log(`── 第 ${k + 1} 局 技巧 ${skill}（${((Date.now() - wall) / 1000).toFixed(0)}s）首次升級 ${firstLv?.toFixed(1)}s\n${rows.join('\n')}\n${d}${g.errs.length ? '\n錯誤 ' + [...new Set(g.errs)].slice(0, 3).join('\n') : ''}`); await g.close();
};
await Promise.all(Array.from({ length: n }, (_, k) => one(k, skill > 0 ? skill : skill < 0 ? 0 : [.9, .5, .2, 0][k % 4])));

// 介面動畫連拍：node tools/ui-reel.mjs <輸出夾> <寬x高> <level|pick|evo|loot5|title> <張數> <間隔毫秒>
// 把 CSS 動畫停在指定時間點再拍，每一格都準
import { open } from './play.mjs';
const [dir, size, what, n = '10', gap = '100'] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
const g = await open({ w, h, q: 'debug&manual&pr=1', dpr: 1 });
await g.page.evaluate(() => { D.start(0); D.game.hurt = () => {}; }); await g.step(3);
await g.page.evaluate(k => { const G = D.game, P = D.ui.constructor.prototype; D.ui.level = P.level; D.ui.chest = P.chest;
  if (k === 'level' || k === 'pick') { G.pend = 1; G.levelUp(); } else if (k === 'evo') { const W = G.weapons[0]; W.lv = 9; G.give({ kind: 'p', id: W.def.need }); G.openChest({ n: 1 }); } else { const L = G.options(8).slice(0, 5); L.forEach(o => G.give(o)); G.state = 'chest'; D.ui.chest(L, () => {}); } }, what);
if (what === 'pick') { await g.page.waitForTimeout(700); await g.page.evaluate(() => { D.ui.fast = false; const st = window.setTimeout; window.setTimeout = (f, t) => t === 210 ? 0 : st(f, t); D.ui.choose(1); }); }
for (let i = 0; i < +n; i++) { await g.page.evaluate(t => { for (const a of document.getAnimations()) { a.pause(); a.currentTime = t; } }, i * +gap); await g.shot(`${dir}/${what}-${String(i).padStart(2, '0')}.jpg`); }
if (g.errs.length) console.log([...new Set(g.errs)].slice(0, 4).join('\n')); await g.close();

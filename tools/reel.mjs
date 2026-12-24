// 讓機器人真的玩到指定時間再拍：node tools/reel.mjs <輸出夾> <寬x高> <每段張數> <間隔秒> <幕:秒數[:標記]…>
import { open } from './play.mjs';
import { brain } from './brain.mjs';
const [dir, size, n, dt, ...marks] = process.argv.slice(2), [w, h] = size.split('x').map(Number), touch = w < 700, t0 = Date.now(), todo = [...marks];
const one = async m => {
  const [act, sec, tag = ''] = m.split(':'), g = await open({ w, h, q: `debug&manual&pr=${touch ? 2 : process.env.PR || 1}`, dpr: touch ? 2 : 1 });
  await g.page.evaluate(brain, [.9, false]);
  await g.page.evaluate(([a, s]) => { const G = D.game, f = G.down; G.down = function () { this.hp = this.mhp; }; void f; for (let i = 0; i < 40000 && !(G.act >= a && G.stageT >= s && G.state === 'play'); i++) D.tick(1 / 30); }, [+act, +sec]);
  await g.page.waitForTimeout(3600); await g.page.evaluate(() => { if (D.game.act) D.game.ult = Math.min(D.game.ult, 60); });
  for (let i = 0; i < +n; i++) { await g.step(+dt); await g.shot(`${dir}/${tag || 'a' + act + 's' + sec}_${i}.jpg`); }
  if (g.errs.length) console.log(m, [...new Set(g.errs)].slice(0, 3)); console.log(m, await g.page.evaluate(() => { const G = D.game; return `Lv${G.level} 場${G.enemies.length} ${G.weapons.map(w => w.id + (w.evo ? '★' : w.lv)).join(' ')}`; }), ((Date.now() - t0) / 1000 | 0) + 's'); await g.close();
};
await Promise.all([0, 1, 2].map(async () => { for (let m; (m = todo.shift());) await one(m); }));

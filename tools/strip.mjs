// 連拍一把武器的出手過程：node tools/strip.mjs <輸出夾> <幾格> <間隔秒> <武器:等級(e＝進化)…>
// 固定擺一圈敵人，等武器打出去那一刻才開始連拍，用來檢查特效的動作有沒有斷、會不會閃
import { open } from './play.mjs';
const [dir, n, dt, ...list] = process.argv.slice(2), act = +(process.env.ACT || 0), wide = process.env.WIDE, todo = [...list];
const one = async spec => {
  const [id, l = '1'] = spec.split(':'), g = await open({ w: 1200, h: 800, q: 'debug&manual&pr=1' });
  await g.page.evaluate(([id, l, act]) => {
    D.start(act); document.querySelector('#load')?.remove(); document.querySelector('#hud').style.opacity = 0; document.querySelector('#actcard').style.display = 'none'; const G = D.game; G.hurt = () => {}; D.ui.warn = () => {}; D.ui.level = (o, f) => f(o[0]); G.gain = () => {}; G.direct = () => {}; D.bot.on = true; D.bot.f = () => ({ x: 0, z: 0 });
    for (let i = 0; i < 90; i++) D.tick(1 / 60); G.weapons = []; D.hero.ribbons = []; G.level = D.hero.level = 14; G.addWeapon(id); const w = G.weapons[0]; w.t = 9; w.lv = l === 'e' ? 6 : +l; w.evo = l === 'e'; const K = [['clown', 'tang', 'crab'], ['jelly', 'squid', 'jelly'], ['lantern', 'viper', 'lantern']][act];
    G.enemies = []; for (let i = 0; i < 46; i++) { const a = i * 2.4, r = 2.2 + Math.sqrt(i) * 1.05, e = G.spawn(K[i % 3], G.hero.x + Math.cos(a) * r, G.hero.z + Math.sin(a) * r); e.hp = e.mhp = l === 'e' ? 90 : 34; e.sp *= .5; }
    for (let i = 0; i < 40; i++) D.tick(1 / 60); w.t = 0;
  }, [id, l, act]);
  await g.step(id === 'hare' ? .32 : l === 'e' && id === 'pistol' ? .55 : l === 'e' && id === 'comb' ? 1.42 : .02);
  for (let i = 0; i < +n; i++) { await g.shot(`${dir}/${id}${l}_${i}.jpg`, wide ? {} : { clip: { x: 200, y: 90, width: 800, height: 600 } }); await g.step(+dt); }
  const E = [...new Set(g.errs)].filter(e => !/404/.test(e)); if (E.length) console.log(spec, E.slice(0, 3).join('\n').slice(0, 1800)); await g.close();
};
await Promise.all([0, 1, 2, 3].map(async () => { for (let s; (s = todo.shift());) await one(s).catch(e => console.log(s, String(e).slice(0, 600))); }));

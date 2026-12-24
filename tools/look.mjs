// 擺拍：node tools/look.mjs <輸出.jpg> <幕0-2> <秒> <等級> [武器用逗號] [寬x高] [額外 JS]
import { open } from './play.mjs';
const [, , out, act = 0, sec = 3, lv = 1, wp = '', size = '1440x900', extra = '', dpr = 1] = process.argv, [w, h] = size.split('x').map(Number);
const g = await open({ w, h, q: `debug&manual&pr=${dpr}`, dpr: +dpr });
try {
  await g.page.evaluate(([act, lv, wp, extra]) => { D.start(act); const G = D.game; document.querySelector('#load')?.remove(); G.level = D.hero.level = lv; D.hero.xp = .55; G.mhp = G.hp = 9999; if (wp) { G.weapons = []; D.hero.ribbons = []; for (const s of wp.split(',')) { const [id, l = 1] = s.split(':'); G.addWeapon(id); const w = G.weapons.at(-1); if (l === 'e') { w.lv = 6; w.evo = true; D.hero.ribbons[G.weapons.length - 1].evo = true; } else w.lv = +l; } } D.ui.level = (o, f) => f(o[0]); D.ui.chest = (L, f) => f(); D.bot.on = true; D.bot.f = g => ({ x: Math.sin(g.t * .8), z: Math.cos(g.t * .63) * .8 }); eval(extra); }, [+act, +lv, wp, extra]);
  await g.step(+sec); await g.shot(out); console.log(await g.page.evaluate(() => JSON.stringify({ n: D.game.enemies.length, k: D.game.kills, t: +D.game.t.toFixed(1), calls: D.gfx.r.info.render.calls, tri: D.gfx.r.info.render.triangles })));
} catch (e) { console.log('ERR', String(e.stack || e).slice(0, 900)); }
const E = [...new Set(g.errs)].filter(e => !/404/.test(e)); if (E.length) console.log(E.slice(0, 6).join('\n--\n')); await g.close();

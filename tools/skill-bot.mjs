// 比較未點技能與點滿的同種子對局。每局重載，避免技能或局內狀態延續到下一局。
import { open } from './play.mjs';
import { brain } from './brain.mjs';
import { SKILLS } from '../src/game/skills.js';

const [pairs = 1, skill = .5, firstSeed = 7323] = process.argv.slice(2).map(Number);
async function compare(id) {
  const g = await open({ w: 1280, h: 720, q: 'debug&manual&pr=.5' });
  const page = g.page;
  try {
    for (let i = 0; i < pairs; i++) {
      const seed = firstSeed + 311 * i;
      for (const learned of [[], SKILLS[id].map(s => s.id)]) {
        await page.evaluate(([hero, learned, seed]) => {
          Math.random = () => {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            return seed / 4294967296;
          };
          D.choose(hero);
          D.save.mastery = { [hero]: { xp: Number.MAX_SAFE_INTEGER, learned } };
        }, [id, learned, seed]);
        await page.evaluate(brain, [skill, false]);
        const result = await page.evaluate(() => {
          const G = D.game;
          for (let f = 0; f < 900 * 30 && !window.OVER; f++) D.tick(1 / 30);
          if (!window.OVER) throw new Error('900 秒後仍未結算');
          return { skills: G.skills.size, seconds: Math.floor(G.t), depth: Math.round(G.m), bosses: G.bosses, win: G.win };
        });
        if (result.skills !== learned.length) throw new Error('技能數不符');
        const error = g.errs.find(e => e.includes('PAGEERR'));
        if (error) throw new Error(error);
        console.log(JSON.stringify({ id, skill, seed, ...result }));
        await page.reload();
        await page.waitForFunction(() => window.D);
      }
    }
  } finally { await g.close(); }
}

await Promise.all(Object.keys(SKILLS).map(compare));

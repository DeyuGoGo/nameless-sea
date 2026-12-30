// 組裝與主迴圈
import * as THREE from '../vendor/three.module.min.js';
import { Gfx } from './engine/gfx.js';
import { Post } from './engine/post.js';
import { Pace } from './engine/pace.js';
import { Particles } from './engine/particles.js';
import { font, take } from './engine/files.js';
import { loadModels, loadTex } from './engine/models.js';
import { Creatures } from './engine/creatures.js';
import { G, updateLights } from './engine/glsl.js';
import { World } from './world/world.js';
import { ACTS } from './world/acts.js';
import { liftAt, useTerrain } from './world/terrain.js';
import { Hero } from './game/hero.js';
import { Lady } from './game/lady.js';
import { Beasts, BEASTS } from './game/beasts.js';
import { HEROES } from './game/heroes.js';
import { Fx } from './game/fx.js';
import { Game } from './game/game.js';
import { Input } from './game/input.js';
import { Chests, Combs, causticTex } from './game/extras.js';
import { Skirt } from './game/skirt.js';
import { ENEMIES, ALL_ARMS, PASSIVES, SHOP } from './game/data.js';
import { progress, finishRun } from './game/skills.js';
import { UI } from './ui/ui.js';
import { Gauge } from './ui/pick.js';
import { KeyArt } from './ui/keyart.js';
import { preload } from './ui/cards.js';
import { Sound } from './audio/sound.js';
const Q = new URLSearchParams(location.search), debug = Q.has('debug'), KEY = 'nameless-sea';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const save = { coins: 0, up: {}, deep: 0, mute: false, shake: true, ...load() }, store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { console.warn('存檔失敗', e); } };
const bar = document.querySelector('#load i'), url = p => new URL('../assets/' + p, import.meta.url).href;
async function boot() {
  const props = [...new Set(ACTS.flatMap(a => [...a.props, ...a.small].map(p => p.m)))], names = [...ENEMIES.map(e => e.model), ...props, 'chest', 'hero0', 'hero1', 'hero2', 'hero3', 'horse0', 'horse1', 'lady0', 'lady1', 'lady2', 'lady3', ...BEASTS], total = names.length + 14; let n = 0; const step = () => { bar.style.width = ++n / total * 100 + '%'; };
  const T = async (p, o) => { const t = await loadTex(url(p), o); step(); return t; };
  const [models, reef, ruin, vent, c0, c1, c2, w0, w1, w2, cape, fx, fx2, key] = await Promise.all([loadModels(names, step), T('tex/ground-reef.webp', { repeat: true }), T('tex/ground-ruin.webp', { repeat: true }), T('tex/ground-vent.webp', { repeat: true }), T('tex/cliff-reef.webp', { repeat: true }), T('tex/cliff-ruin.webp', { repeat: true }), T('tex/cliff-vent.webp', { repeat: true }), T('tex/weeds-reef.webp'), T('tex/weeds-ruin.webp'), T('tex/weeds-vent.webp'), T('tex/cape.webp'), T('tex/fx.png', { linear: true }), T('tex/fx2.webp', { linear: true }), KeyArt.load().then(k => (step(), k)), font('Anton', url('fonts/anton.woff2'), '0123'), ...['logo', 'btn', 'btn2'].map(n => take(url(`ui/${n}.webp`), 'blob'))]); // 最後三張是標題一出現就要用的
  ACTS.forEach((_, i) => useTerrain(i)); useTerrain(0); // 三關地形先算好，換關才不會頓
  const canvas = document.querySelector('#c'), gfx = new Gfx(canvas), post = new Post(gfx), sfx = new Sound(); G.uCaustic.value = causticTex();
  const world = new World(gfx, models, { 'ground-reef': reef, 'ground-ruin': ruin, 'ground-vent': vent, 'cliff-reef': c0, 'cliff-ruin': c1, 'cliff-vent': c2, weeds: [w0, w1, w2] }, post), parts = new Particles(gfx.scene, fx, fx2), ui = new UI(sfx), fxs = new Fx(gfx, parts, post); let hero = new Hero(gfx, { cape, heads: [0, 1, 2, 3].map(i => models['hero' + i]) });
  const crowd = Object.fromEntries(ENEMIES.map(e => [e.id, new Creatures(gfx, models[e.model], e)]));
  const game = new Game({ gfx, post, world, hero, ui, fx: fxs, sfx, music: sfx.music, crowd, beasts: new Beasts(gfx, models), chests: new Chests(gfx, models.chest), combs: new Combs(gfx), skirt: new Skirt(gfx, cape) });
  ui.art = key; ui.game = game; ui.names = Object.fromEntries([...ALL_ARMS, ...PASSIVES].map(v => [v.id, v.name])); ui.facts = Object.fromEntries([...ALL_ARMS, ...PASSIVES].map(v => [v.id, [v.name, v.fact]]));
  const cast = { octo: hero, horse: new Lady(gfx, models) }, gauge = new Gauge();
  /** 換主角 */
  const choose = id => { for (const k in cast) { cast[k].kit = HEROES[k]; cast[k].show(k === id); } hero = game.hero = cast[id]; ui.dress(hero.kit); save.hero = id; store(); }; choose(cast[save.hero] ? save.hero : 'octo');
  const start = (act = 0) => { game.meta = save.up; game.start(act, progress(save, hero.kit.id).known); ui.clear(); ui.hideTitle(); ui.hud(true); sfx.unlock(); };
  const buy = id => { const s = SHOP.find(v => v.id === id), l = save.up[id] || 0, c = s.cost * (l + 1); if (l >= s.max || save.coins < c) return false; save.coins -= c; save.up[id] = l + 1; store(); return true; };
  const title = () => { game.reset(); game.state = 'title'; game.act = 0; world.mood(0); world.float(); ui.clear(); ui.hud(false); ui.title(save, ui.onPlay, buy); sfx.music.title(); };
  ui.save = save; ui.store = store;
  ui.onPlay = id => { document.querySelector('#over').hidden = true; choose(id); start(); };
  ui.onOver = g => { const result = finishRun(save, g); store(); return result; }; ui.onAgain = () => start(); ui.onHome = title;
  const opt = { get mute() { return save.mute; }, get shake() { return save.shake; }, toggleMute() { save.mute = !save.mute; sfx.mute(save.mute); store(); }, toggleShake() { save.shake = !save.shake; gfx.shakeOn = save.shake ? 1 : 0; store(); } }; sfx.mute(save.mute); gfx.shakeOn = save.shake ? 1 : 0;
  const pause = () => { if (game.state !== 'play') return; game.state = 'pause'; sfx.music.duck(1e9); ui.pause(game, () => { game.state = 'play'; sfx.music.unduck(); }, () => { sfx.music.unduck(); game.state = 'over'; game.overT = 9; game.win = false; game.quit = true; game.shown = true; ui.over(game); }, opt); };
  const input = new Input(canvas, { playing: () => game.state === 'play', dash: () => game.dash(), ult: () => game.castUlt(), pause, blur: () => { if (!debug) pause(); } });
  document.querySelector('#pauseB').onclick = pause; document.querySelector('#dashB').onclick = () => game.dash(); document.querySelector('#ultB').onclick = () => game.castUlt();
  const v = new THREE.Vector3(); let cap = 1, pr = 1, weak = false;
  // 解析度最多 2 倍、總共 420 萬像素。夠細就不做多重取樣，改用後製修邊
  const full = () => Math.min(devicePixelRatio || 1, Q.has('pr') ? +Q.get('pr') : Math.min(2, Math.sqrt(4.2e6 / (innerWidth * innerHeight))));
  const multi = () => !weak && pr < 1.5 && innerWidth * innerHeight * pr * pr < 2.4e6;
  const size = () => { if (innerWidth !== gfx.w || innerHeight !== gfx.h) { const k = pr / cap; cap = full(); pr = cap * k; } if (gfx.size(innerWidth, innerHeight, pr)) post.size(multi()); };
  // 降的順序：先關多重取樣，再降解析度，最後關細影子
  const pace = new Pace({
    lower() { weak = true; if (post.aa) post.size(false); else if (pr > .8) pr = Math.max(.8, pr * .85); else gfx.lite = true; },
    raise() { if (pr < cap) { pr = Math.min(cap, pr * 1.1); cap *= .98; } },
    reset() { weak = gfx.lite = false; pr = cap = full(); gfx.size(innerWidth, innerHeight, pr); post.size(multi()); }
  });
  let time = 0; const tick = raw => {
    size(); if (!bot.on) { gfx.screen(v, hero.x, 1, hero.z); const i = input.read((v.x * .5 + .5) * innerWidth, (.5 - v.y * .5) * innerHeight); game.input = i; } else game.input = bot.f(game); if (!Number.isFinite(game.input.x + game.input.z)) game.input = { x: 0, z: 0 };
    const dt = game.update(raw); time += dt; G.uTime.value = time; G.uSee.value = .82 + .18 * hero.cape.len / 2.4; const still = game.state === 'title' ? 0 : 1; gfx.follow(hero.x, hero.z, hero.vx * still, hero.vz * still, raw, time); world.update(gfx.focus.x, gfx.focus.z, gfx.base, dt); G.uHero.value.set(hero.x, 1 + liftAt(hero.x, hero.z), hero.z); { const W = gfx.w * gfx.pr, H = gfx.h * gfx.pr; gfx.screen(v, hero.x, hero.by + .55 * hero.size, hero.z + .3); G.uFace.value.set((v.x * .5 + .5) * W, (v.y * .5 + .5) * H, H / gfx.dist / gfx.zoom * 1.35 * hero.size, .05); }
    fxs.update(dt, hero.x, hero.z); parts.update(dt, gfx.cam); updateLights(dt); post.update(dt); if (game.state !== 'title') { ui.frame(game, raw); gauge.frame(game); } else key.frame(raw); sfx.tick?.(raw);
  };
  const draw = () => post.render(time), bot = { on: false, f: () => ({ x: 0, z: 0 }) };
  size(); fxs.v.warm(gfx.r, gfx.cam); title(); preload([...new Set(Object.values(HEROES).flatMap(h => [h.pick, h.tall]))].map(n => url(`ui/${n}.webp`))); tick(.016); draw(); history.replaceState(null, ''); /* 開起來了，重來的次數歸零（index.html） */ { const l = document.querySelector('#load'); l.style.opacity = 0; l.style.pointerEvents = 'none'; setTimeout(() => l.remove(), 700); }
  if (debug) window.D = { game, gfx, post, world, ui, fx: fxs, parts, sfx, save, start, title, tick, draw, bot, THREE, G, get hero() { return hero; }, choose, manual: Q.has('manual') };
  if (Q.has('manual')) return;
  let last = performance.now(), warm = 0; const loop = now => {
    const raw = Math.min(.1, (now - last) / 1000); last = now; requestAnimationFrame(loop); if (document.hidden) return; tick(raw); if (game.state !== 'title') { draw(); pace.tick(raw); } else if (warm < 40) { warm++; draw(); } // 標題蓋住整個畫面，後面的海底不用畫
  }; requestAnimationFrame(loop);
}
boot().catch(e => { console.error(e); const l = document.querySelector('#load'); if (l) { l.classList.add('err'); l.querySelector('p').textContent = '載入失敗：' + e.message + '。請重新整理再試一次。'; } });

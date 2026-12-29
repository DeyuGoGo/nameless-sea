// 遊戲核心：狀態、敵人、投射物、撿拾、升級、關卡節奏
import { rnd, TAU, clamp, damp, pick, easeOut, seaH, lerp, smooth } from '../util.js';
import { C } from '../engine/particles.js';
import { G as LG, clearLights } from '../engine/glsl.js';
import { ACTS } from '../world/acts.js';
import { STAGE_T, HERO, HARD, TRAIL, ENEMIES, EID, ARMS, ALL_ARMS, PASSIVES, STAGES, TIERS, need, MAX_W, MAX_P, WLV, PLV } from './data.js';
import { AI, turn } from './ai.js';
import { act, armCut, lamp, worn } from './boss.js';
import { FIRE, WDEF, stat } from './weapons.js';
import { Grid } from './grid.js';
import { ultOff } from './ult.js';
import { sink, sinkReset } from './depth.js';
import { aimHook, hooked } from './hook.js';
import { LOOK } from './strikes.js';
import { trans, LAND } from './fall.js';
import { liftAt } from '../world/terrain.js';
import { Deep, swirl } from '../world/deep.js';
import { Stalk } from './stalk.js';
/** 頭目登場：總長、幾秒時撞破地面；leapY＝衝出洞口的高度 */
const RISE = 1.45, HIT = .82, leapY = r => { const q = clamp((HIT - r) / HIT); return q < .5 ? lerp(-14, 3.6, easeOut(q / .5)) : lerp(3.6, 0, smooth(.5, 1, q)); };
const PDEF = Object.fromEntries(PASSIVES.map(p => [p.id, p]));
export class Game {
  constructor(sys) { Object.assign(this, sys); this.grid = new Grid(); this.deep = new Deep(); this.stalk = new Stalk(); this.input = { x: 0, z: 0 }; this.meta = {}; this.reset(); this.state = 'title'; }
  reset(skills = new Set()) {
    this.skills = skills; this.wake = false; this.boxHp = 0; this.rescueAct = -1; this.reward = null; this.bosses = 0; this.quit = this.shown = this.win = false;
    this.beasts.clear(); this.stalk.reset();
    Object.assign(this, { t: 0, stageT: 0, act: 0, kills: 0, coins: 0, combo: 0, comboT: 0, best: 0, enemies: [], dying: [], gems: [], items: [], shots: [], eshots: [], zones: [], waves: [], lobs: [], haz: [], ghosts: [], mire: 0, clearT: 0, timers: [], level: 1, xp: 0, ult: 0, ulting: 0, boss: null, bossOn: false, boss2: 0, acc: 0, evi: 0, stopT: 0, stopWait: 0, slow: 1, slowT: 0, dashT: 0, dashCd: 0, dashFull: 1, inv: 0, weapons: [], passives: [], pend: 0, revived: false, dmgBy: {}, dark: 0, darkK: 0, overT: 0, transT: -1, rerolls: 1 + (this.meta.reroll || 0), taken: 0, ults: 0, lastHurt: -9, heartT: 0, facts: new Set() });
    const h = this.hero; h.level = 1; h.xp = 0; h.ribbons = []; h.capeK = 1; h.lift = 0; h.size = 1; h.front = 0; h.vx = h.vz = 0; h.cape.init = false; h.warm = 0; this.calc(); this.hp = this.mhp; this.fx.clear(); this.fx.p.clear(); clearLights(); for (const w of this.weapons) w.dec = null; this.deep.reset(); LG.uFall.value.set(0, 0, 0, 0); LG.uPit.value.set(0, 0, 0, 0); LG.uFoeK.value.set(1, 1); ultOff(this); h.up = h.flip = 0; h.lean = [0, 0, 0, 0]; this.world.arena = 0; this.gfx.bx = this.gfx.bz = 0; h.swarm = []; h.heave = 0; sinkReset(this);
  }
  calc() {
    const m = this.meta, P = { dmg: 1 + (m.dmg || 0) * .05, cd: 1, area: 1, hp: HERO.hp + (m.hp || 0) * 10, regen: 0, crit: .05, armor: 0, xp: 1 + (m.xp || 0) * .05, spd: 1 + (m.spd || 0) * .03, pick: 1 + (m.pick || 0) * .12, revive: 0 };
    P.hp += this.boxHp;
    if (this.skills.has('silk')) P.hp += 30;
    if (this.skills.has('court')) P.dmg += .08 * this.weapons.length;
    for (const p of this.passives || []) for (const k in p.def.s) P[k] += (k === 'cd' ? -1 : 1) * p.def.s[k] * p.lv;
    if (this.skills.has('tempo')) P.cd *= .85;
    if (this.skills.has('shell')) P.armor = 1 - (1 - P.armor) * .85;
    P.hp += (this.level || 1) - 1; const old = this.mhp || P.hp; this.P = P; this.mhp = P.hp; if (this.hp !== undefined && P.hp > old) this.hp += P.hp - old;
  }
  /** 開場也是從上面掉下來 */
  start(act = 0, skills) {
    this.reset(skills); this.state = 'trans'; this.first = true; this.transT = LAND; this.act = act;
    this.world.mood(act); this.world.float();
    const kit = this.hero.kit; this.arms = ARMS[kit.id]; this.addWeapon(kit.weapon);
    if (this.skills.has('twins')) this.weapons[0].lv = 2;
    this.ult = this.skills.has('rally') ? 100 : this.skills.has('moon') ? 50 : 0;
    this.hero.teleport(0, 0); this.gfx.snap(0, 0); this.gfx.zoom = 1.4; this.gfx.zoomGoal = 1;
    if (!act) this.later(.5, () => this.ring('clown', 9, 7.5));
  }
  // ── 查詢
  near(x, z, r, f) { this.grid.each(x, z, r, f); }
  closest(x, z, r) { let b = null, bd = 1e9; this.near(x, z, r, (e, d) => { if (d < bd) { bd = d; b = e; } }); return b; }
  closestN(x, z, r, n) { const L = []; this.near(x, z, r, (e, d) => L.push([d, e])); return L.sort((a, b) => a[0] - b[0]).slice(0, n).map(v => v[1]); }
  random(r) { const L = []; this.near(this.hero.x, this.hero.z, r, e => L.push(e)); return L.length ? pick(L) : null; }
  dense(r) { let b = null, bs = 0; for (let i = 0; i < 9; i++) { const e = this.random(r); if (!e) return null; let s = e.boss ? 12 : e.elite ? 4 : 0; this.near(e.x, e.z, 2, () => s++); if (s > bs) { bs = s; b = e; } } return b; }
  later(t, f) { this.timers.push({ t, f }); }
  /** 打中停一下。小的停頓至少隔 0.8 秒，不然幾把武器輪流停會像卡頓 */
  stop(t) { if (t < .06) { if (this.stopWait > 0) return; this.stopWait = 3; } this.stopT = Math.max(this.stopT, t); }
  banner(a, b) { this.ui.banner(a, b); }
  darken(k) { this.dark = k; }
  // ── 生成
  spawn(id, x, z, o = {}) {
    const d = ENEMIES[EID[id]], el = o.elite, min = (this.act * STAGE_T + this.stageT) / 60 * 1.42, k = d.boss ? HARD.boss : (q => HARD.hp + q * HARD.grow + q * q * HARD.late)(Math.min(min, .6 + this.level * .21)); /* 等級落後時敵人的血也跟著少漲，才追得回來 */ const e = { ...PROTO, id, d, ai: d.ai, x, z, y: d.y * (d.boss || el || d.y < .8 ? 1 : pick([.78, 1, 1, 1.42])), r: d.r * (el ? 1.7 : 1), sc: d.size * (el ? 1.75 : d.boss ? 1 : rnd(.86, 1.17)), hp: d.hp * k * (el ? 22 : 1), sp: d.spd * (HARD.spd + HARD.rush * clamp(min / 1.4)) * (el ? .95 : rnd(.86, 1.16)) * (1.06 + Math.min(.30, min * .022)), dmg: d.dmg * (HARD.dmg + min * HARD.sting) * (el ? 1.5 : 1), mass: d.mass * (el ? 9 : 1), ph: rnd(100), yaw: rnd(TAU), flat: d.swim === 'ray' || d.swim === 'turtle' || d.swim === 'crab', elite: el, boss: d.boss, heavy: d.boss || d.part, lead: Math.random() < .12 ? rnd(.3, .6) : 0, keep: rnd(...TRAIL.keep), guard: 1, born: 0, a: o.a, k: undefined, dive: o.dive || 0 }; e.mhp = e.hp; this.enemies.push(e); return e;
  }
  /** 畫面外圍一圈的位置 */
  edge(a = rnd(TAU)) { const c = Math.cos(a), s = Math.sin(a), k = 1.10 / Math.max(Math.abs(c), Math.abs(s)); const h = this.hero, [x, z] = this.gfx.ground(c * k, -s * k); return [clamp(x, h.x - FAR_X, h.x + FAR_X), Math.max(z, h.z - FAR_Z)]; }
  /** 她往哪游，敵人就多半從那個方向出現，不能只顧著往前跑 */
  ahead() { const h = this.hero; return Math.hypot(h.vx, h.vz) > 3 && Math.random() < HARD.block ? Math.atan2(h.vz, h.vx) + rnd(-.85, .85) : rnd(TAU); }
  /** 敵人從哪進場：三成多從附近的海溝竄上來，其餘從畫面外游進來 */
  enter(a) { const h = this.hero, D = this.world.deeps; if (D.length && Math.random() < .36) for (let k = 0; k < 6; k++) { const [x, z] = pick(D), l = Math.hypot(x - h.x, z - h.z); if (l > 4.5 && l < 15) return [x, z, 1]; } return [...this.edge(a), 0]; }
  ring(id, n, r) { const h = this.hero; for (let i = 0; i < n; i++) { const a = i / n * TAU, [x, z] = r ? [h.x + Math.cos(a) * r, h.z + Math.sin(a) * r] : this.edge(a); const e = this.spawn(id, x, z); e.sp *= .8; if (r) this.fx.p.add({ cell: C.bubble, x, y: 1, z, s: 1, grow: .6, life: .4, c: [.8, 1, 1.1] }); } }
  event(ev) { const [, k, id, n] = ev; if (k === 'ring') { this.ring(id, n); this.ui.warn('被包圍了'); } else if (k === 'elite') { const [x, z] = this.edge(); this.spawn(id, x, z, { elite: 1 }); this.ui.warn('菁英來了'); this.sfx.play('alert', .6); } else if (k === 'hunt') { const h = this.hero, a = Math.hypot(h.vx, h.vz) > 2 ? Math.atan2(h.vz, h.vx) : rnd(TAU); for (let i = 0; i < n; i++) { const [x, z] = this.edge(i % 2 ? a + Math.PI + rnd(-.4, .4) : a + (i % 4 ? .8 : -.8)), e = this.spawn(id, x + rnd(-2.5, 2.5), z + rnd(-2.5, 2.5)); e.ai = 'hunt'; e.hunt = 16; e.hp = e.mhp = e.hp * 1.6; e.sp = rnd(7.6, 9.2); } this.ui.warn('有一群盯上你了'); this.sfx.play('alert', .6); } else if (k === 'stream') { const a = rnd(TAU), h = this.hero, px = -Math.sin(a), pz = Math.cos(a), big = id === 'oarfish'; for (let i = 0; i < n; i++) { const w = big ? (i - (n - 1) / 2) * 5 : rnd(-4.5, 4.5), b = 17 + (big ? i * 2 : rnd(0, 9)); const e = this.spawn(id, h.x - Math.cos(a) * b + px * w, h.z - Math.sin(a) * b + pz * w); e.ai = 'glide'; e.a = a + rnd(-.05, .05); e.sp = Math.max(e.sp * 1.7, 6); } this.ui.warn('魚群衝過來了'); this.sfx.play('alert', .5); } }
  eshot(x, z, a, v, dmg, o) { if (this.eshots.length < 220) this.eshots.push({ x, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, dmg, t: 0, a, ...o }); }
  shot(o) { const s = { t: 0, hit: new Set(), ...o }; this.shots.push(s); return s; }
  zone(o) { this.zones.push({ t: 0, tick: 0, ...o }); }
  wave(x, z, R, life, dmg, c, look) { this.waves.push({ x, z, R, life, dmg, c, look, src: this.src, t: 0, hit: new Set() }); }
  lob(x0, z0, x1, z1, T, c, f) { this.lobs.push({ x0, z0, x1, z1, T, c, f, t: 0 }); }
  // ── 傷害
  hit(e, dmg, kx, kz, kb, o = {}) {
    if (e.dead) return;
    if ((e.boss || e.elite) && this.skills.has('slayer')) dmg *= 1.30;
    if (e.boss && this.skills.has('siege')) dmg *= 1.25;
    const crit = Math.random() < this.P.crit, v = dmg * e.guard * (e.boss ? worn(e) : 1) * rnd(.9, 1.1) * (crit ? 2.1 : 1); e.hp -= v; if (this.t - (e.ft || -9) > (e.boss ? .3 : .16)) { e.flash = e.boss ? .16 : o.quiet ? .22 : this.t - (e.ft || -9) > .5 ? .75 : .30; e.ft = this.t; } if (kb && !e.heavy) { const l = Math.hypot(kx, kz) || 1, k = kb * 1.35 / Math.sqrt(e.mass) * (this.t < e.firm ? HARD.firm : 1); if (!(this.t < e.firm)) e.firm = this.t + HARD.brace; e.vx += kx / l * k; e.vz += kz / l * k; e.kx = kx / l; e.kz = kz / l; e.kf = Math.min(15, 4 + kb * .75); e.stun = Math.min(.25, .05 + k * .015); } if (!e.boss) { e.sq = -.30; e.sv = 0; }
    if (this.src) this.dmgBy[this.src] = (this.dmgBy[this.src] || 0) + Math.min(v, Math.max(0, e.hp + v)); // 只算真的打掉的血
    this.fx.num.stack(e, v, crit, o.quiet);
    if (!o.quiet) { this.fx.hit(e.x + rnd(-.2, .2), e.y + .15, e.z + .2, crit ? [2.6, 1.0, .25] : HITC[this.src] || HITC.def, crit ? 1.35 : .85, Math.atan2(kz, kx)); this.sfx.play(crit ? 'crit' : 'hit', crit ? .5 : .32, rnd(.9, 1.15)); } if (e.hp <= 0) this.kill(e);
  }
  kill(e, noDrop) {
    if (e.dead) return; e.dead = true; e.dis = .001; const big = e.boss || e.elite, s = Math.sqrt(e.r * 1.7); const F = big ? 0 : (e.kf || 0) * rnd(.7, 1.2); e.dvx = e.vx * .9 + (e.kx || 0) * F; e.dvz = e.vz * .9 + (e.kz || 0) * F; e.dvy = big ? 0 : F * .34; e.spin = rnd(-1, 1) * (6 + F * .9); e.white = .034; this.dying.push(e); this.fx.pop(e.x, e.y, e.z, e.d.burst, s * (big ? 1.8 : 1)); this.sfx.play('pop', .30, rnd(.8, 1.3)); this.kills++; this.combo++; this.comboT = 2.2; this.best = Math.max(this.best, this.combo); if (!this.ulting) this.ult = Math.min(100, this.ult + (big ? 15 : (this.ults ? HARD.ult : .5) / (1 + this.act * .55)) * (1 + (this.meta.ult || 0) * .08));
    if (this.skills.has('mend') && this.kills % 150 === 0 && this.state === 'play') this.heal(2);
    if (this.combo && this.combo % 100 === 0) this.ui.combo(this.combo); if (noDrop) return; this.gem(e.x, e.z, e.d.xp * (e.elite ? 12 : 1)); if (Math.random() < .013) { const heart = Math.random() < .62; if (!heart || this.t > this.heartT) { this.item(heart ? 'heart' : 'magnet', e.x, e.z); if (heart) this.heartT = this.t + HARD.heart; } } if (Math.random() < .05) this.item('coin', e.x + .4, e.z);
    if (e.elite) { this.item('chest', e.x, e.z); for (let i = 0; i < 6; i++) this.item('coin', e.x + rnd(-1.5, 1.5), e.z + rnd(-1.5, 1.5)); this.stop(.07); this.gfx.shake(.4); this.fx.boom(e.x, 1.1, e.z, 2.6, e.d.burst); } if (e.boss) this.bossDown(e); if (e.d.part) armCut(this, e);
  }
  gem(x, z, v) { for (let i = this.gems.length - 1, n = 0; i >= 0 && n < 70; i--, n++) { const g = this.gems[i]; if (!g.on && Math.abs(g.x - x) < .8 && Math.abs(g.z - z) < .8) { g.v += v; g.tier = g.v >= 25 ? 2 : g.v >= 5 ? 1 : 0; g.pop = .3; return; } } while (v > 0) { const t = v >= 25 ? 2 : v >= 5 ? 1 : 0, n = TIERS[t].v; v -= n; if (this.gems.length > 520) { const g = this.gems[Math.random() * this.gems.length | 0]; g.v += n; g.tier = g.v >= 25 ? 2 : g.v >= 5 ? 1 : 0; } else this.gems.push({ x: x + rnd(-.4, .4), z: z + rnd(-.4, .4), v: n, tier: t, t: rnd(10), on: 0, pop: 0 }); } }
  item(k, x, z) { this.items.push({ k, x, z, t: 0, on: 0 }); }
  /** sure：剛被小魚碰過的那一點無敵擋不掉，只有衝刺和大招躲得掉 */
  hurt(d, sure) { const soft = sure && this.t - this.lastHurt < .5 && this.dashFull - this.dashCd > .36; if (this.inv > 0 && !soft || this.state !== 'play' || this.ulting) return; d *= 1 - Math.min(.6, this.P.armor); this.hp -= d; this.taken += d; this.inv = this.skills.has('shell') ? .8 : .45; this.lastHurt = this.t; const h = this.hero; h.flash = .55; h.setMood('hurt', .3); h.sq = -.2; this.gfx.shake(.36); this.post.u.uHurt.value = .8; this.post.u.uCa.value = 1; this.stop(.045); this.sfx.play('hurt', .8); this.fx.num.self(h, d); this.combo = 0; if (this.hp <= 0) this.down(); }
  heal(v, quiet) { if (v <= 0 || this.hp >= this.mhp) return; this.hp = Math.min(this.mhp, this.hp + v); if (!quiet) this.fx.num.add(this.hero.x, 2.6, this.hero.z, v, 2, 1.2); }
  down() {
    const h = this.hero; if (this.P.revive && !this.revived) { this.revived = true; this.hp = this.mhp * .6; this.inv = 2.5; this.ui.banner('復活', '燈塔水母救你一次，這局用完了'); this.sfx.play('revive'); this.wave(h.x, h.z, 11, .6, 200, [1.8, .5, .9]); this.fx.boom(h.x, 1, h.z, 4, [1.8, .5, .9]); this.stop(.12); return; }
    if ((this.skills.has('veil') && this.rescueAct < 0) || (this.skills.has('guard') && this.rescueAct !== this.act)) {
      const veil = this.skills.has('veil');
      this.rescueAct = this.act; this.hp = this.mhp * (veil ? .35 : .5); this.inv = 2; this.lastHurt = -9;
      this.ui.banner(veil ? '蛻身' : '貼身護衛', veil ? '復活了！這局只能用一次' : '復活了！這關只能用一次');
      this.sfx.play('revive'); this.fx.boom(h.x, 1, h.z, 4, [1.8, 1.2, .5]); this.stop(.12); return;
    }
    this.hp = 0; this.state = 'over'; this.overT = 0; this.win = false; h.setMood('hurt', 99); this.sfx.play('down'); this.gfx.zoomGoal = .62; this.post.u.uImpact.value = 1; this.music?.stop(2);
  }
  // ── 武器與升級
  addWeapon(id) { const w = { id, def: WDEF[id], lv: 1, evo: false, t: .3 }; this.weapons.push(w); if (this.skills.has('court')) this.calc(); this.hero.ribbons[this.weapons.length - 1] = { c: w.def.c.map(v => v * .8), evo: false }; }
  give(o) { if (o.kind === 'w') { const w = this.weapons.find(v => v.id === o.id); w ? w.lv++ : this.addWeapon(o.id); } else if (o.kind === 'p') { const p = this.passives.find(v => v.id === o.id); p ? p.lv++ : this.passives.push({ id: o.id, def: PDEF[o.id], lv: 1 }); this.calc(); } else if (o.kind === 'evo') { const w = this.weapons.find(v => v.id === o.id); w.evo = true; w.t = 0; w.on = 0; const r = this.hero.ribbons[this.weapons.indexOf(w)]; r.evo = true; if (w.dec) w.dec.kill = true; } else if (o.kind === 'heal') this.heal(40); else if (o.kind === 'coin') this.coins += 25; this.facts.add(o.id); }
  options(n = 3) {
    const L = []; for (const d of this.arms) { const w = this.weapons.find(v => v.id === d.id); if (w ? w.lv < WLV : this.weapons.length < MAX_W) L.push({ kind: 'w', id: d.id, def: d, lv: w ? w.lv + 1 : 1, w: w ? 1.5 : this.weapons.length < 3 ? 1.3 : .9 }); }
    for (const d of PASSIVES) { const p = this.passives.find(v => v.id === d.id), k = this.weapons.some(v => v.def.need === d.id); if (p ? p.lv < PLV : this.passives.length < MAX_P) L.push({ kind: 'p', id: d.id, def: d, lv: p ? p.lv + 1 : 1, w: (p ? 1 : .8) * (k ? 1.5 : 1) }); }
    const out = []; while (out.length < n && L.length) { let r = Math.random() * L.reduce((s, v) => s + v.w, 0), i = 0; while (i < L.length - 1 && (r -= L[i].w) > 0) i++; out.push(L.splice(i, 1)[0]); } if (!out.length) out.push({ kind: 'heal', id: 'heal' }, { kind: 'coin', id: 'coin' }); return out;
  }
  evoReady() { return this.weapons.filter(w => !w.evo && w.lv >= WLV && this.passives.some(p => p.id === w.def.need)); }
  gain(v) { this.xp += v * this.P.xp; while (this.xp >= need(this.level)) { this.xp -= need(this.level); this.level++; this.pend++; this.calc(); } this.hero.level = this.level; this.hero.xp = this.xp / need(this.level); }
  levelUp() { const h = this.hero; this.state = 'level'; h.burst = 1.2; h.setMood('joy', .4); this.sfx.play('level'); this.fx.p.add({ cell: C.magic, x: h.x, y: seaH(h.x, h.z) + .15, z: h.z, s: 2, grow: 2.4, life: .8, flat: 1, spin: 1.5, c: [1.8, 1.0, 1.5] }); this.near(h.x, h.z, 4.5, e => { if (!e.boss) { const l = Math.hypot(e.x - h.x, e.z - h.z) || 1; e.vx += (e.x - h.x) / l * 13 / Math.sqrt(e.mass); e.vz += (e.z - h.z) / l * 13 / Math.sqrt(e.mass); e.stun = .3; } }); this.ui.level(this.options(3), o => { this.give(o); this.pend--; if (this.pend > 0) this.levelUp(); else { this.state = 'play'; this.inv = Math.max(this.inv, .5); } }); }
  openChest(i) {
    if (this.skills.has('treat')) {
      this.boxHp = Math.min(100, this.boxHp + 10); this.calc(); this.heal(30);
    }
    const evo = this.evoReady(), L = []; this.state = 'chest'; if (evo.length) { const w = evo[0], o = { kind: 'evo', id: w.id, def: w.def }; this.give(o); L.push(o); } const r = Math.random(), n = Math.max(L.length ? 0 : 1, r < .08 ? 5 : r < .34 ? 3 : 1) - L.length; for (let k = 0; k < n; k++) { const pool = this.options(8).filter(o => o.lv > 1 || o.kind === 'heal' || o.kind === 'coin'), o = pool.length ? pool[0] : this.options(1)[0]; if (!o) break; this.give(o); const same = L.find(v => v.kind === o.kind && v.id === o.id && o.kind !== 'heal'); if (same) { same.lv = o.lv; same.n = (same.n || 1) + 1; } else L.push(o); } this.coins += 10 + n * 8; this.sfx.play('chest'); this.hero.setMood('joy', .5); this.ui.chest(L, () => { this.state = 'play'; this.inv = Math.max(this.inv, .7); if (L[0].kind === 'evo') { const c = L[0].def.c.map(v => v * 1.6 + .1); this.wave(this.hero.x, this.hero.z, 13, .6, 150, c); LOOK.evolve(this, c); this.gfx.shake(.9); this.stop(.06); } }); void i; }
  dash() { if (this.dashCd > 0 || this.state !== 'play' || this.ulting) return; const h = this.hero, i = this.input, l = Math.hypot(i.x, i.z), q = h.kit.id === 'horse' ? aimHook(this) : null; let dx = i.x, dz = i.z; if (q) { dx = q.dx; dz = q.dz; } else if (l < .1) { const a = Math.hypot(h.vx, h.vz) > .5 ? Math.atan2(h.vz, h.vx) : Math.PI / 2 - h.yaw; dx = Math.cos(a); dz = Math.sin(a); } else { dx /= l; dz /= l; } this.dashT = q ? q.T : HERO.dashT; this.dashV = q ? q.v : HERO.dashV; this.dashCd = this.dashFull = HERO.dashCd * (1 - (this.meta.dash || 0) * .07); this.inv = Math.max(this.inv, .34); if (q) hooked(this, q); this.wake = this.skills.has('wake'); this.dx = dx; this.dz = dz; h.sq = .34; this.sfx.play('dash', .7); for (let k = 0; k < 11; k++) this.fx.p.add({ cell: C.ink, x: h.x + rnd(-.4, .4), y: rnd(.6, 1.5), z: h.z + rnd(-.4, .4), vx: -dx * rnd(1, 5) + rnd(-1.5, 1.5), vz: -dz * rnd(1, 5) + rnd(-1.5, 1.5), drag: 3, s: rnd(.8, 1.7), grow: .9, life: rnd(.4, .8), rot: rnd(TAU), spin: rnd(-1, 1), c: [.13, .02, .09], a: .8, add: 0 }); this.near(h.x, h.z, 2.2, e => this.hit(e, 8 * this.P.dmg, e.x - h.x, e.z - h.z, 9)); }
  castUlt() {
    if (this.ult < 100 || this.state !== 'play' || this.ulting) return;
    this.ults++; this.hero.kit.cast(this);
    if (this.skills.has('tide') || this.skills.has('feast')) {
      this.heal(this.skills.has('tide') ? 12 : this.mhp * .3);
    }
  }
  // ── 關卡
  bossIn() {
    if (this.skills.has('moon')) this.ult = Math.min(100, this.ult + 50);
    const id = STAGES[this.act].boss, h = this.hero, d = ENEMIES[EID[id]], x = d.giant ? h.x : h.x + rnd(-4, 4), z = h.z - (d.giant ? 11.5 : 6.5); this.bossOn = true; this.eshots = []; this.inv = Math.max(this.inv, 3.4); this.ui.hush(); const e = this.boss = this.spawn(id, x, z); e.sp = d.spd; e.sc = d.size; e.rise = RISE; e.yaw = x > h.x ? Math.PI : 0; LG.uPit.value.set(x, z, .01, 13);
    if (this.enemies.length > 60) for (const o of this.enemies) if (!o.boss && Math.random() < .55 && Math.hypot(o.x - h.x, o.z - h.z) > 9) o.gone = true; this.near(x, z, 5.5, o => { if (!o.boss) this.kill(o); }); this.sfx.play('boss'); this.music?.boss(true); this.gfx.shake(.45); this.gfx.zoomGoal = this.gfx.bossZoom * d.zoom;
  }
  /** 地面先隆隆響、冒泡泡，接著被撞出一個大洞，牠從洞裡衝出來 */
  emerge(e, dt) {
    const b = e.rise, r = e.rise = b - dt, P = LG.uPit.value, p = this.fx.p, A = ACTS[this.act], dust = [A.warm[0] * .5, A.warm[1] * .5, A.warm[2] * .5], t = v => b > v && r <= v; P.z = Math.max(.01, (e.d.giant ? 9 : 6.4) * easeOut(clamp((HIT - r) / .28)));
    if (r > HIT) { this.gfx.shake(dt * 2.4); if (Math.random() < dt * 70) { const a = rnd(TAU), q = rnd(4); p.add({ cell: C.bubble, x: e.x + Math.cos(a) * q, y: .2, z: e.z + Math.sin(a) * q, vy: rnd(4, 9), s: rnd(.2, .6), life: .7, c: [.8, 1, 1.1], a: .8 }); } }
    if (t(HIT)) { this.gfx.shake(1); this.stop(.07); this.sfx.play('slam'); this.post.shock(e.x, 1, e.z, 3.5, 1); this.fx.boom(e.x, .8, e.z, 4.6, e.d.burst); for (let i = 0; i < 34; i++) { const a = rnd(TAU), v = rnd(4, 13); p.add({ cell: i % 2 ? C.ink : C.shards, x: e.x + Math.cos(a) * 3, y: .4, z: e.z + Math.sin(a) * 3, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rnd(3, 12), grav: -9, drag: 1.6, s: i % 2 ? rnd(1.6, 3) : rnd(.7, 1.6), grow: .5, life: rnd(.6, 1.2), rot: rnd(TAU), spin: rnd(-4, 4), c: i % 2 ? dust : [dust[0] * 1.8, dust[1] * 1.8, dust[2] * 1.8], a: .9, add: 0 }); } }
    if (t(.42)) this.ui.bossIn(e.d); if (r <= 0) { e.k = 1.1; e.rise = 0; }
  }
  bossDown(e) { this.bosses++; this.gfx.shake(1); this.stop(.22); this.slow = .22; this.slowT = 1.1; this.post.u.uImpact.value = 1; this.post.shock(e.x, 1, e.z, 3, 1); this.sfx.play('bossdown'); this.darken(0); this.ui.bossOut(); this.boss = null; for (const o of this.enemies) if (o.d.part && !o.dead) this.kill(o); for (const o of this.enemies) if (!o.dead && !o.boss) this.later(rnd(.05, .6), () => { if (!o.dead) this.kill(o); }); this.eshots = []; this.haz = []; this.ghosts = []; this.fx.dec.clear(); for (const w of this.weapons) w.dec = null; e.sink = 0; e.hid = 0; this.item('chest', e.x, e.z); for (let i = 0; i < 24; i++) this.item('coin', e.x + rnd(-3, 3), e.z + rnd(-3, 3)); this.later(.7, () => this.vacuum()); this.gfx.zoomGoal = 1; this.music?.boss(false); this.clearT = 3.6; }
  vacuum() { for (const g of this.gems) g.on = 1; for (const i of this.items) if (i.k !== 'chest') i.on = 1; }
  /** t 秒後站在那裡有多危險（試玩機器人用） */
  risk(x, z, t) { let s = this.stalk.risk(x, z, t); for (const h of this.haz) if (h.at) s += +h.at(x, z, t); return s; }
  descend() { this.vacuum(); this.transT = 0; this.state = 'trans'; this.eshots = []; this.sfx.play('alert', .5); this.music?.stop(1.2); this.ui.descend(this.act, this.act + 1); this.gfx.zoomGoal = 1.1; }
  direct(dt) {
    const S = STAGES[this.act]; this.stageT += dt; const t = this.stageT; this.deep.update(dt, this.hero, this.act, !this.bossOn && t > S.len - 38); if (this.clearT > 0) { if (this.ulting) return; this.clearT -= dt; if (this.clearT <= 0) { const box = this.items.filter(i => i.k === 'chest'); if (box.length) { for (const i of box) i.on = 1; this.clearT = .5; } // 沒撿的寶箱自己飛過來，不然會卡在空場
       else if (this.act < 2) this.descend(); else { this.state = 'over'; this.overT = 0; this.win = true; this.hero.setMood('joy', 99); this.music?.win(); } } return; }
    if (!this.bossOn && t >= S.len) { this.bossIn(); return; } let w = S.waves[0]; for (const v of S.waves) if (t >= v.t) w = v; if (!this.bossOn) while (this.evi < S.ev.length && t >= S.ev[this.evi][0]) this.event(S.ev[this.evi++]);
    const cap = this.bossOn ? w.alive * .22 : w.alive, rate = this.bossOn ? w.rate * .28 : w.rate; if (this.enemies.length < cap) { const lack = 1 + (cap - this.enemies.length) / cap * 2.2; this.acc += dt * rate * lack; } const tot = Object.values(w.mix).reduce((a, b) => a + b, 0); while (this.acc >= 1) { this.acc--; let r = Math.random() * tot, id; for (const k in w.mix) { id = k; if ((r -= w.mix[k]) <= 0) break; } const a = this.ahead(), n = id === 'clown' || id === 'tang' || id === 'lantern' ? Math.min(3, 1 + (Math.random() * 3 | 0)) : 1; const [x, z, dive] = this.enter(a); for (let i = 0; i < n; i++) this.spawn(id, x + rnd(-1, 1) * n * .5, z + rnd(-1, 1) * n * .5, { dive }); this.acc -= (n - 1) * .8; }
  }
  // ── 每格
  update(raw) {
    let dt = Math.min(raw, 1 / 24); const u = this.post.u, h = this.hero; this.stopWait -= raw; if (this.stopT > 0) { this.stopT -= raw; dt *= .04; } if (this.slowT > 0) { this.slowT -= raw; dt *= this.slow; if (this.slowT <= 0) this.slow = 1; }
    u.uImpact.value = this.impHold ? u.uImpact.value : (u.uImpact.value > .02 ? Math.max(0, u.uImpact.value - raw * 7) : 0); u.uHurt.value = damp(u.uHurt.value, this.state === 'play' && this.hp < this.mhp * .3 ? .28 + .12 * Math.sin(this.t * 6) : 0, 5, raw); u.uCa.value = damp(u.uCa.value, 0, 6, raw); this.darkK = damp(this.darkK, this.dark, 2.2, raw);
    if (this.state === 'trans') trans(this, raw); if (!['title', 'level', 'chest', 'pause'].includes(this.state) && !(this.ulting && this.freeze)) sink(this, this.state === 'trans' ? raw : dt); this.world.flow = this.sunk; this.world.speed = this.flow; h.heave = this.heave; const B = this.boss; if (this.state === 'over' && !this.win) this.gfx.aside(raw); else this.gfx.bias(B ? B.x - h.x : 0, B ? B.z - h.z : 0, raw, B?.d.face); this.world.arena = damp(this.world.arena || 0, B || this.ulting ? 1 : 0, this.ulting ? 4 : 2, raw); this.world.foe = B; LG.uPull.value = damp(LG.uPull.value, B ? 5 : 1, 4, raw); this.world.dark = this.darkK; this.world.ready = this.state !== 'trans'; if (this.state === 'level' || this.state === 'chest' || this.state === 'pause') dt = 0; if (this.state === 'title') { this.t += dt; h.vx = Math.sin(this.t * .5) * 1.2; h.vz = .4 + Math.cos(this.t * .7) * .5; h.update(dt, this.t); h.vx = h.vz = 0; this.render(dt); return dt; }
    if (this.state === 'over') { this.overT += raw; dt *= this.win ? .8 : .3; if (this.overT > (this.win ? 2.6 : 2.0) && !this.shown) { this.shown = true; this.ui.over(this); } if (this.overT < .1) this.shown = false; }
    this.t += dt; if (this.ulting) this.ultStep?.(raw); const frozen = this.ulting && this.freeze; const sdt = frozen ? 0 : dt;
    if (this.state === 'play' && !frozen) { this.direct(sdt); this.move(sdt); } else if (this.state !== 'trans') { h.vx = damp(h.vx, 0, 6, dt); h.vz = damp(h.vz, 0, 6, dt); }
    this.grid.build(this.enemies, h.x, h.z);
    if (sdt > 0) {
      this.stalk.update(this, sdt); this.beasts.begin();
      this.timers = this.timers.filter(v => (v.t -= sdt) > 0 || (v.f(), false));
      this.foes(sdt);
      if (this.state === 'play') for (const w of this.weapons) {
        this.src = w.id;
        const s = stat(w, this.P);
        if (w === this.weapons[0] && this.skills.has('reach')) s.area *= 1.25;
        FIRE[w.id](w, this, sdt, s);
      }
      this.src = null; this.beasts.update(this, sdt); this.beasts.end(); this.flyers(sdt); this.pickups(sdt);
    }
    this.enemies = this.enemies.filter(e => !e.dead && !e.gone); if (this.state === 'play' && this.pend > 0 && !this.ulting) this.levelUp(); h.update(dt, this.t); this.render(dt); return dt;
  }
  move(dt) {
    const h = this.hero, i = this.input, l = Math.max(1, Math.hypot(i.x, i.z)), v = HERO.spd * this.P.spd * ((this.mire -= dt) > 0 ? .62 : 1); if (this.dashT > 0) { this.dashT -= dt; h.vx = this.dx * this.dashV; h.vz = this.dz * this.dashV; if (this.dashT <= 0) { const k = v / this.dashV; h.vx *= k; h.vz *= k; } } else { h.vx = damp(h.vx, i.x / l * v, HERO.grip, dt); h.vz = damp(h.vz, i.z / l * v * HERO.deep, HERO.grip, dt); } // deep：鏡頭壓低後，上下走在畫面上只剩一半快，所以上下多給一點速度
    if (Math.hypot(h.vx, h.vz) > 4 && Math.random() < dt * 16) this.fx.p.add({ cell: C.bubble, x: h.x + rnd(-.5, .5), y: rnd(.6, 1.6), z: h.z + rnd(-.3, .5), vx: -h.vx * .12, vy: rnd(.4, 1.2), vz: -h.vz * .12, s: rnd(.12, .32), life: rnd(.5, .9), c: [.8, 1.1, 1.2], a: .7, wob: .05 }); // 游動的尾流
    h.x += h.vx * dt; h.z += h.vz * dt; this.world.collide(h, HERO.r);
    if (this.dashT <= 0 && this.wake) {
      this.wake = false; this.src = 'whip';
      this.wave(h.x, h.z, 5.5, .32, (26 + this.level * 3) * this.P.dmg, [1.85, .24, .44]);
      this.src = null; this.sfx.play('whip', .55, 1.14);
    }
    this.dashCd -= dt; this.inv -= dt; if (this.P.regen) this.heal(this.P.regen * dt, true); if ((this.comboT -= dt) < 0) this.combo = 0; if (this.enemies.length > 12 && h.moodT <= 0) h.setMood('fierce', .4);
  }
  /** 拖怪：靠近時慢、拉開後跟得上，重的（烏龜、大王具足蟲）會落後 */
  tail(e, d) { const v = HERO.spd * e.keep * (d > TRAIL.far ? TRAIL.join : 1), k = clamp((d - TRAIL.near - e.r) / TRAIL.band); return 1 + Math.max(0, v / e.sp - 1) * k * (e.d.mass > 2.1 ? TRAIL.slow : 1); }
  foes(dt) {
    const h = this.hero; let busy = 0; for (const e of this.enemies) {
      const dx = h.x - e.x, dz = h.z - e.z, d = Math.hypot(dx, dz) || 1e-3; e.born += dt; if (this.state === 'trans' && !this.first) { e.vx = damp(e.vx, -dx / d * 10, 4, dt); e.vz = damp(e.vz, -dz / d * 8 - 1.5, 4, dt); e.x += e.vx * dt; e.z += e.vz * dt; e.glow = 0; turn(e, dt); continue; } if (e.rise > 0) { this.emerge(e, dt); continue; } if (e.dive > 0) { const b = e.dive; e.dive = b - dt * 1.15; if (b > .5 && e.dive <= .5) swirl(this.fx.p, e.x, e.z, rnd); if (e.dive > .3) continue; } if (e.boss) { const L = liftAt(e.x, e.z), r = 4; e.up = damp(e.up || 0, Math.max(L, liftAt(e.x + r, e.z), liftAt(e.x - r, e.z), liftAt(e.x, e.z + r * .6)) - L, 5, dt); } e.flash = Math.max(0, e.flash - dt * 9); if (e.boss) e.sq = damp(e.sq, 0, 10, dt); else { e.sv += (-e.sq * 820 - e.sv * 20) * dt; e.sq += e.sv * dt; } e.glow = 0; e.slow = damp(e.slow, 0, 3, dt); if (e.heavy) act(e, this, dt); else if (e.stun > 0) { e.stun -= dt; const f = Math.exp(-7 * dt); e.vx *= f; e.vz *= f; } else AI[e.ai](e, this, dt, dx + h.vx * e.lead, dz + h.vz * e.lead, d); const own = e.heavy || e.ai === 'glide' || e.ai === 'hunt' || e.st || e.stun > 0, s = (1 - e.slow) * (own ? 1 : this.tail(e, d)); e.x += e.vx * dt * s; e.z += e.vz * dt * s * (own ? 1 : HERO.deep); if (!e.heavy && e.ai !== 'glide' && d < 24) this.world.collide(e, e.r * .6); if (d > (e.elite ? 36 : TRAIL.lost) && dx * h.vx + dz * h.vz > 3 * d && !e.heavy && e.ai !== 'glide' && !(e.hunt > 0) || d > 36 && !e.heavy && e.ai !== 'glide') { const [x, z] = this.edge(this.ahead()); e.x = x; e.z = z; } if (d < e.r * .82 + HERO.r && !(e.air > 1.5) && !e.soft && !e.hid) { this.hurt(e.dmg); if (this.dashT > 0) this.hit(e, 14 * this.P.dmg, -dx, -dz, 9); } if (e.ai === 'charge' && e.st) busy++;
      if (!e.heavy) { const qx = e.x - h.x, qz = e.z - h.z, q = Math.hypot(qx, qz) || 1e-3, m = e.r * .82 + HERO.r - .03; if (q < m) { const k = (m - q) / q * .6; e.x += qx * k; e.z += qz * k; } } turn(e, dt); } // 貼著她，但不會疊到臉上
    this.ghosts = []; { const H = this.haz; this.haz = []; const keep = H.filter(z => z.up(dt) !== false); if (this.boss) this.haz = keep.concat(this.haz); } // 處理途中會冒出新的（墨球落地變墨灘），要接回去
    this.chargers = busy; this.grid.build(this.enemies, h.x, h.z); this.grid.separate(dt);
  }
  flyers(dt) {
    const h = this.hero, p = this.fx.p; this.shots = this.shots.filter(s => {
      s.t += dt; if (s.back && s.t > s.back && !s.turned) { s.turned = true; s.hit = new Set(); } if (s.turned) { const a = Math.atan2(h.z - s.z, h.x - s.x), v = 27; s.vx = damp(s.vx, Math.cos(a) * v, 9, dt); s.vz = damp(s.vz, Math.sin(a) * v, 9, dt); if (Math.hypot(h.x - s.x, h.z - s.z) < 1) return false; } s.x += s.vx * dt; s.z += s.vz * dt; const a = Math.atan2(s.vz, s.vx);
      if (s.kind === 'spear') { this.near(s.x, s.z, s.r, e => { if (!s.hit.has(e)) { s.hit.add(e); this.src = 'cone'; this.hit(e, s.dmg, s.vx, s.vz, 4); } }); LOOK.spear(this, s, a); return s.t < s.life; }
      if (s.kind === 'bubble') { p.draw(C.glow, s.x, 1.1, s.z, 2.3, 2.3, 0, [.3, 1.0, 1.4], .8); p.draw(C.harpoon, s.x - s.vx * .035, 1.1, s.z - s.vz * .035, 2.9, 1.7, -a, [.4, 1.4, 1.9], .85, 1, true, .12, 1.4); p.draw(C.bubble, s.x, 1.1, s.z, 1.05, 1.05, s.t * 9, [1.6, 2.3, 2.6], 1); let b = false; this.near(s.x, s.z, s.r, () => { b = true; }); if (b || s.t > s.life) { this.src = 'pistol'; this.near(s.x, s.z, s.R, e => this.hit(e, s.dmg, e.x - s.x, e.z - s.z, 6)); LOOK.bubblePop(this, s.x, s.z, s.R); this.sfx.play('blip', .5, rnd(.9, 1.2)); return false; } return true; }
      if (s.kind === 'sun') { const k = s.t / s.life; s.vx *= Math.exp(-2 * dt); s.vz *= Math.exp(-2 * dt); this.near(s.x, s.z, s.R, e => { if (e.boss) return; const dx = s.x - e.x, dz = s.z - e.z, d = Math.hypot(dx, dz) || 1, f = 26 * dt / Math.sqrt(e.mass); e.vx += dx / d * f; e.vz += dz / d * f; }); const q = .7 + k * 1.5 + Math.sin(s.t * 40) * .06; p.draw(C.glow, s.x, 1.5, s.z, q * 6.5, q * 6.5, 0, [1.6, .85, .22], .7); p.draw(C.fire, s.x, 1.7, s.z - .1, q * 3.9, q * 3.9, s.t * 2.2, [2.4, .85, .16], .95, 1, false, .16, .8); p.draw(C.vortex, s.x, .4, s.z, q * 5.6, q * 5.6, -s.t * 9, [2.0, .60, .12], .7, 1, true, .20, .7); if (Math.random() < dt * 60) { const b = rnd(TAU), r = rnd(2, s.R); p.add({ cell: C.streak, x: s.x + Math.cos(b) * r, y: 1.2, z: s.z + Math.sin(b) * r, vx: -Math.cos(b) * r * 3, vz: -Math.sin(b) * r * 3, s: .26, align: .2, life: .3, c: [2.2, 1, .3] }); } if (s.t > s.life) { this.src = 'pistol'; this.near(s.x, s.z, s.R, e => this.hit(e, s.dmg, e.x - s.x, e.z - s.z, 13)); if (s.ball) s.ball.kill = true; LOOK.sunBurst(this, s.x, s.z, s.R); this.gfx.jolt(.42); this.stop(.05); this.sfx.play('boom', .9); return false; } return true; }
      return s.t < s.life;
    });
    this.eshots = this.eshots.filter(s => { s.t += dt; s.x += s.vx * dt; s.z += s.vz * dt; this.fx.foe.draw(s, s.s * .82); if (Math.hypot(s.x - h.x, s.z - h.z) < s.r + HERO.r * .7) { this.hurt(s.dmg * .8); return this.inv > .44 ? false : true; } return s.t < s.life; });
    this.zones = this.zones.filter(z => { z.t += dt; z.tick -= dt; const tk = z.tick <= 0; if (tk) z.tick = .3; this.src = 'hare'; this.near(z.x, z.z, z.r, e => { e.slow = Math.max(e.slow, e.boss ? .15 : z.slow); if (z.pull && !e.boss) { const dx = z.x - e.x, dz = z.z - e.z, d = Math.hypot(dx, dz) || 1, f = z.pull * dt / Math.sqrt(e.mass); e.x += (dx / d - dz / d * .7) * f; e.z += (dz / d + dx / d * .7) * f; } if (tk) this.hit(e, z.dmg, 0, 0, 0, { quiet: 1 }); }); if (Math.random() < dt * 9) p.add({ cell: C.bubble, x: z.x + rnd(-1, 1) * z.r * .7, y: .2, z: z.z + rnd(-1, 1) * z.r * .7, vy: 1.4, s: rnd(.12, .34), life: .7, c: [.8, .4, 1.5], a: .8 }); if (z.evo) LOOK.vortex(this, z); return z.t < z.life; });
    this.waves = this.waves.filter(w => { w.t += dt; const k = clamp(w.t / w.life), r = w.R * easeOut(k); for (let i = 0; i < 2; i++) p.draw(C.shock, w.x, .5 + i * .5, w.z, r * 2.25, r * 2.25, k * 2 + i, w.look ? [1.2 * (i ? .5 : 1.4), .9, 1.6 * (i ? 1.2 : .6)] : w.c, (1 - k) * 1.0, 1, true); this.src = w.src; this.near(w.x, w.z, r, e => { if (!w.hit.has(e)) { w.hit.add(e); this.hit(e, w.dmg, e.x - w.x, e.z - w.z, 11); } }); return k < 1; }); this.src = null;
    this.lobs = this.lobs.filter(l => { l.t += dt; const k = clamp(l.t / l.T), x = lerp(l.x0, l.x1, k), z = lerp(l.z0, l.z1, k), y = 1.2 + Math.sin(k * Math.PI) * 2.6; p.draw(C.ink2, x, y, z, 1.9, 1.9, l.t * 14, [.34, .06, .62], 1, 0, false, 0, .2); p.draw(C.glow, x, y, z, 2.6, 2.6, 0, l.c, .7); if (Math.random() < .7) p.add({ cell: C.ink2, x, y, z, s: .9, grow: .6, life: .3, hot: 0, rot: rnd(TAU), c: [.26, .05, .5], a: .8, add: 0 }); if (k >= 1) { l.f(); return false; } return true; });
  }
  pickups(dt) {
    const h = this.hero, R = HERO.pick * this.P.pick, take = (g, sp) => { const dx = h.x - g.x, dz = h.z - g.z, d = Math.hypot(dx, dz) || 1e-3; if (!g.on && d < R) { g.on = 1; g.v0 = -6; } if (g.on) { g.v0 = (g.v0 ?? -5) + dt * sp; const s = Math.min(g.v0, d / Math.max(dt, .001)); g.x += dx / d * s * dt; g.z += dz / d * s * dt; } return g.on && d < .75 && (g.v0 || 0) > 0; };
    let got = 0; this.gems = this.gems.filter(g => { g.t += dt; g.pop = Math.min(1, g.pop + dt * 5); if (take(g, 78)) { this.gain(g.v); got++; this.gemRun = this.t - (this.gemT || -9) < .5 ? Math.min(24, (this.gemRun || 0) + 1) : 0; this.gemT = this.t; if (got <= 2) this.sfx.play('gem', .28, Math.pow(2, this.gemRun / 24)); this.fx.p.add({ cell: C.twinkle, x: h.x + rnd(-.5, .5), y: rnd(1, 1.9), z: h.z + rnd(-.3, .3), s: .5, life: .22, c: TIERS[g.tier].c, rot: rnd(1) }); return false; } return true; });
    this.items = this.items.filter((i, k) => { i.t += dt; if (i.k === 'chest') { if (i.on) take(i, 30); if (this.state === 'play' && !this.ulting && i.t > .6 && Math.hypot(i.x - h.x, i.z - h.z) < 1.5) { this.openChest(k); return false; } return true; } if (!take(i, 46)) return true; if (i.k === 'heart') { this.heal(26); this.sfx.play('heal', .7); } else if (i.k === 'magnet') { this.vacuum(); this.sfx.play('magnet', .8); this.fx.p.add({ cell: C.whirl, x: h.x, y: .5, z: h.z, s: 3, grow: 5, life: .7, flat: 1, spin: 6, c: [.6, 1.4, 1.6] }); } else { this.coins++; this.sfx.play('coin', .3, rnd(.95, 1.1)); } return false; });
  }
  render(dt) {
    const h = this.hero, W = this.world, p = this.fx.p, cr = this.crowd; for (const k in cr) cr[k].begin();
    const put = (e, dis) => { const d = e.d, s = e.sc * Math.min(1, .25 + e.born * 3) * (e.grow || 1), y = e.y + Math.sin(this.t * 2 + e.ph) * .1 + (e.hop || 0) * 1.1 + (e.air || 0) + (e.up || 0) + this.heave * (d.boss ? 0 : .75 + .5 * Math.sin(e.ph * 7)) - (e.sink ? e.sink * d.deep : 0) - (e.dive > 0 ? e.dive * e.dive * 9 : 0) + (e.rise > 0 ? d.giant ? -d.deep * (1 - easeOut(clamp((HIT - e.rise) / HIT))) : leapY(e.rise) : 0), c = Math.cos(e.yaw), L = e.rise > 0 && !d.face ? leapPose(e) : null, yw = d.face ? Math.sin(this.t * (d.giant ? .5 : 1) + e.ph) * (d.giant ? .10 : .3) + (e.sd || 0) * .62 : L ? lerp(e.yaw, L.yaw, L.k) : e.yaw, rl = d.face ? d.roll : d.roll * c * (1 - .7 * clamp(e.sink || 0)) + (e.rl || 0), tp = (e.tip || 0) + (e.nose || 0) + (e.dive > 0 ? e.dive * 1.1 : 0) + (e.hop ? (e.hop - .5) * .3 : 0); if (e.boss && !e.hid) this.veil(e, y); if (e.pose) return cr[e.id].put(e.x + e.pose.x, e.pose.y + (e.up || 0), e.z + e.pose.z, s, e.pose.yaw, e.pose.roll, e.pose.tip, e.ph, e.glow && e.flash < .3 ? -.5 : e.flash, dis, 0, 0); cr[e.id].put(e.x + (L ? L.dx : 0), y, e.z - (d.back || 0), s, yw, L ? lerp(rl, L.roll, L.k) : rl, L ? lerp(tp, L.tip, L.k) : tp, e.ph, e.glow && e.flash < .3 ? e.d.giant ? -(.15 + .11 * Math.sin(this.t * 30)) : -(.32 + .22 * Math.sin(this.t * 34)) : e.flash, dis, e.sq, e.open || e.elite || e.hunt > 0 ? 1 : 0); if (dis < .5 && !(e.sink > .5)) { W.blob(e.x, e.z, e.r * (e.air ? 1.6 : 3.0) / (1 + (e.air || 0) * .12), .50); if (d.lamp && this.act) p.draw(C.glow, e.x, .25, e.z, e.r * 6.5, e.r * 6.5, 0, d.lamp, .30 + .08 * Math.sin(this.t * 2.6 + e.ph), 1, true); } };
    this.deep.draw(W, cr, p, this.t, this.act); this.stalk.draw(this, cr, p); for (const e of this.enemies) if (!e.dead) put(e, 0); for (const s of this.ghosts) { cr['boss-shark'].put(s.x, s.y, s.z, 8.6, s.s > 0 ? 0 : Math.PI, .66 * s.s, 0, s.z, 0, 0, .12, 0); W.blob(s.x, s.z, 5, .5); } this.dying = this.dying.filter(e => { if (e.white > 0) { e.white -= dt; e.flash = e.white > 0 ? .85 : .34; e.grow = (e.grow || 1) + dt * 4; put(e, 0); return true; } e.dis += dt * (e.boss ? .55 : 3.6); e.x += e.dvx * dt; e.z += e.dvz * dt; e.dvx *= Math.exp(-4 * dt); e.dvz *= Math.exp(-4 * dt); e.rl = (e.rl || 0) + e.spin * dt * (e.boss ? .15 : 1); e.y += dt * (e.boss ? .4 : 1.2 + (e.dvy || 0)); if (e.dvy) e.dvy -= dt * 16; e.flash = Math.max(0, e.flash - dt * 6); e.sq = damp(e.sq, .10, 16, dt); if (e.boss && Math.random() < dt * 26) this.fx.boom(e.x + rnd(-3, 3), rnd(.8, 2.8), e.z + rnd(-1.5, 1.5), rnd(1, 2.2), e.d.burst); if (e.dis >= 1) return false; put(e, e.dis); return true; }); for (const k in cr) cr[k].end();
    for (const g of this.gems) { const c = TIERS[g.tier].c, dx = h.x - g.x, dz = h.z - g.z, d = Math.hypot(dx, dz), near = g.on ? clamp(d / 1.8, .25, 1) : 1, s = [.54, .68, .92][g.tier] * (.4 + .6 * g.pop) * near, y = .40 + Math.sin(g.t * 2.6) * .07 + (g.on ? .5 : 0), b = g.on ? 1.35 : .60 + .16 * Math.sin(g.t * 3.1); if (g.on && d > .8) { const l = Math.min(1.5, d * .3) / d; this.fx.lines.add([g.x - dx * l, y, g.z - dz * l, g.x, y, g.z], f => .01 + f * .08 * near, c, .8); } else p.draw(C.glow, g.x, y, g.z, s * 2.0, s * 2.0, 0, c, g.tier ? .34 : .24); p.draw(C.gem, g.x, y, g.z, s, s, Math.sin(g.t * 1.4) * .22, [c[0] * b, c[1] * b, c[2] * b], 1, 0); p.draw(C.glow, g.x, y + .03, g.z, s * .5, s * .62, 0, [1.5, 1.6, 1.6], .75); }
    if (this.chests) { const L = this.items.filter(i => i.k === 'chest'); this.chests.show(L, this.t); for (const i of L) { W.blob(i.x, i.z, 2.6, .55); p.draw(C.glow, i.x, 1.2, i.z, 5 + Math.sin(this.t * 4), 5, 0, [1.3, .8, .25], .45); p.draw(C.magic, i.x, .2, i.z, 4, 4, this.t * .5, [1.5, .9, .3], .7, 1, true); p.draw(C.streak, i.x, 4.2, i.z, 8, 1.1, Math.PI / 2, [1.4, .85, .3], .5); } }
    for (const i of this.items) { if (i.k === 'chest') continue; const y = .6 + Math.sin(i.t * 3) * .12; if (i.k === 'coin') { p.draw(C.glow, i.x, y, i.z, .62, .62, 0, [.9, .85, .8], .5); p.draw(C.bubble, i.x, y, i.z, .34, .34, 0, [1.9, 1.75, 1.6], 1, .4); } else { const c = i.k === 'heart' ? [1.8, .25, .5] : [.4, 1.3, 1.8]; p.draw(C.glow, i.x, y, i.z, 2.1 + Math.sin(i.t * 6) * .2, 2.1, 0, c, .7); p.draw(i.k === 'heart' ? C.twinkle : C.whirl, i.x, y, i.z, 1.2, 1.2, i.t * (i.k === 'heart' ? .8 : 4), [c[0] * 1.5 + .4, c[1] * 1.5 + .4, c[2] * 1.5 + .4], 1); } }
    if (this.act === 2 && !W.open) for (const l of W.stage.lamps) if (l.k > .02) { p.draw(C.glow, l.x, .10, l.z - .7, 2.8, 1.9, 0, [1.7, .50, .10], l.k * .40, 1, true); p.draw(C.glow, l.x, .34, l.z, 1.0, 1.0, 0, [2.2, .80, .22], l.k * .8); p.draw(C.glow, l.x, .34, l.z, .36, .36, 0, [3, 2.3, 1.4], l.k); }
    this.combs?.show(this.weapons.find(w => w.id === 'comb'), this.t); W.blob(h.x, h.z, 2.5, .62 / (1 + Math.max(0, h.lift) * .35));
    // 女王關燈：全場壓暗，只留她的燈、特效與主角自己的光
    const L = ACTS[this.act].light, k = 1 - this.darkK * .88; LG.uSun.value.setRGB(L.sun[0] * k, L.sun[1] * k, L.sun[2] * k); LG.uSky.value.setRGB(L.sky[0] * k, L.sky[1] * k, L.sky[2] * k); const hg = 1 + this.darkK * 1.6; LG.uHeroGlow.value.setRGB(L.hero[0] * hg, L.hero[1] * hg, L.hero[2] * hg); if (this.boss && this.boss.id === 'boss-queen') { const e = this.boss, [x, y, z] = lamp(e); if (!(e.rise > 0) && !(e.sink > .3)) { p.draw(C.glow, x, y, z + .4, 5, 5, 0, [3.4, 1.4, .24], 1); p.draw(C.twinkle, x, y, z + .4, 3.6 + Math.sin(this.t * 7) * .4, 3.6, 0, [4, 2.6, 1.1], 1); } if (this.darkK > .1 && !(e.sink > .3)) { this.fx.light(x, y, z + 2, 15, [3.4 * this.darkK, 2.0 * this.darkK, .8 * this.darkK], .06); } }
    if (!this.boss) { const u = LG.uFoeK.value; u.x = u.y = damp(u.y, 1, 4, dt); }
  }
  /** 頭目身上那塊的特效變淡，其他地方也收一點：武器再多都看得到牠在做什麼 */
  veil(e, y) { const g = this.gfx, W = g.w * g.pr, H = g.h * g.pr, v = g.screen(this.vv ||= LG.uHero.value.clone(), e.x, y, e.z - (e.d.back || 0)), px = H / (2 * Math.tan(g.cam.fov * Math.PI / 360) * g.dist * g.zoom) * e.sc, b = e.d.box, k = LG.uFoeK.value, on = this.ulting || e.dead || e.rise > 0 ? 0 : 1; if (e.d.giant && !(e.rise > 0) && !e.hid) LG.uPit.value.set(e.x, e.z, 9 * (1 - clamp(e.sink || 0)) + .01, 13); LG.uFoe.value.set((v.x * .5 + .5) * W, (v.y * .5 + .5) * H, 1 / (px * b[0]), 1 / (px * b[1])); k.x += ((on ? e.d.giant ? .34 : .16 : 1) - k.x) * .12; k.y += ((on ? this.haz.some(z => z.warn) ? .34 : .56 : 1) - k.y) * .08; }
}
/** 頭目躍出洞口：側面一直朝著鏡頭，在畫面上畫一道弧，先往上衝、到頂再往下沉 */
const leapPose = e => {
  const q = clamp((HIT - e.rise) / HIT), P = (q < .5 ? lerp(1.30, .10, smooth(.05, .5, q)) : lerp(.10, -.26, smooth(.5, .74, q))) * (1 - smooth(.76, 1, q)), a = Math.cos(e.yaw) > 0 ? 1 : -1, r = .68 * a, sp = Math.sin(P), cp = Math.cos(P);
  return { dx: -a * 5 * (1 - easeOut(q)), yaw: Math.atan2(-sp * Math.sin(r), cp) + (a < 0 ? Math.PI : 0), roll: Math.atan2(Math.sin(r), cp * Math.cos(r)), tip: Math.asin(sp * Math.cos(r)), k: 1 - smooth(.8, 1, q) };
};
/** 敵人的子彈一律深紅實心＋橘邊，跟主角的特效分得開 */
/** 每把武器打中時的火花顏色 */
const FAR_X = 30, FAR_Z = 21; // 鏡頭壓低後看得很遠，從霧裡就出來，不用真的等到畫面外
const HITC = { def: [.7, 1.2, 1.6], ...Object.fromEntries(ALL_ARMS.map(w => { const m = Math.max(...w.c); return [w.id, w.c.map(v => .15 + v / m * 2.0)]; })) };
const PROTO = { vx: 0, vz: 0, flash: 0, sq: 0, sv: 0, stun: 0, slow: 0, dead: false, st: 0 };

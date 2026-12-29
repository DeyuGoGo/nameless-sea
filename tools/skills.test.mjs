// node --test tools/skills.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { SKILLS, finishRun, learn, progress, refund } from '../src/game/skills.js';

const run = (id, more = {}) => ({ hero: { kit: { id } }, kills: 5, bosses: 0, m: 14, coins: 1, ...more });
const old = () => ({ coins: 120, deep: 170, up: { hp: 2 }, mute: true });

test('舊存檔第一次倒下可學技能。重畫結算不能重複發獎', () => {
  const save = old(), g = run('octo');
  const result = finishRun(save, g);
  assert.equal(result.levels, 1);
  assert.equal(finishRun(save, g), result);
  assert.equal(save.coins, 121);
  assert.equal(save.deep, 170);
  assert.equal(progress(save, 'octo').xp, result.gained);
  assert.equal(progress(save, 'horse').xp, 0);
  assert.equal(learn(save, 'octo', 'twins'), true);
  assert.equal(learn(save, 'horse', 'twins'), false);
  assert.equal(learn(save, 'octo', 'reach'), false);
  const reload = JSON.parse(JSON.stringify(save));
  assert.equal(progress(reload, 'octo').known.has('twins'), true);
  assert.deepEqual(reload.up, old().up);
  assert.equal(reload.mute, true);
});

test('放棄只計實際進度，沒有首局加成。再次出戰保留零頭', () => {
  const save = old();
  assert.equal(finishRun(save, run('horse', { quit: true, kills: 0, m: 12 })).gained, 0);
  const first = finishRun(save, run('horse', { quit: true }));
  assert.equal(first.levels, 0);
  const next = finishRun(save, run('horse'));
  assert.equal(next.levels, 1);
  assert.equal(progress(save, 'horse').xp, first.gained + next.gained);
});

test('一局可連升多級。重置只退該角色的點數', () => {
  const save = old();
  for (const id of ['horse', 'octo']) {
    const result = finishRun(save, run(id, { kills: 21000, bosses: 3, m: 1000, win: true }));
    assert.ok(result.levels >= 3);
    assert.equal(learn(save, id, 'nope'), false);
    assert.equal(learn(save, id, 'reach'), false);
    assert.ok(learn(save, id, 'twins'));
    assert.equal(learn(save, id, 'twins'), false);
    assert.ok(learn(save, id, 'reach'));
    assert.equal(learn(save, id, 'guard'), false);
  }
  const xp = progress(save, 'horse').xp;
  assert.ok(refund(save, 'horse'));
  assert.equal(refund(save, 'horse'), false);
  assert.equal(progress(save, 'horse').xp, xp);
  assert.equal(progress(save, 'horse').points, progress(save, 'horse').earned);
  assert.equal(progress(save, 'octo').known.size, 2);
  assert.equal(save.coins, 122);
});

test('兩棵樹都能學滿，不會溢點。滿級仍能拿珍珠', () => {
  const save = old();
  for (const [id, tree] of Object.entries(SKILLS)) {
    for (let i = 0; i < 4; i++) finishRun(save, run(id, { kills: 24000, bosses: 3, m: 1000, win: true }));
    assert.equal(progress(save, id).points, tree.length);
    for (const s of tree) assert.equal(learn(save, id, s.id), true, s.id);
    const full = progress(save, id);
    assert.equal(full.points, 0);
    assert.equal(full.need, 0);
    assert.equal(finishRun(save, run(id)).gained, 0);
    assert.deepEqual(progress(save, id), full);
  }
  assert.equal(save.coins, 130);
});

test('不接受重複、跨角、沒學前置或超出點數的技能', () => {
  const save = { mastery: { octo: { xp: 150, learned: ['twins', 'twins', 'guard', 'veil', 'silk', 'moon'] } } };
  assert.deepEqual([...progress(save, 'octo').known], ['twins', 'silk']);
  assert.equal(progress(save, 'octo').points, 0);
});

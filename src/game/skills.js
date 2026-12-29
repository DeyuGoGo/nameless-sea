// 角色等級只跟著這個人。局內的經驗、等級和兩人共用的珍珠都分開算。
// 第一級讓初次倒下就能試新招。往後不論走哪一條，每招只要一點。
const thresholds = [0, 30, 150, 310, 520, 780, 1090, 1460, 1880, 2360, 2900];
const skill = (id, name, desc, icon) => ({ id, name, desc, icon });
function tree(root, ...branches) {
  return [root, ...branches.flatMap((line, col) => line.map((s, row) => ({
    ...s, col, row, parent: row ? line[row - 1].id : root.id
  })))];
}

export const SKILLS = {
  octo: tree(
    skill('twins', '雙生觸手', '觸手從 2 級開始，背後多甩一鞭。', 'dash-btn'),
    [
      skill('reach', '長鞭', '觸手打得更遠，攻擊範圍增加 25%。', 'w0'),
      skill('wake', '回身掃', '衝刺結束時，水波會震退周圍的敵人。', 'e0'),
      skill('tempo', '亂舞', '所有武器的冷卻時間縮短 15%。', 'w4')
    ], [
      skill('silk', '厚斗篷', '開局多 30 點血，血量上限也加 30。', 'p1'),
      skill('mend', '織補', '每打倒 150 隻敵人，回復 2 點血。', 'p0'),
      skill('veil', '蛻身', '每局多復活一次，回 35% 血，無敵 2 秒。', 'w7')
    ], [
      skill('moon', '月盈', '開局和每次頭目現身時，大招各補半條。', 'ult-btn'),
      skill('tide', '回潮', '每次放大招，立刻回復 12 點血。', 'p7'),
      skill('slayer', '破浪', '對頭目和菁英多造成 30% 傷害。', 'e2')
    ]
  ),
  horse: tree(
    skill('twins', '一心二用', '黃金吸管從 2 級開始，一次吸兩個方向。', 'lady-dash'),
    [
      skill('reach', '長吸管', '黃金吸管的攻擊範圍增加 25%。', 'w8'),
      skill('sweep', '雙捲尾', '勾住敵人甩尾後，再補一圈衝擊波。', 'w11'),
      skill('court', '大排場', '每把武器加 8% 傷害，最多加 40%。', 'e10')
    ], [
      skill('shell', '金鱗', '受傷減少 15%，受擊後無敵 0.8 秒。', 'p3'),
      skill('treat', '點心盒', '開箱回 30 血，血量上限加 10，最多加 100。', 'w12'),
      skill('guard', '貼身護衛', '每關多復活一次，回半血，無敵 2 秒。', 'lady-btn')
    ], [
      skill('rally', '集合令', '每關一開始，大招就能用。', 'w10'),
      skill('feast', '慶功宴', '每次放大招，立刻回復 30% 的血。', 'p7'),
      skill('siege', '圍攻', '對頭目傷害 +25%，小海馬撞擊上限加倍。', 'e8')
    ]
  )
};

// 存累計經驗和已學招式即可。讀舊存檔時重新算點數，忽略重複或前置不符的項目。
export function progress(save, id) {
  const data = save.mastery?.[id];
  const xp = Number.isFinite(data?.xp) ? Math.max(0, Math.min(thresholds.at(-1), Math.floor(data.xp))) : 0;
  const earned = thresholds.findLastIndex(v => xp >= v), next = thresholds[earned + 1];
  const known = new Set();
  if (Array.isArray(data?.learned)) {
    for (const s of SKILLS[id]) {
      if (known.size < earned && data.learned.includes(s.id) && (!s.parent || known.has(s.parent))) known.add(s.id);
    }
  }
  return { xp, earned, level: earned + 1, points: earned - known.size, known,
    current: xp - thresholds[earned], need: next ? next - thresholds[earned] : 0 };
}

function write(save, id, xp, learned) {
  save.mastery = { ...save.mastery, [id]: { xp, learned: [...learned] } };
}

export function learn(save, id, key) {
  const s = SKILLS[id]?.find(v => v.id === key);
  if (!s) return false;
  const { known, xp, points } = progress(save, id);
  if (!points || known.has(key) || (s.parent && !known.has(s.parent))) return false;
  write(save, id, xp, known.add(key));
  return true;
}

export function refund(save, id) {
  const p = progress(save, id);
  if (!p.known.size) return false;
  write(save, id, p.xp, []);
  return true;
}

// 只計這一趟的下潛與戰果。放棄仍保留實際進度，開局就退出沒有獎勵。
export function finishRun(save, g) {
  if (g.reward) return g.reward;
  const id = g.hero.kit.id, before = progress(save, id);
  const depth = Math.max(0, Math.round(g.m) - 12);
  const score = Math.floor(depth * .55 + Math.sqrt(g.kills) * 1.4) + g.bosses * 70 + (g.win ? 50 : 0);
  const first = !g.quit && g.kills ? Math.max(0, thresholds[1] - before.xp) : 0;
  write(save, id, Math.min(thresholds.at(-1), before.xp + score + first), before.known);
  save.coins += g.coins;
  save.deep = Math.max(save.deep, Math.round(g.m));
  const after = progress(save, id);
  return g.reward = { before, gained: after.xp - before.xp, levels: after.level - before.level };
}

// 能選的角色。face、pick、tall（手機用的選角圖）、cut、btn、dash 是介面用的圖
import { castUlt } from './ult.js';
import { castBrood } from './brood.js';
export const HEROES = {
  octo: { id: 'octo', name: '霓裳', kind: '毯子章魚', weapon: 'whip', cast: castUlt, face: 'face', pick: 'pick-octo', tall: 'pick-octo', cut: 'hero-ult', cutTall: 'hero-ult-tall', win: 'win-key', lose: 'lose-octo', btn: 'ult-btn', dash: 'dash-btn', ult: '霓裳羽衣', dashName: '衝刺', bio: ['觸手一甩，打一大片', '大招：斗篷轉開，掃過全場'] },
  horse: { id: 'horse', name: '金盞', kind: '海馬大小姐', weapon: 'sip', cast: castBrood, face: 'lady', pick: 'pick-horse', tall: 'pick-horse-tall', cut: 'lady-ult', cutTall: 'lady-ult-tall', win: 'lady-win', lose: 'lose-lady', btn: 'lady-btn', dash: 'lady-dash', ult: '全員出動', dashName: '捲尾', bio: ['「哼，我只是剛好順路。」', '叫自己養的動物去打，衝刺會勾住敵人', '大招：一百多隻小海馬一起上'] },
};

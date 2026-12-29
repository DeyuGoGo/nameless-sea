// 哪張圖的哪一格 → 哪個模型。thick 厚度、step 網格疏密（越小越細）、kind：side 側面／top 俯視／front 正面立著
const q = (src, i, name, kind, o = {}) => ({ src, name, kind, cell: [i % 2, i / 2 | 0, 2, 2], res: 200, step: 15, thick: .46, ...o });
const p = (src, i, name, o = {}) => ({ src, name, kind: 'front', cell: [i % 3, i / 3 | 0, 3, 2], res: 220, step: 11, thick: .62, back: .4, ...o });
export const MODELS = [
  q('enemy-reef', 0, 'clown', 'side'), q('enemy-reef', 1, 'tang', 'side', { thick: .3 }), q('enemy-reef', 2, 'puffer', 'side', { thick: .85, step: 14 }), q('enemy-reef', 3, 'seahorse', 'side', { thick: .4 }),
  q('enemy-deep', 0, 'dolphin', 'side', { thick: .5 }), q('enemy-deep', 1, 'hammer', 'side', { thick: .5 }), q('enemy-deep', 2, 'jelly', 'front', { thick: .7, step: 14 }), { src: 'enemy-squid', name: 'squid', kind: 'side', res: 200, step: 14, thick: .6 },
  q('enemy-abyss', 0, 'angler', 'side', { thick: .7 }), q('enemy-abyss', 1, 'viper', 'side', { thick: .4 }), q('enemy-abyss', 2, 'lantern', 'side', { thick: .42 }), q('enemy-abyss', 3, 'oarfish', 'side', { thick: .3 }),
  q('enemy-top', 0, 'crab', 'top', { thick: .5, back: .5 }), q('enemy-top', 1, 'turtle', 'top', { thick: .6, back: .35 }), q('enemy-top', 2, 'ray', 'top', { thick: .28, back: .4 }), q('enemy-top', 3, 'isopod', 'top', { thick: .55, back: .3 }),
  { src: 'boss-sharkB', name: 'boss-shark', kind: 'side', res: 320, step: 13, thick: .46, tex: 1280, eps: .5 },
  { src: 'boss-squidA', name: 'boss-squid', kind: 'front', res: 360, step: 12, thick: .62, back: .5, tex: 1536, eps: .5 }, { src: 'boss-tentacle', name: 'tentacle', kind: 'front', res: 240, step: 12, thick: .9, back: .8, tex: 1280 },
  { src: 'boss-queenB', name: 'boss-queen', kind: 'front', res: 340, step: 12, thick: .60, back: .45, tex: 1280, eps: .5 },
  p('props-reef', 0, 'staghorn', { thick: .8 }), p('props-reef', 1, 'table'), p('props-reef', 2, 'boulder'), p('props-reef', 3, 'fan', { thick: .3 }), p('props-reef', 4, 'tube'), p('props-reef', 5, 'arch', { thick: .5 }),
  p('props-ruin', 0, 'column'), p('props-ruin', 1, 'head'), p('props-ruin', 2, 'gate', { thick: .24 }), p('props-ruin', 3, 'anchor', { thick: .45 }), p('props-ruin', 4, 'glass'), p('props-ruin', 5, 'lily', { thick: .5 }),
  p('props-vent', 0, 'smoker'), p('props-vent', 1, 'worms'), p('props-vent', 2, 'basalt'), p('props-vent', 3, 'skull'), p('props-vent', 4, 'ribs', { thick: .5 }), p('props-vent', 5, 'crust'),
  ...[0, 1, 2, 3].map(i => q('hero-hairB', i, 'hero' + i, 'front', { res: 260, step: 12, thick: .82, back: .9, pow: .56, tex: 768 })),
  ...[0, 1].map(i => q('horse-chibi', i, 'horse' + i, 'side', { res: 260, step: 11, thick: .62, tex: 768 })),
  // 海馬大小姐與她的動物
  ...[0, 1, 2, 3].map(i => q('lady-face', i, 'lady' + i, 'front', { res: 280, step: 11, thick: .74, back: .8, pow: .56, tex: 768 })),
  q('pets-a', 0, 'sailfish', 'side', { thick: .4, step: 11 }), q('pets-a', 1, 'mola', 'side', { thick: .34, step: 13 }), q('pets-a', 2, 'archer', 'side', { thick: .45, step: 12 }), q('pets-a', 3, 'eel', 'side', { thick: .8, step: 10 }),
  q('pets-b', 0, 'urchin', 'front', { thick: 1, back: 1, step: 12 }), q('pets-b', 1, 'star', 'front', { thick: .5, back: .5, step: 13 }), q('pets-b', 2, 'anemone', 'front', { thick: .85, back: .7, step: 13 }), q('pets-b', 3, 'straw', 'side', { thick: .8, step: 12 }),
  { src: 'chest', name: 'chest', kind: 'front', cell: [0, 0, 2, 1], res: 240, step: 12, thick: .8, back: .6 }, { src: 'chest', name: 'chestOpen', kind: 'front', cell: [1, 0, 2, 1], res: 240, step: 12, thick: .8, back: .6 },
];

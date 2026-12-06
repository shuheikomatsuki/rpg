import type { MemberDef } from '../src/game/defs.ts';

export const members: Readonly<Record<string, MemberDef>> = {
  hero: {
    name: '主人公',
    look: 'hero',
    levels: [
      { exp: 0, hp: 30, mp: 8, atk: 12, def: 8, agi: 10 },
      { exp: 20, hp: 36, mp: 10, atk: 15, def: 10, agi: 12 },
      { exp: 50, hp: 43, mp: 13, atk: 18, def: 12, agi: 13 },
      { exp: 100, hp: 50, mp: 15, atk: 21, def: 14, agi: 15 },
      { exp: 170, hp: 58, mp: 18, atk: 25, def: 17, agi: 17 },
      { exp: 260, hp: 66, mp: 21, atk: 28, def: 19, agi: 18 },
      { exp: 380, hp: 75, mp: 24, atk: 32, def: 22, agi: 20 },
      { exp: 530, hp: 84, mp: 27, atk: 36, def: 25, agi: 22 },
      { exp: 720, hp: 94, mp: 30, atk: 40, def: 28, agi: 24 },
      { exp: 950, hp: 105, mp: 34, atk: 45, def: 31, agi: 26 },
    ],
  },
};

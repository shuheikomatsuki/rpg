import type { EncounterTable, EnemyDef } from '../src/game/defs.ts';

export const enemies: Readonly<Record<string, EnemyDef>> = {
  'stray-dog': { name: 'のらいぬ', look: 'beast', color: '#8a6440', level: 1, hp: 14, atk: 11, def: 5, agi: 9, exp: 8, money: 6 },
  'big-rat': { name: 'おおねずみ', look: 'beast', color: '#7c7c8c', level: 1, hp: 9, atk: 9, def: 4, agi: 12, exp: 5, money: 3 },
  'broken-drone': { name: 'こわれたドローン', look: 'machine', color: '#98a4b4', level: 2, hp: 18, atk: 12, def: 10, agi: 7, exp: 12, money: 10 },
  'night-bat': { name: 'よふかしコウモリ', look: 'beast', color: '#6a4c8c', level: 2, hp: 12, atk: 12, def: 5, agi: 14, exp: 10, money: 5 },
  thug: { name: 'ちんぴら', look: 'humanoid', color: '#a04848', level: 3, hp: 24, atk: 14, def: 8, agi: 9, exp: 18, money: 25 },
  'police-officer': { name: '警官', look: 'humanoid', color: '#3c5aa8', level: 4, hp: 30, atk: 13, def: 10, agi: 10, exp: 0, money: 0 },
  'police-dog': { name: '警察犬', look: 'beast', color: '#c8a060', level: 3, hp: 20, atk: 14, def: 6, agi: 15, exp: 0, money: 0 },
};

export const police: readonly (readonly string[])[] = [
  ['police-officer', 'police-dog'],
  ['police-officer', 'police-officer', 'police-dog'],
  ['police-officer', 'police-officer', 'police-dog', 'police-dog'],
];

export const encounters: Readonly<Record<string, EncounterTable>> = {
  'test-field': {
    day: [
      { symbol: 'beast', enemies: ['stray-dog'], weight: 3 },
      { symbol: 'beast', enemies: ['big-rat', 'big-rat'], weight: 2 },
      { symbol: 'machine', enemies: ['broken-drone'], weight: 1 },
    ],
    night: [
      { symbol: 'beast', enemies: ['night-bat', 'night-bat'], weight: 2 },
      { symbol: 'humanoid', enemies: ['thug'], weight: 2 },
      { symbol: 'beast', enemies: ['stray-dog', 'stray-dog'], weight: 1 },
    ],
  },
};

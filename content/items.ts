import type { ItemDef } from '../src/game/defs.ts';

export const items: Readonly<Record<string, ItemDef>> = {
  herb: { name: 'やくそう', price: 8, heal: 30 },
  bread: { name: 'パン', price: 5, heal: 10 },
  potion: { name: 'きずぐすり', price: 40, heal: 80 },
};

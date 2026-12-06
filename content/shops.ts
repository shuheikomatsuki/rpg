import type { ShopDef } from '../src/game/defs.ts';

export const shops: Readonly<Record<string, ShopDef>> = {
  'test-shop': { items: ['herb', 'bread', 'potion'] },
};

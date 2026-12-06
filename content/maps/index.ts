import type { MapDesign } from '../../src/game/map/design.ts';
import { interior } from './interior.ts';
import { testField } from './test-field.ts';
import { houseInsideSize, shopInsideSize, testTown } from './test-town.ts';

export const mapDesigns: readonly MapDesign[] = [
  testTown,
  testField,
  interior('house-a-inside', houseInsideSize, { map: 'test-town', doorAt: [4, 5] }, [
    { op: 'npc', id: 'house-a-mother', at: [2, 2], facing: 'down', look: 'villager', talk: 'talk.house-a' },
  ]),
  interior('house-b-inside', houseInsideSize, { map: 'test-town', doorAt: [11, 5] }),
  interior('shop-inside', shopInsideSize, { map: 'test-town', doorAt: [22, 6] }, [
    { op: 'npc', id: 'shop-clerk', at: [6, 2], facing: 'down', look: 'clerk', talk: 'talk.shop-clerk', shop: 'test-shop' },
  ]),
  interior('house-c-inside', houseInsideSize, { map: 'test-town', doorAt: [21, 16] }),
];

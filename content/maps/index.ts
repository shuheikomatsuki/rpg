import type { MapDesign } from '../../src/game/map/design.ts';
import { interior } from './interior.ts';
import { houseInsideSize, shopInsideSize, testTown } from './test-town.ts';

export const mapDesigns: readonly MapDesign[] = [
  testTown,
  interior('house-a-inside', houseInsideSize, { map: 'test-town', doorAt: [4, 5] }),
  interior('house-b-inside', houseInsideSize, { map: 'test-town', doorAt: [11, 5] }),
  interior('shop-inside', shopInsideSize, { map: 'test-town', doorAt: [22, 6] }),
  interior('house-c-inside', houseInsideSize, { map: 'test-town', doorAt: [21, 16] }),
];

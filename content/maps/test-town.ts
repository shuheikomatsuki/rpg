import type { MapDesign } from '../../src/game/map/design.ts';
import { interiorEntry } from './interior.ts';

export const houseInsideSize = [9, 7] as const;
export const shopInsideSize = [12, 8] as const;

export const testTown: MapDesign = {
  id: 'test-town',
  kind: 'outdoor',
  size: [30, 22],
  base: 'grass',
  ops: [
    { op: 'road', from: [0, 8], to: [29, 8], width: 2 },
    { op: 'road', from: [14, 10], to: [14, 21], width: 2 },
    { op: 'fill', terrain: 'water', area: { at: [2, 12], size: [6, 5] } },
    { op: 'building', id: 'house-a', prefab: 'house.small', at: [2, 2], door: { map: 'house-a-inside', at: interiorEntry(houseInsideSize), facing: 'up' } },
    { op: 'building', id: 'house-b', prefab: 'house.small', at: [9, 2], roof: 'blue', door: { map: 'house-b-inside', at: interiorEntry(houseInsideSize), facing: 'up' } },
    { op: 'building', id: 'shop', prefab: 'shop.large', at: [19, 1], door: { map: 'shop-inside', at: interiorEntry(shopInsideSize), facing: 'up' } },
    { op: 'building', id: 'house-c', prefab: 'house.brick', at: [19, 13], door: { map: 'house-c-inside', at: interiorEntry(houseInsideSize), facing: 'up' } },
    { op: 'sign', at: [13, 11], message: 'sign.town' },
    { op: 'sign', at: [24, 10], message: 'sign.shop' },
    { op: 'npc', id: 'elder', at: [10, 11], facing: 'right', look: 'elder', talk: 'talk.elder' },
    { op: 'npc', id: 'pond-villager', at: [9, 14], facing: 'left', look: 'villager', talk: 'talk.pond' },
    { op: 'props', kind: 'lamp', at: [[8, 7], [17, 7], [12, 11], [17, 11]] },
    { op: 'exit', id: 'to-field-a', at: [29, 8], approach: 'right', target: { map: 'test-field', at: [1, 8], facing: 'right' } },
    { op: 'exit', id: 'to-field-b', at: [29, 9], approach: 'right', target: { map: 'test-field', at: [1, 9], facing: 'right' } },
    { op: 'border', prop: 'tree' },
    { op: 'scatter', kind: 'tree', area: { at: [1, 18], size: [12, 3] }, density: 0.35, seed: 7 },
    { op: 'scatter', kind: 'tree', area: { at: [26, 11], size: [3, 10] }, density: 0.4, seed: 8 },
    { op: 'scatter', kind: 'flower', area: { at: [1, 1], size: [28, 20] }, density: 0.06, seed: 3 },
  ],
};

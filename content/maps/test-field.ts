import type { MapDesign } from '../../src/game/map/design.ts';

export const testField: MapDesign = {
  id: 'test-field',
  kind: 'outdoor',
  size: [32, 24],
  base: 'grass',
  encounters: { table: 'test-field', max: 5 },
  ops: [
    { op: 'road', from: [0, 8], to: [9, 8], width: 2 },
    { op: 'exit', id: 'to-town-a', at: [0, 8], approach: 'left', target: { map: 'test-town', at: [28, 8], facing: 'left' } },
    { op: 'exit', id: 'to-town-b', at: [0, 9], approach: 'left', target: { map: 'test-town', at: [28, 9], facing: 'left' } },
    { op: 'sign', at: [3, 7], message: 'sign.field' },
    { op: 'fill', terrain: 'water', area: { at: [22, 3], size: [5, 4] } },
    { op: 'border', prop: 'tree' },
    { op: 'scatter', kind: 'tree', area: { at: [12, 1], size: [19, 22] }, density: 0.12, seed: 21 },
    { op: 'scatter', kind: 'tree', area: { at: [1, 13], size: [10, 10] }, density: 0.3, seed: 22 },
    { op: 'scatter', kind: 'flower', area: { at: [1, 1], size: [30, 22] }, density: 0.05, seed: 23 },
  ],
};

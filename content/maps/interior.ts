import type { DesignOp, MapDesign } from '../../src/game/map/design.ts';
import type { Point } from '../../src/game/types.ts';

export function interior(id: string, size: Point, outside: { readonly map: string; readonly doorAt: Point }, extra: readonly DesignOp[] = []): MapDesign {
  const exitX = Math.floor(size[0] / 2);
  return {
    id,
    kind: 'indoor',
    size,
    base: 'floor',
    ops: [
      { op: 'walls' },
      {
        op: 'exit',
        id: `${id}-exit`,
        at: [exitX, size[1] - 1],
        approach: 'down',
        target: { map: outside.map, at: [outside.doorAt[0], outside.doorAt[1] + 1], facing: 'down' },
      },
      ...extra,
    ],
  };
}

export function interiorEntry(size: Point): Point {
  return [Math.floor(size[0] / 2), size[1] - 2];
}

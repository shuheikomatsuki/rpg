import { createRandom } from '../rng.ts';
import { dirStep, type Point } from '../types.ts';
import type { Area, BuildingPrefab, DesignOp, MapDesign } from './design.ts';
import type { Building, Door, GameMap, Npc, Prop, Sign, Terrain } from './types.ts';

export class MapDesignError extends Error {}

function cellsOf(area: Area): Point[] {
  const out: Point[] = [];
  for (let y = area.at[1]; y < area.at[1] + area.size[1]; y++) {
    for (let x = area.at[0]; x < area.at[0] + area.size[0]; x++) out.push([x, y]);
  }
  return out;
}

export function generateMap(design: MapDesign, prefabs: Readonly<Record<string, BuildingPrefab>>): GameMap {
  const [width, height] = design.size;
  const terrain: Terrain[] = Array.from({ length: width * height }, (): Terrain => design.base);
  const props: Prop[] = [];
  const buildings: Building[] = [];
  const doors: Door[] = [];
  const signs: Sign[] = [];
  const npcs: Npc[] = [];
  const occupied = Array.from({ length: width * height }, () => false);
  const reserved = Array.from({ length: width * height }, () => false);

  const fail = (op: DesignOp, message: string): never => {
    throw new MapDesignError(`${design.id}: ${op.op} の指定が不正: ${message}`);
  };
  const inBounds = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height;
  const idx = (x: number, y: number) => y * width + x;
  const requireInBounds = (op: DesignOp, p: Point) => {
    if (!inBounds(p[0], p[1])) fail(op, `(${p[0]},${p[1]}) がマップ（${width}×${height}）の外`);
  };
  const setTerrain = (x: number, y: number, t: Terrain) => {
    if (inBounds(x, y)) terrain[idx(x, y)] = t;
  };
  const isFree = (x: number, y: number) => inBounds(x, y) && !occupied[idx(x, y)];
  const addProp = (op: DesignOp, x: number, y: number, kind: Prop['kind']) => {
    requireInBounds(op, [x, y]);
    if (occupied[idx(x, y)]) fail(op, `(${x},${y}) には既に建物か物がある`);
    occupied[idx(x, y)] = true;
    props.push({ kind, at: [x, y] });
  };

  for (const op of design.ops) {
    switch (op.op) {
      case 'fill':
        for (const [x, y] of cellsOf(op.area)) setTerrain(x, y, op.terrain);
        break;
      case 'road': {
        requireInBounds(op, op.from);
        requireInBounds(op, op.to);
        const [x0, y0] = op.from;
        const [x1, y1] = op.to;
        for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) {
          for (let w = 0; w < op.width; w++) setTerrain(x, y0 + w, 'road');
        }
        for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) {
          for (let w = 0; w < op.width; w++) setTerrain(x1 + w, y, 'road');
        }
        break;
      }
      case 'border': {
        const gaps = new Set((op.gaps ?? []).map(([x, y]) => idx(x, y)));
        for (let y = 0; y < height; y++) {
          for (let x = 0; x < width; x++) {
            const edge = x === 0 || y === 0 || x === width - 1 || y === height - 1;
            if (!edge || gaps.has(idx(x, y)) || terrain[idx(x, y)] === 'road' || !isFree(x, y)) continue;
            addProp(op, x, y, op.prop);
          }
        }
        break;
      }
      case 'walls':
        for (let y = 0; y < height; y++) {
          for (let x = 0; x < width; x++) {
            if (x === 0 || y === 0 || x === width - 1 || y === height - 1) setTerrain(x, y, 'wall');
          }
        }
        break;
      case 'building': {
        const prefab = prefabs[op.prefab];
        if (!prefab) return fail(op, `部品 "${op.prefab}" が存在しない`);
        const [bx, by] = op.at;
        const [bw, bh] = prefab.size;
        requireInBounds(op, [bx, by]);
        requireInBounds(op, [bx + bw - 1, by + bh - 1]);
        for (const [x, y] of cellsOf({ at: op.at, size: prefab.size })) {
          if (occupied[idx(x, y)]) fail(op, `建物 "${op.id}" が (${x},${y}) で他の建物か物と重なる`);
          occupied[idx(x, y)] = true;
        }
        const doorAt: Point = [bx + prefab.doorOffset, by + bh - 1];
        buildings.push({ id: op.id, at: op.at, size: prefab.size, stories: prefab.stories, wall: prefab.wall, roof: op.roof ?? prefab.roof, doorX: doorAt[0] });
        doors.push({ id: op.id, at: doorAt, approach: 'up', target: op.door });
        const front: Point = [doorAt[0], doorAt[1] + 1];
        if (inBounds(front[0], front[1])) reserved[idx(front[0], front[1])] = true;
        break;
      }
      case 'props':
        for (const [x, y] of op.at) addProp(op, x, y, op.kind);
        break;
      case 'sign':
        addProp(op, op.at[0], op.at[1], 'sign');
        signs.push({ at: op.at, message: op.message });
        break;
      case 'npc':
        requireInBounds(op, op.at);
        if (occupied[idx(op.at[0], op.at[1])]) fail(op, `人 "${op.id}" の位置 (${op.at[0]},${op.at[1]}) には既に建物か物がある`);
        occupied[idx(op.at[0], op.at[1])] = true;
        npcs.push({ id: op.id, at: op.at, facing: op.facing, look: op.look, talk: op.talk, ...(op.shop === undefined ? {} : { shop: op.shop }) });
        break;
      case 'scatter': {
        const rand = createRandom(op.seed);
        for (const [x, y] of cellsOf(op.area)) {
          const roll = rand();
          if (!inBounds(x, y) || roll >= op.density) continue;
          const t = terrain[idx(x, y)];
          if (t !== 'grass' || occupied[idx(x, y)] || reserved[idx(x, y)]) continue;
          if (op.kind === 'flower') setTerrain(x, y, 'flower');
          else addProp(op, x, y, op.kind);
        }
        break;
      }
      case 'exit': {
        requireInBounds(op, op.at);
        doors.push({ id: op.id, at: op.at, approach: op.approach, target: op.target });
        const [dx, dy] = dirStep[op.approach];
        const front: Point = [op.at[0] - dx, op.at[1] - dy];
        if (inBounds(front[0], front[1])) reserved[idx(front[0], front[1])] = true;
        break;
      }
    }
  }

  return { id: design.id, kind: design.kind, width, height, terrain, props, buildings, doors, signs, npcs, encounters: design.encounters ?? null };
}

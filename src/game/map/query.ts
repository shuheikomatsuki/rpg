import type { Point } from '../types.ts';
import type { Door, GameMap, Npc, Sign, Terrain } from './types.ts';

const blockingTerrain: ReadonlySet<Terrain> = new Set<Terrain>(['water', 'wall']);

export class MapQuery {
  readonly map: GameMap;
  private readonly blocked: boolean[];
  private readonly doorsByCell: Map<number, Door>;

  constructor(map: GameMap) {
    this.map = map;
    this.blocked = map.terrain.map((t) => blockingTerrain.has(t));
    for (const p of map.props) this.blocked[this.index(p.at[0], p.at[1])] = true;
    for (const n of map.npcs) this.blocked[this.index(n.at[0], n.at[1])] = true;
    for (const b of map.buildings) {
      for (let y = b.at[1]; y < b.at[1] + b.size[1]; y++) {
        for (let x = b.at[0]; x < b.at[0] + b.size[0]; x++) this.blocked[this.index(x, y)] = true;
      }
    }
    this.doorsByCell = new Map(map.doors.map((d) => [this.index(d.at[0], d.at[1]), d]));
  }

  index(x: number, y: number): number {
    return y * this.map.width + x;
  }

  inBounds(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.map.width && y < this.map.height;
  }

  terrainAt(x: number, y: number): Terrain | undefined {
    return this.inBounds(x, y) ? this.map.terrain[this.index(x, y)] : undefined;
  }

  isWalkable(x: number, y: number): boolean {
    return this.inBounds(x, y) && !this.blocked[this.index(x, y)];
  }

  signAt(x: number, y: number): Sign | undefined {
    return this.map.signs.find((s) => s.at[0] === x && s.at[1] === y);
  }

  npcAt(x: number, y: number): Npc | undefined {
    return this.map.npcs.find((n) => n.at[0] === x && n.at[1] === y);
  }

  doorAt(x: number, y: number): Door | undefined {
    return this.inBounds(x, y) ? this.doorsByCell.get(this.index(x, y)) : undefined;
  }

  reachableFrom(start: Point): boolean[] {
    const seen = Array.from({ length: this.map.width * this.map.height }, () => false);
    if (!this.isWalkable(start[0], start[1])) return seen;
    const queue: Point[] = [start];
    seen[this.index(start[0], start[1])] = true;
    while (queue.length > 0) {
      const next = queue.shift();
      if (!next) break;
      const [x, y] = next;
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) {
        if (!this.isWalkable(nx, ny) || seen[this.index(nx, ny)]) continue;
        seen[this.index(nx, ny)] = true;
        queue.push([nx, ny]);
      }
    }
    return seen;
  }
}

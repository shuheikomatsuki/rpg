import type { BuildingPrefab, MapDesign } from './map/design.ts';
import { generateMap } from './map/generate.ts';
import { MapQuery } from './map/query.ts';

export class World {
  private readonly maps: Map<string, MapQuery>;

  constructor(designs: readonly MapDesign[], prefabs: Readonly<Record<string, BuildingPrefab>>) {
    this.maps = new Map(designs.map((d) => [d.id, new MapQuery(generateMap(d, prefabs))]));
  }

  has(id: string): boolean {
    return this.maps.has(id);
  }

  get(id: string): MapQuery {
    const map = this.maps.get(id);
    if (!map) throw new Error(`マップ "${id}" が存在しない`);
    return map;
  }

  all(): MapQuery[] {
    return [...this.maps.values()];
  }
}

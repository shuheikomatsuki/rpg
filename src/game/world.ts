import type { BuildingPrefab, MapDesign } from './map/design.ts';
import { generateMap } from './map/generate.ts';
import { MapQuery } from './map/query.ts';

export type Messages = Readonly<Record<string, readonly string[]>>;

export class World {
  private readonly maps: Map<string, MapQuery>;
  readonly messages: Messages;

  constructor(designs: readonly MapDesign[], prefabs: Readonly<Record<string, BuildingPrefab>>, messages: Messages) {
    this.messages = messages;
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

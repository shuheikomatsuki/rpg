import type { BuildingPrefab, MapDesign } from './map/design.ts';
import { generateMap } from './map/generate.ts';
import { MapQuery } from './map/query.ts';

export type Messages = Readonly<Record<string, readonly string[]>>;

export interface GameContent {
  readonly designs: readonly MapDesign[];
  readonly prefabs: Readonly<Record<string, BuildingPrefab>>;
  readonly messages: Messages;
}

export class World {
  private readonly maps: Map<string, MapQuery>;
  readonly content: GameContent;

  constructor(content: GameContent) {
    this.content = content;
    this.maps = new Map(content.designs.map((d) => [d.id, new MapQuery(generateMap(d, content.prefabs))]));
  }

  get messages(): Messages {
    return this.content.messages;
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

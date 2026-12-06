export type TileKind = 'grass' | 'flower' | 'road' | 'water' | 'tree' | 'lamp';

export interface Building {
  x: number;
  y: number;
  w: number;
  h: number;
  stories: number;
  wall: 'plaster' | 'brick';
  roof: 'red' | 'blue' | 'green';
  doorX: number;
}

export interface MapData {
  width: number;
  height: number;
  rows: string[];
  buildings: Building[];
  start: { x: number; y: number };
}

const symbols: Record<string, TileKind> = {
  '.': 'grass',
  ',': 'flower',
  '=': 'road',
  '~': 'water',
  T: 'tree',
  L: 'lamp',
};

const blocking: ReadonlySet<TileKind> = new Set(['water', 'tree', 'lamp']);

export class GridMap {
  readonly width: number;
  readonly height: number;
  readonly buildings: readonly Building[];
  readonly start: { x: number; y: number };
  private readonly tiles: TileKind[];
  private readonly occupied: (Building | null)[];

  constructor(data: MapData) {
    this.width = data.width;
    this.height = data.height;
    this.buildings = data.buildings;
    this.start = data.start;
    this.tiles = data.rows.flatMap((row) => [...row].map((c) => symbols[c] ?? 'grass'));
    this.occupied = new Array(this.width * this.height).fill(null);
    for (const b of data.buildings) {
      for (let y = b.y; y < b.y + b.h; y++) {
        for (let x = b.x; x < b.x + b.w; x++) this.occupied[y * this.width + x] = b;
      }
    }
  }

  inBounds(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  tileAt(x: number, y: number): TileKind {
    return this.tiles[y * this.width + x];
  }

  buildingAt(x: number, y: number): Building | null {
    return this.occupied[y * this.width + x];
  }

  isWalkable(x: number, y: number): boolean {
    if (!this.inBounds(x, y)) return false;
    if (this.buildingAt(x, y)) return false;
    return !blocking.has(this.tileAt(x, y));
  }

  cellsOf(kind: TileKind): { x: number; y: number }[] {
    const cells: { x: number; y: number }[] = [];
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) if (this.tileAt(x, y) === kind) cells.push({ x, y });
    }
    return cells;
  }
}

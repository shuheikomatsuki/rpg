import type { GridMap } from './map';

export type Dir = 'up' | 'down' | 'left' | 'right';

const step: Record<Dir, [number, number]> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};

const secondsPerCell = 0.16;

export class Player {
  x: number;
  y: number;
  facing: Dir = 'down';
  private fromX: number;
  private fromY: number;
  private progress = 1;

  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
    this.fromX = x;
    this.fromY = y;
  }

  get moving(): boolean {
    return this.progress < 1;
  }

  get renderX(): number {
    return this.fromX + (this.x - this.fromX) * this.progress;
  }

  get renderY(): number {
    return this.fromY + (this.y - this.fromY) * this.progress;
  }

  get walkPhase(): number {
    return this.moving ? Math.floor(this.progress * 2) : 0;
  }

  update(dt: number, input: Dir | null, map: GridMap): void {
    if (this.moving) {
      this.progress = Math.min(1, this.progress + dt / secondsPerCell);
      if (this.moving) return;
    }
    if (!input) return;
    this.facing = input;
    const [dx, dy] = step[input];
    const nx = this.x + dx;
    const ny = this.y + dy;
    if (!map.isWalkable(nx, ny)) return;
    this.fromX = this.x;
    this.fromY = this.y;
    this.x = nx;
    this.y = ny;
    this.progress = 0;
  }
}

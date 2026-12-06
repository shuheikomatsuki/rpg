import type { MapQuery } from './map/query.ts';
import type { GameState } from './state.ts';
import { minutesPerDay } from './state.ts';
import { layoutText } from './text/layout.ts';
import { nightFactor } from './time.ts';
import { dirStep, type Dir } from './types.ts';
import type { World } from './world.ts';

export const ticksPerSecond = 60;
export const ticksPerCell = 10;
export const ticksPerChar = 2;

export interface InputFrame {
  readonly dir: Dir | null;
  readonly confirm: boolean;
}

export interface PlayerView {
  readonly x: number;
  readonly y: number;
  readonly facing: Dir;
  readonly walkPhase: number;
}

export interface MessageView {
  readonly id: string;
  readonly page: number;
  readonly pages: number;
  readonly lines: readonly string[];
  readonly shown: number;
  readonly complete: boolean;
}

interface OpenMessage {
  readonly id: string;
  readonly pages: readonly string[];
  page: number;
  lines: readonly string[];
  total: number;
  typed: number;
}

interface Movement {
  readonly fromX: number;
  readonly fromY: number;
  progress: number;
}

export class Game {
  readonly world: World;
  private current: GameState;
  private movement: Movement | null = null;
  private openMessage: OpenMessage | null = null;
  private mapVersion = 0;
  private tickCount = 0;

  constructor(world: World, state: GameState) {
    this.world = world;
    this.current = state;
  }

  get state(): GameState {
    return this.current;
  }

  get map(): MapQuery {
    return this.world.get(this.current.mapId);
  }

  get mapChanges(): number {
    return this.mapVersion;
  }

  get moving(): boolean {
    return this.movement !== null;
  }

  get ticks(): number {
    return this.tickCount;
  }

  get night(): number {
    return nightFactor(this.current.minutes);
  }

  get message(): MessageView | null {
    const m = this.openMessage;
    if (!m) return null;
    const shown = Math.min(m.total, Math.floor(m.typed / ticksPerChar));
    return { id: m.id, page: m.page, pages: m.pages.length, lines: m.lines, shown, complete: shown >= m.total };
  }

  showMessage(id: string, options: { readonly complete?: boolean } = {}): void {
    const pages = this.world.messages[id];
    if (!pages || pages.length === 0) throw new Error(`文章 "${id}" が存在しない`);
    this.openMessage = { id, pages, page: 0, lines: [], total: 0, typed: 0 };
    this.turnPage(0);
    if (options.complete) this.openMessage.typed = this.openMessage.total * ticksPerChar;
  }

  load(state: GameState): void {
    this.current = state;
    this.movement = null;
    this.openMessage = null;
    this.mapVersion++;
  }

  playerView(): PlayerView {
    const { x, y, facing } = this.current.player;
    if (!this.movement) return { x, y, facing, walkPhase: 0 };
    const t = this.movement.progress / ticksPerCell;
    return {
      x: this.movement.fromX + (x - this.movement.fromX) * t,
      y: this.movement.fromY + (y - this.movement.fromY) * t,
      facing,
      walkPhase: t < 0.5 ? 1 : 0,
    };
  }

  tick(input: InputFrame): void {
    this.tickCount++;
    this.advanceClock();
    if (this.openMessage) {
      this.updateMessage(this.openMessage, input.confirm);
      return;
    }
    if (this.movement) {
      this.movement.progress++;
      if (this.movement.progress < ticksPerCell) return;
      this.movement = null;
    }
    if (input.confirm && this.examine()) return;
    if (input.dir) this.tryMove(input.dir);
  }

  private turnPage(page: number): void {
    const m = this.openMessage;
    if (!m) return;
    const lines = layoutText(m.pages[page] ?? '');
    m.page = page;
    m.lines = lines;
    m.total = lines.reduce((n, l) => n + [...l].length, 0);
    m.typed = 0;
  }

  private updateMessage(m: OpenMessage, confirm: boolean): void {
    const complete = Math.floor(m.typed / ticksPerChar) >= m.total;
    if (!confirm) {
      if (!complete) m.typed++;
      return;
    }
    if (!complete) m.typed = m.total * ticksPerChar;
    else if (m.page + 1 < m.pages.length) this.turnPage(m.page + 1);
    else this.openMessage = null;
  }

  private examine(): boolean {
    const { x, y, facing } = this.current.player;
    const [dx, dy] = dirStep[facing];
    const sign = this.map.signAt(x + dx, y + dy);
    if (!sign) return false;
    this.showMessage(sign.message);
    return true;
  }

  private advanceClock(): void {
    let minutes = (Math.round(this.current.minutes * ticksPerSecond) + 1) / ticksPerSecond;
    let day = this.current.day;
    if (minutes >= minutesPerDay) {
      minutes -= minutesPerDay;
      day++;
    }
    this.current = { ...this.current, minutes, day };
  }

  private tryMove(dir: Dir): void {
    const { x, y } = this.current.player;
    this.current = { ...this.current, player: { x, y, facing: dir } };
    const [dx, dy] = dirStep[dir];
    const nx = x + dx;
    const ny = y + dy;
    const map = this.map;
    const door = map.doorAt(nx, ny);
    if (door && door.approach === dir) {
      const [tx, ty] = door.target.at;
      this.load({ ...this.current, mapId: door.target.map, player: { x: tx, y: ty, facing: door.target.facing } });
      return;
    }
    if (!map.isWalkable(nx, ny)) return;
    this.current = { ...this.current, player: { x: nx, y: ny, facing: dir } };
    this.movement = { fromX: x, fromY: y, progress: 0 };
  }
}

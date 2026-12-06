import { Dialog, type ChoiceView, type DialogStep, type MessageView } from './dialog.ts';
import type { InputFrame } from './input.ts';
import type { MapQuery } from './map/query.ts';
import type { GameState } from './state.ts';
import { minutesPerDay } from './state.ts';
import { fillTemplate, type TemplateParams } from './text/template.ts';
import { formatClock, nightFactor } from './time.ts';
import { dirStep, type Dir } from './types.ts';
import type { World } from './world.ts';

export const ticksPerSecond = 60;
export const ticksPerCell = 10;

export type GameAction = { readonly type: 'none' };

export interface PlayerView {
  readonly x: number;
  readonly y: number;
  readonly facing: Dir;
  readonly walkPhase: number;
}

export interface UiView {
  readonly clock: string;
  readonly night: boolean;
  readonly message: MessageView | null;
  readonly choice: ChoiceView | null;
}

interface Movement {
  readonly fromX: number;
  readonly fromY: number;
  progress: number;
}

const opposite: Readonly<Record<Dir, Dir>> = { up: 'down', down: 'up', left: 'right', right: 'left' };

export class Game {
  readonly world: World;
  private current: GameState;
  private movement: Movement | null = null;
  private readonly dialog = new Dialog<GameAction>();
  private readonly npcFacing = new Map<string, Dir>();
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
    return this.dialog.message();
  }

  get choice(): ChoiceView | null {
    return this.dialog.choiceView();
  }

  ui(): UiView {
    return { clock: formatClock(this.current.minutes), night: this.night >= 0.5, message: this.message, choice: this.choice };
  }

  npcFacingOf(id: string): Dir | undefined {
    return this.npcFacing.get(id);
  }

  text(id: string, params: TemplateParams = {}): string[] {
    const pages = this.world.messages[id];
    if (!pages || pages.length === 0) throw new Error(`文章 "${id}" が存在しない`);
    return pages.map((p) => fillTemplate(p, params));
  }

  say(id: string, params: TemplateParams = {}): void {
    this.dialog.push({ kind: 'text', pages: this.text(id, params) });
  }

  showDialog(...steps: DialogStep<GameAction>[]): void {
    this.dialog.push(...steps);
  }

  completeTyping(): void {
    this.dialog.completeTyping();
  }

  load(state: GameState): void {
    this.current = state;
    this.movement = null;
    this.dialog.clear();
    this.npcFacing.clear();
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
    if (this.dialog.active) {
      const action = this.dialog.tick(input);
      if (action) this.perform(action);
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

  private perform(action: GameAction): void {
    switch (action.type) {
      case 'none':
        break;
    }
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

  private examine(): boolean {
    const { x, y, facing } = this.current.player;
    const [dx, dy] = dirStep[facing];
    const map = this.map;
    const npc = map.npcAt(x + dx, y + dy);
    if (npc) {
      this.npcFacing.set(npc.id, opposite[facing]);
      this.say(npc.talk);
      return true;
    }
    const sign = map.signAt(x + dx, y + dy);
    if (sign) {
      this.say(sign.message);
      return true;
    }
    return false;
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

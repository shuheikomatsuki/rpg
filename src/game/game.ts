import { statsAt } from './defs.ts';
import { Dialog, type ChoiceOption, type ChoiceView, type DialogStep, type MessageView } from './dialog.ts';
import type { InputFrame } from './input.ts';
import type { MapQuery } from './map/query.ts';
import { parseSave } from './save.ts';
import type { GameState, Member } from './state.ts';
import { memoryStore, type SaveStore } from './storage.ts';
import { minutesPerDay } from './state.ts';
import { fillTemplate, type TemplateParams } from './text/template.ts';
import { formatClock, nightFactor } from './time.ts';
import { dirStep, type Dir } from './types.ts';
import type { World } from './world.ts';

export const ticksPerSecond = 60;
export const ticksPerCell = 10;

export type GameAction =
  | { readonly type: 'none' }
  | { readonly type: 'menu.party' }
  | { readonly type: 'menu.items' }
  | { readonly type: 'menu.save' }
  | { readonly type: 'save.continue' };

export interface MemberView {
  readonly id: string;
  readonly name: string;
  readonly level: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly mp: number;
  readonly maxMp: number;
  readonly atk: number;
  readonly def: number;
  readonly agi: number;
}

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
  private readonly store: SaveStore;

  constructor(world: World, state: GameState, store: SaveStore = memoryStore()) {
    this.world = world;
    this.current = state;
    this.store = store;
  }

  label(id: string): string {
    return this.text(id)[0] ?? id;
  }

  member(m: Member): MemberView {
    const def = this.world.content.members[m.id];
    if (!def) throw new Error(`仲間 "${m.id}" が存在しない`);
    const s = statsAt(def, m.level);
    return {
      id: m.id,
      name: def.name,
      level: m.level,
      hp: Math.max(0, s.hp - m.hpLost),
      maxHp: s.hp,
      mp: Math.max(0, s.mp - m.mpUsed),
      maxMp: s.mp,
      atk: s.atk,
      def: s.def,
      agi: s.agi,
    };
  }

  get canSave(): boolean {
    return true;
  }

  savedGame(): GameState | null {
    const json = this.store.read();
    if (json === null) return null;
    try {
      return parseSave(JSON.parse(json));
    } catch {
      return null;
    }
  }

  offerContinue(): void {
    if (!this.savedGame()) return;
    this.showDialog(
      { kind: 'text', pages: this.text('title.found-save') },
      {
        kind: 'choice',
        cancel: null,
        options: [
          { label: this.label('label.continue'), action: { type: 'save.continue' } },
          { label: this.label('label.new-game'), action: { type: 'none' } },
        ],
      },
    );
  }

  openMenu(): void {
    const options: ChoiceOption<GameAction>[] = [
      { label: this.label('label.party'), action: { type: 'menu.party' } },
      { label: this.label('label.items'), action: { type: 'menu.items' } },
      { label: this.label('label.save'), action: { type: 'menu.save' } },
    ];
    this.showDialog({ kind: 'choice', place: 'menu', cancel: { type: 'none' }, options });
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
    if (input.cancel) {
      this.openMenu();
      return;
    }
    if (input.dir) this.tryMove(input.dir);
  }

  perform(action: GameAction): void {
    switch (action.type) {
      case 'none':
        break;
      case 'menu.party':
        for (const m of this.current.party) {
          const v = this.member(m);
          this.say('menu.party', { name: v.name, level: v.level, hp: v.hp, maxhp: v.maxHp, mp: v.mp, maxmp: v.maxMp, atk: v.atk, def: v.def, agi: v.agi });
        }
        this.say('menu.money', { money: this.current.money });
        break;
      case 'menu.items': {
        const lines = Object.entries(this.current.items)
          .filter(([, n]) => n > 0)
          .map(([id, n]) => this.text('menu.item-line', { item: this.world.content.items[id]?.name ?? id, count: n })[0] ?? '');
        if (lines.length === 0) {
          this.say('menu.no-items');
          break;
        }
        const pages: string[] = [];
        for (let i = 0; i < lines.length; i += 3) pages.push(lines.slice(i, i + 3).join('\n'));
        this.dialog.push({ kind: 'text', pages });
        break;
      }
      case 'menu.save':
        if (!this.canSave) {
          this.say('menu.cannot-save');
          break;
        }
        this.store.write(JSON.stringify(this.current));
        this.say('menu.saved');
        break;
      case 'save.continue': {
        const saved = this.savedGame();
        if (saved) this.load(saved);
        break;
      }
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

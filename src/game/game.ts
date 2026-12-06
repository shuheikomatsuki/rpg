import { Battle, type BattleCommand, type BattleEvent, type FighterInit, type Side } from './battle.ts';
import { levelForExp, statsAt, type EncounterEntry, type EncounterTable } from './defs.ts';
import { canHoldSymbol, FieldSymbols, type FieldSymbol, type SymbolView } from './field.ts';
import { nextRandom } from './rng.ts';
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
  | { readonly type: 'save.continue' }
  | { readonly type: 'battle.log.attack' }
  | { readonly type: 'battle.target'; readonly target: number }
  | { readonly type: 'battle.log.defend' }
  | { readonly type: 'battle.items' }
  | { readonly type: 'battle.use'; readonly item: string; readonly target: number | null }
  | { readonly type: 'battle.log.flee' };

export interface BattleView {
  readonly enemies: readonly { readonly name: string; readonly look: string; readonly color: string; readonly alive: boolean; readonly acting: boolean }[];
  readonly party: readonly { readonly name: string; readonly hp: number; readonly maxHp: number; readonly mp: number; readonly maxMp: number; readonly acting: boolean }[];
  readonly order: readonly { readonly side: Side; readonly look: string; readonly color: string }[];
}

type BattleEnding = 'won' | 'lost' | 'fled';

interface ActiveBattle {
  readonly battle: Battle;
  readonly enemyIds: readonly string[];
  readonly symbolId: number | null;
  ending: BattleEnding | null;
}

const calmTicksAfterBattle = 90;
const respawnIntervalTicks = 600;
const spawnMinDistance = 6;
const weakLevelGap = 5;
const enemyLetters = 'ＡＢＣＤＥＦＧＨ';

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
  readonly battle: BattleView | null;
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
  private readonly symbols = new FieldSymbols();
  private active: ActiveBattle | null = null;
  private calmTicks = 0;
  private respawnTicks = 0;

  constructor(world: World, state: GameState, store: SaveStore = memoryStore()) {
    this.world = world;
    this.current = state;
    this.store = store;
    this.populate();
  }

  readonly random = (): number => {
    const r = nextRandom(this.current.seed);
    this.current = { ...this.current, seed: r.state };
    return r.value;
  };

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
    return this.active === null;
  }

  get inBattle(): boolean {
    return this.active !== null;
  }

  symbolViews(): SymbolView[] {
    return this.symbols.views();
  }

  replaceSymbols(placed: readonly { readonly entry: EncounterEntry; readonly at: readonly [number, number] }[]): void {
    this.symbols.clear();
    for (const { entry, at } of placed) this.symbols.add(entry.symbol, entry.enemies, this.isWeak(entry.enemies), at[0], at[1], 0);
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
    return { clock: formatClock(this.current.minutes), night: this.night >= 0.5, message: this.message, choice: this.choice, battle: this.battleView() };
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
    this.active = null;
    this.calmTicks = 0;
    this.respawnTicks = 0;
    this.mapVersion++;
    this.populate();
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
    if (!this.active) this.advanceClock();
    if (this.dialog.active) {
      const action = this.dialog.tick(input);
      if (action) this.perform(action);
      return;
    }
    if (this.active) {
      this.stepBattle(this.active);
      return;
    }
    if (this.tickField()) return;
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
      case 'battle.log.attack': {
        const targets = this.active?.battle.alive('enemy') ?? [];
        const only = targets[0];
        if (targets.length === 1 && only) {
          this.command({ type: 'attack', target: only.index });
          break;
        }
        this.showDialog({ kind: 'choice', place: 'battle', cancel: { type: 'none' }, options: targets.map((f) => ({ label: f.name, action: { type: 'battle.target', target: f.index } })) });
        break;
      }
      case 'battle.target':
        this.command({ type: 'attack', target: action.target });
        break;
      case 'battle.log.defend':
        this.command({ type: 'defend' });
        break;
      case 'battle.items': {
        const usable = Object.entries(this.current.items).filter(([id, n]) => n > 0 && (this.world.content.items[id]?.heal ?? 0) > 0);
        if (usable.length === 0) {
          this.say('battle.no-items');
          break;
        }
        const options = usable.map(([id]): ChoiceOption<GameAction> => ({ label: this.world.content.items[id]?.name ?? id, action: { type: 'battle.use', item: id, target: null } }));
        this.showDialog({ kind: 'choice', place: 'battle', cancel: { type: 'none' }, options });
        break;
      }
      case 'battle.use': {
        const battle = this.active?.battle;
        const def = this.world.content.items[action.item];
        if (!battle || !def) break;
        const allies = battle.alive('party');
        if (action.target === null && allies.length > 1) {
          this.showDialog({ kind: 'choice', place: 'battle', cancel: { type: 'none' }, options: allies.map((f) => ({ label: f.name, action: { type: 'battle.use', item: action.item, target: f.index } })) });
          break;
        }
        const count = this.current.items[action.item] ?? 0;
        if (count <= 0) break;
        this.current = { ...this.current, items: { ...this.current.items, [action.item]: count - 1 } };
        this.command({ type: 'heal', item: def.name, amount: def.heal ?? 0, target: action.target ?? battle.actor?.index ?? 0 });
        break;
      }
      case 'battle.log.flee':
        this.command({ type: 'flee' });
        break;
    }
  }

  startBattle(enemyIds: readonly string[], symbolId: number | null = null): void {
    const content = this.world.content;
    const party = this.current.party.map((m): FighterInit => {
      const v = this.member(m);
      return { side: 'party', id: m.id, name: v.name, look: content.members[m.id]?.look ?? 'hero', hp: v.hp, maxHp: v.maxHp, mp: v.mp, maxMp: v.maxMp, atk: v.atk, def: v.def, agi: v.agi };
    });
    const seen = new Map<string, number>();
    const enemies = enemyIds.map((id): FighterInit => {
      const def = content.enemies[id];
      if (!def) throw new Error(`敵 "${id}" が存在しない`);
      const n = seen.get(id) ?? 0;
      seen.set(id, n + 1);
      const name = enemyIds.filter((e) => e === id).length > 1 ? `${def.name}${enemyLetters[n] ?? ''}` : def.name;
      return { side: 'enemy', id, name, look: def.look, hp: def.hp, maxHp: def.hp, mp: 0, maxMp: 0, atk: def.atk, def: def.def, agi: def.agi };
    });
    this.movement = null;
    this.active = { battle: new Battle([...party, ...enemies], this.random, { canFlee: true }), enemyIds, symbolId, ending: null };
    const first = content.enemies[enemyIds[0] ?? '']?.name ?? '';
    this.say(enemyIds.length > 1 ? 'battle.appear-group' : 'battle.appear', { enemy: first });
  }

  private battleView(): BattleView | null {
    const a = this.active;
    if (!a) return null;
    const enemies = this.world.content.enemies;
    const actor = a.ending ? null : a.battle.actor;
    const color = (f: { side: Side; id: string }) => (f.side === 'enemy' ? (enemies[f.id]?.color ?? '#ffffff') : '#ffffff');
    return {
      enemies: a.battle.enemies.map((f) => ({ name: f.name, look: f.look, color: color(f), alive: f.hp > 0, acting: f === actor })),
      party: a.battle.party.map((f) => ({ name: f.name, hp: f.hp, maxHp: f.maxHp, mp: f.mp, maxMp: f.maxMp, acting: f === actor })),
      order: a.ending ? [] : a.battle.order(6).map((f) => ({ side: f.side, look: f.look, color: color(f) })),
    };
  }

  private command(command: BattleCommand): void {
    const battle = this.active?.battle;
    if (!battle) return;
    this.report(battle.act(command));
  }

  private report(events: readonly BattleEvent[]): void {
    const lines = events.map((e) => this.eventLine(e));
    const pages: string[] = [];
    for (let i = 0; i < lines.length; i += 3) pages.push(lines.slice(i, i + 3).join('\n'));
    if (pages.length > 0) this.dialog.push({ kind: 'text', pages });
  }

  private line(id: string, params: TemplateParams): string {
    return this.text(id, params)[0] ?? '';
  }

  private eventLine(e: BattleEvent): string {
    switch (e.type) {
      case 'attack':
        return this.line('battle.log.attack', { name: e.actor });
      case 'damage':
        return e.side === 'enemy' ? this.line('battle.log.damage-enemy', { enemy: e.target, damage: e.amount }) : this.line('battle.log.damage-party', { name: e.target, damage: e.amount });
      case 'miss':
        return this.line('battle.log.miss', { enemy: e.target });
      case 'defeated':
        return e.side === 'enemy' ? this.line('battle.log.defeated-enemy', { enemy: e.target }) : this.line('battle.log.defeated-party', { name: e.target });
      case 'defend':
        return this.line('battle.log.defend', { name: e.actor });
      case 'item':
        return this.line('battle.log.item', { name: e.actor, item: e.item });
      case 'heal':
        return this.line('battle.log.heal', { name: e.target, hp: e.amount });
      case 'flee':
        return e.success ? this.line('battle.log.flee', { name: e.actor }) : this.line('battle.log.flee-failed', {});
    }
  }

  private stepBattle(a: ActiveBattle): void {
    if (a.ending) {
      this.finishBattle(a, a.ending);
      return;
    }
    const battle = a.battle;
    const outcome = battle.outcome;
    if (outcome === 'ongoing') {
      const actor = battle.actor;
      if (!actor) return;
      if (actor.side === 'enemy') {
        this.report(battle.act(battle.enemyCommand()));
        return;
      }
      const options: ChoiceOption<GameAction>[] = [
        { label: this.label('label.attack'), action: { type: 'battle.log.attack' } },
        { label: this.label('label.defend'), action: { type: 'battle.log.defend' } },
        { label: this.label('label.battle-items'), action: { type: 'battle.items' } },
        { label: this.label('label.flee'), action: { type: 'battle.log.flee' } },
      ];
      this.showDialog({ kind: 'choice', place: 'battle', cancel: null, options });
      return;
    }
    a.ending = outcome;
    this.keepBattleHp(battle);
    if (outcome === 'won') {
      this.say('battle.won');
      this.gainRewards(a.enemyIds);
    } else if (outcome === 'lost') {
      this.say('battle.lost', { name: this.member(this.current.party[0] ?? { id: 'hero', level: 1, exp: 0, hpLost: 0, mpUsed: 0 }).name });
    }
  }

  private finishBattle(a: ActiveBattle, ending: BattleEnding): void {
    this.active = null;
    if (ending === 'lost') {
      this.respawn();
      return;
    }
    if (ending === 'won' && a.symbolId !== null) this.symbols.remove(a.symbolId);
    this.calmTicks = calmTicksAfterBattle;
  }

  private keepBattleHp(battle: Battle): void {
    const party = this.current.party.map((m, i) => {
      const f = battle.party[i];
      if (!f) return m;
      return { ...m, hpLost: f.maxHp - f.hp, mpUsed: f.maxMp - f.mp };
    });
    this.current = { ...this.current, party };
  }

  private gainRewards(enemyIds: readonly string[]): void {
    const defs = enemyIds.map((id) => this.world.content.enemies[id]);
    const exp = defs.reduce((n, d) => n + (d?.exp ?? 0), 0);
    const money = defs.reduce((n, d) => n + (d?.money ?? 0), 0);
    this.say('battle.rewards', { exp, money });
    const party = this.current.party.map((m) => {
      const def = this.world.content.members[m.id];
      if (!def || this.member(m).hp <= 0) return m;
      const total = m.exp + exp;
      const level = Math.max(m.level, levelForExp(def, total));
      if (level > m.level) this.say('battle.level-up', { name: def.name, level });
      return { ...m, exp: total, level };
    });
    this.current = { ...this.current, party, money: this.current.money + money };
  }

  private respawn(): void {
    const lost = Math.floor(this.current.money / 4);
    const { mapId, x, y, facing } = this.current.respawn;
    const party = this.current.party.map((m) => ({ ...m, hpLost: 0, mpUsed: 0 }));
    this.load({ ...this.current, mapId, player: { x, y, facing }, money: this.current.money - lost, party });
    this.say('battle.revived', { money: lost });
  }

  private encounterTable(): EncounterTable | null {
    const enc = this.map.map.encounters;
    return enc ? (this.world.content.encounters[enc.table] ?? null) : null;
  }

  private populate(): void {
    this.symbols.clear();
    const max = this.map.map.encounters?.max ?? 0;
    for (let i = 0; i < max; i++) this.spawnSymbol();
  }

  private pickEntry(entries: readonly EncounterEntry[]): EncounterEntry | undefined {
    const total = entries.reduce((n, e) => n + e.weight, 0);
    let roll = this.random() * total;
    for (const e of entries) {
      roll -= e.weight;
      if (roll < 0) return e;
    }
    return entries.at(-1);
  }

  private spawnSymbol(): void {
    const table = this.encounterTable();
    if (!table) return;
    const entry = this.pickEntry(this.night >= 0.5 ? table.night : table.day);
    if (!entry) return;
    const map = this.map;
    const { x: px, y: py } = this.current.player;
    for (let attempt = 0; attempt < 20; attempt++) {
      const x = Math.floor(this.random() * map.map.width);
      const y = Math.floor(this.random() * map.map.height);
      if (!canHoldSymbol(map, x, y) || this.symbols.at(x, y) || Math.abs(x - px) + Math.abs(y - py) < spawnMinDistance) continue;
      this.symbols.add(entry.symbol, entry.enemies, this.isWeak(entry.enemies), x, y, Math.floor(this.random() * 60));
      return;
    }
  }

  private isWeak(enemyIds: readonly string[]): boolean {
    const enemyLevel = Math.max(...enemyIds.map((id) => this.world.content.enemies[id]?.level ?? 1));
    const partyLevel = Math.max(...this.current.party.map((m) => m.level));
    return enemyLevel + weakLevelGap <= partyLevel;
  }

  private tickField(): boolean {
    if (this.calmTicks > 0) this.calmTicks--;
    const max = this.map.map.encounters?.max ?? 0;
    if (this.symbols.count < max && ++this.respawnTicks >= respawnIntervalTicks) {
      this.respawnTicks = 0;
      this.spawnSymbol();
    }
    const touched = this.symbols.tick({ map: this.map, player: this.current.player, calm: this.calmTicks > 0, random: this.random });
    if (!touched) return false;
    this.touch(touched);
    return true;
  }

  private touch(s: FieldSymbol): void {
    if (!s.weak) {
      this.startBattle(s.enemies, s.id);
      return;
    }
    this.symbols.remove(s.id);
    this.movement = null;
    this.say('field.weak-defeat', { enemy: this.world.content.enemies[s.enemies[0] ?? '']?.name ?? '' });
    this.gainRewards(s.enemies);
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
    const symbol = this.symbols.at(nx, ny);
    if (symbol) {
      if (this.calmTicks === 0) this.touch(symbol);
      return;
    }
    if (!map.isWalkable(nx, ny)) return;
    this.current = { ...this.current, player: { x: nx, y: ny, facing: dir } };
    this.movement = { fromX: x, fromY: y, progress: 0 };
  }
}

import { Battle, type BattleCommand, type BattleEvent, type FighterInit, type Side } from './battle.ts';
import { levelForExp, statsAt, type EncounterEntry, type EncounterTable } from './defs.ts';
import { canHoldSymbol, FieldSymbols, policeSight, type FieldSymbol, type SymbolView } from './field.ts';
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
  | { readonly type: 'battle.attack' }
  | { readonly type: 'battle.target'; readonly target: number }
  | { readonly type: 'battle.defend' }
  | { readonly type: 'battle.items' }
  | { readonly type: 'battle.use'; readonly item: string; readonly target: number | null }
  | { readonly type: 'battle.flee' }
  | { readonly type: 'battle.surrender' }
  | { readonly type: 'shop.buy'; readonly shop: string }
  | { readonly type: 'shop.buy-item'; readonly item: string }
  | { readonly type: 'shop.steal'; readonly shop: string };

export interface BattleView {
  readonly enemies: readonly { readonly name: string; readonly look: string; readonly color: string; readonly alive: boolean; readonly acting: boolean }[];
  readonly party: readonly { readonly name: string; readonly hp: number; readonly maxHp: number; readonly mp: number; readonly maxMp: number; readonly acting: boolean }[];
  readonly order: readonly { readonly side: Side; readonly look: string; readonly color: string }[];
  readonly groups: readonly { readonly name: string; readonly count: number }[];
}

type BattleEnding = 'won' | 'lost' | 'fled' | 'surrendered';

interface ActiveBattle {
  readonly battle: Battle;
  readonly enemyIds: readonly string[];
  readonly symbolId: number | null;
  readonly police: boolean;
  ending: BattleEnding | null;
}

const followDistance: readonly [number, number] = [1, 3];
const searchDistance: readonly [number, number] = [7, 12];
const followDelayTicks = 45;
const calmTicksAfterBattle = 90;
const respawnIntervalTicks = 600;
const spawnMinDistance = 6;
const weakLevelGap = 5;
const enemyLetters = 'ＡＢＣＤＥＦＧＨ';
const maxWanted = 3;
const lostSightTicks = 600;
const witnessRange = 6;
const stealChance = { alone: 0.6, witnessed: 0.3 };
const finePerStar = 100;
const releaseMinutes = 7 * 60;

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
  readonly wanted: number;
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
  private wantedLevel = 0;
  private unseenTicks = 0;
  private followers = 0;
  private arriving = 0;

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
    return this.active === null && this.wantedLevel === 0;
  }

  get wanted(): number {
    return this.wantedLevel;
  }

  setWanted(level: number): void {
    this.wantedLevel = Math.max(0, Math.min(maxWanted, level));
    this.unseenTicks = 0;
    this.followers = 0;
    this.symbols.removeWhere((s) => s.kind === 'police');
    this.adjustPolice();
  }

  placePolice(at: readonly (readonly [number, number])[]): void {
    this.symbols.removeWhere((s) => s.kind === 'police');
    const group = this.policeGroup();
    for (const [x, y] of at) this.symbols.add('police', group, false, x, y, 30);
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
    return { clock: formatClock(this.current.minutes), night: this.night >= 0.5, message: this.message, choice: this.choice, battle: this.battleView(), wanted: this.wantedLevel };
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

  load(state: GameState, keepWanted = false): void {
    if (!keepWanted) {
      this.wantedLevel = 0;
      this.unseenTicks = 0;
      this.followers = 0;
      this.arriving = 0;
    }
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
      case 'battle.attack': {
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
      case 'battle.defend':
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
      case 'battle.flee':
        this.command({ type: 'flee' });
        break;
      case 'battle.surrender': {
        const a = this.active;
        if (!a) break;
        a.ending = 'surrendered';
        this.keepBattleHp(a.battle);
        this.say('police.surrender', { name: this.leaderName() });
        break;
      }
      case 'shop.buy': {
        const options = (this.world.content.shops[action.shop]?.items ?? []).map((id): ChoiceOption<GameAction> => {
          const def = this.world.content.items[id];
          return { label: this.line('shop.item-line', { item: def?.name ?? id, price: def?.price ?? 0 }), action: { type: 'shop.buy-item', item: id } };
        });
        this.showDialog({ kind: 'choice', cancel: { type: 'none' }, options });
        break;
      }
      case 'shop.buy-item': {
        const def = this.world.content.items[action.item];
        if (!def) break;
        if (this.current.money < def.price) {
          this.say('shop.no-money');
          break;
        }
        this.current = { ...this.current, money: this.current.money - def.price, items: { ...this.current.items, [action.item]: (this.current.items[action.item] ?? 0) + 1 } };
        this.say('shop.bought', { item: def.name });
        break;
      }
      case 'shop.steal': {
        const choices = this.world.content.shops[action.shop]?.items ?? [];
        const witnessed = this.witnessed(this.map.map.npcs.find((n) => n.shop === action.shop)?.id ?? '');
        if (this.random() >= (witnessed ? stealChance.witnessed : stealChance.alone)) {
          this.say('shop.caught');
          this.raiseWanted();
          break;
        }
        const id = choices[Math.floor(this.random() * choices.length)];
        const def = id === undefined ? undefined : this.world.content.items[id];
        if (id === undefined || !def) break;
        this.current = {
          ...this.current,
          items: { ...this.current.items, [id]: (this.current.items[id] ?? 0) + 1 },
          stolen: { ...this.current.stolen, [id]: (this.current.stolen[id] ?? 0) + 1 },
        };
        this.say('shop.stolen', { item: def.name });
        break;
      }
    }
  }

  startBattle(enemyIds: readonly string[], symbolId: number | null = null, police = false): void {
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
    this.active = { battle: new Battle([...party, ...enemies], this.random, { canFlee: true }), enemyIds, symbolId, police, ending: null };
    const kinds = [...new Set(enemyIds)].map((id) => content.enemies[id]?.name ?? '');
    const same = kinds.length === 1 && enemyIds.length > 1;
    this.say(same ? 'battle.appear-group' : 'battle.appear', { enemy: kinds.join(this.line('battle.and', {})) });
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
      groups: this.enemyGroups(a.battle),
    };
  }

  private enemyGroups(battle: Battle): { name: string; count: number }[] {
    const counts = new Map<string, number>();
    for (const f of battle.alive('enemy')) {
      const name = this.world.content.enemies[f.id]?.name ?? f.name;
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    return [...counts].map(([name, count]) => ({ name, count }));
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
        { label: this.label('label.attack'), action: { type: 'battle.attack' } },
        { label: this.label('label.defend'), action: { type: 'battle.defend' } },
        { label: this.label('label.battle-items'), action: { type: 'battle.items' } },
        { label: this.label('label.flee'), action: { type: 'battle.flee' } },
      ];
      if (a.police) options.push({ label: this.label('label.surrender'), action: { type: 'battle.surrender' } });
      this.showDialog({ kind: 'choice', place: 'battle', cancel: null, options });
      return;
    }
    a.ending = outcome;
    this.keepBattleHp(battle);
    if (outcome === 'won' && a.police) {
      this.say('police.beaten');
    } else if (outcome === 'won') {
      this.say('battle.won');
      this.gainRewards(a.enemyIds);
    } else if (outcome === 'lost') {
      this.say(a.police ? 'police.arrested' : 'battle.lost', { name: this.leaderName() });
    }
  }

  private leaderName(): string {
    const first = this.current.party[0];
    return first ? this.member(first).name : '';
  }

  private finishBattle(a: ActiveBattle, ending: BattleEnding): void {
    this.active = null;
    if (a.police && (ending === 'lost' || ending === 'surrendered')) {
      this.arrest();
      return;
    }
    if (ending === 'lost') {
      this.respawn();
      return;
    }
    if (ending === 'won' && a.symbolId !== null) this.symbols.remove(a.symbolId);
    if (ending === 'won' && a.police) this.raiseWanted();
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
    this.adjustPolice();
  }

  private policeCount(): number {
    if (this.wantedLevel === 0) return 0;
    return this.map.map.kind === 'outdoor' ? Math.max(this.wantedLevel + 1, this.arriving) : this.followers;
  }

  private policeGroup(): readonly string[] {
    return this.world.content.police[Math.min(this.wantedLevel, maxWanted) - 1] ?? [];
  }

  private policeInSight(): number {
    const { x, y } = this.current.player;
    return this.symbols.all().filter((s) => s.kind === 'police' && Math.abs(s.x - x) + Math.abs(s.y - y) <= policeSight).length;
  }

  private adjustPolice(): void {
    const wanted = this.policeCount();
    let police = this.symbols.all().filter((s) => s.kind === 'police');
    if (police.length > wanted) {
      const keep = new Set(police.slice(0, wanted).map((s) => s.id));
      this.symbols.removeWhere((s) => s.kind === 'police' && !keep.has(s.id));
      police = police.filter((s) => keep.has(s.id));
    }
    const group = this.policeGroup();
    let arriving = this.arriving;
    this.arriving = 0;
    for (let n = police.length; n < wanted; n++) {
      const follower = arriving > 0;
      if (follower) arriving--;
      if (!this.spawnPolice(group, follower) && follower) this.followers--;
    }
  }

  private spawnPolice(group: readonly string[], follower: boolean): boolean {
    const map = this.map;
    const { x: px, y: py } = this.current.player;
    const [min, max] = follower ? followDistance : searchDistance;
    for (let attempt = 0; attempt < 40; attempt++) {
      const x = follower ? px - max + Math.floor(this.random() * (max * 2 + 1)) : Math.floor(this.random() * map.map.width);
      const y = follower ? py - max + Math.floor(this.random() * (max * 2 + 1)) : Math.floor(this.random() * map.map.height);
      const d = Math.abs(x - px) + Math.abs(y - py);
      if (d < min || d > max || !canHoldSymbol(map, x, y, 'police') || this.symbols.at(x, y)) continue;
      this.symbols.add('police', group, false, x, y, follower ? followDelayTicks : 30);
      return true;
    }
    return false;
  }

  private raiseWanted(): void {
    this.setWanted(this.wantedLevel + 1);
  }

  private tickWanted(): void {
    if (this.wantedLevel === 0) return;
    this.unseenTicks = this.policeInSight() > 0 ? 0 : this.unseenTicks + 1;
    if (this.unseenTicks < lostSightTicks) return;
    this.unseenTicks = 0;
    this.wantedLevel--;
    this.followers = 0;
    this.adjustPolice();
    this.say(this.wantedLevel === 0 ? 'police.escaped' : 'police.lowered');
  }

  private witnessed(except: string): boolean {
    const { x, y } = this.current.player;
    const near = (ax: number, ay: number, range: number) => Math.abs(ax - x) + Math.abs(ay - y) <= range;
    return this.map.map.npcs.some((n) => n.id !== except && near(n.at[0], n.at[1], witnessRange)) || this.symbols.all().some((s) => s.kind === 'police' && near(s.x, s.y, policeSight));
  }

  private offerShop(shop: string, npcId: string): void {
    this.showDialog({
      kind: 'choice',
      cancel: { type: 'none' },
      options: [
        { label: this.label('label.buy'), action: { type: 'shop.buy', shop } },
        { label: this.label('label.shoplift'), action: { type: 'shop.steal', shop }, crime: true, witnessed: this.witnessed(npcId) },
        { label: this.label('label.leave'), action: { type: 'none' } },
      ],
    });
  }

  private arrest(): void {
    const fine = Math.min(this.current.money, finePerStar * Math.max(1, this.wantedLevel));
    const items: Record<string, number> = { ...this.current.items };
    for (const [id, n] of Object.entries(this.current.stolen)) items[id] = Math.max(0, (items[id] ?? 0) - n);
    const { mapId, x, y, facing } = this.current.respawn;
    const party = this.current.party.map((m) => ({ ...m, hpLost: 0, mpUsed: 0 }));
    this.load({ ...this.current, mapId, player: { x, y, facing }, money: this.current.money - fine, items, stolen: {}, party, day: this.current.day + 1, minutes: releaseMinutes });
    this.say('police.released', { money: fine });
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
    this.tickWanted();
    if (this.dialog.active) return true;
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
      this.startBattle(s.enemies, s.id, s.kind === 'police');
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
      if (npc.shop) this.offerShop(npc.shop, npc.id);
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
      const entering = this.world.get(door.target.map).map.kind === 'indoor' || this.map.map.kind === 'outdoor';
      const seen = this.wantedLevel > 0 ? this.policeInSight() : 0;
      const lowered = this.wantedLevel > 0 && seen === 0 && entering;
      if (lowered) this.wantedLevel--;
      if (this.wantedLevel > 0) {
        this.followers = seen;
        this.arriving = seen;
        this.unseenTicks = 0;
      }
      this.load({ ...this.current, mapId: door.target.map, player: { x: tx, y: ty, facing: door.target.facing } }, true);
      if (seen > 0) this.say('police.followed');
      else if (lowered) this.say(this.wantedLevel === 0 ? 'police.escaped' : 'police.lowered');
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

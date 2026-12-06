export type Side = 'party' | 'enemy';

export interface FighterInit {
  readonly side: Side;
  readonly id: string;
  readonly name: string;
  readonly look: string;
  readonly hp: number;
  readonly maxHp: number;
  readonly mp: number;
  readonly maxMp: number;
  readonly atk: number;
  readonly def: number;
  readonly agi: number;
}

export interface Fighter extends FighterInit {
  readonly index: number;
  hp: number;
  mp: number;
  defending: boolean;
  time: number;
}

export type BattleCommand =
  | { readonly type: 'attack'; readonly target: number }
  | { readonly type: 'defend' }
  | { readonly type: 'heal'; readonly item: string; readonly amount: number; readonly target: number }
  | { readonly type: 'flee' };

export type BattleEvent =
  | { readonly type: 'attack'; readonly actor: string }
  | { readonly type: 'damage'; readonly target: string; readonly side: Side; readonly amount: number }
  | { readonly type: 'miss'; readonly target: string; readonly side: Side }
  | { readonly type: 'defeated'; readonly target: string; readonly side: Side }
  | { readonly type: 'defend'; readonly actor: string }
  | { readonly type: 'item'; readonly actor: string; readonly item: string }
  | { readonly type: 'heal'; readonly target: string; readonly amount: number }
  | { readonly type: 'flee'; readonly actor: string; readonly success: boolean };

export type Outcome = 'ongoing' | 'won' | 'lost' | 'fled';

export interface BattleOptions {
  readonly canFlee: boolean;
}

const timeScale = 1000;

export function turnDelay(agi: number): number {
  return timeScale / (Math.max(1, agi) + 10);
}

export function damage(atk: number, def: number, defending: boolean, random: () => number): number {
  const base = atk / 2 - def / 4;
  const rolled = base < 1 ? (random() < 0.5 ? 0 : 1) : Math.floor(base * (0.875 + random() * 0.25));
  return defending ? Math.floor(rolled / 2) : rolled;
}

export function fleeChance(partyAgi: number, enemyAgi: number): number {
  return Math.min(0.9, Math.max(0.2, 0.6 + (partyAgi - enemyAgi) / 50));
}

export class Battle {
  readonly fighters: readonly Fighter[];
  readonly options: BattleOptions;
  private readonly random: () => number;
  private fled = false;

  constructor(inits: readonly FighterInit[], random: () => number, options: BattleOptions) {
    this.random = random;
    this.options = options;
    this.fighters = inits.map((f, index) => ({ ...f, index, defending: false, time: turnDelay(f.agi) * (0.5 + random() * 0.5) }));
  }

  get party(): Fighter[] {
    return this.fighters.filter((f) => f.side === 'party');
  }

  get enemies(): Fighter[] {
    return this.fighters.filter((f) => f.side === 'enemy');
  }

  alive(side: Side): Fighter[] {
    return this.fighters.filter((f) => f.side === side && f.hp > 0);
  }

  get outcome(): Outcome {
    if (this.fled) return 'fled';
    if (this.alive('enemy').length === 0) return 'won';
    if (this.alive('party').length === 0) return 'lost';
    return 'ongoing';
  }

  get actor(): Fighter | null {
    return this.order(1)[0] ?? null;
  }

  order(count: number): Fighter[] {
    const living = this.fighters.filter((f) => f.hp > 0);
    const times = new Map(living.map((f) => [f.index, f.time]));
    const out: Fighter[] = [];
    while (out.length < count && living.length > 0) {
      let next = living[0];
      for (const f of living) {
        if (!next || (times.get(f.index) ?? 0) < (times.get(next.index) ?? 0)) next = f;
      }
      if (!next) break;
      out.push(next);
      times.set(next.index, (times.get(next.index) ?? 0) + turnDelay(next.agi));
    }
    return out;
  }

  act(command: BattleCommand): BattleEvent[] {
    const actor = this.actor;
    if (!actor || this.outcome !== 'ongoing') return [];
    actor.defending = false;
    const events = this.resolve(actor, command);
    actor.time += turnDelay(actor.agi);
    return events;
  }

  enemyCommand(): BattleCommand {
    const targets = this.alive('party');
    const target = targets[Math.floor(this.random() * targets.length)] ?? targets[0];
    return { type: 'attack', target: target?.index ?? 0 };
  }

  private resolve(actor: Fighter, command: BattleCommand): BattleEvent[] {
    switch (command.type) {
      case 'attack': {
        const target = this.liveTarget(command.target, actor.side === 'party' ? 'enemy' : 'party');
        if (!target) return [];
        const amount = Math.min(target.hp, damage(actor.atk, target.def, target.defending, this.random));
        target.hp -= amount;
        const events: BattleEvent[] = [{ type: 'attack', actor: actor.name }];
        events.push(amount > 0 ? { type: 'damage', target: target.name, side: target.side, amount } : { type: 'miss', target: target.name, side: target.side });
        if (target.hp <= 0) events.push({ type: 'defeated', target: target.name, side: target.side });
        return events;
      }
      case 'defend':
        actor.defending = true;
        return [{ type: 'defend', actor: actor.name }];
      case 'heal': {
        const target = this.liveTarget(command.target, actor.side);
        const events: BattleEvent[] = [{ type: 'item', actor: actor.name, item: command.item }];
        if (!target) return events;
        const amount = Math.min(target.maxHp - target.hp, command.amount);
        target.hp += amount;
        events.push({ type: 'heal', target: target.name, amount });
        return events;
      }
      case 'flee': {
        const fastest = (fs: Fighter[]) => Math.max(0, ...fs.map((f) => f.agi));
        const success = this.options.canFlee && this.random() < fleeChance(fastest(this.alive('party')), fastest(this.alive('enemy')));
        if (success) this.fled = true;
        return [{ type: 'flee', actor: actor.name, success }];
      }
    }
  }

  private liveTarget(index: number, side: Side): Fighter | undefined {
    const wanted = this.fighters[index];
    if (wanted && wanted.side === side && wanted.hp > 0) return wanted;
    return this.alive(side)[0];
  }
}

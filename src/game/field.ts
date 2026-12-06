import type { EncounterEntry } from './defs.ts';
import type { MapQuery } from './map/query.ts';
import { dirStep, type Dir } from './types.ts';

export type FieldSymbolKind = EncounterEntry['symbol'] | 'police';

export const senseRange = 5;
const wanderTicks = 20;
const chaseTicks = 13;
const policeChaseTicks = 11;
export const policeSight = 8;
const fleeTicks = 12;
const dirs: readonly Dir[] = ['up', 'down', 'left', 'right'];

export interface FieldSymbol {
  readonly id: number;
  readonly kind: FieldSymbolKind;
  readonly enemies: readonly string[];
  readonly weak: boolean;
  x: number;
  y: number;
  facing: Dir;
  fromX: number;
  fromY: number;
  progress: number;
  stepTicks: number;
  wait: number;
}

export interface SymbolView {
  readonly id: number;
  readonly kind: FieldSymbolKind;
  readonly weak: boolean;
  readonly x: number;
  readonly y: number;
  readonly facing: Dir;
  readonly walkPhase: number;
}

export interface SymbolTickContext {
  readonly map: MapQuery;
  readonly player: { readonly x: number; readonly y: number };
  readonly calm: boolean;
  readonly random: () => number;
}

export function canHoldSymbol(map: MapQuery, x: number, y: number, kind: FieldSymbolKind = 'beast'): boolean {
  if (!map.isWalkable(x, y) || map.doorAt(x, y)) return false;
  const t = map.terrainAt(x, y);
  return kind === 'police' || t === 'grass' || t === 'flower';
}

const distance = (ax: number, ay: number, bx: number, by: number) => Math.abs(ax - bx) + Math.abs(ay - by);

export class FieldSymbols {
  private list: FieldSymbol[] = [];
  private nextId = 1;

  get count(): number {
    return this.list.length;
  }

  clear(): void {
    this.list = [];
  }

  add(kind: FieldSymbolKind, enemies: readonly string[], weak: boolean, x: number, y: number, wait: number): FieldSymbol {
    const s: FieldSymbol = { id: this.nextId++, kind, enemies, weak, x, y, facing: 'down', fromX: x, fromY: y, progress: 0, stepTicks: 0, wait };
    this.list.push(s);
    return s;
  }

  removeWhere(test: (s: FieldSymbol) => boolean): void {
    this.list = this.list.filter((s) => !test(s));
  }

  all(): readonly FieldSymbol[] {
    return this.list;
  }

  remove(id: number): void {
    this.list = this.list.filter((s) => s.id !== id);
  }

  at(x: number, y: number): FieldSymbol | undefined {
    return this.list.find((s) => s.x === x && s.y === y);
  }

  views(): SymbolView[] {
    return this.list.map((s) => {
      const t = s.stepTicks > 0 ? s.progress / s.stepTicks : 1;
      return {
        id: s.id,
        kind: s.kind,
        weak: s.weak,
        x: s.fromX + (s.x - s.fromX) * t,
        y: s.fromY + (s.y - s.fromY) * t,
        facing: s.facing,
        walkPhase: s.stepTicks > 0 && t < 0.5 ? 1 : 0,
      };
    });
  }

  tick(ctx: SymbolTickContext): FieldSymbol | null {
    for (const s of this.list) {
      if (s.stepTicks > 0) {
        s.progress++;
        if (s.progress < s.stepTicks) continue;
        s.stepTicks = 0;
        s.fromX = s.x;
        s.fromY = s.y;
      }
      if (s.wait > 0) {
        s.wait--;
        continue;
      }
      const touched = this.decide(s, ctx);
      if (touched) return s;
    }
    return null;
  }

  private free(ctx: SymbolTickContext, self: FieldSymbol, x: number, y: number): boolean {
    if (!canHoldSymbol(ctx.map, x, y, self.kind)) return false;
    if (x === ctx.player.x && y === ctx.player.y) return false;
    return !this.list.some((o) => o !== self && ((o.x === x && o.y === y) || (o.fromX === x && o.fromY === y)));
  }

  private move(s: FieldSymbol, dir: Dir, ticks: number): void {
    const [dx, dy] = dirStep[dir];
    s.facing = dir;
    s.fromX = s.x;
    s.fromY = s.y;
    s.x += dx;
    s.y += dy;
    s.progress = 0;
    s.stepTicks = ticks;
  }

  private decide(s: FieldSymbol, ctx: SymbolTickContext): boolean {
    const { player } = ctx;
    const d = distance(s.x, s.y, player.x, player.y);
    const police = s.kind === 'police';
    if (!ctx.calm && d <= (police ? policeSight : senseRange)) {
      const ranked = dirs
        .map((dir) => {
          const [dx, dy] = dirStep[dir];
          return { dir, x: s.x + dx, y: s.y + dy, d: distance(s.x + dx, s.y + dy, player.x, player.y), r: ctx.random() };
        })
        .toSorted((a, b) => (s.weak ? b.d - a.d : a.d - b.d) || a.r - b.r);
      for (const c of ranked) {
        if (!s.weak && c.x === player.x && c.y === player.y) {
          s.facing = c.dir;
          return true;
        }
        if (s.weak ? c.d <= d : c.d >= d) break;
        if (this.free(ctx, s, c.x, c.y)) {
          this.move(s, c.dir, s.weak ? fleeTicks : police ? policeChaseTicks : chaseTicks);
          return false;
        }
      }
      s.wait = 10;
      return false;
    }
    if (ctx.random() < 0.5) {
      s.wait = 30 + Math.floor(ctx.random() * 60);
      return false;
    }
    const dir = dirs[Math.floor(ctx.random() * dirs.length)] ?? 'down';
    const [dx, dy] = dirStep[dir];
    if (this.free(ctx, s, s.x + dx, s.y + dy)) this.move(s, dir, wanderTicks);
    else s.wait = 20;
    return false;
  }
}

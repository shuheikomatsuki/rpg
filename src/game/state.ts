import type { Dir } from './types.ts';

export interface Position {
  readonly mapId: string;
  readonly x: number;
  readonly y: number;
  readonly facing: Dir;
}

export interface Member {
  readonly id: string;
  readonly level: number;
  readonly exp: number;
  readonly hpLost: number;
  readonly mpUsed: number;
}

export interface GameState {
  readonly version: 3;
  readonly mapId: string;
  readonly player: { readonly x: number; readonly y: number; readonly facing: Dir };
  readonly minutes: number;
  readonly day: number;
  readonly money: number;
  readonly flags: readonly string[];
  readonly seed: number;
  readonly party: readonly Member[];
  readonly items: Readonly<Record<string, number>>;
  readonly respawn: Position;
  readonly stolen: Readonly<Record<string, number>>;
}

export const saveVersion = 3;
export const minutesPerDay = 24 * 60;

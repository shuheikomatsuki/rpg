import type { Dir } from './types.ts';

export interface GameState {
  readonly version: 1;
  readonly mapId: string;
  readonly player: { readonly x: number; readonly y: number; readonly facing: Dir };
  readonly minutes: number;
  readonly day: number;
  readonly money: number;
  readonly flags: readonly string[];
  readonly seed: number;
}

export const minutesPerDay = 24 * 60;

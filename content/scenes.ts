import type { GameState } from '../src/game/state.ts';
import { newGameState } from './start.ts';

export interface Scene {
  readonly id: string;
  readonly title: string;
  readonly state: GameState;
}

export const scenes: readonly Scene[] = [
  { id: 'town-day', title: 'テスト用の町・昼', state: newGameState },
  { id: 'town-dusk', title: 'テスト用の町・夕方', state: { ...newGameState, minutes: 18 * 60 } },
  { id: 'town-night', title: 'テスト用の町・夜', state: { ...newGameState, minutes: 21 * 60 } },
  { id: 'town-shop-front-night', title: '店の前・夜', state: { ...newGameState, minutes: 22 * 60, player: { x: 22, y: 8, facing: 'up' } } },
  { id: 'house-a-inside', title: '民家Aの中', state: { ...newGameState, mapId: 'house-a-inside', player: { x: 4, y: 5, facing: 'up' } } },
  { id: 'shop-inside', title: '店の中', state: { ...newGameState, mapId: 'shop-inside', player: { x: 6, y: 6, facing: 'up' } } },
];

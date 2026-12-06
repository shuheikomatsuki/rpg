import type { GameState } from '../src/game/state.ts';

export const newGameState: GameState = {
  version: 1,
  mapId: 'test-town',
  player: { x: 14, y: 12, facing: 'down' },
  minutes: 9 * 60,
  day: 1,
  money: 500,
  flags: [],
  seed: 1,
};

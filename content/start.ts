import type { GameState } from '../src/game/state.ts';

export const newGameState: GameState = {
  version: 3,
  mapId: 'test-town',
  player: { x: 14, y: 12, facing: 'down' },
  minutes: 9 * 60,
  day: 1,
  money: 500,
  flags: [],
  seed: 1,
  party: [{ id: 'hero', level: 1, exp: 0, hpLost: 0, mpUsed: 0 }],
  items: { herb: 2 },
  respawn: { mapId: 'test-town', x: 14, y: 12, facing: 'down' },
  stolen: {},
};

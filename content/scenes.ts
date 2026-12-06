import type { Game } from '../src/game/game.ts';
import { noInput } from '../src/game/input.ts';
import type { GameState } from '../src/game/state.ts';
import { newGameState } from './start.ts';

export interface Scene {
  readonly id: string;
  readonly title: string;
  readonly state: GameState;
  readonly setup?: (game: Game) => void;
}

const reading = (id: string) => (game: Game) => {
  game.say(id);
  game.completeTyping();
};

const battle = (enemies: readonly string[], toCommands: boolean, police = false) => (game: Game) => {
  game.startBattle(enemies, null, police);
  game.completeTyping();
  if (!toCommands) return;
  for (let i = 0; i < 20 && !game.choice; i++) {
    game.completeTyping();
    game.tick({ ...noInput, confirm: true });
    game.tick(noInput);
  }
};

const field = { ...newGameState, mapId: 'test-field', player: { x: 2, y: 9, facing: 'right' } } satisfies GameState;

export const scenes: readonly Scene[] = [
  { id: 'town-day', title: 'テスト用の町・昼', state: newGameState },
  { id: 'town-dusk', title: 'テスト用の町・夕方', state: { ...newGameState, minutes: 18 * 60 } },
  { id: 'town-night', title: 'テスト用の町・夜', state: { ...newGameState, minutes: 21 * 60 } },
  { id: 'town-shop-front-night', title: '店の前・夜', state: { ...newGameState, minutes: 22 * 60, player: { x: 22, y: 8, facing: 'up' } } },
  { id: 'town-sign-message', title: '町の看板を読む', state: { ...newGameState, player: { x: 14, y: 11, facing: 'left' } }, setup: reading('sign.town') },
  { id: 'town-sign-message-night', title: '店の看板を読む・夜', state: { ...newGameState, minutes: 21 * 60, player: { x: 24, y: 9, facing: 'down' } }, setup: reading('sign.shop') },
  { id: 'town-menu', title: 'メニューを開いた', state: newGameState, setup: (game) => game.openMenu() },
  { id: 'town-party', title: 'パーティーの能力', state: newGameState, setup: (game) => {
    game.perform({ type: 'menu.party' });
    game.completeTyping();
  } },
  { id: 'field-day', title: '野原・昼（敵のシンボル）', state: field },
  { id: 'field-night', title: '野原・夜（敵のシンボル）', state: { ...field, minutes: 21 * 60 } },
  { id: 'field-strong', title: '野原・レベル10（弱い敵は逃げる）', state: { ...field, party: [{ id: 'hero', level: 10, exp: 950, hpLost: 0, mpUsed: 0 }] } },
  { id: 'field-weak-nearby', title: '野原・弱い敵がすぐ近くにいる', state: { ...field, player: { x: 13, y: 10, facing: 'right' }, party: [{ id: 'hero', level: 10, exp: 950, hpLost: 0, mpUsed: 0 }] }, setup: (game) => {
    game.replaceSymbols([{ entry: { symbol: 'beast', enemies: ['big-rat'], weight: 1 }, at: [15, 10] }]);
  } },
  { id: 'field-enemy-nearby', title: '野原・敵がすぐ近くにいる', state: { ...field, player: { x: 13, y: 10, facing: 'right' } }, setup: (game) => {
    game.replaceSymbols([{ entry: { symbol: 'beast', enemies: ['stray-dog'], weight: 1 }, at: [17, 10] }]);
  } },
  { id: 'battle-appear', title: '戦闘・敵があらわれた', state: field, setup: battle(['big-rat', 'big-rat'], false) },
  { id: 'battle-command', title: '戦闘・コマンドを選ぶ', state: field, setup: battle(['stray-dog', 'broken-drone', 'thug'], true) },
  { id: 'battle-night', title: '戦闘・夜', state: { ...field, minutes: 21 * 60 }, setup: battle(['night-bat', 'night-bat'], true) },
  { id: 'shop-counter', title: '店の人に話しかける（買う・万引き）', state: { ...newGameState, mapId: 'shop-inside', player: { x: 6, y: 3, facing: 'up' } }, setup: (game) => {
    game.tick({ ...noInput, confirm: true });
    game.completeTyping();
    for (let i = 0; i < 3 && !game.choice; i++) game.tick(noInput);
  } },
  { id: 'town-wanted', title: '町・警察に追われている（★1）', state: { ...newGameState, player: { x: 22, y: 8, facing: 'down' } }, setup: (game) => game.setWanted(1) },
  { id: 'town-wanted-seen', title: '町・警官に見られながら店の前にいる（★1）', state: { ...newGameState, player: { x: 22, y: 8, facing: 'down' } }, setup: (game) => {
    game.setWanted(1);
    game.placePolice([[19, 10], [24, 11]]);
  } },
  { id: 'town-wanted-3', title: '町・警察に追われている（★3）', state: { ...newGameState, minutes: 21 * 60, player: { x: 22, y: 8, facing: 'down' } }, setup: (game) => game.setWanted(3) },
  { id: 'battle-police', title: '戦闘・警察', state: { ...newGameState, player: { x: 22, y: 8, facing: 'down' } }, setup: (game) => {
    game.setWanted(1);
    battle(['police-officer', 'police-dog'], true, true)(game);
  } },
  { id: 'house-a-inside', title: '民家Aの中', state: { ...newGameState, mapId: 'house-a-inside', player: { x: 4, y: 5, facing: 'up' } } },
  { id: 'shop-inside', title: '店の中', state: { ...newGameState, mapId: 'shop-inside', player: { x: 6, y: 6, facing: 'up' } } },
];

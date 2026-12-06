import { scenes } from '../../content/scenes.ts';
import type { ChoiceView, MessageView } from '../game/dialog.ts';
import { ticksPerCell, type BattleView } from '../game/game.ts';
import type { SymbolView } from '../game/field.ts';
import { noInput, type InputFrame } from '../game/input.ts';
import type { GameState } from '../game/state.ts';
import { formatClock } from '../game/time.ts';
import type { Dir } from '../game/types.ts';
import type { GameLoop } from '../loop.ts';
import type { WorldRenderer } from '../render/worldRenderer.ts';

export interface DebugContext {
  readonly loop: GameLoop;
  readonly world: WorldRenderer;
}

export type DebugKey = 'confirm' | 'cancel' | Dir;

export type DebugState = GameState & {
  readonly clock: string;
  readonly moving: boolean;
  readonly message: MessageView | null;
  readonly choice: ChoiceView | null;
  readonly symbols: readonly SymbolView[];
  readonly battle: BattleView | null;
  readonly wanted: number;
  readonly canSave: boolean;
};

export interface DebugApi {
  readonly scenes: () => string[];
  readonly loadScene: (id: string, minutes?: number) => void;
  readonly state: () => DebugState;
  readonly pause: () => void;
  readonly resume: () => void;
  readonly step: (ticks: number, dir?: Dir) => void;
  readonly walk: (dir: Dir, cells: number) => void;
  readonly press: (key?: DebugKey) => void;
  readonly npcFacing: (id: string) => Dir | undefined;
  readonly render: () => void;
  readonly stats: () => { readonly drawCalls: number; readonly triangles: number; readonly frameTimes: readonly number[] };
}

declare global {
  interface Window {
    __game?: DebugApi;
  }
}

function keyInput(key: DebugKey): InputFrame {
  if (key === 'confirm') return { ...noInput, confirm: true };
  if (key === 'cancel') return { ...noInput, cancel: true };
  return { ...noInput, press: key };
}

export function installDebug(ctx: DebugContext): void {
  const { loop, world } = ctx;
  const game = loop.game;
  const loadScene = (id: string, minutes?: number) => {
    const scene = scenes.find((s) => s.id === id);
    if (!scene) throw new Error(`場面 "${id}" が存在しない。存在する場面: ${scenes.map((s) => s.id).join(', ')}`);
    game.load(minutes === undefined ? scene.state : { ...scene.state, minutes });
    if (scene.setup) scene.setup(game);
    world.render(game);
  };
  const api: DebugApi = {
    scenes: () => scenes.map((s) => s.id),
    loadScene,
    state: () => ({ ...game.state, clock: formatClock(game.state.minutes), moving: game.moving, message: game.message, choice: game.choice, symbols: game.symbolViews(), battle: game.ui().battle, wanted: game.wanted, canSave: game.canSave }),
    pause: () => {
      loop.paused = true;
    },
    resume: () => {
      loop.paused = false;
    },
    step: (ticks, dir) => {
      loop.step(ticks, { ...noInput, dir: dir ?? null });
      world.render(game);
    },
    walk: (dir, cells) => {
      loop.step((cells - 1) * ticksPerCell + 1, { ...noInput, dir });
      while (game.moving) loop.step(1, noInput);
      world.render(game);
    },
    press: (key = 'confirm') => {
      loop.step(1, keyInput(key));
      world.render(game);
    },
    npcFacing: (id) => game.npcFacingOf(id),
    render: () => world.render(game),
    stats: () => ({
      drawCalls: world.renderer.info.render.calls,
      triangles: world.renderer.info.render.triangles,
      frameTimes: [...loop.frameTimes],
    }),
  };
  window.__game = api;

  const params = new URLSearchParams(location.search);
  if (params.get('paused') === '1') loop.paused = true;
  const minutes = parseTime(params.get('time'));
  const scene = params.get('scene');
  if (scene) loadScene(scene, minutes);
  else if (minutes !== undefined) {
    game.load({ ...game.state, minutes });
    world.render(game);
  }
}

export function parseTime(value: string | null): number | undefined {
  const m = /^(\d{1,2})(?::(\d{2}))?$/.exec(value ?? '');
  if (!m) return undefined;
  const hours = Number(m[1]);
  const mins = Number(m[2] ?? 0);
  if (hours > 23 || mins > 59) return undefined;
  return hours * 60 + mins;
}

import { scenes } from '../../content/scenes.ts';
import { ticksPerCell, type MessageView } from '../game/game.ts';
import type { GameState } from '../game/state.ts';
import { formatClock } from '../game/time.ts';
import type { Dir } from '../game/types.ts';
import type { GameLoop } from '../loop.ts';
import type { WorldRenderer } from '../render/worldRenderer.ts';

export interface DebugContext {
  readonly loop: GameLoop;
  readonly world: WorldRenderer;
}

export interface DebugApi {
  readonly scenes: () => string[];
  readonly loadScene: (id: string) => void;
  readonly state: () => GameState & { readonly clock: string; readonly moving: boolean; readonly message: MessageView | null };
  readonly pause: () => void;
  readonly resume: () => void;
  readonly step: (ticks: number, dir?: Dir) => void;
  readonly walk: (dir: Dir, cells: number) => void;
  readonly press: () => void;
  readonly render: () => void;
  readonly stats: () => { readonly drawCalls: number; readonly triangles: number; readonly frameTimes: readonly number[] };
}

declare global {
  interface Window {
    __game?: DebugApi;
  }
}

export function installDebug(ctx: DebugContext): void {
  const { loop, world } = ctx;
  const game = loop.game;
  const loadScene = (id: string) => {
    const scene = scenes.find((s) => s.id === id);
    if (!scene) throw new Error(`場面 "${id}" が存在しない。存在する場面: ${scenes.map((s) => s.id).join(', ')}`);
    game.load(scene.state);
    if (scene.message) game.showMessage(scene.message, { complete: true });
    world.render(game);
  };
  const api: DebugApi = {
    scenes: () => scenes.map((s) => s.id),
    loadScene,
    state: () => ({ ...game.state, clock: formatClock(game.state.minutes), moving: game.moving, message: game.message }),
    pause: () => {
      loop.paused = true;
    },
    resume: () => {
      loop.paused = false;
    },
    step: (ticks, dir) => {
      loop.step(ticks, { dir: dir ?? null, confirm: false });
      world.render(game);
    },
    walk: (dir, cells) => {
      loop.step((cells - 1) * ticksPerCell + 1, { dir, confirm: false });
      while (game.moving) loop.step(1, { dir: null, confirm: false });
      world.render(game);
    },
    press: () => {
      loop.step(1, { dir: null, confirm: true });
      world.render(game);
    },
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
  const scene = params.get('scene');
  if (scene) loadScene(scene);
}

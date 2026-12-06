import { ticksPerSecond, type Game } from './game/game.ts';
import type { InputFrame } from './game/input.ts';

const tickMs = 1000 / ticksPerSecond;
const maxCatchUpTicks = 5;

export interface LoopHooks {
  readonly input: () => InputFrame;
  readonly render: () => void;
}

export class GameLoop {
  readonly game: Game;
  paused = false;
  readonly frameTimes: number[] = [];
  private readonly hooks: LoopHooks;
  private last = 0;
  private carry = 0;

  constructor(game: Game, hooks: LoopHooks) {
    this.game = game;
    this.hooks = hooks;
  }

  start(): void {
    this.last = performance.now();
    requestAnimationFrame((t) => this.frame(t));
  }

  step(ticks: number, input: InputFrame): void {
    for (let i = 0; i < ticks; i++) this.game.tick(input);
  }

  private frame(now: number): void {
    const startedAt = performance.now();
    if (!this.paused) {
      this.carry += now - this.last;
      let ticks = 0;
      while (this.carry >= tickMs && ticks < maxCatchUpTicks) {
        this.game.tick(this.hooks.input());
        this.carry -= tickMs;
        ticks++;
      }
      if (ticks === maxCatchUpTicks) this.carry = 0;
    }
    this.last = now;
    this.hooks.render();
    this.frameTimes.push(performance.now() - startedAt);
    if (this.frameTimes.length > 600) this.frameTimes.shift();
    requestAnimationFrame((t) => this.frame(t));
  }
}

import type { InputFrame } from '../game/game.ts';
import type { Dir } from '../game/types.ts';

const keyDirs: Readonly<Record<string, Dir>> = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
};

const confirmKeys: ReadonlySet<string> = new Set(['Enter', 'Space', 'KeyZ']);

export class Keyboard {
  private readonly held: Dir[] = [];
  private presses = 0;

  constructor(target: Window) {
    target.addEventListener('keydown', (e) => {
      if (confirmKeys.has(e.code)) {
        e.preventDefault();
        if (!e.repeat) this.presses++;
        return;
      }
      const d = keyDirs[e.code];
      if (!d) return;
      e.preventDefault();
      if (!this.held.includes(d)) this.held.push(d);
    });
    target.addEventListener('keyup', (e) => {
      const d = keyDirs[e.code];
      if (!d) return;
      const i = this.held.indexOf(d);
      if (i >= 0) this.held.splice(i, 1);
    });
    target.addEventListener('blur', () => {
      this.held.length = 0;
    });
  }

  frame(): InputFrame {
    const confirm = this.presses > 0;
    if (confirm) this.presses--;
    return { dir: this.held[this.held.length - 1] ?? null, confirm };
  }
}

import type { InputFrame } from './input.ts';
import { layoutText } from './text/layout.ts';

export const ticksPerChar = 2;

export interface ChoiceOption<A> {
  readonly label: string;
  readonly action: A;
  readonly crime?: boolean;
  readonly witnessed?: boolean;
}

export type DialogStep<A> =
  | { readonly kind: 'text'; readonly pages: readonly string[] }
  | { readonly kind: 'choice'; readonly options: readonly ChoiceOption<A>[]; readonly cancel: A | null; readonly place?: ChoicePlace };

export type ChoicePlace = 'answer' | 'menu' | 'battle';

export interface MessageView {
  readonly page: number;
  readonly pages: number;
  readonly lines: readonly string[];
  readonly shown: number;
  readonly complete: boolean;
  readonly more: boolean;
}

export interface ChoiceView {
  readonly options: readonly { readonly label: string; readonly crime: boolean; readonly witnessed: boolean }[];
  readonly cursor: number;
  readonly place: ChoicePlace;
}

interface TextState {
  readonly pages: readonly string[];
  page: number;
  lines: readonly string[];
  total: number;
  typed: number;
}

interface ChoiceState<A> {
  readonly options: readonly ChoiceOption<A>[];
  readonly cancel: A | null;
  readonly place: ChoicePlace;
  cursor: number;
}

function charCount(lines: readonly string[]): number {
  return lines.reduce((n, l) => n + [...l].length, 0);
}

export class Dialog<A> {
  private readonly queue: DialogStep<A>[] = [];
  private text: TextState | null = null;
  private choice: ChoiceState<A> | null = null;
  private lastLines: readonly string[] = [];

  get active(): boolean {
    return this.text !== null || this.choice !== null;
  }

  clear(): void {
    this.queue.length = 0;
    this.text = null;
    this.choice = null;
    this.lastLines = [];
  }

  push(...steps: DialogStep<A>[]): void {
    this.queue.push(...steps);
    if (!this.active) this.next();
  }

  completeTyping(): void {
    if (this.text) this.text.typed = this.text.total * ticksPerChar;
  }

  message(): MessageView | null {
    const t = this.text;
    if (!t) {
      if (this.choice && this.lastLines.length > 0) {
        const total = charCount(this.lastLines);
        return { page: 0, pages: 1, lines: this.lastLines, shown: total, complete: true, more: false };
      }
      return null;
    }
    const shown = Math.min(t.total, Math.floor(t.typed / ticksPerChar));
    const complete = shown >= t.total;
    const more = complete && (t.page + 1 < t.pages.length || this.queue[0]?.kind === 'text');
    return { page: t.page, pages: t.pages.length, lines: t.lines, shown, complete, more };
  }

  choiceView(): ChoiceView | null {
    const c = this.choice;
    if (!c) return null;
    return {
      options: c.options.map((o) => ({ label: o.label, crime: o.crime === true, witnessed: o.witnessed === true })),
      cursor: c.cursor,
      place: c.place,
    };
  }

  tick(input: InputFrame): A | null {
    if (this.text) {
      this.tickText(this.text, input.confirm);
      return null;
    }
    const c = this.choice;
    if (!c) return null;
    if (input.press === 'up') c.cursor = (c.cursor + c.options.length - 1) % c.options.length;
    if (input.press === 'down') c.cursor = (c.cursor + 1) % c.options.length;
    if (input.confirm) {
      const picked = c.options[c.cursor];
      this.choice = null;
      this.lastLines = [];
      this.next();
      return picked ? picked.action : null;
    }
    if (input.cancel && c.cancel !== null) {
      const action = c.cancel;
      this.choice = null;
      this.lastLines = [];
      this.next();
      return action;
    }
    return null;
  }

  private tickText(t: TextState, confirm: boolean): void {
    const complete = Math.floor(t.typed / ticksPerChar) >= t.total;
    if (complete && this.queue[0]?.kind === 'choice' && t.page + 1 >= t.pages.length) {
      this.lastLines = t.lines;
      this.text = null;
      this.next();
      return;
    }
    if (!confirm) {
      if (!complete) t.typed++;
      return;
    }
    if (!complete) {
      t.typed = t.total * ticksPerChar;
      return;
    }
    if (t.page + 1 < t.pages.length) {
      this.showPage(t, t.page + 1);
      return;
    }
    this.text = null;
    this.next();
  }

  private showPage(t: TextState, page: number): void {
    t.page = page;
    t.lines = layoutText(t.pages[page] ?? '');
    t.total = charCount(t.lines);
    t.typed = 0;
  }

  private next(): void {
    const step = this.queue.shift();
    if (!step) return;
    if (step.kind === 'text') {
      const t: TextState = { pages: step.pages, page: 0, lines: [], total: 0, typed: 0 };
      this.showPage(t, 0);
      this.text = t;
      return;
    }
    if (step.options.length === 0) {
      this.next();
      return;
    }
    this.choice = { options: step.options, cancel: step.cancel, place: step.place ?? 'answer', cursor: 0 };
  }
}

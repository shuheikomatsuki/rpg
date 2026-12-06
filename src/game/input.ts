import type { Dir } from './types.ts';

export interface InputFrame {
  readonly dir: Dir | null;
  readonly press: Dir | null;
  readonly confirm: boolean;
  readonly cancel: boolean;
}

export const noInput: InputFrame = { dir: null, press: null, confirm: false, cancel: false };

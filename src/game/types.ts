export type Dir = 'up' | 'down' | 'left' | 'right';

export type Point = readonly [number, number];

export const dirs: readonly Dir[] = ['up', 'down', 'left', 'right'];

export const dirStep: Readonly<Record<Dir, Point>> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};

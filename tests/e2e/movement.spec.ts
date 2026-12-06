import { expect, test } from '@playwright/test';
import { openScene, state, step, walk } from './helpers.ts';

test('マス目単位で上下左右に1マスずつ動く', async ({ page }) => {
  await openScene(page, 'town-day');
  const start = await state(page);
  expect((await walk(page, 'down', 2)).player).toEqual({ x: start.player.x, y: start.player.y + 2, facing: 'down' });
  expect((await walk(page, 'right', 1)).player).toEqual({ x: start.player.x + 1, y: start.player.y + 2, facing: 'right' });
});

test('水には入れない', async ({ page }) => {
  await openScene(page, 'town-day');
  const after = await walk(page, 'left', 12);
  expect(after.player.x).toBe(8);
  expect(after.player.facing).toBe('left');
});

test('建物の扉から中に入り、出口から元の扉の前に戻る', async ({ page }) => {
  await openScene(page, 'town-shop-front-night');
  await walk(page, 'up', 1);
  const inside = await walk(page, 'up', 1);
  expect(inside.mapId).toBe('shop-inside');
  expect(inside.player).toEqual({ x: 6, y: 6, facing: 'up' });
  const outside = await walk(page, 'down', 1);
  expect(outside.mapId).toBe('test-town');
  expect(outside.player).toEqual({ x: 22, y: 7, facing: 'down' });
});

test('現実の1秒でゲーム内の時刻が1分進む', async ({ page }) => {
  await openScene(page, 'town-day');
  const before = await state(page);
  const after = await step(page, 60 * 60);
  expect(after.minutes - before.minutes).toBeCloseTo(60, 6);
  expect(after.clock).toBe('10:00');
});

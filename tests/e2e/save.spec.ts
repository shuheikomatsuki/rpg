import { expect, test } from '@playwright/test';
import { openScene, press, state, step, walk } from './helpers.ts';

test('取り消しキーでメニューが開き、セーブすると、次に開いたときに続きから遊べる', async ({ page }) => {
  await openScene(page, 'town-day');
  await walk(page, 'down', 2);
  const menu = await press(page, 'cancel');
  expect(menu.choice?.place).toBe('menu');
  expect(menu.choice?.options.map((o) => o.label)).toEqual(['パーティー', '持ち物', 'セーブ']);
  await press(page, 'down');
  await press(page, 'down');
  const saved = await press(page, 'confirm');
  expect(saved.choice).toBeNull();
  expect(saved.message?.lines).toEqual(['セーブしました。']);
  const stored = await page.evaluate(() => localStorage.getItem('rpg.save'));
  expect(stored).not.toBeNull();

  await page.goto('/?paused=1');
  await page.waitForFunction(() => window.__game !== undefined);
  const offered = await state(page);
  expect(offered.message?.lines).toEqual(['セーブデータがあります。']);
  await press(page, 'confirm');
  const choosing = await step(page, 1);
  expect(choosing.choice?.options.map((o) => o.label)).toEqual(['つづきから', 'はじめから']);
  const resumed = await press(page, 'confirm');
  expect(resumed.choice).toBeNull();
  expect(resumed.player).toEqual({ x: 14, y: 14, facing: 'down' });
});

test('メニューは取り消しキーで閉じる', async ({ page }) => {
  await openScene(page, 'town-day');
  await press(page, 'cancel');
  const closed = await press(page, 'cancel');
  expect(closed.choice).toBeNull();
  expect(closed.message).toBeNull();
});

test('メニューの「持ち物」で、持っている道具と個数が出る', async ({ page }) => {
  await openScene(page, 'town-day');
  await press(page, 'cancel');
  await press(page, 'down');
  const shown = await press(page, 'confirm');
  expect(shown.message?.lines).toEqual(['やくそう　×2']);
});

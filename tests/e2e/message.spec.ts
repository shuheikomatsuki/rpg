import { expect, test } from '@playwright/test';
import { messages } from '../../content/messages.ts';
import { layoutText } from '../../src/game/text/layout.ts';
import { openScene, press, state, step, walk } from './helpers.ts';

const firstLines = (id: string, page = 0) => layoutText(messages[id]?.[page] ?? '');

test('看板の前で調べると文章が出て、決定で全文表示・次のページ・閉じるの順に進む', async ({ page }) => {
  await openScene(page, 'town-day');
  await walk(page, 'up', 1);
  const facing = await walk(page, 'left', 1);
  expect(facing.player).toEqual({ x: 14, y: 11, facing: 'left' });
  expect(facing.message).toBeNull();

  const opened = await press(page);
  expect(opened.message?.lines).toEqual(firstLines('sign.town'));
  expect(opened.message?.complete).toBe(false);

  const typing = await step(page, 10);
  expect(typing.message?.shown).toBeGreaterThan(0);
  expect(typing.message?.complete).toBe(false);

  const skipped = await press(page);
  expect(skipped.message?.page).toBe(0);
  expect(skipped.message?.complete).toBe(true);
  expect(skipped.message?.shown).toBe(skipped.message?.lines.join('').length);

  const second = await press(page);
  expect(second.message?.page).toBe(1);
  await press(page);
  const closed = await press(page);
  expect(closed.message).toBeNull();
});

test('文章の表示中は動けず、閉じると動ける', async ({ page }) => {
  await openScene(page, 'town-sign-message');
  const before = await state(page);
  expect(before.message).not.toBeNull();
  expect((await walk(page, 'right', 1)).player).toEqual(before.player);
  await press(page);
  await press(page);
  await press(page);
  expect((await state(page)).message).toBeNull();
  expect((await walk(page, 'right', 1)).player.x).toBe(before.player.x + 1);
});

test('人に話しかけると、その人の会話が出て、人はこちらを向く', async ({ page }) => {
  await openScene(page, 'town-day');
  await walk(page, 'left', 3);
  await walk(page, 'up', 1);
  const facing = await walk(page, 'left', 1);
  expect(facing.player).toEqual({ x: 11, y: 11, facing: 'left' });
  const talking = await press(page);
  expect(talking.message?.lines).toEqual(firstLines('talk.elder'));
  expect(await page.evaluate(() => window.__game?.npcFacing('elder'))).toBe('right');
});

test('人は通り抜けられない', async ({ page }) => {
  await openScene(page, 'town-day');
  await walk(page, 'left', 3);
  await walk(page, 'up', 1);
  const blocked = await walk(page, 'left', 2);
  expect(blocked.player.x).toBe(11);
});

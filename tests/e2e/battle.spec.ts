import { expect, test } from '@playwright/test';
import { advance, openScene, press, state, step, walk } from './helpers.ts';

test('町の東の端から野原へ出られ、敵のシンボルは野原の草地にだけいる', async ({ page }) => {
  await openScene(page, 'town-day');
  expect((await state(page)).symbols).toEqual([]);
  await walk(page, 'up', 3);
  await walk(page, 'right', 14);
  const field = await walk(page, 'right', 1);
  expect(field.mapId).toBe('test-field');
  expect(field.symbols.length).toBeGreaterThan(0);
  for (const s of field.symbols) expect(s.y < 8 || s.y > 9 || s.x > 9).toBe(true);
  const back = await walk(page, 'left', 2);
  expect(back.mapId).toBe('test-town');
});

test('戦闘に勝つと、経験値とお金が増えて野原に戻る', async ({ page }) => {
  await openScene(page, 'battle-appear');
  const before = await state(page);
  expect(before.battle?.enemies.map((e) => e.name)).toEqual(['おおねずみＡ', 'おおねずみＢ']);
  const after = await advance(page, (s) => s.battle === null && s.message === null);
  expect(after.battle).toBeNull();
  expect(after.mapId).toBe('test-field');
  expect(after.party[0]?.exp).toBe(10);
  expect(after.money).toBe(before.money + 6);
});

test('全滅すると、町に戻り、お金の4分の1を失い、HPが戻る', async ({ page }) => {
  await openScene(page, 'battle-command');
  let s = await state(page);
  for (let i = 0; i < 400 && s.battle !== null; i++) {
    if (s.choice?.options[0]?.label === 'たたかう') {
      await press(page, 'down');
      s = await press(page, 'confirm');
      continue;
    }
    await step(page, 4);
    s = await press(page, 'confirm');
  }
  s = await advance(page, (x) => x.message === null);
  expect(s.mapId).toBe('test-town');
  expect(s.money).toBe(375);
  expect(s.party[0]?.hpLost).toBe(0);
});

test('自分よりかなり弱い敵は、近づくと逃げ、触れると戦闘にならずに倒せる', async ({ page }) => {
  await openScene(page, 'field-weak-nearby');
  let s = await state(page);
  const start = s.symbols[0];
  expect(start?.weak).toBe(true);
  s = await step(page, 13);
  expect(s.symbols[0]?.x).not.toBe(start?.x);
  for (let i = 0; i < 60 && s.symbols.length > 0; i++) {
    const target = s.symbols[0];
    if (!target) break;
    const dx = Math.round(target.x) - s.player.x;
    const dy = Math.round(target.y) - s.player.y;
    s = await step(page, 5, Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
  }
  expect(s.battle).toBeNull();
  expect(s.symbols).toEqual([]);
  expect(s.message?.lines[0]).toBe('おおねずみをけちらした！');
});

test('近くの敵のシンボルは追ってきて、触れると戦闘になる', async ({ page }) => {
  await openScene(page, 'field-enemy-nearby');
  let s = await state(page);
  for (let i = 0; i < 30 && s.battle === null; i++) s = await step(page, 5);
  expect(s.battle?.enemies.map((e) => e.name)).toEqual(['のらいぬ']);
  expect(s.player).toEqual({ x: 13, y: 10, facing: 'right' });
});

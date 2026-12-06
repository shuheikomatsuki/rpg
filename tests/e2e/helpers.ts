import { expect, type Page } from '@playwright/test';
import type { DebugApi, DebugKey } from '../../src/debug/index.ts';
import type { Dir } from '../../src/game/types.ts';

export type GameSnapshot = ReturnType<DebugApi['state']>;

export async function openScene(page: Page, scene: string): Promise<void> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`/?scene=${scene}&paused=1`);
  await page.waitForFunction(() => window.__game !== undefined);
  expect(errors).toEqual([]);
}

export function state(page: Page): Promise<GameSnapshot> {
  return page.evaluate(() => {
    if (!window.__game) throw new Error('デバッグ用の操作口がない');
    return window.__game.state();
  });
}

export async function walk(page: Page, dir: Dir, cells: number): Promise<GameSnapshot> {
  await page.evaluate(([d, n]) => window.__game?.walk(d, n), [dir, cells] as const);
  return state(page);
}

export async function press(page: Page, key: DebugKey = 'confirm'): Promise<GameSnapshot> {
  await page.evaluate((k) => window.__game?.press(k), key);
  return state(page);
}

export async function step(page: Page, ticks: number, dir?: Dir): Promise<GameSnapshot> {
  await page.evaluate(([n, d]) => window.__game?.step(n, d), [ticks, dir] as const);
  return state(page);
}

export async function advance(page: Page, until: (s: GameSnapshot) => boolean, limit = 300): Promise<GameSnapshot> {
  let s = await state(page);
  for (let i = 0; i < limit && !until(s); i++) {
    await page.evaluate(() => {
      const g = window.__game;
      if (!g) return;
      g.step(4);
      g.press('confirm');
    });
    s = await state(page);
  }
  return s;
}

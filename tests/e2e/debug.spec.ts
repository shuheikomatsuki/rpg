import { expect, test } from '@playwright/test';
import { state } from './helpers.ts';

test('URL の time で、場面の時刻を変えて始められる', async ({ page }) => {
  await page.goto('/?scene=field-day&time=21:30&paused=1');
  await page.waitForFunction(() => window.__game !== undefined);
  const s = await state(page);
  expect(s.mapId).toBe('test-field');
  expect(s.clock).toBe('21:30');
});

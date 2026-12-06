import { expect, test } from '@playwright/test';
import { openScene } from './helpers.ts';

test('場面カタログの全場面の見た目が前回と変わっていない', async ({ page }) => {
  await page.goto('/?paused=1');
  await page.waitForFunction(() => window.__game !== undefined);
  const ids = await page.evaluate(() => window.__game?.scenes() ?? []);
  expect(ids.length).toBeGreaterThan(0);
  for (const id of ids) {
    await openScene(page, id);
    await page.evaluate(() => window.__game?.render());
    await expect.soft(page.locator('#screen')).toHaveScreenshot(`${id}.png`);
  }
});

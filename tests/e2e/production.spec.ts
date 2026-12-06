import { expect, test } from '@playwright/test';

test('本番用ビルドが起動し、デバッグ用の機能が含まれていない', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('/?scene=town-night&paused=1');
  await expect(page.locator('#screen canvas').first()).toBeVisible();
  await page.waitForTimeout(500);
  expect(errors).toEqual([]);
  expect(await page.evaluate(() => typeof window.__game)).toBe('undefined');
});

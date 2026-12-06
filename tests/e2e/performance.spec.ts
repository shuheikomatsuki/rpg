import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const budgets = { drawCalls: 80, p95FrameMs: 16 };
const heavyScenes = ['town-night', 'town-shop-front-night'];
const cpuSlowdown = 4;
const warmupMs = 1000;
const measureMs = 3000;

test.describe.configure({ mode: 'serial' });

for (const scene of heavyScenes) {
  test(`性能: ${scene}（CPU ${cpuSlowdown}分の1）`, async ({ page }) => {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpuSlowdown });
    await page.goto(`/?scene=${scene}`);
    await page.waitForFunction(() => window.__game !== undefined);
    await page.waitForTimeout(warmupMs);
    const skip = await page.evaluate(() => window.__game?.stats().frameTimes.length ?? 0);
    await page.waitForTimeout(measureMs);
    const stats = await page.evaluate(() => window.__game?.stats());
    if (!stats) throw new Error('計測できない');
    const sorted = stats.frameTimes.slice(skip).toSorted((a, b) => a - b);
    const p95 = sorted[Math.floor(sorted.length * 0.95)] ?? Number.POSITIVE_INFINITY;
    const result = { scene, cpuSlowdown, drawCalls: stats.drawCalls, triangles: stats.triangles, frames: sorted.length, p95FrameMs: Number(p95.toFixed(2)), budgets };
    mkdirSync('artifacts/perf', { recursive: true });
    writeFileSync(`artifacts/perf/${scene}.json`, `${JSON.stringify(result, null, 2)}\n`);
    expect(stats.drawCalls, '1フレームの描画回数が上限を超えた').toBeLessThanOrEqual(budgets.drawCalls);
    expect(p95, '1フレームの処理時間（上位5%）が上限を超えた').toBeLessThanOrEqual(budgets.p95FrameMs);
  });
}

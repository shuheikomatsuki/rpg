import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  reporter: [['list'], ['html', { open: 'never' }]],
  snapshotPathTemplate: '{testDir}/__screenshots__/{testFilePath}/{arg}{ext}',
  expect: {
    toHaveScreenshot: { maxDiffPixels: 0, animations: 'disabled' },
  },
  use: {
    viewport: { width: 960, height: 720 },
    launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
  },
  projects: [
    { name: 'preview', testIgnore: /(production|performance)\.spec\.ts/, use: { baseURL: 'http://localhost:4173' } },
    { name: 'production', testMatch: /production\.spec\.ts/, use: { baseURL: 'http://localhost:4174' } },
    { name: 'performance', testMatch: /performance\.spec\.ts/, dependencies: ['preview', 'production'], fullyParallel: false, use: { baseURL: 'http://localhost:4173' } },
  ],
  webServer: [
    { command: 'node scripts/serve.ts dist-preview 4173', url: 'http://localhost:4173', reuseExistingServer: false },
    { command: 'node scripts/serve.ts dist 4174', url: 'http://localhost:4174', reuseExistingServer: false },
  ],
});

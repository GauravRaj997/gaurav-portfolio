import { defineConfig } from '@playwright/test';

// Tests run on the production build, because `astro dev` sends no Content Security Policy.
export default defineConfig({
  testDir: 'tests/e2e',
  testMatch: '*.e2e.ts', // Vitest looks for .test and .spec files
  workers: 2, // more at once and the 3D object starves the clock
  reporter: 'list',
  use: { channel: 'chrome', baseURL: 'http://127.0.0.1:4331', launchOptions: { args: ['--use-angle=metal'] }, trace: 'retain-on-failure' },
  webServer: { command: 'npm run build:local && npm run start:local', url: 'http://127.0.0.1:4331', reuseExistingServer: true, timeout: 120_000 },
});

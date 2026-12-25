import { defineConfig } from '@playwright/test';

// Tests run on the production build, because `astro dev` sends no Content Security Policy. Two builds: the site as it is, and one with
// Cloudflare's published test key, because the contact form exists only when a key was set at build time.
const PORT = process.env['PORT'] ?? '4371', FORM_PORT = process.env['FORM_PORT'] ?? '4373', FORM = 'node_modules/.cache/site-with-form';
const TEST_KEY = '1x00000000000000000000AA';
const serve = (entry: string, port: string) => `HOST=127.0.0.1 PORT=${port} node ${entry}/server/entry.mjs`;

export default defineConfig({
  testDir: 'tests/e2e',
  testMatch: '*.e2e.ts', // Vitest looks for .test and .spec files
  workers: 2, // more at once and the 3D object starves the clock
  reporter: 'list',
  use: { channel: 'chrome', baseURL: `http://127.0.0.1:${PORT}`, launchOptions: { args: ['--use-angle=metal'] }, trace: 'retain-on-failure' },
  // One after the other in one command: two builds at once would write the same cache.
  webServer: {
    command: `npm run build:local && PUBLIC_TURNSTILE_SITE_KEY=${TEST_KEY} npm run build:local -- --outDir ${FORM} && (${serve('dist', PORT)} & ${serve(FORM, FORM_PORT)})`,
    url: `http://127.0.0.1:${FORM_PORT}/contact`, // A server that is already running may hold an older build. For a release: FRESH=1, with both ports free.
    reuseExistingServer: !process.env['FRESH'], timeout: 240_000,
  },
});

import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  timeout: 60000,
  reporter: 'list',
  use: {
    // Installed Microsoft Edge by default; SC_TEST_BROWSER=chromium uses Playwright's own Chromium (npx playwright install chromium).
    channel: process.env.SC_TEST_BROWSER === 'chromium' ? undefined : 'msedge',
    viewport: { width: 1500, height: 1050 },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure'
  }
});

import { defineConfig } from '@playwright/test';

import { buildE2eWebServers } from './playwright.e2e-webservers';

/** Remote custom theme pack only (minimal fixture) plus a single built-in theme. */
export default defineConfig({
  globalSetup: './e2e/custom-themes-global-setup.mjs',
  testDir: './e2e',
  outputDir: '../../.artifacts/e2e-test-results/web-custom-themes-remote',
  testMatch: '**/custom-themes-remote-only.spec.ts',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 30_000,
  reporter: 'list',
  webServer: buildE2eWebServers({
    customThemesProfile: 'remote',
    testAssetsFirst: true,
  }),
  use: {
    baseURL:
      process.env.PLAYWRIGHT_BASE_URL ??
      `http://localhost:${process.env.E2E_WEB_PORT?.trim() || '4032'}`,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { browserName: 'chromium' },
    },
  ],
});

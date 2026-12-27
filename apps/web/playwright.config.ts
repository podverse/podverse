import { defineConfig } from '@playwright/test';

import { buildE2eWebServers } from './playwright.e2e-webservers';

export default defineConfig({
  testDir: './e2e',
  testIgnore: [
    '**/cloudflare-web-analytics-enabled.spec.ts',
    '**/cookie-consent-enabled.spec.ts',
    '**/sign-up-legal-consent.spec.ts',
    '**/custom-themes-native-only.spec.ts',
    '**/custom-themes-remote-only.spec.ts',
    '**/custom-themes-combo.spec.ts',
    '**/catalog-restricted-*.spec.ts',
    '**/checkout-paypal-sandbox.spec.ts',
  ],
  outputDir: '../../.artifacts/e2e-test-results/web',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 10_000,
  reporter: 'list',
  webServer: buildE2eWebServers(),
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

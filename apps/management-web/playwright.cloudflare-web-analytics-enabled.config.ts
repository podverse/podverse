import { defineConfig } from '@playwright/test';

import {
  buildManagementApiEnvBucketOffForPlaywright,
  buildManagementApiPlaywrightCommand,
  buildManagementSidecarEnvForPlaywright,
  buildManagementSidecarPlaywrightCommand,
  buildManagementWebE2eStartCommand,
  getManagementE2ePorts,
} from './playwright.management-api-env';

const { apiPort, sidecarPort, webPort } = getManagementE2ePorts();

const E2E_REPORT_BASE = '.artifacts/e2e-reports';

const MANAGEMENT_API_ENV = buildManagementApiEnvBucketOffForPlaywright();
const MANAGEMENT_SIDECAR_ENV = buildManagementSidecarEnvForPlaywright({
  cloudflareWebAnalyticsEnabled: true,
});
const MANAGEMENT_WEB_START_COMMAND = buildManagementWebE2eStartCommand();

/** Runs Cloudflare Web Analytics enabled integration E2E (sidecar env + beacon script). */
export default defineConfig({
  testDir: './e2e',
  outputDir: `../../${E2E_REPORT_BASE}/e2e-test-results/management-web-cloudflare-enabled`,
  testMatch: '**/cloudflare-web-analytics-enabled.spec.ts',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 10_000,
  reporter: 'list',
  webServer: [
    {
      command: buildManagementApiPlaywrightCommand(MANAGEMENT_API_ENV),
      port: Number(apiPort),
      cwd: '../..',
      timeout: 420_000,
      reuseExistingServer: false,
    },
    {
      command: buildManagementSidecarPlaywrightCommand(MANAGEMENT_SIDECAR_ENV),
      port: Number(sidecarPort),
      cwd: '../..',
      timeout: 420_000,
      reuseExistingServer: false,
    },
    {
      command: MANAGEMENT_WEB_START_COMMAND,
      port: Number(webPort),
      cwd: '../..',
      timeout: 420_000,
      reuseExistingServer: false,
    },
  ],
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? `http://localhost:${webPort}`,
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

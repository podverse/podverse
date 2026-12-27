import path from 'node:path';

import type { APIResponse, Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { withCookieWriteIntent } from './helpers/cookieWriteIntent';
import { E2E_API_V2_BASE_URL } from './helpers/e2eUrls';
import { capturePageLoad } from './helpers/stepScreenshots';

const API_BASE_URL = E2E_API_V2_BASE_URL;
const LOGIN_URL = `${API_BASE_URL}/auth/login`;
const LOGIN_PASSWORD = 'Test!1Aa';
const SAMPLE_OPML_PATH = path.join(__dirname, 'fixtures/sample-opml-import.opml');

/** Sync with tools/web/seed-e2e.mjs */
const E2E_API_KEYS_EXPIRED_EMAIL = 'e2e-api-keys-expired@example.com';

async function expectOk(response: APIResponse, label: string): Promise<void> {
  if (!response.ok()) {
    throw new Error(`${label} failed with ${response.status()}: ${await response.text()}`);
  }
}

async function login(page: Page, email: string): Promise<void> {
  const loginResponse = await page.request.post(LOGIN_URL, {
    headers: withCookieWriteIntent(),
    data: { email, password: LOGIN_PASSWORD },
  });
  await expectOk(loginResponse, `POST /auth/login ${email}`);
}

async function mockOpmlImportApis(page: Page): Promise<void> {
  await page.route('**/api/v2/account/opml/import', async (route) => {
    if (route.request().method() !== 'POST') {
      await route.continue();
      return;
    }
    await route.fulfill({
      status: 201,
      contentType: 'application/json',
      body: JSON.stringify({ request_id: 'e2e-opml-import-lapsed' }),
    });
  });

  await page.route('**/api/v2/account/opml/import/status/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        requestId: 'e2e-opml-import-lapsed',
        accountId: 1,
        status: 'completed',
        totals: {
          total: 2,
          subscribed: 1,
          enqueuedIndexed: 0,
          addedByRss: 0,
          failed: 1,
          skippedExisting: 0,
          rateLimited: 0,
          blocked: 0,
          feedLimitReached: 0,
          followLimitReached: 0,
        },
        results: [
          {
            feedUrl: 'https://example.com/e2e-directory.xml',
            title: 'E2E Directory Feed',
            outcome: 'subscribed',
          },
          {
            feedUrl: 'https://example.com/e2e-failed.xml',
            title: 'E2E Failed Feed',
            outcome: 'failed',
          },
        ],
        updatedAt: new Date().toISOString(),
      }),
    });
  });
}

test.describe('Lapsed OPML import', () => {
  test('When a lapsed account uploads an OPML file, each feed shows its own result and no membership dialog opens.', async ({
    page,
  }, testInfo) => {
    await test.step('Log in as the expired membership seed account.', async () => {
      await login(page, E2E_API_KEYS_EXPIRED_EMAIL);
    });

    await test.step('Mock OPML import enqueue and status with one subscribed feed and one failed feed.', async () => {
      await mockOpmlImportApis(page);
    });

    await test.step('Open the OPML settings tab.', async () => {
      await page.goto('/settings?tab=opml');
      await expect(page).toHaveURL(/\/settings\?tab=opml/);
      await expect(page.getByRole('heading', { name: 'Import OPML' })).toBeVisible();
    });

    await test.step('Upload the sample OPML file and read the per-feed results.', async () => {
      await page.getByTestId('settings-opml-import-input').setInputFiles(SAMPLE_OPML_PATH);

      const results = page.getByTestId('settings-opml-import-results');
      await expect(results).toBeVisible();

      const subscribedRow = results.getByRole('listitem').filter({ hasText: 'E2E Directory Feed' });
      await expect(subscribedRow).toContainText('Subscribed');

      const failedRow = results.getByRole('listitem').filter({ hasText: 'E2E Failed Feed' });
      await expect(failedRow).toContainText('Failed');

      await expect(page.getByRole('dialog', { name: 'Membership Expired' })).toHaveCount(0);
      await expect(page.getByRole('dialog', { name: 'Premium Required' })).toHaveCount(0);

      await capturePageLoad(
        page,
        testInfo,
        'A lapsed OPML import shows subscribed and failed feed results.',
        results
      );
    });
  });
});

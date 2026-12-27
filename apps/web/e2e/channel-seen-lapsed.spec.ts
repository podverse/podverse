import type { APIResponse, Page, Response } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { withCookieWriteIntent } from './helpers/cookieWriteIntent';
import { E2E_API_V2_BASE_URL } from './helpers/e2eUrls';
import { E2E_PODCAST_CHANNEL_ID_TEXT, E2E_PODCAST_CHANNEL_TITLE } from './helpers/seedConstants';
import { capturePageLoad } from './helpers/stepScreenshots';

const API_BASE_URL = E2E_API_V2_BASE_URL;
const LOGIN_URL = `${API_BASE_URL}/auth/login`;
const LOGIN_PASSWORD = 'Test!1Aa';

/** Sync with tools/web/seed-e2e.mjs */
const E2E_API_KEYS_EXPIRED_EMAIL = 'e2e-api-keys-expired@example.com';

const PODCAST_PATH = `/podcast/${E2E_PODCAST_CHANNEL_ID_TEXT}`;

const isChannelSeenMark = (url: string, method: string): boolean =>
  method === 'POST' && new URL(url).pathname.endsWith('/account/channel-seen/mark');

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

test.describe('Lapsed channel seen', () => {
  test('When a lapsed account opens a podcast, one channel-seen mark posts successfully and no membership dialog opens.', async ({
    page,
  }, testInfo) => {
    await login(page, E2E_API_KEYS_EXPIRED_EMAIL);

    const markResponses: Response[] = [];
    page.on('response', (response) => {
      if (isChannelSeenMark(response.url(), response.request().method())) {
        markResponses.push(response);
      }
    });

    await page.goto(PODCAST_PATH);
    await expect(page).toHaveURL(new RegExp(`${PODCAST_PATH}$`));
    const heading = page.getByRole('heading', { level: 1, name: E2E_PODCAST_CHANNEL_TITLE });
    await expect(heading).toBeVisible();

    await expect.poll(() => markResponses.length).toBe(1);
    const markResponse = markResponses[0];
    if (markResponse === undefined) {
      throw new Error('POST /account/channel-seen/mark did not run');
    }
    expect(markResponse.ok(), await markResponse.text()).toBeTruthy();

    await expect(page.getByRole('dialog', { name: 'Membership Expired' })).toHaveCount(0);
    await expect(page.getByRole('dialog', { name: 'Premium Required' })).toHaveCount(0);

    await capturePageLoad(
      page,
      testInfo,
      'A lapsed account opens a podcast and the channel is marked seen.',
      heading
    );
  });
});

import type { APIResponse, Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { withCookieWriteIntent } from './helpers/cookieWriteIntent';
import { E2E_LOGIN_PASSWORD } from './helpers/customThemes';
import { E2E_API_V2_BASE_URL } from './helpers/e2eUrls';
import { E2E_PODCAST_CHANNEL_ID_TEXT, E2E_PODCAST_CHANNEL_TITLE } from './helpers/seedConstants';
import { capturePageLoad } from './helpers/stepScreenshots';

const API_BASE_URL = E2E_API_V2_BASE_URL;
const LOGIN_URL = `${API_BASE_URL}/auth/login`;
const PODCAST_PATH = `/podcast/${E2E_PODCAST_CHANNEL_ID_TEXT}`;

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
    data: { email, password: E2E_LOGIN_PASSWORD },
  });
  await expectOk(loginResponse, `POST /auth/login ${email}`);
}

function watchChannelNotificationPosts(page: Page): string[] {
  const urls: string[] = [];
  page.on('request', (request) => {
    if (request.method() !== 'POST') {
      return;
    }
    const { pathname } = new URL(request.url());
    if (pathname.endsWith('/account/notification/channel')) {
      urls.push(pathname);
    }
  });
  return urls;
}

/** The header renders a desktop view and a tablet view. The visible control is first. */
const headerButton = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).first();

test.describe('Lapsed notification bell', () => {
  test('When a lapsed account enables notifications for a podcast, they see Membership Expired and no channel notification is posted.', async ({
    page,
  }, testInfo) => {
    await test.step('Log in as the expired membership seed account.', async () => {
      await login(page, E2E_API_KEYS_EXPIRED_EMAIL);
    });

    const channelPosts = watchChannelNotificationPosts(page);

    await test.step('Open the podcast page.', async () => {
      await page.goto(PODCAST_PATH);
      await expect(page).toHaveURL(new RegExp(`${PODCAST_PATH}$`));
      await expect(
        page.getByRole('heading', { level: 1, name: E2E_PODCAST_CHANNEL_TITLE })
      ).toBeVisible();
    });

    await test.step('Enable notifications and stay with Membership Expired.', async () => {
      await headerButton(page, 'Enable Notifications for This Podcast').click();

      const dialog = page.getByRole('dialog', { name: 'Membership Expired' });
      await expect(dialog).toBeVisible();
      expect(channelPosts).toEqual([]);
      await expect(page).toHaveURL(new RegExp(`${PODCAST_PATH}$`));

      await capturePageLoad(
        page,
        testInfo,
        'A lapsed notification bell shows Membership Expired and does not post the channel.',
        dialog
      );
    });
  });
});

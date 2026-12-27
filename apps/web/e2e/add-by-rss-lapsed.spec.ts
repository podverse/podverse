import type { APIResponse, Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { withCookieWriteIntent } from './helpers/cookieWriteIntent';
import { E2E_LOGIN_PASSWORD } from './helpers/customThemes';
import { E2E_API_V2_BASE_URL } from './helpers/e2eUrls';
import { capturePageLoad } from './helpers/stepScreenshots';

const API_BASE_URL = E2E_API_V2_BASE_URL;
const LOGIN_URL = `${API_BASE_URL}/auth/login`;

/** Sync with tools/web/seed-e2e.mjs */
const E2E_API_KEYS_EXPIRED_EMAIL = 'e2e-api-keys-expired@example.com';

const LAPSED_FEED_URL = 'https://example.com/lapsed-feed.xml';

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

function watchPostsEndingWith(page: Page, suffixes: readonly string[]): string[] {
  const urls: string[] = [];
  page.on('request', (request) => {
    if (request.method() !== 'POST') {
      return;
    }
    const { pathname } = new URL(request.url());
    if (suffixes.some((suffix) => pathname.endsWith(suffix))) {
      urls.push(pathname);
    }
  });
  return urls;
}

const expectAppPath = async (page: Page, path: string): Promise<void> => {
  await expect(page).toHaveURL((url) => `${url.pathname}${url.search}` === path);
};

test.describe('Lapsed Add by RSS', () => {
  test('When a lapsed account refreshes Add by RSS feeds, they see Membership Expired and no parse is posted.', async ({
    page,
  }, testInfo) => {
    await test.step('Log in as the expired membership seed account.', async () => {
      await login(page, E2E_API_KEYS_EXPIRED_EMAIL);
    });

    const parsePosts = watchPostsEndingWith(page, [
      '/account/add-by-rss/parse',
      '/account/add-by-rss/parse/all',
    ]);

    await test.step('Open Add by RSS.', async () => {
      await page.goto('/add-by-rss');
      await expectAppPath(page, '/add-by-rss');
      await expect(page.getByRole('heading', { name: 'Add by RSS', exact: true })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Refresh Feeds', exact: true })).toBeVisible();
    });

    await test.step('Refresh feeds and stay with Membership Expired.', async () => {
      await page.getByRole('button', { name: 'Refresh Feeds', exact: true }).click();

      const dialog = page.getByRole('dialog', { name: 'Membership Expired' });
      await expect(dialog).toBeVisible();
      expect(parsePosts).toEqual([]);
      await expectAppPath(page, '/add-by-rss');

      await capturePageLoad(
        page,
        testInfo,
        'A lapsed Add by RSS refresh shows Membership Expired and does not parse.',
        dialog
      );
    });
  });

  test('When a lapsed account adds a feed, they see Membership Expired and no follow is posted.', async ({
    page,
  }, testInfo) => {
    await test.step('Log in as the expired membership seed account.', async () => {
      await login(page, E2E_API_KEYS_EXPIRED_EMAIL);
    });

    const followPosts = watchPostsEndingWith(page, ['/account/follow/add-by-rss-channel']);

    await test.step('Open the add feed page.', async () => {
      await page.goto('/add-by-rss/add');
      await expectAppPath(page, '/add-by-rss/add');
      await expect(page.getByRole('heading', { name: 'Add by RSS', exact: true })).toBeVisible();
      await expect(page.getByRole('textbox', { name: 'RSS Feed URL' })).toBeVisible();
    });

    await test.step('Submit a feed URL and stay with Membership Expired.', async () => {
      await page.getByRole('textbox', { name: 'RSS Feed URL' }).fill(LAPSED_FEED_URL);
      await page.getByRole('button', { name: 'Add Feed', exact: true }).click();

      const dialog = page.getByRole('dialog', { name: 'Membership Expired' });
      await expect(dialog).toBeVisible();
      expect(followPosts).toEqual([]);
      await expectAppPath(page, '/add-by-rss/add');

      await capturePageLoad(
        page,
        testInfo,
        'A lapsed Add by RSS add shows Membership Expired and does not follow the feed.',
        dialog
      );
    });
  });
});

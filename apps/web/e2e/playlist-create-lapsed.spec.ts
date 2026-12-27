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

function watchPlaylistCreatePosts(page: Page): string[] {
  const urls: string[] = [];
  page.on('request', (request) => {
    if (request.method() !== 'POST') {
      return;
    }
    const { pathname } = new URL(request.url());
    if (pathname.endsWith('/playlist')) {
      urls.push(pathname);
    }
  });
  return urls;
}

test.describe('Lapsed playlist create', () => {
  test('When a lapsed account submits a new playlist, they see Membership Expired and the playlist is not created.', async ({
    page,
  }, testInfo) => {
    await test.step('Log in as the expired membership seed account.', async () => {
      await login(page, E2E_API_KEYS_EXPIRED_EMAIL);
    });

    const playlistPosts = watchPlaylistCreatePosts(page);

    await test.step('Open the playlist create page.', async () => {
      await page.goto('/playlist/create');
      await expect(page).toHaveURL(/\/playlist\/create$/);
      await expect(page.getByRole('heading', { level: 1, name: 'Create Playlist' })).toBeVisible();
    });

    await test.step('Submit a title and stay on the form with Membership Expired.', async () => {
      await page.getByRole('textbox', { name: 'Title', exact: true }).fill('Lapsed playlist');
      await page.getByRole('button', { name: 'Submit', exact: true }).click();

      const dialog = page.getByRole('dialog', { name: 'Membership Expired' });
      await expect(dialog).toBeVisible();
      expect(playlistPosts).toEqual([]);
      await expect(page).toHaveURL(/\/playlist\/create$/);

      await capturePageLoad(
        page,
        testInfo,
        'A lapsed playlist create shows Membership Expired and stays on the form.',
        dialog
      );
    });
  });
});

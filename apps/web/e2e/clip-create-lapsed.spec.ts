import type { APIResponse, Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { withCookieWriteIntent } from './helpers/cookieWriteIntent';
import { E2E_LOGIN_PASSWORD } from './helpers/customThemes';
import { E2E_API_V2_BASE_URL } from './helpers/e2eUrls';
import { expectMediaPlayerTitleVisible } from './helpers/mediaPlayerAssertions';
import {
  E2E_EMBED_VIDEO_ITEM_ID_TEXT,
  EMBED_SAMPLE_EPISODE_VIDEO_TITLE,
} from './helpers/seedConstants';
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

function watchClipCreatePosts(page: Page): string[] {
  const urls: string[] = [];
  page.on('request', (request) => {
    if (request.method() !== 'POST') {
      return;
    }
    const { pathname } = new URL(request.url());
    if (pathname.endsWith('/clip')) {
      urls.push(pathname);
    }
  });
  return urls;
}

test.describe('Lapsed clip create', () => {
  test('When a lapsed account submits a new clip, they see Membership Expired and the clip is not created.', async ({
    page,
  }, testInfo) => {
    await test.step('Log in as the expired membership seed account.', async () => {
      await login(page, E2E_API_KEYS_EXPIRED_EMAIL);
    });

    const clipPosts = watchClipCreatePosts(page);

    await test.step('Open the video episode and start playback.', async () => {
      await page.goto(`/episode/${E2E_EMBED_VIDEO_ITEM_ID_TEXT}`);
      await expect(page).toHaveURL(new RegExp(`/episode/${E2E_EMBED_VIDEO_ITEM_ID_TEXT}$`));
      await expect(
        page.getByRole('heading', { name: EMBED_SAMPLE_EPISODE_VIDEO_TITLE })
      ).toBeVisible();
      await page.getByRole('button', { name: 'Play' }).first().click();
      await expectMediaPlayerTitleVisible(page, EMBED_SAMPLE_EPISODE_VIDEO_TITLE);
    });

    await test.step('Submit Create Clip and stay with Membership Expired.', async () => {
      await page.getByTestId('media-player-clip-button').click();

      const createClipDialog = page.getByRole('dialog', { name: 'Create Clip' });
      await expect(createClipDialog).toBeVisible();
      await createClipDialog.getByRole('button', { name: 'Submit', exact: true }).click();

      const dialog = page.getByRole('dialog', { name: 'Membership Expired' });
      await expect(dialog).toBeVisible();
      expect(clipPosts).toEqual([]);
      await expect(page).toHaveURL(new RegExp(`/episode/${E2E_EMBED_VIDEO_ITEM_ID_TEXT}$`));

      await capturePageLoad(
        page,
        testInfo,
        'A lapsed clip create shows Membership Expired and does not post the clip.',
        dialog
      );
    });
  });
});

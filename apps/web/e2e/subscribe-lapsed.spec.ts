import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { E2E_API_BASE_URL } from './helpers/addByRSSCredentials';
import { unfollowChannelOnServer } from './helpers/channelFollows';
import { withCookieWriteIntent } from './helpers/cookieWriteIntent';
import { E2E_PODCAST_CHANNEL_ID_TEXT, E2E_PODCAST_CHANNEL_TITLE } from './helpers/seedConstants';
import { capturePageLoad } from './helpers/stepScreenshots';

/** Sync with tools/web/seed-e2e.mjs */
const EXPIRED_EMAIL = 'e2e-api-keys-expired@example.com';
const LOGIN_PASSWORD = 'Test!1Aa';
const PODCAST_PATH = `/podcast/${E2E_PODCAST_CHANNEL_ID_TEXT}`;
const FIRST_SUBSCRIBE_PUSH_ANSWERED_PREFIX = 'podverse.subscribe_push_prompt_answered:';

/** The header renders a desktop view and a tablet view. The visible control is first. */
const headerButton = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).first();

const isChannelFollowPost = (url: string, method: string): boolean =>
  method === 'POST' && url.endsWith('/account/follow/channel');

function readAccountIdText(body: unknown): string {
  if (typeof body !== 'object' || body === null) {
    throw new Error('auth/me did not include id_text');
  }
  const idText = Reflect.get(body, 'id_text');
  if (typeof idText !== 'string' || idText.length === 0) {
    throw new Error('auth/me did not include id_text');
  }
  return idText;
}

async function login(page: Page, email: string): Promise<void> {
  const loginResponse = await page.request.post(`${E2E_API_BASE_URL}/auth/login`, {
    headers: withCookieWriteIntent(),
    data: { email, password: LOGIN_PASSWORD },
  });
  expect(loginResponse.ok(), await loginResponse.text()).toBeTruthy();
}

test.describe('Lapsed podcast subscribe', () => {
  test('When a signed-out visitor clicks Subscribe on a podcast, they see the login dialog and no channel follow is posted.', async ({
    page,
  }, testInfo) => {
    const followPosts: string[] = [];
    page.on('request', (request) => {
      if (isChannelFollowPost(request.url(), request.method())) {
        followPosts.push(request.url());
      }
    });

    await page.goto(PODCAST_PATH);
    await expect(page).toHaveURL(new RegExp(`${PODCAST_PATH}$`));
    await expect(
      page.getByRole('heading', { level: 1, name: E2E_PODCAST_CHANNEL_TITLE })
    ).toBeVisible();

    const subscribe = headerButton(page, 'Subscribe');
    await expect(subscribe).toBeVisible();
    await subscribe.click();

    const loginDialog = page.getByRole('dialog', { name: 'Login Required' });
    await expect(loginDialog).toBeVisible();
    expect(followPosts).toEqual([]);

    await capturePageLoad(
      page,
      testInfo,
      'A signed-out Subscribe click opens the login dialog.',
      loginDialog
    );
  });

  test('When a lapsed account clicks Subscribe on a podcast, the follow succeeds, the button reads Unsubscribe, and no membership dialog opens.', async ({
    page,
  }, testInfo) => {
    await login(page, EXPIRED_EMAIL);
    await unfollowChannelOnServer(page, E2E_PODCAST_CHANNEL_ID_TEXT);
    try {
      const meResponse = await page.request.get(`${E2E_API_BASE_URL}/auth/me`);
      expect(meResponse.ok(), await meResponse.text()).toBeTruthy();
      const accountIdText = readAccountIdText(await meResponse.json());
      // Subscribe posts the channel follow when this account has already answered the push dialog.
      await page.addInitScript((storageKey) => {
        window.localStorage.setItem(storageKey, '1');
      }, `${FIRST_SUBSCRIBE_PUSH_ANSWERED_PREFIX}${accountIdText}`);

      await page.goto(PODCAST_PATH);
      await expect(page).toHaveURL(new RegExp(`${PODCAST_PATH}$`));
      await expect(
        page.getByRole('heading', { level: 1, name: E2E_PODCAST_CHANNEL_TITLE })
      ).toBeVisible();

      const subscribe = headerButton(page, 'Subscribe');
      await expect(subscribe).toBeVisible();

      const followResponse = page.waitForResponse((response) =>
        isChannelFollowPost(response.url(), response.request().method())
      );
      await subscribe.click();
      const response = await followResponse;
      expect(response.ok(), await response.text()).toBeTruthy();

      const unsubscribe = headerButton(page, 'Unsubscribe');
      await expect(unsubscribe).toBeVisible();
      await expect(page.getByRole('dialog', { name: 'Membership Expired' })).toHaveCount(0);
      await expect(page.getByRole('dialog', { name: 'Premium Required' })).toHaveCount(0);

      await capturePageLoad(
        page,
        testInfo,
        'A lapsed account subscribe shows Unsubscribe without a membership dialog.',
        unsubscribe
      );
    } finally {
      await unfollowChannelOnServer(page, E2E_PODCAST_CHANNEL_ID_TEXT);
    }
  });
});

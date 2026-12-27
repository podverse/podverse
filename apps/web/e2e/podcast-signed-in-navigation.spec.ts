import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { withCookieWriteIntent } from './helpers/cookieWriteIntent';
import { E2E_API_V2_BASE_URL } from './helpers/e2eUrls';
import {
  E2E_PODCAST_CHANNEL_ID_TEXT,
  E2E_PODCAST_CHANNEL_TITLE,
  E2E_PODCAST_ITEM_RESUME_P_POS_ID_TEXT,
} from './helpers/seedConstants';
import { capturePageLoad, captureVerifiedElement } from './helpers/stepScreenshots';

const API_LOGIN_URL = `${E2E_API_V2_BASE_URL}/auth/login`;
const LOGIN_EMAIL = 'e2e-user@example.com';
const LOGIN_PASSWORD = 'Test!1Aa';

const SUBSCRIBED_PODCASTS_URL = '/?sort=a_z';
const PODCAST_PATH = `/podcast/${E2E_PODCAST_CHANNEL_ID_TEXT}`;

async function loginSeedUser(page: Page): Promise<void> {
  const loginResponse = await page.request.post(API_LOGIN_URL, {
    headers: withCookieWriteIntent(),
    data: { email: LOGIN_EMAIL, password: LOGIN_PASSWORD },
  });
  expect(loginResponse.ok(), await loginResponse.text()).toBeTruthy();
}

/** The header renders a desktop view and a tablet view. The visible control is first. */
const headerButton = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).first();

const episodeRow = (page: Page) =>
  page.locator(`a[href="/episode/${E2E_PODCAST_ITEM_RESUME_P_POS_ID_TEXT}"]`).first();

test.describe('Podcast page navigation', () => {
  test('A signed-in listener who clicks a podcast on the Subscribed list lands on that podcast with its episodes and the Unsubscribe control.', async ({
    page,
  }, testInfo) => {
    await loginSeedUser(page);
    await page.goto(SUBSCRIBED_PODCASTS_URL);

    const podcastLink = page.locator(`a[href="${PODCAST_PATH}"]`).first();
    await expect(podcastLink).toBeVisible();
    await podcastLink.click();

    await expect(page).toHaveURL(new RegExp(`${PODCAST_PATH}$`));
    const heading = page.getByRole('heading', { level: 1, name: E2E_PODCAST_CHANNEL_TITLE });
    await expect(heading).toBeVisible();

    const episode = episodeRow(page);
    await expect(episode).toBeVisible();

    const unsubscribe = headerButton(page, 'Unsubscribe');
    await expect(unsubscribe).toBeVisible();

    await capturePageLoad(
      page,
      testInfo,
      'Opening a Subscribed podcast shows its episodes.',
      episode
    );
    await captureVerifiedElement(
      page,
      testInfo,
      unsubscribe,
      'The signed-in podcast header shows Unsubscribe.'
    );
  });

  test('A signed-out visitor who opens the same podcast sees its episodes and the Subscribe control.', async ({
    page,
  }, testInfo) => {
    await page.goto(PODCAST_PATH);

    await expect(page).toHaveURL(new RegExp(`${PODCAST_PATH}$`));
    const heading = page.getByRole('heading', { level: 1, name: E2E_PODCAST_CHANNEL_TITLE });
    await expect(heading).toBeVisible();

    const episode = episodeRow(page);
    await expect(episode).toBeVisible();

    const subscribe = headerButton(page, 'Subscribe');
    await expect(subscribe).toBeVisible();

    await capturePageLoad(page, testInfo, 'A signed-out podcast page shows its episodes.', episode);
    await captureVerifiedElement(
      page,
      testInfo,
      subscribe,
      'The signed-out podcast header shows Subscribe.'
    );
  });
});

import type { APIResponse, Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { MediumEnum } from '@podverse/helpers';

import { withCookieWriteIntent } from './helpers/cookieWriteIntent';
import { E2E_LOGIN_PASSWORD } from './helpers/customThemes';
import { E2E_API_V2_BASE_URL } from './helpers/e2eUrls';
import { E2E_PODCAST_ITEM_RESUME_NONE_ID_TEXT } from './helpers/seedConstants';
import { capturePageLoad } from './helpers/stepScreenshots';

const API_BASE_URL = E2E_API_V2_BASE_URL;
const LOGIN_URL = `${API_BASE_URL}/auth/login`;

/** Sync with tools/web/seed-e2e.mjs */
const E2E_API_KEYS_EXPIRED_EMAIL = 'e2e-api-keys-expired@example.com';

const EPISODE_PATH = `/episode/${E2E_PODCAST_ITEM_RESUME_NONE_ID_TEXT}`;
const EPISODE_TITLE = 'E2E Podcast No Stored Position';

const ITEM_NOW_PLAYING_POST = /\/queue\/[^/]+\/item\/[^/]+\/now-playing$/;
const ITEM_HISTORY_POST = /\/queue\/[^/]+\/item\/[^/]+\/history$/;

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

const jsonOk = (body: string) => ({
  status: 200,
  contentType: 'application/json',
  body,
});

/**
 * The account has no queue of its own. These reads give the page one active queue and no
 * stored rows, so a now-playing insert would be visible.
 */
async function fulfillEmptyStoredQueue(page: Page): Promise<void> {
  await page.route('**/api/v2/queue/all-for-account/private', async (route) => {
    if (route.request().method() !== 'GET') {
      await route.continue();
      return;
    }
    await route.fulfill(
      jsonOk(
        JSON.stringify([
          {
            id: 1,
            id_text: 'e2eQLapsed1',
            medium_id: MediumEnum.AV,
            is_active_queue: true,
          },
        ])
      )
    );
  });

  await page.route('**/api/v2/queue/resources/all-by-account-abridged', async (route) => {
    if (route.request().method() !== 'GET') {
      await route.continue();
      return;
    }
    // The account endpoint returns a row array. An empty array is the empty index.
    await route.fulfill(jsonOk('[]'));
  });

  await page.route('**/api/v2/queue/*/resources/now-playing', async (route) => {
    if (route.request().method() !== 'GET') {
      await route.continue();
      return;
    }
    await route.fulfill(jsonOk('null'));
  });

  await page.route('**/api/v2/queue/*/resources/upcoming-all', async (route) => {
    if (route.request().method() !== 'GET') {
      await route.continue();
      return;
    }
    await route.fulfill(jsonOk('[]'));
  });
}

function countItemQueuePosts(page: Page): { history: number; nowPlaying: number } {
  const counts = { history: 0, nowPlaying: 0 };
  page.on('request', (request) => {
    if (request.method() !== 'POST') {
      return;
    }
    const { pathname } = new URL(request.url());
    if (ITEM_NOW_PLAYING_POST.test(pathname)) {
      counts.nowPlaying += 1;
    }
    if (ITEM_HISTORY_POST.test(pathname)) {
      counts.history += 1;
    }
  });
  return counts;
}

test.describe('Lapsed queue playback', () => {
  test('When a lapsed account plays an episode that is not already a queue row, the website does not add it to the queue or to history.', async ({
    page,
  }, testInfo) => {
    await login(page, E2E_API_KEYS_EXPIRED_EMAIL);
    await fulfillEmptyStoredQueue(page);
    const posts = countItemQueuePosts(page);

    const queueListLoaded = page.waitForResponse(
      (response) =>
        response.request().method() === 'GET' &&
        /\/queue\/[^/]+\/resources\/upcoming-all$/.test(new URL(response.url()).pathname) &&
        response.ok()
    );
    await page.goto(EPISODE_PATH);
    await expect(page).toHaveURL(new RegExp(`${EPISODE_PATH}$`));
    const heading = page.getByRole('heading', { name: EPISODE_TITLE });
    await expect(heading).toBeVisible();
    await queueListLoaded;

    const headerPlayButton = page
      .locator('main')
      .getByRole('button', { name: 'Play', exact: true })
      .first();
    await expect(headerPlayButton).toBeVisible();
    await headerPlayButton.click();

    const headerPlaybackButton = page
      .locator('main')
      .getByRole('button', { name: 'Pause', exact: true })
      .first();
    await expect(headerPlaybackButton).toBeVisible();
    expect(posts.nowPlaying).toBe(0);
    expect(posts.history).toBe(0);

    await capturePageLoad(
      page,
      testInfo,
      'A lapsed account plays an episode that is not already in the queue.',
      headerPlaybackButton
    );
  });
});

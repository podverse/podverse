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
/** Sync with tools/web/seed-e2e.mjs */
const E2E_API_KEYS_NONE_EMAIL = 'e2e-api-keys-none@example.com';

const EPISODE_PATH = `/episode/${E2E_PODCAST_ITEM_RESUME_NONE_ID_TEXT}`;
const EPISODE_TITLE = 'E2E Podcast No Stored Position';

const ITEM_NEXT_POST = /\/queue\/[^/]+\/item\/[^/]+\/next$/;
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

/** One active AV queue and empty stored rows, so an add is a POST this spec can count. */
async function fulfillAccountQueue(page: Page): Promise<void> {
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

function countQueueAddPosts(page: Page): { history: number; next: number } {
  const counts = { history: 0, next: 0 };
  page.on('request', (request) => {
    if (request.method() !== 'POST') {
      return;
    }
    const { pathname } = new URL(request.url());
    if (ITEM_NEXT_POST.test(pathname)) {
      counts.next += 1;
    }
    if (ITEM_HISTORY_POST.test(pathname)) {
      counts.history += 1;
    }
  });
  return counts;
}

async function openEpisode(page: Page, waitForQueue: boolean): Promise<void> {
  const queueListLoaded = waitForQueue
    ? page.waitForResponse(
        (response) =>
          response.request().method() === 'GET' &&
          /\/queue\/[^/]+\/resources\/upcoming-all$/.test(new URL(response.url()).pathname) &&
          response.ok()
      )
    : null;
  await page.goto(EPISODE_PATH);
  await expect(page).toHaveURL(new RegExp(`${EPISODE_PATH}$`));
  await expect(page.getByRole('heading', { name: EPISODE_TITLE })).toBeVisible();
  if (queueListLoaded) {
    await queueListLoaded;
  }
}

async function chooseMoreMenuItem(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: 'More Options' }).first().click();
  const item = page.getByRole('menuitem', { name });
  await expect(item).toBeVisible();
  await item.click();
}

test.describe('Lapsed queue add', () => {
  test('When a signed-out visitor chooses Queue: Next, they see the login dialog and no queue add is posted.', async ({
    page,
  }, testInfo) => {
    await fulfillAccountQueue(page);
    const posts = countQueueAddPosts(page);
    await openEpisode(page, false);

    await chooseMoreMenuItem(page, 'Queue: Next');

    const loginDialog = page.getByRole('dialog', { name: 'Login Required' });
    await expect(loginDialog).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Membership Expired' })).toHaveCount(0);
    await expect(page.getByRole('dialog', { name: 'Premium Required' })).toHaveCount(0);
    expect(posts.next).toBe(0);
    expect(posts.history).toBe(0);

    await capturePageLoad(
      page,
      testInfo,
      'A signed-out Queue: Next opens the login dialog and does not post an add.',
      loginDialog
    );
  });

  test('When a lapsed account chooses Queue: Next, they see Membership Expired and no queue add is posted.', async ({
    page,
  }, testInfo) => {
    await login(page, E2E_API_KEYS_EXPIRED_EMAIL);
    await fulfillAccountQueue(page);
    const posts = countQueueAddPosts(page);
    await openEpisode(page, true);

    await chooseMoreMenuItem(page, 'Queue: Next');

    const dialog = page.getByRole('dialog', { name: 'Membership Expired' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Extend Membership' })).toBeVisible();
    expect(posts.next).toBe(0);
    expect(posts.history).toBe(0);
    await expect(page.getByText('Error Adding to Queue')).toHaveCount(0);

    await capturePageLoad(
      page,
      testInfo,
      'A lapsed Queue: Next shows Membership Expired and does not post an add.',
      dialog
    );
  });

  test('When a lapsed account chooses Mark as Played, they see Membership Expired and no history add is posted.', async ({
    page,
  }, testInfo) => {
    await login(page, E2E_API_KEYS_EXPIRED_EMAIL);
    await fulfillAccountQueue(page);
    const posts = countQueueAddPosts(page);
    await openEpisode(page, true);

    await chooseMoreMenuItem(page, 'Mark as Played');

    const dialog = page.getByRole('dialog', { name: 'Membership Expired' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Extend Membership' })).toBeVisible();
    expect(posts.history).toBe(0);

    await capturePageLoad(
      page,
      testInfo,
      'A lapsed Mark as Played shows Membership Expired and does not post history.',
      dialog
    );
  });

  test('When an account that never had a membership chooses Queue: Next, they see Premium Required and no queue add is posted.', async ({
    page,
  }, testInfo) => {
    await login(page, E2E_API_KEYS_NONE_EMAIL);
    await fulfillAccountQueue(page);
    const posts = countQueueAddPosts(page);
    await openEpisode(page, true);

    await chooseMoreMenuItem(page, 'Queue: Next');

    const dialog = page.getByRole('dialog', { name: 'Premium Required' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Upgrade to Premium' })).toBeVisible();
    expect(posts.next).toBe(0);

    await capturePageLoad(
      page,
      testInfo,
      'An account with no membership sees Premium Required and does not post an add.',
      dialog
    );
  });
});

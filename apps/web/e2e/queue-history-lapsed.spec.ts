import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { withCookieWriteIntent } from './helpers/cookieWriteIntent';
import { E2E_LOGIN_PASSWORD, loginE2eUser } from './helpers/customThemes';
import { E2E_API_V2_BASE_URL } from './helpers/e2eUrls';
import {
  E2E_PODCAST_ITEM_RESUME_NONE_ID_TEXT,
  E2E_PODCAST_QUEUE_ID_TEXT,
} from './helpers/seedConstants';
import { capturePageLoad } from './helpers/stepScreenshots';

const API_BASE_URL = E2E_API_V2_BASE_URL;
const LOGIN_URL = `${API_BASE_URL}/auth/login`;

/** Sync with tools/web/seed-e2e.mjs */
const E2E_API_KEYS_EXPIRED_EMAIL = 'e2e-api-keys-expired@example.com';

const EPISODE_TITLE = 'E2E Podcast No Stored Position';
const LOGIN_SENTENCE = 'Log in to use this feature.';

async function login(page: Page, email: string): Promise<void> {
  const loginResponse = await page.request.post(LOGIN_URL, {
    headers: withCookieWriteIntent(),
    data: { email, password: E2E_LOGIN_PASSWORD },
  });
  expect(loginResponse.ok(), await loginResponse.text()).toBeTruthy();
}

async function expectBannerAboveListHeader(page: Page, testId: string): Promise<void> {
  const banner = page.getByTestId(testId);
  await expect(banner).toBeVisible();
  await expect(banner.getByRole('status')).toBeVisible();

  const order = await page.locator('#mainOuterWrapper main').evaluate((main, id) => {
    const bannerNode = main.querySelector(`[data-testid="${id}"]`);
    const listHeader = main.querySelector('header');
    if (!(bannerNode instanceof Element) || !(listHeader instanceof Element)) {
      return 'missing';
    }
    const bannerPrecedesHeader =
      (bannerNode.compareDocumentPosition(listHeader) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    return bannerPrecedesHeader ? 'banner-first' : 'header-first';
  }, testId);
  expect(order).toBe('banner-first');
}

test.describe('Queue and history after membership ends', () => {
  test('When a signed-out visitor opens Queues, they see the login sentence and no membership banner.', async ({
    page,
  }, testInfo) => {
    await page.goto('/queues');
    await expect(page).toHaveURL(/\/queues$/);
    await expect(
      page.locator('[data-appearance="web"]').getByRole('heading', { level: 1, name: 'Queues' })
    ).toBeVisible();

    const loginSentence = page.getByText(LOGIN_SENTENCE);
    await expect(loginSentence).toBeVisible();
    await expect(page.getByTestId('queue-membership-banner')).toHaveCount(0);
    await expect(page.getByTestId('history-membership-banner')).toHaveCount(0);

    await capturePageLoad(
      page,
      testInfo,
      'A signed-out Queues visit shows the login sentence and no membership banner.',
      loginSentence
    );
  });

  test('When a signed-out visitor opens History, they see the login sentence and no membership banner.', async ({
    page,
  }, testInfo) => {
    await page.goto('/history');
    await expect(page).toHaveURL(/\/history$/);
    await expect(
      page.locator('[data-appearance="web"]').getByRole('heading', { level: 1, name: 'History' })
    ).toBeVisible();

    const loginSentence = page.getByText(LOGIN_SENTENCE);
    await expect(loginSentence).toBeVisible();
    await expect(page.getByTestId('queue-membership-banner')).toHaveCount(0);
    await expect(page.getByTestId('history-membership-banner')).toHaveCount(0);

    await capturePageLoad(
      page,
      testInfo,
      'A signed-out History visit shows the login sentence and no membership banner.',
      loginSentence
    );
  });

  test('When a lapsed account opens Queues, the membership banner is a status above the list header.', async ({
    page,
  }, testInfo) => {
    await login(page, E2E_API_KEYS_EXPIRED_EMAIL);
    await page.goto('/queues');
    await expect(page).toHaveURL(/\/queues$/);
    await expect(
      page.locator('[data-appearance="web"]').getByRole('heading', { level: 1, name: 'Queues' })
    ).toBeVisible();

    const banner = page.getByTestId('queue-membership-banner');
    await expectBannerAboveListHeader(page, 'queue-membership-banner');

    await capturePageLoad(
      page,
      testInfo,
      'A lapsed Queues visit shows the membership banner above the list header.',
      banner
    );
  });

  test('When a lapsed account opens History, the membership banner is a status above the list header.', async ({
    page,
  }, testInfo) => {
    await login(page, E2E_API_KEYS_EXPIRED_EMAIL);
    await page.goto('/history');
    await expect(page).toHaveURL(/\/history$/);
    await expect(
      page.locator('[data-appearance="web"]').getByRole('heading', { level: 1, name: 'History' })
    ).toBeVisible();

    const banner = page.getByTestId('history-membership-banner');
    await expectBannerAboveListHeader(page, 'history-membership-banner');

    await capturePageLoad(
      page,
      testInfo,
      'A lapsed History visit shows the membership banner above the list header.',
      banner
    );
  });

  test('When a member opens Queues and History, neither membership banner is shown.', async ({
    page,
  }, testInfo) => {
    await loginE2eUser(page);

    await page.goto('/queues');
    await expect(page).toHaveURL(/\/queues$/);
    const queuesHeading = page
      .locator('[data-appearance="web"]')
      .getByRole('heading', { level: 1, name: 'Queues' });
    await expect(queuesHeading).toBeVisible();
    await expect(page.getByTestId('queue-membership-banner')).toHaveCount(0);
    await expect(page.getByTestId('history-membership-banner')).toHaveCount(0);
    await capturePageLoad(
      page,
      testInfo,
      'A member Queues visit shows no membership banner.',
      queuesHeading
    );

    await page.goto('/history');
    await expect(page).toHaveURL(/\/history$/);
    const historyHeading = page
      .locator('[data-appearance="web"]')
      .getByRole('heading', { level: 1, name: 'History' });
    await expect(historyHeading).toBeVisible();
    await expect(page.getByTestId('queue-membership-banner')).toHaveCount(0);
    await expect(page.getByTestId('history-membership-banner')).toHaveCount(0);
    await capturePageLoad(
      page,
      testInfo,
      'A member History visit shows no membership banner.',
      historyHeading
    );
  });

  test('When a member removes an episode from History, the delete succeeds and the row is gone.', async ({
    page,
  }, testInfo) => {
    await loginE2eUser(page);
    const addHistory = await page.request.post(
      `${API_BASE_URL}/queue/${E2E_PODCAST_QUEUE_ID_TEXT}/item/${E2E_PODCAST_ITEM_RESUME_NONE_ID_TEXT}/history`,
      {
        headers: withCookieWriteIntent(),
        data: { last_played_at: new Date().toISOString(), playback_event_kind: 'complete' },
      }
    );
    expect(addHistory.ok(), await addHistory.text()).toBeTruthy();

    await page.goto('/history');
    await expect(page).toHaveURL(/\/history$/);
    await expect(
      page.locator('[data-appearance="web"]').getByRole('heading', { level: 1, name: 'History' })
    ).toBeVisible();

    const episodeTitle = page.getByRole('heading', { level: 3, name: EPISODE_TITLE });
    await expect(episodeTitle).toBeVisible();
    const row = episodeTitle.locator(
      'xpath=ancestor::div[.//button[@aria-label="More Options"]][1]'
    );
    await row.getByRole('button', { name: 'More Options' }).click();

    const deleteResponse = page.waitForResponse(
      (response) =>
        response.request().method() === 'DELETE' &&
        response
          .url()
          .includes(
            `/queue/${E2E_PODCAST_QUEUE_ID_TEXT}/item/${E2E_PODCAST_ITEM_RESUME_NONE_ID_TEXT}`
          )
    );
    await page.getByRole('menuitem', { name: 'Remove from History' }).click();
    const removed = await deleteResponse;
    expect(removed.ok(), await removed.text()).toBeTruthy();

    await expect(page.getByRole('dialog', { name: 'Membership Expired' })).toHaveCount(0);
    await expect(page.getByRole('dialog', { name: 'Premium Required' })).toHaveCount(0);
    await expect(page.getByText('Removed from Queue')).toHaveCount(0);
    await expect(episodeTitle).toHaveCount(0);

    await capturePageLoad(
      page,
      testInfo,
      'Removing a history episode deletes the row without a membership dialog.',
      page.locator('[data-appearance="web"]').getByRole('heading', { level: 1, name: 'History' })
    );
  });
});

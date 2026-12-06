import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { loginSeedUser } from './helpers/addByRSSCredentials';
import { followChannelOnServer, unfollowChannelOnServer } from './helpers/channelFollows';
import { E2E_PODCAST_CHANNEL_ID_TEXT, E2E_PODCAST_CHANNEL_TITLE } from './helpers/seedConstants';
import { captureVerifiedElement } from './helpers/stepScreenshots';

/** The header renders a desktop view and a tablet view. The visible control is first. */
const headerButton = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).first();

test.describe('First subscribe when notifications are already allowed', () => {
  test.use({ permissions: ['notifications'] });

  test.afterEach(async ({ page }) => {
    await loginSeedUser(page);
    await followChannelOnServer(page, E2E_PODCAST_CHANNEL_ID_TEXT);
  });

  test('When this browser already allows notifications, Subscribe follows the podcast without asking to enable push.', async ({
    page,
  }, testInfo) => {
    await page.context().grantPermissions(['notifications']);
    // This Chromium answers grantPermissions with "denied". The page reads
    // Notification.permission, so present granted before the document loads.
    await page.addInitScript(() => {
      if (!('Notification' in window)) {
        return;
      }
      Object.defineProperty(Notification, 'permission', {
        configurable: true,
        get: () => 'granted',
      });
    });
    await loginSeedUser(page);
    await unfollowChannelOnServer(page, E2E_PODCAST_CHANNEL_ID_TEXT);

    await page.goto(`/podcast/${E2E_PODCAST_CHANNEL_ID_TEXT}`);
    await expect(page).toHaveURL(new RegExp(`/podcast/${E2E_PODCAST_CHANNEL_ID_TEXT}$`));
    const notificationPermission = await page.evaluate(() =>
      'Notification' in window ? Notification.permission : 'missing'
    );
    expect(notificationPermission).toBe('granted');
    await expect(
      page.getByRole('heading', { level: 1, name: E2E_PODCAST_CHANNEL_TITLE })
    ).toBeVisible();

    const subscribe = headerButton(page, 'Subscribe');
    await expect(subscribe).toBeVisible();
    await subscribe.click();

    const unsubscribe = headerButton(page, 'Unsubscribe');
    await expect(unsubscribe).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Enable Push Notifications?' })).toHaveCount(0);
    await captureVerifiedElement(
      page,
      testInfo,
      unsubscribe,
      'Subscribe follows the podcast without the push dialog.'
    );
  });
});

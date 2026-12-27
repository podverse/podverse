import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { withCookieWriteIntent } from './helpers/cookieWriteIntent';
import { E2E_API_V2_BASE_URL } from './helpers/e2eUrls';
import { E2E_TASTE_PROFILE_EMAIL, E2E_TASTE_PROFILE_PASSWORD } from './helpers/legalConsent';
import { E2E_HLS_CHANNEL_ID_TEXT, E2E_HLS_CHANNEL_TITLE } from './helpers/seedConstants';
import { actionAndCapture, capturePageLoad } from './helpers/stepScreenshots';

const API_LOGIN_URL = `${E2E_API_V2_BASE_URL}/auth/login`;
const API_BASE = E2E_API_V2_BASE_URL;
const CHECK_BACK_TEXT =
  'Shows appear here when other listeners who follow what you follow enjoy something new.';

async function loginViaApi(page: Page): Promise<void> {
  const loginResponse = await page.request.post(API_LOGIN_URL, {
    headers: withCookieWriteIntent(),
    data: { email: E2E_TASTE_PROFILE_EMAIL, password: E2E_TASTE_PROFILE_PASSWORD },
  });
  expect(loginResponse.ok(), await loginResponse.text()).toBeTruthy();
}

test.describe('Recommendations page', () => {
  test('A signed-out sidebar lists Browse and Premium, and Listeners Like You explains Taste Profile.', async ({
    page,
  }, testInfo) => {
    await page.goto('/browse');
    const nav = page.locator('#sidebar');
    await expect(nav.getByRole('link', { name: 'Browse', exact: true })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Premium', exact: true })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Recommendations', exact: true })).toHaveCount(0);

    await page.goto('/recommendations');
    const chrome = page.locator('[data-appearance="web"]');
    await expect(chrome.getByRole('heading', { level: 1, name: 'Recommendations' })).toBeVisible();
    await expect(page.getByTestId('view-selector-button')).toHaveCount(0);
    await expect(page.getByTestId('media-list-sort-button')).toHaveCount(0);
    const settingsButton = page.getByTestId('recommendations-settings');
    await expect(settingsButton).toBeVisible();
    await settingsButton.click();
    const loginDialog = page.getByRole('dialog', { name: 'Login' });
    await expect(loginDialog).toBeVisible();
    await loginDialog.getByRole('button', { name: 'Close Modal' }).click();
    await expect(loginDialog).toHaveCount(0);
    const listenersNote = page.getByText(
      'Turn on Taste Profile in Settings to get recommendations from people with similar listening habits.'
    );
    await expect(listenersNote).toBeVisible();
    const creatorsHeading = page.getByRole('heading', {
      name: 'Recommended by Creators You Follow',
    });
    await expect(creatorsHeading).toBeVisible();
    await page.getByRole('heading', { name: 'Listeners Like You' }).click();
    await expect(listenersNote).toBeHidden();
    await expect(creatorsHeading).toBeVisible();
    await page.getByRole('heading', { name: 'Listeners Like You' }).click();
    await expect(listenersNote).toBeVisible();
    await expect(page.getByText('Log in to use this feature.')).toHaveCount(0);
    await expect(
      page.getByText('Create an account so listeners like you can recommend shows.')
    ).toHaveCount(0);
    await capturePageLoad(
      page,
      testInfo,
      'A signed-out Recommendations visit tells the listener to turn Taste Profile on in Settings.',
      listenersNote
    );
  });

  test('Settings opens Taste Profile, Hide removes a mocked suggestion, and Unhide clears Hidden Channels.', async ({
    page,
  }, testInfo) => {
    await loginViaApi(page);
    await page.goto('/recommendations');

    const settingsButton = page.getByTestId('recommendations-settings');
    await expect(settingsButton).toBeVisible();
    await expect(page.getByRole('button', { name: 'Edit', exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Refresh', exact: true })).toHaveCount(0);
    await expect(page.getByTestId('view-selector-button')).toHaveCount(0);

    await actionAndCapture(page, testInfo, 'Settings opens Taste Profile settings.', async () => {
      await settingsButton.click();
      await expect(page).toHaveURL(/\/settings\?tab=recommendations/);
    });

    await page.route(
      (url) =>
        url.pathname.endsWith('/account/recommendations') &&
        !url.pathname.includes('/hidden') &&
        !url.pathname.includes('/hide') &&
        !url.pathname.includes('/unhide'),
      async (route) => {
        if (route.request().method() === 'GET') {
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              data: {
                items: [
                  {
                    strength: 5,
                    channel: {
                      id_text: E2E_HLS_CHANNEL_ID_TEXT,
                      title: E2E_HLS_CHANNEL_TITLE,
                      medium_id: 1,
                      channel_images: [],
                    },
                  },
                ],
              },
            }),
          });
          return;
        }
        await route.continue();
      }
    );

    await page.goto('/recommendations');
    const suggested = page.getByRole('heading', { name: E2E_HLS_CHANNEL_TITLE });
    await expect(suggested).toBeVisible();
    await capturePageLoad(
      page,
      testInfo,
      'Recommendations lists a suggestion the listener can hide.',
      suggested
    );

    await actionAndCapture(
      page,
      testInfo,
      'Hide removes the suggestion from For You.',
      async () => {
        await page.getByRole('button', { name: 'More Options' }).first().click();
        await page.getByRole('menuitem', { name: 'Hide' }).click();
        await expect(page.getByRole('heading', { name: E2E_HLS_CHANNEL_TITLE })).toHaveCount(0);
      }
    );

    const hideResponse = await page.request.post(`${API_BASE}/account/channel-hidden/hide`, {
      headers: withCookieWriteIntent(),
      data: { channel_id_text: E2E_HLS_CHANNEL_ID_TEXT },
    });
    expect(hideResponse.ok(), await hideResponse.text()).toBeTruthy();

    await page.goto('/settings?tab=recommendations');
    await page.locator('summary').filter({ hasText: 'Hidden Channels' }).click();
    const hiddenRegion = page.getByRole('region', { name: 'Hidden Channels', exact: true });
    await expect(hiddenRegion.getByText(E2E_HLS_CHANNEL_TITLE)).toBeVisible();

    await actionAndCapture(
      page,
      testInfo,
      'Unhide clears the show from Hidden Channels.',
      async () => {
        await hiddenRegion.getByRole('button', { name: `Unhide ${E2E_HLS_CHANNEL_TITLE}` }).click();
        await expect(hiddenRegion.getByText(E2E_HLS_CHANNEL_TITLE)).toHaveCount(0);
      },
      hiddenRegion
    );
  });

  test('A signed-in listener with Taste Profile on and no remaining rows sees the live-update empty copy.', async ({
    page,
  }, testInfo) => {
    await loginViaApi(page);
    await page.route(
      (url) =>
        url.pathname.endsWith('/account/recommendations') &&
        !url.pathname.includes('/hidden') &&
        !url.pathname.includes('/hide') &&
        !url.pathname.includes('/unhide'),
      async (route) => {
        if (route.request().method() === 'GET') {
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({ data: { items: [] } }),
          });
          return;
        }
        await route.continue();
      }
    );
    await page.goto('/recommendations');
    const listeners = page.getByRole('heading', { name: 'Listeners Like You' });
    const checkBack = page.getByText(CHECK_BACK_TEXT);
    await expect(listeners).toBeVisible();
    await expect(checkBack).toBeVisible();
    await capturePageLoad(
      page,
      testInfo,
      'Recommendations with nothing computed yet explains live updates.',
      checkBack
    );
  });
});

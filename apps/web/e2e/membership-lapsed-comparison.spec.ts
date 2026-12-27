import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { withCookieWriteIntent } from './helpers/cookieWriteIntent';
import { E2E_API_V2_BASE_URL } from './helpers/e2eUrls';
import { capturePageLoad } from './helpers/stepScreenshots';

const ACTIVE_TRIAL_EMAIL = 'e2e-api-keys@example.com';
const EXPIRED_EMAIL = 'e2e-api-keys-expired@example.com';
const LOGIN_PASSWORD = 'Test!1Aa';
const API_LOGIN_URL = `${E2E_API_V2_BASE_URL}/auth/login`;

async function login(page: Page, email: string): Promise<void> {
  const loginResponse = await page.request.post(API_LOGIN_URL, {
    headers: withCookieWriteIntent(),
    data: { email, password: LOGIN_PASSWORD },
  });
  expect(loginResponse.ok(), await loginResponse.text()).toBeTruthy();
}

test.describe('Lapsed membership comparison', () => {
  test('When someone is signed out and opens the lapsed comparison, they land on the membership page without the table.', async ({
    page,
  }, testInfo) => {
    await page.goto('/membership/lapsed');
    await expect(page).toHaveURL(/\/membership\/?$/);
    await expect(page.getByTestId('lapsed-comparison-table')).toHaveCount(0);

    const membershipPage = page.getByTestId('membership-content');
    await expect(membershipPage).toBeVisible();
    await capturePageLoad(
      page,
      testInfo,
      'Signed-out visitors land on the membership page.',
      membershipPage
    );
  });

  test('When an active Trial opens the lapsed comparison, they land on the membership page without the table.', async ({
    page,
  }) => {
    await login(page, ACTIVE_TRIAL_EMAIL);
    await page.goto('/membership/lapsed');
    await expect(page).toHaveURL(/\/membership\/?$/);
    await expect(page.getByTestId('lapsed-comparison-table')).toHaveCount(0);
    await expect(page.getByTestId('membership-content')).toBeVisible();
  });

  test('When an expired account opens More info on the renew banner, they see the expired and active columns, and the membership page body does not link there.', async ({
    page,
  }, testInfo) => {
    await login(page, EXPIRED_EMAIL);
    await page.goto('/');

    const moreInfo = page.getByTestId('membership-expired-banner-more-info');
    await expect(moreInfo).toBeVisible();
    await expect(moreInfo).toHaveAttribute('href', '/membership/lapsed');

    const toaster = page.locator('[data-rht-toaster]');
    await expect(toaster.getByRole('link', { name: 'More info', exact: true })).toHaveCount(0);
    await expect(
      toaster.getByRole('link', { name: 'Go to Membership Page', exact: true })
    ).toHaveAttribute('href', '/membership');

    // The expired toast overlay covers the banner's trailing actions at this viewport.
    await moreInfo.press('Enter');
    await expect(page).toHaveURL(/\/membership\/lapsed\/?$/);

    const table = page.getByTestId('lapsed-comparison-table');
    await expect(table.getByText('Expired membership', { exact: true })).toBeVisible();
    await expect(table.getByText('Active membership', { exact: true })).toBeVisible();
    await expect(table.getByText('Subscribe to Podcasts', { exact: true })).toBeVisible();
    await expect(table.getByText('Add to Queue and History', { exact: true })).toBeVisible();
    await capturePageLoad(
      page,
      testInfo,
      'An expired account sees the lapsed comparison table.',
      table
    );

    await page.goto('/membership');
    await expect(page).toHaveURL(/\/membership\/?$/);
    // The expired banner in app chrome is the one link. The membership page body has none.
    await expect(
      page.getByTestId('membership-content').locator('a[href="/membership/lapsed"]')
    ).toHaveCount(0);
  });
});

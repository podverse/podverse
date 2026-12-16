import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { withCookieWriteIntent } from './helpers/cookieWriteIntent';
import { E2E_TASTE_PROFILE_EMAIL, E2E_TASTE_PROFILE_PASSWORD } from './helpers/legalConsent';
import { actionAndCapture, capturePageLoad } from './helpers/stepScreenshots';

const API_LOGIN_URL = 'http://localhost:4030/api/v2/auth/login';
const API_ME_URL = 'http://localhost:4030/api/v2/auth/me';
const PAGE_NAME = 'Value for Value';
const SETTINGS_PATH = '/settings';
const VALUE_FOR_VALUE_PATH = '/settings/value-for-value';

async function loginViaApi(page: Page): Promise<void> {
  const loginResponse = await page.request.post(API_LOGIN_URL, {
    headers: withCookieWriteIntent(),
    data: { email: E2E_TASTE_PROFILE_EMAIL, password: E2E_TASTE_PROFILE_PASSWORD },
  });
  expect(loginResponse.ok(), await loginResponse.text()).toBeTruthy();
}

test.describe('Value for Value settings', () => {
  test('When nobody is signed in, Settings links to Value for Value and the wallet list is on the page.', async ({
    page,
  }, testInfo) => {
    await page.goto(SETTINGS_PATH);
    await expect(page).toHaveURL(/\/settings$/);
    const link = page.getByRole('link', { name: PAGE_NAME, exact: true });
    await expect(link).toBeVisible();

    await link.click();
    await expect(page).toHaveURL(/\/settings\/value-for-value$/);
    await expect(page.getByRole('heading', { level: 1, name: PAGE_NAME })).toBeVisible();
    const webln = page.getByTestId('value-for-value-method-webln');
    await expect(webln).toBeVisible();
    await expect(page.getByTestId('nwc-connect-panel')).toHaveCount(0);
    await expect(page.getByTestId('value-for-value-method-nwc')).toHaveCount(0);
    await expect(page.getByTestId('value-for-value-agreement')).toHaveCount(0);

    await capturePageLoad(page, testInfo, 'The Value for Value page lists WebLN.', webln);
  });

  test('When nobody is signed in and the page was opened from a boost, Back to Boost returns to Settings.', async ({
    page,
  }, testInfo) => {
    await page.goto(SETTINGS_PATH);
    await expect(page).toHaveURL(/\/settings$/);
    await page.goto(`${VALUE_FOR_VALUE_PATH}?from=boost`);
    await expect(page).toHaveURL(/\/settings\/value-for-value\?from=boost$/);
    const opened = new URL(page.url());
    expect(opened.searchParams.get('from')).toBe('boost');
    expect(opened.searchParams.has('amount')).toBe(false);
    expect(opened.searchParams.has('message')).toBe(false);

    const back = page.getByRole('button', { name: 'Back to Boost', exact: true });
    await expect(back).toBeVisible();
    const settingsLink = page.getByRole('link', { name: PAGE_NAME, exact: true });

    await actionAndCapture(
      page,
      testInfo,
      'Back to Boost returns to Settings.',
      async () => {
        await back.click();
        await expect(page).toHaveURL(/\/settings$/);
        await expect(settingsLink).toBeVisible();
      },
      settingsLink
    );
  });

  test('When nobody is signed in and the browser has no wallet, Set Up says to install one.', async ({
    page,
  }) => {
    await page.goto(VALUE_FOR_VALUE_PATH);
    await expect(page).toHaveURL(/\/settings\/value-for-value$/);
    await expect(page.getByRole('button', { name: 'Back to Boost', exact: true })).toHaveCount(0);

    const webln = page.getByTestId('value-for-value-method-webln');
    await expect(webln.getByText('Not Connected', { exact: true })).toBeVisible();
    const setUp = webln.getByRole('button', { name: 'Set Up', exact: true });
    await expect(setUp).toBeVisible();
    await setUp.click();
    await expect(page.getByTestId('value-for-value-webln-error')).toHaveText(
      'No browser wallet is available. Install one, then try again.'
    );
  });

  test('When nobody is signed in, the page offers WebLN and does not offer NWC.', async ({
    page,
  }) => {
    await page.goto(VALUE_FOR_VALUE_PATH);
    await expect(page).toHaveURL(/\/settings\/value-for-value$/);

    await expect(page.getByTestId('value-for-value-method-webln')).toBeVisible();
    await expect(page.getByTestId('value-for-value-method-nwc')).toHaveCount(0);
    await expect(page.getByTestId('nwc-connect-panel')).toHaveCount(0);
  });

  test('When a signed-in listener has not accepted the agreement, the agreement replaces the wallet list.', async ({
    page,
  }, testInfo) => {
    await loginViaApi(page);
    await page.goto(VALUE_FOR_VALUE_PATH);
    const agreement = page.getByRole('main', { name: PAGE_NAME });
    await expect(agreement).toBeVisible();
    await expect(page.getByTestId('nwc-connect-panel')).toHaveCount(0);
    await expect(page.getByTestId('value-for-value-method-webln')).toHaveCount(0);

    const meResponse = await page.request.get(API_ME_URL);
    expect(meResponse.ok(), await meResponse.text()).toBeTruthy();
    const meBody = (await meResponse.json()) as {
      account_settings?: { value_for_value_accepted?: boolean | null };
    };
    expect(meBody.account_settings?.value_for_value_accepted).not.toBe(true);

    await capturePageLoad(
      page,
      testInfo,
      'The Value for Value agreement is the whole page.',
      agreement
    );
  });
});

import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { withCookieWriteIntent } from './helpers/cookieWriteIntent';
import { E2E_TASTE_PROFILE_EMAIL, E2E_TASTE_PROFILE_PASSWORD } from './helpers/legalConsent';
import { actionAndCapture, capturePageLoad } from './helpers/stepScreenshots';
import {
  E2E_WEBLN_ALIAS,
  E2E_WEBLN_BALANCE,
  E2E_WEBLN_PUBKEY,
  installWeblnStub,
} from './helpers/weblnStub';

const API_LOGIN_URL = 'http://localhost:4030/api/v2/auth/login';
const API_ME_URL = 'http://localhost:4030/api/v2/auth/me';
const PAGE_NAME = 'Boosts';
const SETTINGS_PATH = '/settings';
const BOOSTS_PATH = '/boosts';

async function loginViaApi(page: Page): Promise<void> {
  const loginResponse = await page.request.post(API_LOGIN_URL, {
    headers: withCookieWriteIntent(),
    data: { email: E2E_TASTE_PROFILE_EMAIL, password: E2E_TASTE_PROFILE_PASSWORD },
  });
  expect(loginResponse.ok(), await loginResponse.text()).toBeTruthy();
}

test.describe('Boosts settings', () => {
  test('When nobody is signed in, the Boosts page lists the wallet.', async ({
    page,
  }, testInfo) => {
    await page.goto(BOOSTS_PATH);
    await expect(page).toHaveURL(/\/boosts$/);
    await expect(page.getByRole('heading', { level: 1, name: PAGE_NAME })).toBeVisible();
    const webln = page.getByTestId('value-for-value-method-webln');
    await expect(webln).toBeVisible();
    await expect(page.getByTestId('nwc-connect-panel')).toHaveCount(0);
    await expect(page.getByTestId('value-for-value-method-nwc')).toHaveCount(0);
    await expect(page.getByTestId('value-for-value-agreement')).toHaveCount(0);

    await capturePageLoad(page, testInfo, 'The Boosts page lists WebLN.', webln);
  });

  test('When nobody is signed in and the page was opened from a boost, Back to Boost returns to Settings.', async ({
    page,
  }, testInfo) => {
    await page.goto(SETTINGS_PATH);
    await expect(page).toHaveURL(/\/settings$/);
    await page.goto(`${BOOSTS_PATH}?from=boost`);
    await expect(page).toHaveURL(/\/boosts\?from=boost$/);
    const opened = new URL(page.url());
    expect(opened.searchParams.get('from')).toBe('boost');
    expect(opened.searchParams.has('amount')).toBe(false);
    expect(opened.searchParams.has('message')).toBe(false);

    const back = page.getByRole('button', { name: 'Back to Boost', exact: true });
    await expect(back).toBeVisible();
    const settingsHeading = page.getByRole('heading', { level: 1, name: 'Settings' });

    await actionAndCapture(
      page,
      testInfo,
      'Back to Boost returns to Settings.',
      async () => {
        await back.click();
        await expect(page).toHaveURL(/\/settings$/);
        await expect(page.getByRole('link', { name: PAGE_NAME, exact: true })).toHaveCount(0);
      },
      settingsHeading
    );
  });

  test('When nobody is signed in and the browser has no wallet, Set Up says to install one.', async ({
    page,
  }) => {
    await page.goto(BOOSTS_PATH);
    await expect(page).toHaveURL(/\/boosts$/);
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
    await page.goto(BOOSTS_PATH);
    await expect(page).toHaveURL(/\/boosts$/);

    await expect(page.getByTestId('value-for-value-method-webln')).toBeVisible();
    await expect(page.getByTestId('value-for-value-method-nwc')).toHaveCount(0);
    await expect(page.getByTestId('nwc-connect-panel')).toHaveCount(0);
  });

  test('When a signed-in listener has not accepted the agreement, the wallet list stays and links to the agreement.', async ({
    page,
  }, testInfo) => {
    await loginViaApi(page);
    await page.goto(BOOSTS_PATH);
    const webln = page.getByTestId('value-for-value-method-webln');
    await expect(webln).toBeVisible();
    const openAgreement = page.getByRole('button', { name: 'Read the Boosts agreement' });
    await expect(openAgreement).toBeVisible();

    const meResponse = await page.request.get(API_ME_URL);
    expect(meResponse.ok(), await meResponse.text()).toBeTruthy();
    const meBody = (await meResponse.json()) as {
      account_settings?: { value_for_value_accepted?: boolean | null };
    };
    expect(meBody.account_settings?.value_for_value_accepted).not.toBe(true);

    await capturePageLoad(
      page,
      testInfo,
      'The Boosts page links to the agreement instead of replacing the wallets.',
      webln
    );
  });

  test('When a browser wallet is already allowed, Boosts shows the alias, balance, and public key.', async ({
    page,
  }, testInfo) => {
    await installWeblnStub(page, { mode: 'success' });
    await page.goto(BOOSTS_PATH);
    await expect(page).toHaveURL(/\/boosts$/);
    const webln = page.getByTestId('value-for-value-method-webln');
    await expect(webln.getByText('Connected', { exact: true })).toBeVisible();
    await expect(page.getByTestId('value-for-value-webln-wallet')).toHaveText(E2E_WEBLN_ALIAS);
    await expect(page.getByTestId('value-for-value-webln-balance')).toHaveText(
      `${E2E_WEBLN_BALANCE} sats`
    );
    await expect(page.getByTestId('value-for-value-webln-public-key')).toHaveText(E2E_WEBLN_PUBKEY);
    await expect(page.getByTestId('value-for-value-webln-address')).toHaveCount(0);

    await capturePageLoad(
      page,
      testInfo,
      'The connected WebLN card shows the alias, balance, and public key.',
      webln
    );
  });
});

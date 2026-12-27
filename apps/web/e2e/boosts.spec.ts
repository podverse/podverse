import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { withCookieWriteIntent } from './helpers/cookieWriteIntent';
import { E2E_API_V2_BASE_URL } from './helpers/e2eUrls';
import { E2E_TASTE_PROFILE_EMAIL, E2E_TASTE_PROFILE_PASSWORD } from './helpers/legalConsent';
import { actionAndCapture, capturePageLoad } from './helpers/stepScreenshots';
import {
  E2E_WEBLN_ALIAS,
  E2E_WEBLN_BALANCE,
  E2E_WEBLN_PUBKEY,
  installWeblnStub,
} from './helpers/weblnStub';

const API_LOGIN_URL = `${E2E_API_V2_BASE_URL}/auth/login`;
const PAGE_NAME = 'Boosts';
const BOOSTS_PATH = '/boosts';

async function loginViaApi(page: Page): Promise<void> {
  const loginResponse = await page.request.post(API_LOGIN_URL, {
    headers: withCookieWriteIntent(),
    data: { email: E2E_TASTE_PROFILE_EMAIL, password: E2E_TASTE_PROFILE_PASSWORD },
  });
  expect(loginResponse.ok(), await loginResponse.text()).toBeTruthy();
}

async function acceptBoostsAgreement(page: Page): Promise<void> {
  await page.goto('/boosts/agreement');
  await expect(page.getByRole('heading', { name: 'Boosts Agreement', exact: true })).toBeVisible();
  await page.getByRole('checkbox', { name: 'I agree to these terms.', exact: true }).check();
  await page.getByRole('button', { name: 'Accept', exact: true }).click();
  await expect(page).toHaveURL(/\/boosts$/);
  await expect(page.getByText('You accepted the current Boosts agreement.')).toBeVisible();
}

test.describe('Boosts settings', () => {
  test('When nobody is signed in, the Boosts page asks the visitor to sign in.', async ({
    page,
  }, testInfo) => {
    await page.goto(BOOSTS_PATH);
    await expect(page).toHaveURL(/\/boosts$/);
    await expect(page.getByRole('heading', { level: 1, name: PAGE_NAME })).toBeVisible();
    const login = page.getByRole('button', { name: 'Login', exact: true });
    await expect(page.getByText('Log in to use this feature.', { exact: true })).toBeVisible();
    await expect(page.getByTestId('value-for-value-method-webln')).toHaveCount(0);
    await expect(page.getByTestId('nwc-connect-panel')).toHaveCount(0);
    await expect(page.getByTestId('value-for-value-method-nwc')).toHaveCount(0);
    await expect(page.getByTestId('value-for-value-agreement')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Back to Boost', exact: true })).toHaveCount(0);

    await capturePageLoad(
      page,
      testInfo,
      'The Boosts page asks a signed-out visitor to sign in.',
      login
    );
  });

  test('When a signed-in listener opens the account menu, Boosts is listed.', async ({
    page,
  }, testInfo) => {
    await loginViaApi(page);
    const chrome = page.locator('[data-appearance="web"]');
    const boosts = page.getByRole('menuitem', { name: 'Boosts', exact: true });
    await actionAndCapture(
      page,
      testInfo,
      'The signed-in account menu lists Boosts.',
      async () => {
        await page.goto('/');
        await expect(page).toHaveURL(/\/$/);
        await chrome.getByRole('button', { name: 'Account' }).click();
        await expect(boosts).toBeVisible();
        await expect(boosts).toHaveAttribute('href', BOOSTS_PATH);
      },
      boosts
    );
  });

  test('When a signed-in listener has not accepted the agreement, Boosts hides wallet setup.', async ({
    page,
  }, testInfo) => {
    await loginViaApi(page);
    await page.goto(BOOSTS_PATH);
    const agreement = page.getByTestId('value-for-value-agreement');
    await expect(agreement).toBeVisible();
    await expect(page.getByTestId('value-for-value-intro')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Read the Boosts agreement' })).toBeVisible();
    await expect(page.getByTestId('value-for-value-method-webln')).toHaveCount(0);

    await capturePageLoad(
      page,
      testInfo,
      'The Boosts page asks for the agreement and hides wallet setup.',
      agreement
    );
  });

  test('When a browser wallet is already allowed, Boosts shows the alias, balance, and public key.', async ({
    page,
  }, testInfo) => {
    await installWeblnStub(page, { mode: 'success' });
    await loginViaApi(page);
    await acceptBoostsAgreement(page);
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

import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { withCookieWriteIntent } from './helpers/cookieWriteIntent';
import {
  E2E_TASTE_PROFILE_EMAIL,
  E2E_TASTE_PROFILE_PASSWORD,
  E2E_V4V_AGREE_STALE_NO_EMAIL,
  E2E_V4V_AGREE_STALE_YES_EMAIL,
} from './helpers/legalConsent';
import { actionAndCapture } from './helpers/stepScreenshots';

const API_LOGIN_URL = 'http://localhost:4030/api/v2/auth/login';
const API_ME_URL = 'http://localhost:4030/api/v2/auth/me';
const LOGIN_PASSWORD = 'Test!1Aa';
const CURRENT_AGREEMENT_VERSION = '2026-12-17';

async function loginViaApi(page: Page, email: string, password = LOGIN_PASSWORD): Promise<void> {
  const loginResponse = await page.request.post(API_LOGIN_URL, {
    headers: withCookieWriteIntent(),
    data: { email, password },
  });
  expect(loginResponse.ok(), await loginResponse.text()).toBeTruthy();
}

async function valueForValueDecision(page: Page): Promise<{
  value_for_value_accepted?: boolean | null;
  value_for_value_agreement_version?: string | null;
}> {
  const meResponse = await page.request.get(API_ME_URL);
  expect(meResponse.ok(), await meResponse.text()).toBeTruthy();
  const meBody = (await meResponse.json()) as {
    account_settings?: {
      value_for_value_accepted?: boolean | null;
      value_for_value_agreement_version?: string | null;
    };
  };
  return {
    value_for_value_accepted: meBody.account_settings?.value_for_value_accepted,
    value_for_value_agreement_version: meBody.account_settings?.value_for_value_agreement_version,
  };
}

test.describe('Boosts agreement', () => {
  test('When nobody is signed in, the Boosts agreement stays off the home page.', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/browse$/);
    await expect(page.getByRole('heading', { name: 'Browse', exact: true })).toBeVisible();
    await expect(page).not.toHaveURL(/\/boosts\/agreement$/);
  });

  test('When Taste Profile consent is current and Boosts has no answer, the agreement stays off the home page.', async ({
    page,
  }) => {
    await loginViaApi(page, E2E_TASTE_PROFILE_EMAIL, E2E_TASTE_PROFILE_PASSWORD);
    await page.goto('/');
    await expect(page).toHaveURL('/');
    await expect(page.locator('#sidebar')).toBeVisible();
    await expect(page).not.toHaveURL(/\/boosts\/agreement$/);
  });

  test('A stale Yes leaves the home page in place.', async ({ page }) => {
    await loginViaApi(page, E2E_V4V_AGREE_STALE_YES_EMAIL);
    await page.goto('/');
    await expect(page).toHaveURL('/');
    await expect(page.locator('#sidebar')).toBeVisible();
  });

  test('Yes on the agreement page saves the current version.', async ({ page }, testInfo) => {
    await loginViaApi(page, E2E_V4V_AGREE_STALE_YES_EMAIL);
    await page.goto('/boosts/agreement');
    await expect(page.getByRole('heading', { name: 'Boosts', exact: true })).toBeVisible();

    await actionAndCapture(
      page,
      testInfo,
      'Yes records the current Boosts agreement.',
      async () => {
        await page.getByRole('button', { name: 'Yes', exact: true }).click();
        await expect(page).toHaveURL(/\/boosts\/agreement$/);
        const decision = await valueForValueDecision(page);
        expect(decision.value_for_value_accepted).toBe(true);
        expect(decision.value_for_value_agreement_version).toBe(CURRENT_AGREEMENT_VERSION);
      },
      page.getByRole('heading', { name: 'Boosts', exact: true })
    );
  });

  test('No on the agreement page saves the choice as No.', async ({ page }, testInfo) => {
    await loginViaApi(page, E2E_V4V_AGREE_STALE_NO_EMAIL);
    await page.goto('/boosts/agreement');
    await expect(page.getByRole('heading', { name: 'Boosts', exact: true })).toBeVisible();

    await actionAndCapture(
      page,
      testInfo,
      'No records the Boosts agreement choice.',
      async () => {
        await page.getByRole('button', { name: 'No', exact: true }).click();
        await expect(page).toHaveURL(/\/boosts\/agreement$/);
        const decision = await valueForValueDecision(page);
        expect(decision.value_for_value_accepted).toBe(false);
      },
      page.getByRole('heading', { name: 'Boosts', exact: true })
    );
  });
});

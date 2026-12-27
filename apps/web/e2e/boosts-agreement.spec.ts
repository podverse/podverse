import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { withCookieWriteIntent } from './helpers/cookieWriteIntent';
import { E2E_API_V2_BASE_URL } from './helpers/e2eUrls';
import { readOptionalBooleanField, readOptionalStringField } from './helpers/jsonFields';
import {
  E2E_TASTE_PROFILE_EMAIL,
  E2E_TASTE_PROFILE_PASSWORD,
  E2E_V4V_AGREE_STALE_NO_EMAIL,
  E2E_V4V_AGREE_STALE_YES_EMAIL,
} from './helpers/legalConsent';
import { actionAndCapture } from './helpers/stepScreenshots';

const API_LOGIN_URL = `${E2E_API_V2_BASE_URL}/auth/login`;
const API_ME_URL = `${E2E_API_V2_BASE_URL}/auth/me`;
const LOGIN_PASSWORD = 'Test!1Aa';
const CURRENT_AGREEMENT_VERSION = '2026-12-18';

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
  const meBody: unknown = await meResponse.json();
  return {
    value_for_value_accepted: readOptionalBooleanField(
      meBody,
      'account_settings',
      'value_for_value_accepted'
    ),
    value_for_value_agreement_version: readOptionalStringField(
      meBody,
      'account_settings',
      'value_for_value_agreement_version'
    ),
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

  test('When the terms checkbox is unchecked, Accept stays disabled.', async ({ page }) => {
    await loginViaApi(page, E2E_V4V_AGREE_STALE_YES_EMAIL);
    await page.goto('/boosts/agreement');
    await expect(
      page.getByRole('heading', { name: 'Boosts Agreement', exact: true })
    ).toBeVisible();
    await expect(page.getByText('How It Works', { exact: true })).toBeVisible();
    await expect(page.getByText('Terms and Conditions', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Accept', exact: true })).toBeDisabled();
  });

  test('Accept on the agreement page saves the current version and returns to Boosts.', async ({
    page,
  }, testInfo) => {
    await loginViaApi(page, E2E_V4V_AGREE_STALE_YES_EMAIL);
    await page.goto('/boosts/agreement');
    await expect(
      page.getByRole('heading', { name: 'Boosts Agreement', exact: true })
    ).toBeVisible();

    await actionAndCapture(
      page,
      testInfo,
      'Accept records the current Boosts agreement.',
      async () => {
        await page.getByRole('checkbox', { name: 'I agree to these terms.', exact: true }).check();
        await page.getByRole('button', { name: 'Accept', exact: true }).click();
        await expect(page).toHaveURL(/\/boosts$/);
        const decision = await valueForValueDecision(page);
        expect(decision.value_for_value_accepted).toBe(true);
        expect(decision.value_for_value_agreement_version).toBe(CURRENT_AGREEMENT_VERSION);
      },
      page.getByRole('heading', { name: 'Boosts', exact: true })
    );
  });

  test('Cancel on the agreement page leaves without saving a choice.', async ({
    page,
  }, testInfo) => {
    await loginViaApi(page, E2E_V4V_AGREE_STALE_NO_EMAIL);
    await page.goto('/boosts/agreement');
    await expect(
      page.getByRole('heading', { name: 'Boosts Agreement', exact: true })
    ).toBeVisible();
    const before = await valueForValueDecision(page);

    await actionAndCapture(
      page,
      testInfo,
      'Cancel leaves the Boosts agreement without saving.',
      async () => {
        await page.getByRole('button', { name: 'Cancel', exact: true }).click();
        await expect(page).toHaveURL(/\/boosts$/);
        const decision = await valueForValueDecision(page);
        expect(decision.value_for_value_accepted).toBe(before.value_for_value_accepted);
        expect(decision.value_for_value_agreement_version).toBe(
          before.value_for_value_agreement_version
        );
      },
      page.getByRole('heading', { name: 'Boosts', exact: true })
    );
  });
});

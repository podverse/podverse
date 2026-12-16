import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { expectCenteredOrScrollsFromTop } from './helpers/centeredScrollFrame';
import { withCookieWriteIntent } from './helpers/cookieWriteIntent';
import {
  E2E_TASTE_PROFILE_EMAIL,
  E2E_TASTE_PROFILE_PASSWORD,
  E2E_V4V_AGREE_STALE_NO_EMAIL,
  E2E_V4V_AGREE_STALE_YES_EMAIL,
} from './helpers/legalConsent';
import { actionAndCapture, capturePageLoad } from './helpers/stepScreenshots';

const API_LOGIN_URL = 'http://localhost:4030/api/v2/auth/login';
const API_ME_URL = 'http://localhost:4030/api/v2/auth/me';
const LOGIN_PASSWORD = 'Test!1Aa';
const SCREEN_NAME = 'Value for Value';
const CURRENT_AGREEMENT_VERSION = '2026-12-14';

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

function agreementScreen(page: Page) {
  return page.getByRole('main', { name: SCREEN_NAME });
}

test.describe('Value for Value agreement', () => {
  test('When nobody is signed in, the Value for Value agreement stays off the home page.', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/browse$/);
    await expect(page.getByRole('heading', { name: 'Browse', exact: true })).toBeVisible();
    await expect(agreementScreen(page)).toHaveCount(0);
  });

  test('When Taste Profile consent is current and Value for Value has no answer, the agreement stays off the home page.', async ({
    page,
  }) => {
    await loginViaApi(page, E2E_TASTE_PROFILE_EMAIL, E2E_TASTE_PROFILE_PASSWORD);
    await page.goto('/');
    await expect(page).toHaveURL('/');
    await expect(page.locator('#sidebar')).toBeVisible();
    await expect(agreementScreen(page)).toHaveCount(0);
  });

  test.describe('When an earlier Yes is out of date for one account', () => {
    test.describe.configure({ mode: 'serial' });

    test('When the agreement fits, it sits in the center, and when it is taller, it scrolls from the top, without showing the agreement date.', async ({
      page,
    }, testInfo) => {
      await loginViaApi(page, E2E_V4V_AGREE_STALE_YES_EMAIL);
      await page.goto('/');
      await expect(page).toHaveURL('/');

      const screen = agreementScreen(page);
      await expect(screen).toBeVisible();
      await expect(screen.getByRole('heading', { name: SCREEN_NAME })).toBeVisible();
      await expect(screen).not.toContainText(CURRENT_AGREEMENT_VERSION);
      await expectCenteredOrScrollsFromTop(page, screen);

      await capturePageLoad(
        page,
        testInfo,
        'The Value for Value agreement is centered on the page.',
        screen
      );
    });

    test('When they choose Yes, the agreement closes and the current version is saved.', async ({
      page,
    }, testInfo) => {
      await loginViaApi(page, E2E_V4V_AGREE_STALE_YES_EMAIL);
      await page.goto('/');
      await expect(page).toHaveURL('/');

      const screen = agreementScreen(page);
      await expect(screen).toBeVisible();

      await actionAndCapture(
        page,
        testInfo,
        'Yes records the current agreement and the site continues.',
        async () => {
          await screen.getByRole('button', { name: 'Yes', exact: true }).click();
          await expect(page).toHaveURL('/');
          await expect(agreementScreen(page)).toHaveCount(0);
          await expect(page.locator('#sidebar')).toBeVisible();
          const decision = await valueForValueDecision(page);
          expect(decision.value_for_value_accepted).toBe(true);
          expect(decision.value_for_value_agreement_version).toBe(CURRENT_AGREEMENT_VERSION);
        },
        page.locator('#sidebar')
      );
    });
  });

  test('When a listener with an earlier Yes chooses No, the agreement closes without a dialog and the choice is saved as No.', async ({
    page,
  }, testInfo) => {
    await loginViaApi(page, E2E_V4V_AGREE_STALE_NO_EMAIL);
    await page.goto('/');
    await expect(page).toHaveURL('/');

    const screen = agreementScreen(page);
    await expect(screen).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await actionAndCapture(
      page,
      testInfo,
      'No records the choice and the site continues.',
      async () => {
        await screen.getByRole('button', { name: 'No', exact: true }).click();
        await expect(page).toHaveURL('/');
        await expect(agreementScreen(page)).toHaveCount(0);
        await expect(page.getByRole('dialog')).toHaveCount(0);
        await expect(page.locator('#sidebar')).toBeVisible();
        const decision = await valueForValueDecision(page);
        expect(decision.value_for_value_accepted).toBe(false);
      },
      page.locator('#sidebar')
    );
  });
});

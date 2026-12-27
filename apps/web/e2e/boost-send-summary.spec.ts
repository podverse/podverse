import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { withCookieWriteIntent } from './helpers/cookieWriteIntent';
import { E2E_API_V2_BASE_URL } from './helpers/e2eUrls';
import {
  E2E_BOOST_NODE_CHANNEL_ID_TEXT,
  E2E_BOOST_NODE_RECIPIENT_ADDRESS_B,
} from './helpers/seedConstants';
import { actionAndCapture, capturePageLoad } from './helpers/stepScreenshots';
import { installWeblnStub, type WeblnStubMode } from './helpers/weblnStub';

const API_LOGIN_URL = `${E2E_API_V2_BASE_URL}/auth/login`;
const LOGIN_EMAIL = 'e2e-user@example.com';
const LOGIN_PASSWORD = 'Test!1Aa';

async function loginSeedUser(page: Page): Promise<void> {
  const loginResponse = await page.request.post(API_LOGIN_URL, {
    headers: withCookieWriteIntent(),
    data: { email: LOGIN_EMAIL, password: LOGIN_PASSWORD },
  });
  expect(loginResponse.ok(), await loginResponse.text()).toBeTruthy();
}

async function acceptBoostsAgreement(page: Page): Promise<void> {
  await page.goto('/boosts/agreement');
  await expect(page).toHaveURL(/\/boosts\/agreement$/);
  await expect(page.getByRole('heading', { name: 'Boosts Agreement', exact: true })).toBeVisible();
  await page.getByRole('checkbox', { name: 'I agree to these terms.', exact: true }).check();
  await page.getByRole('button', { name: 'Accept', exact: true }).click();
  await expect(page).toHaveURL(/\/boosts$/);
  await expect(page.getByText('You accepted the current Boosts agreement.')).toBeVisible();
}

async function openNodeBoost(page: Page, mode: WeblnStubMode): Promise<void> {
  await installWeblnStub(page, {
    failDestination: E2E_BOOST_NODE_RECIPIENT_ADDRESS_B,
    mode,
  });
  await loginSeedUser(page);
  await acceptBoostsAgreement(page);
  await page.goto(`/podcast/${E2E_BOOST_NODE_CHANNEL_ID_TEXT}`);
  await expect(page).toHaveURL(new RegExp(`/podcast/${E2E_BOOST_NODE_CHANNEL_ID_TEXT}`));
  await page.locator('header').getByRole('button', { name: 'Boost', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Boost' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByTestId('boost-payment-method-balance')).toHaveText('Balance: 1234 sats');
  // The node fixture splits evenly between two recipients; one sat floors to zero for both.
  const amount = dialog.getByRole('spinbutton', { name: 'Send to Creator' });
  await amount.fill('100');
  await expect(amount).toHaveValue('100');
}

test.describe('Boost send summary', () => {
  test('When every stubbed wallet payment succeeds, the form shows Success and Done.', async ({
    page,
  }, testInfo) => {
    await openNodeBoost(page, 'success');
    const dialog = page.getByRole('dialog', { name: 'Boost' });
    await capturePageLoad(page, testInfo, 'The node boost form shows the wallet balance.', dialog);

    await actionAndCapture(
      page,
      testInfo,
      'A full success shows the Success heading and Done.',
      async () => {
        await dialog.getByRole('button', { name: 'Submit', exact: true }).click();
        await expect(dialog.getByTestId('boost-send-summary-heading')).toHaveText('Success');
        await expect(dialog.getByRole('button', { name: 'Done', exact: true })).toBeVisible();
        await expect(
          dialog.getByRole('button', { name: 'Retry All Failed', exact: true })
        ).toHaveCount(0);
      },
      dialog.getByTestId('boost-send-summary-heading')
    );
  });

  test('When one stubbed wallet payment fails, the form shows Partial Success and Retry.', async ({
    page,
  }, testInfo) => {
    await openNodeBoost(page, 'partial');
    const dialog = page.getByRole('dialog', { name: 'Boost' });

    await actionAndCapture(
      page,
      testInfo,
      'A mixed result shows Partial Success, Retry, and Retry All Failed.',
      async () => {
        await dialog.getByRole('button', { name: 'Submit', exact: true }).click();
        await expect(dialog.getByTestId('boost-send-summary-heading')).toHaveText(
          'Partial Success'
        );
        await expect(dialog.getByRole('button', { name: 'Retry', exact: true })).toBeVisible();
        await expect(
          dialog.getByRole('button', { name: 'Retry All Failed', exact: true })
        ).toBeVisible();
        await expect(dialog.getByRole('button', { name: 'Close', exact: true })).toBeVisible();
      },
      dialog.getByTestId('boost-send-summary-heading')
    );
  });

  test('When every stubbed wallet payment fails, the form shows Failed and Retry All Failed.', async ({
    page,
  }, testInfo) => {
    await openNodeBoost(page, 'failure');
    const dialog = page.getByRole('dialog', { name: 'Boost' });

    await actionAndCapture(
      page,
      testInfo,
      'A total failure shows Failed and Retry All Failed.',
      async () => {
        await dialog.getByRole('button', { name: 'Submit', exact: true }).click();
        await expect(dialog.getByTestId('boost-send-summary-heading')).toHaveText('Failed');
        await expect(
          dialog.getByRole('button', { name: 'Retry All Failed', exact: true })
        ).toBeVisible();
      },
      dialog.getByTestId('boost-send-summary-heading')
    );
  });

  test('When a failed stubbed payment is retried and then succeeds, the form shows Success.', async ({
    page,
  }, testInfo) => {
    await openNodeBoost(page, 'retry');
    const dialog = page.getByRole('dialog', { name: 'Boost' });

    await dialog.getByRole('button', { name: 'Submit', exact: true }).click();
    await expect(dialog.getByTestId('boost-send-summary-heading')).toHaveText('Failed');

    await actionAndCapture(
      page,
      testInfo,
      'Retry All Failed pays the failed rows and then shows Success.',
      async () => {
        await dialog.getByRole('button', { name: 'Retry All Failed', exact: true }).click();
        await expect(dialog.getByTestId('boost-send-summary-heading')).toHaveText('Success');
        await expect(dialog.getByRole('button', { name: 'Done', exact: true })).toBeVisible();
      },
      dialog.getByTestId('boost-send-summary-heading')
    );
  });
});

import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { withCookieWriteIntent } from './helpers/cookieWriteIntent';
import { E2E_API_V2_BASE_URL } from './helpers/e2eUrls';
import { E2E_BOOST_CHANNEL_ID_TEXT } from './helpers/seedConstants';
import { capturePageLoad } from './helpers/stepScreenshots';

const API_BASE_URL = E2E_API_V2_BASE_URL;
const API_LOGIN_URL = `${API_BASE_URL}/auth/login`;
const LOGIN_EMAIL = 'e2e-user@example.com';
const LOGIN_PASSWORD = 'Test!1Aa';
/** Sync with tools/web/seed-e2e.mjs `E2E_BOOST_SENDER_GUID`. */
const E2E_BOOST_SENDER_GUID = '11111111-1111-4111-8111-111111111111';

const METABOOST_CAPABILITY_BODY = {
  schema: 'mbrss-v1',
  message_char_limit: 500,
  terms_of_service_url: 'https://metaboost.example/terms',
};

async function loginSeedUser(page: Page): Promise<void> {
  const loginResponse = await page.request.post(API_LOGIN_URL, {
    headers: withCookieWriteIntent(),
    data: { email: LOGIN_EMAIL, password: LOGIN_PASSWORD },
  });
  expect(loginResponse.ok(), await loginResponse.text()).toBeTruthy();
}

async function routeMetaboost(page: Page): Promise<string[]> {
  const urls: string[] = [];
  await page.route(/^https:\/\/metaboost\.example\//, async (route) => {
    urls.push(route.request().url());
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(METABOOST_CAPABILITY_BODY),
    });
  });
  return urls;
}

test.describe('Boost form without sign-in', () => {
  test('When a signed-out visitor opens a channel boost, the amount, name, and message stay locked, Submit stays disabled, and Set Up stays available.', async ({
    page,
  }, testInfo) => {
    const metaboostUrls = await routeMetaboost(page);

    await test.step('Open the seeded boost channel.', async () => {
      await page.goto(`/podcast/${E2E_BOOST_CHANNEL_ID_TEXT}`);
      await expect(page).toHaveURL(new RegExp(`/podcast/${E2E_BOOST_CHANNEL_ID_TEXT}`));
      await expect(
        page.locator('header').getByRole('button', { name: 'Boost', exact: true })
      ).toHaveCount(1);
    });

    await test.step('Open the boost dialog and verify the preview is locked, Set Up sits above the hairline, and the login sentence is absent.', async () => {
      await page.locator('header').getByRole('button', { name: 'Boost', exact: true }).click();
      const dialog = page.getByRole('dialog', { name: 'Boost' });
      await expect(dialog).toBeVisible();

      const amount = dialog.getByRole('spinbutton', { name: 'Send to Creator' });
      const name = dialog.getByRole('textbox', { name: 'Your Name' });
      const message = dialog.getByRole('textbox', { name: 'Message' });
      const submit = dialog.getByRole('button', { name: 'Submit' });
      const cancel = dialog.getByRole('button', { name: 'Cancel' });
      const setup = dialog.getByRole('button', { name: 'Set Up' });
      const hairline = dialog.getByTestId('boost-payment-method-hairline');

      await expect(setup).toBeVisible();
      await expect(hairline).toBeVisible();
      await expect(amount).toBeDisabled();
      await expect(name).toBeDisabled();
      await expect(name).toHaveValue('');
      await expect(message).toBeDisabled();
      await expect(message).toHaveValue('');
      await expect(submit).toBeDisabled();
      await expect(cancel).toBeDisabled();
      await expect(page.getByText('Log in to use this feature.', { exact: true })).toHaveCount(0);
      expect(metaboostUrls).toEqual([]);

      await capturePageLoad(
        page,
        testInfo,
        'The signed-out boost form locks the preview and keeps Set Up available.',
        setup
      );
    });
  });

  test('When a signed-in listener opens a channel boost before wallet setup, the name starts empty, the capability request carries the sender id, and the preview stays locked.', async ({
    page,
  }, testInfo) => {
    const metaboostUrls = await routeMetaboost(page);

    await test.step('Log in as the seeded E2E user.', async () => {
      await loginSeedUser(page);
    });

    await test.step('Open the seeded boost channel.', async () => {
      await page.goto(`/podcast/${E2E_BOOST_CHANNEL_ID_TEXT}`);
      await expect(page).toHaveURL(new RegExp(`/podcast/${E2E_BOOST_CHANNEL_ID_TEXT}`));
      await expect(
        page.locator('header').getByRole('button', { name: 'Boost', exact: true })
      ).toBeVisible();
    });

    await test.step('Open the boost dialog and verify the locked preview.', async () => {
      await page.locator('header').getByRole('button', { name: 'Boost', exact: true }).click();
      const dialog = page.getByRole('dialog', { name: 'Boost' });
      const name = dialog.getByRole('textbox', { name: 'Your Name' });
      const message = dialog.getByRole('textbox', { name: 'Message' });
      const amount = dialog.getByRole('spinbutton', { name: 'Send to Creator' });

      await expect(name).toBeDisabled();
      await expect(name).toHaveValue('');
      await expect(name).toHaveAttribute('placeholder', 'Anonymous');
      await expect(message).toBeDisabled();
      await expect(amount).toBeDisabled();
      await expect(dialog.getByRole('button', { name: 'Submit' })).toBeDisabled();
      await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeDisabled();
      await expect(dialog.getByRole('button', { name: 'Set Up' })).toBeVisible();
      expect(metaboostUrls.length).toBeGreaterThan(0);
      for (const url of metaboostUrls) {
        expect(url).toContain(`sender_guid=${E2E_BOOST_SENDER_GUID}`);
      }

      await capturePageLoad(
        page,
        testInfo,
        'The signed-in boost form keeps the preview locked until wallet setup.',
        name
      );
    });
  });
});

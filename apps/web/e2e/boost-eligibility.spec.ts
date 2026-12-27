import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { withCookieWriteIntent } from './helpers/cookieWriteIntent';
import { E2E_API_V2_BASE_URL } from './helpers/e2eUrls';
import {
  E2E_BOOST_NODE_CHANNEL_ID_TEXT,
  E2E_BOOST_PAYPAL_CHANNEL_ID_TEXT,
} from './helpers/seedConstants';
import { actionAndCapture, capturePageLoad } from './helpers/stepScreenshots';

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

function recordMetaboostRequests(page: Page): string[] {
  const urls: string[] = [];
  page.on('request', (request) => {
    if (request.url().toLowerCase().includes('metaboost')) {
      urls.push(request.url());
    }
  });
  return urls;
}

test.describe('Boost action without a MetaBoost tag', () => {
  test('When a signed-out visitor opens a channel with a lightning node and no MetaBoost tag, the Boost button opens a form with a locked name and message.', async ({
    page,
  }, testInfo) => {
    const metaboostUrls = recordMetaboostRequests(page);

    await test.step('Open the seeded lightning-node channel.', async () => {
      await page.goto(`/podcast/${E2E_BOOST_NODE_CHANNEL_ID_TEXT}`);
      await expect(page).toHaveURL(new RegExp(`/podcast/${E2E_BOOST_NODE_CHANNEL_ID_TEXT}`));
      await expect(
        page.locator('header').getByRole('button', { name: 'Boost', exact: true })
      ).toHaveCount(1);
      const chips = page.getByTestId('podcast-detail-chips');
      await expect(chips).toBeVisible();
      await expect(chips.getByText('Boost', { exact: true })).toHaveCount(0);

      await capturePageLoad(
        page,
        testInfo,
        'The lightning-node channel shows a Boost button and no Boost chip.',
        page.locator('header').getByRole('button', { name: 'Boost', exact: true })
      );
    });

    await test.step('Open the boost dialog and verify the amount, name, and message stay locked.', async () => {
      await page.locator('header').getByRole('button', { name: 'Boost', exact: true }).click();
      const dialog = page.getByRole('dialog', { name: 'Boost' });
      await expect(dialog).toBeVisible();

      const amount = dialog.getByRole('spinbutton', { name: 'Send to Creator' });
      const name = dialog.getByRole('textbox', { name: 'Your Name' });
      const message = dialog.getByRole('textbox', { name: 'Message' });

      await expect(amount).toBeDisabled();
      await expect(name).toBeDisabled();
      await expect(message).toBeDisabled();
      await expect(page.getByText('Log in to use this feature.', { exact: true })).toHaveCount(0);
      expect(metaboostUrls).toEqual([]);

      await capturePageLoad(
        page,
        testInfo,
        'The signed-out node boost form locks the name and message.',
        name
      );
    });

    await test.step('How This Works explains that a node payment carries the name and message.', async () => {
      const dialog = page.getByRole('dialog', { name: 'Boost' });
      const howThisWorks = dialog.getByRole('button', { name: 'How This Works' });
      await expect(howThisWorks).toBeVisible();
      await actionAndCapture(
        page,
        testInfo,
        'How This Works shows the Lightning node explanation.',
        async () => {
          await howThisWorks.click();
          await expect(
            dialog.getByText('Your name and message travel with a payment to a Lightning node.')
          ).toBeVisible();
        },
        dialog.getByTestId('boost-how-this-works')
      );
    });
  });

  test('When a signed-in listener opens a channel with a lightning node and no MetaBoost tag, the name and message stay locked until wallet setup.', async ({
    page,
  }, testInfo) => {
    await test.step('Log in as the seeded E2E user.', async () => {
      await loginSeedUser(page);
    });

    await test.step('Open the seeded lightning-node channel.', async () => {
      await page.goto(`/podcast/${E2E_BOOST_NODE_CHANNEL_ID_TEXT}`);
      await expect(page).toHaveURL(new RegExp(`/podcast/${E2E_BOOST_NODE_CHANNEL_ID_TEXT}`));
      await expect(
        page.locator('header').getByRole('button', { name: 'Boost', exact: true })
      ).toBeVisible();
    });

    await test.step('Open the boost dialog and verify the name and message stay locked until wallet setup.', async () => {
      await page.locator('header').getByRole('button', { name: 'Boost', exact: true }).click();
      const dialog = page.getByRole('dialog', { name: 'Boost' });
      await expect(dialog).toBeVisible();

      const name = dialog.getByRole('textbox', { name: 'Your Name' });
      const message = dialog.getByRole('textbox', { name: 'Message' });

      await expect(name).toBeDisabled();
      await expect(message).toBeDisabled();
      await expect(dialog.getByRole('button', { name: 'Set Up' })).toBeVisible();

      await capturePageLoad(
        page,
        testInfo,
        'The signed-in node boost form keeps the name and message locked.',
        name
      );
    });
  });

  test('When a visitor opens a PayPal-only channel with no MetaBoost tag, Boost opens and sending with PayPal is not available yet.', async ({
    page,
  }, testInfo) => {
    await test.step('Open the seeded PayPal channel.', async () => {
      await page.goto(`/podcast/${E2E_BOOST_PAYPAL_CHANNEL_ID_TEXT}`);
      await expect(page).toHaveURL(new RegExp(`/podcast/${E2E_BOOST_PAYPAL_CHANNEL_ID_TEXT}`));
      await expect(
        page.locator('header').getByRole('button', { name: 'Boost', exact: true })
      ).toHaveCount(1);
      const chips = page.getByTestId('podcast-detail-chips');
      await expect(chips).toBeVisible();

      await capturePageLoad(
        page,
        testInfo,
        'The PayPal channel shows Boost.',
        page.locator('header').getByRole('button', { name: 'Boost', exact: true })
      );
    });

    await test.step('Open the boost dialog and see that PayPal sending is not available yet.', async () => {
      await page.locator('header').getByRole('button', { name: 'Boost', exact: true }).click();
      const dialog = page.getByRole('dialog', { name: 'Boost' });
      await expect(dialog).toBeVisible();
      await expect(dialog.getByRole('button', { name: 'PayPal' })).toBeVisible();
      await expect(
        dialog.getByText('Sending with this payment type is not available yet.', { exact: true })
      ).toBeVisible();
      await expect(dialog.getByRole('button', { name: 'Set Up' })).toHaveCount(0);
      await expect(dialog.getByRole('spinbutton', { name: 'Send to Creator' })).toBeDisabled();

      await capturePageLoad(
        page,
        testInfo,
        'The PayPal boost dialog says sending is not available yet.',
        dialog.getByTestId('boost-payment-rail-unavailable')
      );
    });
  });
});

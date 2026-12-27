import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { withCookieWriteIntent } from './helpers/cookieWriteIntent';
import { E2E_API_V2_BASE_URL } from './helpers/e2eUrls';
import { E2E_BOOST_CHANNEL_ID_TEXT } from './helpers/seedConstants';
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

test.describe('Boost payment methods', () => {
  test('When a signed-out visitor opens a channel boost, the dialog shows WebLN, a wallet status, and Set Up, and Set Up opens Value for Value settings.', async ({
    page,
  }, testInfo) => {
    await test.step('Open the seeded boost channel.', async () => {
      await page.goto(`/podcast/${E2E_BOOST_CHANNEL_ID_TEXT}`);
      await expect(page).toHaveURL(new RegExp(`/podcast/${E2E_BOOST_CHANNEL_ID_TEXT}`));
      const boost = page.locator('header').getByRole('button', { name: 'Boost', exact: true });
      await expect(boost).toHaveCount(1);
      await capturePageLoad(page, testInfo, 'The seeded boost channel shows Boost.', boost);
    });

    await test.step('Open the boost dialog and see WebLN, a wallet status, and Set Up.', async () => {
      await page.locator('header').getByRole('button', { name: 'Boost', exact: true }).click();
      const dialog = page.getByRole('dialog', { name: 'Boost' });
      await expect(dialog).toBeVisible();
      const webln = dialog.getByRole('button', { name: 'WebLN' });
      await expect(webln).toBeVisible();
      await expect(dialog.getByRole('button', { name: 'NWC' })).toHaveCount(0);
      await expect(dialog.getByRole('button', { name: 'Bitcoin Lightning' })).toHaveCount(0);
      const overflowX = await dialog.evaluate((root) => {
        const scroller = root.querySelector('[class*="modalChildren"]');
        if (!(scroller instanceof HTMLElement)) {
          return -1;
        }
        return scroller.scrollWidth - scroller.clientWidth;
      });
      expect(overflowX).toBe(0);
      const amount = dialog.getByRole('spinbutton', { name: 'Send to Creator' });
      await expect(amount).toBeDisabled();
      await expect(dialog.getByText('satoshis', { exact: true })).toBeVisible();
      const amountBox = await amount.boundingBox();
      const unitBox = await dialog.getByText('satoshis', { exact: true }).boundingBox();
      expect(amountBox).not.toBeNull();
      expect(unitBox).not.toBeNull();
      if (amountBox !== null && unitBox !== null) {
        expect(unitBox.x).toBeGreaterThan(amountBox.x + amountBox.width - 1);
      }
      const status = dialog.getByTestId('boost-payment-method-status');
      await expect(status).toBeVisible();
      const setup = dialog.getByRole('button', { name: 'Set Up' });
      await expect(setup).toBeVisible();
      await expect(dialog.getByTestId('boost-payment-setup-explanation')).toBeVisible();
      await expect(dialog.getByTestId('boost-payment-method-hairline')).toBeVisible();
      await expect(
        status
          .getByText('Checking the wallet.', { exact: true })
          .or(status.getByText('Not Connected', { exact: true }))
      ).toBeVisible();
      await capturePageLoad(page, testInfo, 'The boost dialog shows WebLN and Set Up.', setup);
    });

    await test.step('How This Works explains that MetaBoost sends the name and message.', async () => {
      const dialog = page.getByRole('dialog', { name: 'Boost' });
      const howThisWorks = dialog.getByRole('button', { name: 'How This Works' });
      await expect(howThisWorks).toBeVisible();
      await actionAndCapture(
        page,
        testInfo,
        'How This Works shows the MetaBoost name and message explanation.',
        async () => {
          await howThisWorks.click();
          await expect(dialog.getByRole('button', { name: 'Hide How This Works' })).toBeVisible();
          await expect(
            dialog.getByText('Your name and message are sent to the creator after the payment.')
          ).toBeVisible();
        },
        dialog.getByTestId('boost-how-this-works')
      );
    });

    await test.step('Set Up opens Value for Value settings and closes the boost dialog.', async () => {
      const setup = page
        .getByRole('dialog', { name: 'Boost' })
        .getByRole('button', { name: 'Set Up' });
      const boostsHeading = page.getByRole('heading', { level: 1, name: 'Boosts' });
      await actionAndCapture(
        page,
        testInfo,
        'Set Up opens Boosts and closes the boost dialog.',
        async () => {
          await setup.click();
          await expect(page).toHaveURL(/\/boosts$/);
          await expect(page.getByRole('button', { name: 'Back to Boost' })).toHaveCount(0);
          await expect(page.getByRole('dialog', { name: 'Boost' })).toHaveCount(0);
        },
        boostsHeading
      );
    });
  });

  test('When a signed-in listener opens the same channel boost, WebLN is visible and the login sentence is absent.', async ({
    page,
  }, testInfo) => {
    await test.step('Log in as the seeded E2E user.', async () => {
      await loginSeedUser(page);
    });

    await test.step('Open the seeded boost channel.', async () => {
      await page.goto(`/podcast/${E2E_BOOST_CHANNEL_ID_TEXT}`);
      await expect(page).toHaveURL(new RegExp(`/podcast/${E2E_BOOST_CHANNEL_ID_TEXT}`));
      const boost = page.locator('header').getByRole('button', { name: 'Boost', exact: true });
      await expect(boost).toBeVisible();
      await capturePageLoad(
        page,
        testInfo,
        'The signed-in listener is on the boost channel.',
        boost
      );
    });

    await test.step('Open the boost dialog and see WebLN without a login sentence.', async () => {
      await page.locator('header').getByRole('button', { name: 'Boost', exact: true }).click();
      const dialog = page.getByRole('dialog', { name: 'Boost' });
      await expect(dialog).toBeVisible();
      const webln = dialog.getByRole('button', { name: 'WebLN' });
      await expect(webln).toBeVisible();
      await expect(dialog.getByRole('button', { name: 'NWC' })).toHaveCount(0);
      await expect(page.getByText('Log in to use this feature.', { exact: true })).toHaveCount(0);
      await capturePageLoad(page, testInfo, 'The signed-in boost dialog shows WebLN.', webln);
    });
  });
});

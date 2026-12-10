import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { loginSessionsUser } from './helpers/accountSessions';
import { capturePageLoad } from './helpers/stepScreenshots';

async function openAccountSettings(page: Page): Promise<void> {
  await loginSessionsUser(page.request);
  await page.goto('/settings?tab=account');
  await expect(page).toHaveURL(/\/settings\?tab=account/);
}

test.describe('Two-Factor Authentication Settings', () => {
  test('shows the two-factor setup control on the account settings page', async ({
    page,
  }, testInfo) => {
    await openAccountSettings(page);
    const setup = page.getByRole('button', { name: 'Set Up Two-Factor Authentication' });
    await expect(setup).toBeVisible();
    await expect(page.locator('#second-factor-explanation')).toContainText(
      'After your password, sign-in asks for a short code from another app.'
    );
    await capturePageLoad(
      page,
      testInfo,
      'Account settings shows the two-factor authentication setup control',
      setup
    );
  });
});

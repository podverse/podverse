import { expect, test } from '@playwright/test';

import { ROUTES } from './helpers/routes';
import { capturePageLoad } from './helpers/stepScreenshots';

/**
 * E2E seed: superuser e2e-superadmin@example.com / Test!1Aa
 * (see tools/management-web/seed-e2e.mjs, make e2e_seed_management_web)
 */
test.describe('Management-web settings page', () => {
  test('signed-in superuser sees language and theme selectors', async ({ page }, testInfo) => {
    await page.goto(ROUTES.HOME);

    await page.locator('#email').fill('e2e-superadmin@example.com');
    await page.locator('#password').fill('Test!1Aa');
    await page.getByRole('button', { name: 'Sign in' }).click();

    await page.waitForURL('**/dashboard');

    await page.getByRole('button', { name: 'Account menu' }).click();
    await page.getByRole('menuitem', { name: 'My settings' }).click();
    await page.waitForURL('**/settings');

    const title = page.getByRole('heading', { name: 'Settings', level: 1 });
    await expect(title).toBeVisible();

    await expect(page.getByLabel('Theme')).toBeVisible();
    await expect(page.getByLabel('Language')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Two-Factor Authentication' })).toBeVisible();
    await expect(page.locator('#second-factor-explanation')).toContainText(
      'After your password, sign-in asks for a short code from another app.'
    );
    await expect(page.locator('#second-factor-enable')).toBeVisible();

    await capturePageLoad(
      page,
      testInfo,
      'The settings page shows language and theme selectors.',
      page.getByRole('heading', { name: 'Settings', level: 1 })
    );
  });
});

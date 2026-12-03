import { expect, test } from '@playwright/test';

import { capturePageLoad } from './helpers/stepScreenshots';

test.describe('My Clips signed out', () => {
  test(
    'When a signed-out listener opens My Clips, the login prompt sits in the page column.',
    async ({ page }, testInfo) => {
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.goto('/my-profile?tab=clips');
      await expect(page).toHaveURL(/\/my-profile\?tab=clips$/);
      const chrome = page.locator('[data-appearance="web"]');
      await expect(chrome.getByRole('heading', { level: 1, name: 'My Clips' })).toBeVisible();
      const loginPrompt = page.getByRole('main').getByText('Log in to use this feature.');
      await expect(loginPrompt).toBeVisible();
      const column = page.getByTestId('main-column');
      await expect(column).toBeVisible();
      const inset = await loginPrompt.evaluate((element) => {
        const columnEl = element.closest('[data-testid="main-column"]');
        const mainEl = element.closest('main');
        const messageRoot = columnEl?.firstElementChild;
        if (
          !(columnEl instanceof HTMLElement) ||
          !(mainEl instanceof HTMLElement) ||
          !(messageRoot instanceof HTMLElement)
        ) {
          return null;
        }
        const probe = document.createElement('div');
        probe.style.marginTop = 'var(--spacing-xl)';
        probe.style.marginLeft = 'var(--spacing-2xl)';
        document.body.appendChild(probe);
        const probeStyle = getComputedStyle(probe);
        const spacingTop = Number.parseFloat(probeStyle.marginTop);
        const spacingLeft = Number.parseFloat(probeStyle.marginLeft);
        probe.remove();
        const messageBox = messageRoot.getBoundingClientRect();
        const columnBox = columnEl.getBoundingClientRect();
        const mainBox = mainEl.getBoundingClientRect();
        return {
          messageLeft: messageBox.left,
          messageTop: messageBox.top,
          columnLeft: columnBox.left,
          columnTop: columnBox.top,
          mainLeft: mainBox.left,
          mainTop: mainBox.top,
          spacingTop,
          spacingLeft,
        };
      });
      expect(inset).not.toBeNull();
      if (inset) {
        expect(Math.abs(inset.messageLeft - inset.columnLeft)).toBeLessThanOrEqual(1);
        expect(Math.abs(inset.messageTop - inset.columnTop)).toBeLessThanOrEqual(1);
        expect(Math.abs(inset.columnLeft - inset.mainLeft - inset.spacingLeft)).toBeLessThanOrEqual(
          1
        );
        expect(Math.abs(inset.columnTop - inset.mainTop - inset.spacingTop)).toBeLessThanOrEqual(1);
      }
      const loginButton = page.getByRole('main').getByRole('button', { name: 'Login' });
      await expect(loginButton).toBeVisible();
      await capturePageLoad(
        page,
        testInfo,
        'A signed-out My Clips visit asks the listener to log in.',
        loginPrompt
      );

      await loginButton.click();
      await expect(page.getByRole('dialog', { name: 'Login' })).toBeVisible();
    }
  );
});

import { expect, test } from '@playwright/test';

import { capturePageLoad } from './helpers/stepScreenshots';

test.describe('Web about page', () => {
  test('When a visitor opens About, they see the introduction and not the Free versus Premium table.', async ({
    page,
  }, testInfo) => {
    await page.goto('/about');
    await expect(page).toHaveURL(/\/about\/?$/);

    const intro = page.getByText(/FOSS podcast manager/);
    await expect(intro).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Team' })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'Free' })).toHaveCount(0);
    await expect(page.getByRole('columnheader', { name: 'Premium' })).toHaveCount(0);
    await expect(page.getByText('Trial Limitations', { exact: true })).toHaveCount(0);

    await capturePageLoad(
      page,
      testInfo,
      'The about page shows the introduction without the feature comparison.',
      intro
    );
  });
});

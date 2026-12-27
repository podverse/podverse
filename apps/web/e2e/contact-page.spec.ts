import { expect, test } from '@playwright/test';

import { capturePageLoad } from './helpers/stepScreenshots';

test.describe('Web contact page', () => {
  test('When a visitor opens Contact, Discord and Matrix each have a short description.', async ({
    page,
  }, testInfo) => {
    await page.goto('/contact');
    await expect(page).toHaveURL(/\/contact\/?$/);

    const main = page.getByTestId('main-column');
    const discord = main.getByRole('link', { name: 'Discord' });
    await expect(discord).toBeVisible();
    await expect(discord).toHaveAttribute('href', 'https://discord.example.test');
    await expect(page.getByText('Ask a question or talk with other listeners.')).toBeVisible();

    const matrix = main.getByRole('link', { name: 'Matrix' });
    await expect(matrix).toBeVisible();
    await expect(matrix).toHaveAttribute('href', 'https://matrix.example.test');
    await expect(
      page.getByText('An open room for the same conversation, without a Discord account.')
    ).toBeVisible();

    await capturePageLoad(
      page,
      testInfo,
      'Contact explains Discord and Matrix under Live Chat.',
      discord
    );
  });
});

import { expect, test } from '@playwright/test';

import { withCookieWriteIntent } from './helpers/cookieWriteIntent';
import { E2E_API_V2_BASE_URL } from './helpers/e2eUrls';
import { E2E_PODCAST_ITEM_RESUME_NONE_ID_TEXT } from './helpers/seedConstants';

const API_LOGIN_URL = `${E2E_API_V2_BASE_URL}/auth/login`;
const LOGIN_EMAIL = 'e2e-user@example.com';
const LOGIN_PASSWORD = 'Test!1Aa';

test('Add to Playlist checks a playlist that already holds the episode and updates its item count', async ({
  page,
}) => {
  const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const title = `AAA Contains ${stamp}`;

  const loginResponse = await page.request.post(API_LOGIN_URL, {
    headers: withCookieWriteIntent(),
    data: { email: LOGIN_EMAIL, password: LOGIN_PASSWORD },
  });
  expect(loginResponse.ok(), await loginResponse.text()).toBeTruthy();

  await page.goto(`/episode/${E2E_PODCAST_ITEM_RESUME_NONE_ID_TEXT}`);
  await page.getByRole('button', { name: 'More Options' }).first().click();
  await page.getByRole('menuitem', { name: 'Add to Playlist', exact: true }).click();

  const dialog = page.getByRole('dialog', { name: 'Add to Playlist' });
  await expect(dialog).toBeVisible();
  const createPlaylist = dialog.getByRole('button', { name: 'Create Playlist', exact: true });
  await expect(createPlaylist).toBeVisible();
  await createPlaylist.click();

  await expect(page).toHaveURL(/\/playlist\/create$/);
  await page.getByRole('textbox', { name: 'Title', exact: true }).fill(title);
  await page.getByRole('button', { name: 'Submit', exact: true }).click();
  await expect(page).toHaveURL(/\/playlist\/(?!create$)[^/]+$/);

  await page.goto(`/episode/${E2E_PODCAST_ITEM_RESUME_NONE_ID_TEXT}`);
  await page.getByRole('button', { name: 'More Options' }).first().click();
  await page.getByRole('menuitem', { name: 'Add to Playlist', exact: true }).click();

  const reopenedDialog = page.getByRole('dialog', { name: 'Add to Playlist' });
  const row = reopenedDialog.getByRole('button', { name: title });
  await expect(row).toBeVisible();
  await expect(row).toHaveAttribute('aria-pressed', 'false');
  await expect(row).toContainText('Items: 0');

  await row.click();
  await expect(row).toHaveAttribute('aria-pressed', 'true');
  await expect(row).toContainText('Items: 1');
  await expect(reopenedDialog.getByTestId(/^playlist-row-check-/)).toBeVisible();

  await row.click();
  await expect(row).toHaveAttribute('aria-pressed', 'false');
  await expect(row).toContainText('Items: 0');
});

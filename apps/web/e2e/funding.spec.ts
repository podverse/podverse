import type { Locator, Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import {
  E2E_FUNDING_CHANNEL_ID_TEXT,
  E2E_FUNDING_CHANNEL_ONLY_ITEM_ID_TEXT,
  E2E_FUNDING_ITEM_ID_TEXT,
  E2E_FUNDING_TRACK_ID_TEXT,
  E2E_MUSIC_ALBUM_FUNDING_TITLE,
  E2E_MUSIC_TRACK_ONE_FUNDING_TITLE,
  E2E_MUSIC_TRACK_ONE_FUNDING_URL,
  E2E_PODCAST_CHANNEL_FUNDING_TITLE,
  E2E_PODCAST_CHANNEL_FUNDING_URL,
  E2E_PODCAST_ITEM_FUNDING_TITLE,
  E2E_PODCAST_ITEM_FUNDING_URL,
} from './helpers/seedConstants';
import { actionAndCapture, capturePageLoad } from './helpers/stepScreenshots';

const fundingButton = (page: Page): Locator =>
  page.getByRole('button', { name: 'Funding', exact: true });

const fundingDialog = (page: Page): Locator => page.getByRole('dialog', { name: 'Funding' });

test.describe('Funding links', () => {
  test('When a visitor opens a channel with channel funding, the header Funding button opens its links.', async ({
    page,
  }, testInfo) => {
    await page.goto(`/podcast/${E2E_FUNDING_CHANNEL_ID_TEXT}`);
    await expect(page).toHaveURL(new RegExp(`/podcast/${E2E_FUNDING_CHANNEL_ID_TEXT}$`));

    const button = fundingButton(page);
    await expect(button).toHaveCount(1);
    await expect(button).toBeVisible();
    await capturePageLoad(page, testInfo, 'Channel header shows the Funding button', button);

    const dialog = fundingDialog(page);
    const link = dialog.getByRole('link', { name: E2E_PODCAST_CHANNEL_FUNDING_TITLE });
    await actionAndCapture(
      page,
      testInfo,
      'Channel Funding dialog shows the channel link.',
      async () => {
        await button.click();
        await expect(dialog).toBeVisible();
        await expect(link).toBeVisible();
        await expect(link).toHaveAttribute('href', E2E_PODCAST_CHANNEL_FUNDING_URL);
      },
      dialog
    );
  });

  test('When an item has item funding, its page opens the item links instead of the channel links.', async ({
    page,
  }, testInfo) => {
    await page.goto(`/episode/${E2E_FUNDING_ITEM_ID_TEXT}`);
    await expect(page).toHaveURL(new RegExp(`/episode/${E2E_FUNDING_ITEM_ID_TEXT}$`));

    const button = fundingButton(page);
    await expect(button).toBeVisible();

    const dialog = fundingDialog(page);
    const itemLink = dialog.getByRole('link', { name: E2E_PODCAST_ITEM_FUNDING_TITLE });
    await actionAndCapture(
      page,
      testInfo,
      'Episode Funding dialog prefers the item funding link.',
      async () => {
        await button.click();
        await expect(dialog).toBeVisible();
        await expect(itemLink).toBeVisible();
        await expect(itemLink).toHaveAttribute('href', E2E_PODCAST_ITEM_FUNDING_URL);
        await expect(
          dialog.getByRole('link', { name: E2E_PODCAST_CHANNEL_FUNDING_TITLE })
        ).toHaveCount(0);
      },
      dialog
    );
  });

  test('When an item has no item funding, its page falls back to channel funding links.', async ({
    page,
  }, testInfo) => {
    await page.goto(`/episode/${E2E_FUNDING_CHANNEL_ONLY_ITEM_ID_TEXT}`);
    await expect(page).toHaveURL(new RegExp(`/episode/${E2E_FUNDING_CHANNEL_ONLY_ITEM_ID_TEXT}$`));

    const button = fundingButton(page);
    await expect(button).toBeVisible();

    const dialog = fundingDialog(page);
    const channelLink = dialog.getByRole('link', { name: E2E_PODCAST_CHANNEL_FUNDING_TITLE });
    await actionAndCapture(
      page,
      testInfo,
      'Episode Funding dialog falls back to the channel funding link.',
      async () => {
        await button.click();
        await expect(dialog).toBeVisible();
        await expect(channelLink).toBeVisible();
        await expect(channelLink).toHaveAttribute('href', E2E_PODCAST_CHANNEL_FUNDING_URL);
        await expect(
          dialog.getByRole('link', { name: E2E_PODCAST_ITEM_FUNDING_TITLE })
        ).toHaveCount(0);
      },
      dialog
    );
  });

  test('When a track has item funding, its page opens the track links instead of the album links.', async ({
    page,
  }, testInfo) => {
    await page.goto(`/track/${E2E_FUNDING_TRACK_ID_TEXT}`);
    await expect(page).toHaveURL(new RegExp(`/track/${E2E_FUNDING_TRACK_ID_TEXT}$`));
    const button = fundingButton(page);
    await expect(button).toBeVisible();

    const dialog = fundingDialog(page);
    const trackLink = dialog.getByRole('link', { name: E2E_MUSIC_TRACK_ONE_FUNDING_TITLE });
    await actionAndCapture(
      page,
      testInfo,
      'Track Funding dialog prefers the track funding link.',
      async () => {
        await button.click();
        await expect(dialog).toBeVisible();
        await expect(trackLink).toBeVisible();
        await expect(trackLink).toHaveAttribute('href', E2E_MUSIC_TRACK_ONE_FUNDING_URL);
        await expect(dialog.getByRole('link', { name: E2E_MUSIC_ALBUM_FUNDING_TITLE })).toHaveCount(
          0
        );
      },
      dialog
    );
  });
});

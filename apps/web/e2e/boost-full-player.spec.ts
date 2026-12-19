import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import {
  E2E_BOOST_EPISODE_ITEM_ID_TEXT,
  E2E_BOOST_EPISODE_ITEM_TITLE,
} from './helpers/seedConstants';
import { actionAndCapture, capturePageLoad } from './helpers/stepScreenshots';

const playBoostEpisode = async (page: Page) => {
  await page.goto(`/episode/${E2E_BOOST_EPISODE_ITEM_ID_TEXT}`);
  await expect(page).toHaveURL(new RegExp(`/episode/${E2E_BOOST_EPISODE_ITEM_ID_TEXT}`));
  const heading = page.getByRole('heading', { name: E2E_BOOST_EPISODE_ITEM_TITLE, level: 2 });
  await expect(heading).toBeVisible();

  const episodeHeader = page.locator('header').filter({ has: heading });
  await episodeHeader.getByRole('button', { name: 'Play', exact: true }).click();
};

test.describe('Boost on the player', () => {
  test('When a signed-out visitor plays the seeded boost episode on a wide window, Boost is on the desktop bar and in the full player.', async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await playBoostEpisode(page);

    const barTitle = page.getByTestId('media-player-bar-title-desktop');
    await expect(barTitle).toBeVisible();
    await expect(barTitle).toContainText(E2E_BOOST_EPISODE_ITEM_TITLE);
    const barBoost = page
      .locator('#media-player')
      .getByTestId('media-player-boost-button')
      .and(page.getByRole('button', { name: 'Boost', exact: true }))
      .locator('visible=true');
    await expect(barBoost).toBeVisible();

    await capturePageLoad(
      page,
      testInfo,
      'The desktop player bar shows Boost for the episode that is playing.',
      barBoost
    );

    const boostDialog = page.getByRole('dialog', { name: 'Boost' });
    await actionAndCapture(
      page,
      testInfo,
      'The boost dialog names the episode that is playing.',
      async () => {
        await barBoost.click();
        await expect(boostDialog).toBeVisible();
        await expect(boostDialog).toContainText(E2E_BOOST_EPISODE_ITEM_TITLE);
      },
      boostDialog
    );

    await boostDialog.getByRole('button', { name: 'Close Modal', exact: true }).click();
    await expect(boostDialog).toHaveCount(0);

    await barTitle.locator('xpath=ancestor::button[1]').click();

    const playerDialog = page.getByRole('dialog', { name: 'Fullscreen Media Player' });
    await expect(playerDialog).toBeVisible();
    const fullPlayerBoost = playerDialog
      .getByTestId('media-player-boost-button')
      .and(playerDialog.getByRole('button', { name: 'Boost', exact: true }));
    await expect(fullPlayerBoost).toBeVisible();

    await capturePageLoad(
      page,
      testInfo,
      'The full player shows Boost for the episode that is playing.',
      fullPlayerBoost
    );
  });

  test('When a signed-out visitor plays the seeded boost episode on a narrow window, Boost stays off the bar and on the full player.', async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await playBoostEpisode(page);

    const barTitle = page.getByTestId('media-player-bar-title-mobile');
    await expect(barTitle).toBeVisible();
    await expect(barTitle).toContainText(E2E_BOOST_EPISODE_ITEM_TITLE);
    await expect(
      page.locator('#media-player [data-testid="media-player-boost-button"]:visible')
    ).toHaveCount(0);

    await capturePageLoad(page, testInfo, 'The narrow player bar does not show Boost.', barTitle);

    await barTitle.locator('xpath=ancestor::button[1]').click();

    const playerDialog = page.getByRole('dialog', { name: 'Fullscreen Media Player' });
    await expect(playerDialog).toBeVisible();
    const boostButton = playerDialog
      .getByTestId('media-player-boost-button')
      .and(playerDialog.getByRole('button', { name: 'Boost', exact: true }));
    await expect(boostButton).toBeVisible();

    const boostDialog = page.getByRole('dialog', { name: 'Boost' });
    await actionAndCapture(
      page,
      testInfo,
      'The boost dialog names the episode that is playing.',
      async () => {
        await boostButton.click();
        await expect(boostDialog).toBeVisible();
        await expect(boostDialog).toContainText(E2E_BOOST_EPISODE_ITEM_TITLE);
      },
      boostDialog
    );
  });
});

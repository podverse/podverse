import { expect, test } from '@playwright/test';

import { formatDateAbbrev } from '@podverse/helpers';

import {
  E2E_DIRECTORY_ARTIST_LAST_PUB_DATE_ISO,
  E2E_DIRECTORY_ARTIST_TITLE,
} from './helpers/seedConstants';
import { actionAndCapture, capturePageLoad } from './helpers/stepScreenshots';

const ARTISTS_URL = '/browse?tab=artists';
const PODCASTS_URL = '/browse';
const DIRECTORY_ARTIST_DATE = formatDateAbbrev(E2E_DIRECTORY_ARTIST_LAST_PUB_DATE_ISO, 'en-US');

test.describe('Artists list date and view', () => {
  test('When a visitor opens Artists, they see the seeded last-updated date, and switching that list to rows leaves Podcasts on grid.', async ({
    page,
  }, testInfo) => {
    const artistCard = page.getByRole('link', { name: E2E_DIRECTORY_ARTIST_TITLE });
    const artistRowTitle = page.getByRole('heading', {
      level: 3,
      name: E2E_DIRECTORY_ARTIST_TITLE,
    });
    const artistDate = page
      .getByTestId('artist-row-updated')
      .filter({ hasText: DIRECTORY_ARTIST_DATE });
    const layoutButton = page.getByRole('button', { name: 'Change Layout View' });
    const gridViewItem = page.getByRole('menuitemradio', {
      name: 'Grid View',
      exact: true,
      checked: true,
    });

    await test.step('The public Artists directory shows the seeded title and formatted date', async () => {
      await page.goto(ARTISTS_URL);
      await expect(page).toHaveURL(/\/browse\?tab=artists$/);
      await expect(page.getByRole('heading', { name: 'Browse', exact: true })).toBeVisible();
      await expect(
        page.getByTestId('media-list-chips').getByRole('button', { name: 'Artists', exact: true })
      ).toHaveAttribute('aria-pressed', 'true');
      await expect(artistCard).toBeVisible();
      await expect(artistDate).toBeVisible();

      await capturePageLoad(
        page,
        testInfo,
        'The directory artist row shows its last-updated date.',
        artistDate
      );
    });

    await actionAndCapture(
      page,
      testInfo,
      'Podcasts is switched to grid so its view is stored on its own scope.',
      async () => {
        await page.goto(PODCASTS_URL);
        await expect(page).toHaveURL(/\/browse\/?$/);
        await expect(page.getByRole('heading', { name: 'Browse', exact: true })).toBeVisible();
        const podcastsChip = page
          .getByTestId('media-list-chips')
          .getByRole('button', { name: 'Podcasts', exact: true });
        // A plain Browse URL restores the Artists chip stored on the previous visit.
        await expect(
          page.getByTestId('media-list-chips').getByRole('button', { name: 'Artists', exact: true })
        ).toHaveAttribute('aria-pressed', 'true');
        await podcastsChip.click();
        await expect(page).toHaveURL(/\/browse\/?$/);
        await expect(podcastsChip).toHaveAttribute('aria-pressed', 'true');

        await layoutButton.click();
        const gridMenuItem = page.getByRole('menuitemradio', { name: 'Grid View', exact: true });
        if ((await gridMenuItem.getAttribute('aria-checked')) !== 'true') {
          await gridMenuItem.click();
        } else {
          await page.keyboard.press('Escape');
        }
        await layoutButton.click();
        await expect(gridViewItem).toBeVisible();
      },
      gridViewItem
    );

    await actionAndCapture(
      page,
      testInfo,
      'Switching Artists to list view keeps the seeded date on the row.',
      async () => {
        await page.goto(ARTISTS_URL);
        await expect(page).toHaveURL(/\/browse\?tab=artists$/);
        await expect(artistCard).toBeVisible();
        await expect(artistDate).toBeVisible();

        await layoutButton.click();
        await page.getByRole('menuitemradio', { name: 'List View', exact: true }).click();
        await expect(artistRowTitle).toBeVisible();
        await expect(artistDate).toBeVisible();
        await expect(page).toHaveURL(/\/browse\?tab=artists$/);
      },
      artistDate
    );

    await actionAndCapture(
      page,
      testInfo,
      'Podcasts still opens in grid after Artists was switched to rows.',
      async () => {
        await page.goto(PODCASTS_URL);
        await expect(page).toHaveURL(/\/browse\/?$/);
        await expect(page.getByRole('heading', { name: 'Browse', exact: true })).toBeVisible();
        const podcastsChip = page
          .getByTestId('media-list-chips')
          .getByRole('button', { name: 'Podcasts', exact: true });
        await expect(
          page.getByTestId('media-list-chips').getByRole('button', { name: 'Artists', exact: true })
        ).toHaveAttribute('aria-pressed', 'true');
        await podcastsChip.click();
        await expect(page).toHaveURL(/\/browse\/?$/);
        await expect(podcastsChip).toHaveAttribute('aria-pressed', 'true');

        await layoutButton.click();
        await expect(gridViewItem).toBeVisible();
      },
      gridViewItem
    );
  });
});

import { expect, test } from '@playwright/test';

import {
  followFeedOnServer,
  loginSeedUser,
  stubAddByRSSParse,
  stubAddByRSSParseAll,
  unfollowFeedOnServer,
} from './helpers/addByRSSCredentials';
import { actionAndCapture, capturePageLoad } from './helpers/stepScreenshots';

const FEED_URL = 'https://e2e-seed-addbyrss-funding.example/podcast.xml';
const FEED_TITLE = 'E2E Add by RSS Funding';
const EPISODE_TITLE = 'E2E Funding Episode';
const FUNDING_TITLE = 'E2E Support the Feed';
const FUNDING_URL = 'https://e2e-seed-addbyrss-funding.example/support';
const UNTITLED_FUNDING_URL = 'https://e2e-seed-addbyrss-funding.example/support-url-only';

/** Partytime-shaped feed with a titled funding link and a URL-only funding link. */
const PARSED_FEED = {
  description: 'E2E Add by RSS funding fixture',
  explicit: false,
  items: [
    {
      enclosure: {
        length: 0,
        type: 'audio/mpeg',
        url: 'https://e2e-seed-addbyrss-funding.example/episode.mp3',
      },
      explicit: false,
      guid: 'e2e-funding-episode',
      pubDate: '2026-03-01T00:00:00.000Z',
      title: EPISODE_TITLE,
    },
  ],
  link: 'https://e2e-seed-addbyrss-funding.example/',
  podcastFunding: [
    { message: FUNDING_TITLE, url: FUNDING_URL },
    { message: '', url: UNTITLED_FUNDING_URL },
  ],
  title: FEED_TITLE,
};

test.describe('Add by RSS funding', () => {
  test.afterEach(async ({ page }) => {
    await unfollowFeedOnServer(page, FEED_URL);
  });

  test('When an Add by RSS feed has funding links, its channel header dialog and episode Funding chip list them.', async ({
    page,
  }, testInfo) => {
    // Login plus the stubbed parse outlast the default budget.
    test.setTimeout(60_000);
    await loginSeedUser(page);
    await followFeedOnServer(page, {
      feedUrl: FEED_URL,
      requiresCredentials: false,
      title: FEED_TITLE,
    });
    await stubAddByRSSParse(page, {
      feedUrl: FEED_URL,
      outcomes: [{ payload: PARSED_FEED, status: 'parsed' }],
    });
    await stubAddByRSSParseAll(page);

    await page.goto('/add-by-rss');
    const feedLink = page
      .locator('a[href*="/add-by-rss/podcast/"]')
      .filter({ hasText: FEED_TITLE })
      .first();
    await expect(feedLink).toBeVisible({ timeout: 10_000 });
    await feedLink.click();
    await expect(page).toHaveURL(/\/add-by-rss\/podcast\/[^/]+$/);

    const headerFunding = page.getByRole('button', { name: 'Funding', exact: true });
    await expect(headerFunding).toHaveCount(1, { timeout: 10_000 });
    await capturePageLoad(
      page,
      testInfo,
      'The Add by RSS channel header shows the Funding button.',
      headerFunding
    );

    const dialog = page.getByRole('dialog', { name: 'Funding' });
    await actionAndCapture(
      page,
      testInfo,
      'The Add by RSS channel Funding dialog lists parsed feed links.',
      async () => {
        await headerFunding.click();
        await expect(dialog).toBeVisible();
        const titledLink = dialog.getByRole('link', { name: FUNDING_TITLE, exact: true });
        await expect(titledLink).toBeVisible();
        await expect(titledLink).toHaveAttribute('href', FUNDING_URL);
        const untitledLink = dialog.getByRole('link', {
          name: UNTITLED_FUNDING_URL,
          exact: true,
        });
        await expect(untitledLink).toBeVisible();
        await expect(untitledLink).toHaveAttribute('href', UNTITLED_FUNDING_URL);
      },
      dialog
    );
    await page.getByRole('button', { name: 'Close Modal', exact: true }).click();
    await expect(dialog).toBeHidden();

    const episodeLink = page.getByRole('link', { name: EPISODE_TITLE }).filter({
      has: page.getByRole('heading', { level: 3, name: EPISODE_TITLE }),
    });
    await expect(episodeLink).toBeVisible();
    await episodeLink.click();
    await expect(page).toHaveURL(/\/add-by-rss\/episode\//);

    const fundingChip = page
      .getByTestId('add-by-rss-episode-detail-chips')
      .getByRole('button', { name: 'Funding', exact: true });
    await expect(fundingChip).toBeVisible();
    await fundingChip.click();

    const fundingSection = page.getByTestId('add-by-rss-episode-detail-funding');
    await expect(fundingSection).toBeVisible();
    const titledLink = fundingSection.getByRole('link', { name: FUNDING_TITLE, exact: true });
    await expect(titledLink).toHaveAttribute('href', FUNDING_URL);
    const untitledLink = fundingSection.getByRole('link', {
      name: UNTITLED_FUNDING_URL,
      exact: true,
    });
    await expect(untitledLink).toHaveAttribute('href', UNTITLED_FUNDING_URL);
    await capturePageLoad(
      page,
      testInfo,
      'The Add by RSS episode Funding chip shows parsed feed links.',
      fundingSection
    );
  });
});

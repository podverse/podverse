import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import {
  loginSeedUser,
  stubAddByRSSParse,
  stubAddByRSSParseAll,
} from './helpers/addByRSSCredentials';
import { waitForPlaybackPresenceLeave } from './helpers/crossDevicePlayback';
import {
  clearSeededPodcastQueueResources,
  expectMediaPlayerTitleVisible,
} from './helpers/mediaPlayerAssertions';
import {
  E2E_ADD_BY_RSS_TEST_ASSETS_FEED_IMAGE_URL,
  E2E_ADD_BY_RSS_TEST_ASSETS_FEED_TITLE,
  E2E_ADD_BY_RSS_TEST_ASSETS_FEED_URL,
  E2E_PODCAST_CHANNEL_TITLE,
  E2E_PODCAST_ITEM_CHAPTERED_ID_TEXT,
} from './helpers/seedConstants';
import { capturePageLoad } from './helpers/stepScreenshots';

const CHAPTERED_EPISODE_TITLE = 'E2E Podcast With Chapters';
const PARSED_FEED = {
  title: E2E_ADD_BY_RSS_TEST_ASSETS_FEED_TITLE,
  link: 'http://localhost:2111/',
  description: 'E2E refresh layout fixture',
  explicit: false,
  image: { url: E2E_ADD_BY_RSS_TEST_ASSETS_FEED_IMAGE_URL },
  items: [
    {
      title: 'E2E Refresh Layout Add by RSS Episode',
      guid: 'e2e-refresh-layout-add-by-rss-episode',
      duration: 61,
      explicit: false,
      enclosure: {
        url: 'http://localhost:2111/audio/audio-001.mp3',
        type: 'audio/mpeg',
        length: 0,
      },
      pubDate: '2025-04-08T15:00:00.000Z',
    },
  ],
};

function addByRSSPodcastLink(page: Page) {
  return page
    .locator('a[href*="/add-by-rss/podcast/"]')
    .filter({ hasText: E2E_ADD_BY_RSS_TEST_ASSETS_FEED_TITLE })
    .first();
}

test.describe('Refresh layout jumps', () => {
  test('When a signed-in user with an Add by RSS follow reloads Subscribed Podcasts, the first list paint already includes that feed.', async ({
    page,
  }, testInfo) => {
    test.setTimeout(60_000);
    await loginSeedUser(page);
    await stubAddByRSSParse(page, {
      feedUrl: E2E_ADD_BY_RSS_TEST_ASSETS_FEED_URL,
      outcomes: [{ status: 'parsed', payload: PARSED_FEED }],
    });
    await stubAddByRSSParseAll(page);

    await page.goto('/');
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { name: 'Subscribed', exact: true })).toBeVisible();

    let directoryOnlySeen = false;
    await expect
      .poll(async () => {
        const directoryVisible = await page
          .getByText(E2E_PODCAST_CHANNEL_TITLE)
          .first()
          .isVisible();
        const addByRssVisible = await addByRSSPodcastLink(page).isVisible();
        if (directoryVisible && !addByRssVisible) {
          directoryOnlySeen = true;
        }
        return directoryVisible && addByRssVisible && !directoryOnlySeen;
      })
      .toBe(true);

    const feedLink = addByRSSPodcastLink(page);
    await expect(feedLink).toBeVisible();
    await expect(page.getByTestId('subscribed-list-loading')).toHaveCount(0);
    await capturePageLoad(
      page,
      testInfo,
      'Subscribed Podcasts first paint already includes the Add by RSS follow.',
      feedLink
    );
  });

  test('When a chaptered episode is restored after reload, the chapter strip is present with the mini player.', async ({
    page,
  }, testInfo) => {
    test.setTimeout(30_000);
    await loginSeedUser(page);
    await Promise.all([waitForPlaybackPresenceLeave(), clearSeededPodcastQueueResources(page)]);

    await page.goto(`/episode/${E2E_PODCAST_ITEM_CHAPTERED_ID_TEXT}`);
    await expect(page).toHaveURL(new RegExp(`/episode/${E2E_PODCAST_ITEM_CHAPTERED_ID_TEXT}`));
    await expect(page.getByRole('heading', { name: CHAPTERED_EPISODE_TITLE })).toBeVisible();
    await page.locator('main').getByRole('button', { name: 'Play' }).first().click();
    await expectMediaPlayerTitleVisible(page, 'Intro');

    await page.reload();
    await expect(page.getByRole('heading', { name: CHAPTERED_EPISODE_TITLE })).toBeVisible();

    const player = page.locator('#media-player.media-player-active');
    await expect(player).toBeVisible();
    const strip = page.getByTestId('media-player-segment-strip-desktop');
    await expect(strip).toBeVisible();
    // The marquee repeats the title in a hidden measurer; assert on the visible text.
    await expect(page.getByTestId('media-player-segment-strip-title-desktop')).toContainText(
      'Intro'
    );
    await capturePageLoad(
      page,
      testInfo,
      'The restored mini player appears with the chapter strip.',
      strip
    );
  });
});

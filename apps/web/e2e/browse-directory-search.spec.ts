import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { E2E_PERSON_HOST_NAME } from './helpers/seedConstants';
import { capturePageLoad } from './helpers/stepScreenshots';

const PODCAST_TITLE = 'E2E Directory Match Podcast';
const EPISODE_TITLE = 'E2E Directory Match Episode 1';
const ARTIST_TITLE = 'E2E Directory Artist';
const PERSON_NAME = E2E_PERSON_HOST_NAME;
const PROFILE_NAME = 'E2E SEO Public Profile';

const searchField = (page: Page) => page.getByRole('textbox', { name: 'Search', exact: true });

const searchGlobal = (page: Page) => page.getByRole('link', { name: 'Search Global', exact: true });

const isChannelDirectoryRequest = (url: string): boolean => {
  const path = new URL(url).pathname;
  const isDirectory = path.includes('/channel/global/') || path.includes('/channel/category/');
  return isDirectory && !path.includes('/channel/search/title');
};

const isItemDirectoryRequest = (url: string): boolean => {
  const path = new URL(url).pathname;
  return path.includes('/item/global/') || path.includes('/item/category/');
};

const isPersonListRequest = (url: string): boolean => {
  const path = new URL(url).pathname;
  return path === '/person' || path.endsWith('/person');
};

const isAccountDirectoryRequest = (url: string): boolean => {
  const path = new URL(url).pathname;
  return path.includes('/account/recent') || path.includes('/account/top');
};

const directoryRequest = (page: Page, matches: (url: string) => boolean, term: string) =>
  page.waitForRequest((request) => {
    const url = request.url();
    return matches(url) && new URL(url).searchParams.get('q') === term;
  });

const expectAddressOmitsTerm = (page: Page) => {
  const url = new URL(page.url());
  expect(url.searchParams.has('q')).toBe(false);
  expect(url.searchParams.has('filter')).toBe(false);
};

test.describe('Browse directory search', () => {
  test('When someone searches podcasts by title, the matching podcast appears and Search Global opens Search with that title.', async ({
    page,
  }, testInfo) => {
    const podcastIndexHits: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes('external-services/podcast-index/search')) {
        podcastIndexHits.push(request.url());
      }
    });

    await page.goto('/browse');
    const field = searchField(page);
    await expect(field).toBeVisible();
    await expect(field).toHaveAttribute('placeholder', 'Search by Title...');
    await expect(searchGlobal(page)).toHaveCount(0);
    await capturePageLoad(page, testInfo, 'Browse podcasts shows the Search field.', field);

    const matched = directoryRequest(page, isChannelDirectoryRequest, PODCAST_TITLE);
    await field.fill(PODCAST_TITLE);
    await matched;
    await expect(page.getByRole('link', { name: PODCAST_TITLE })).toBeVisible();
    await expect(searchGlobal(page)).toBeVisible();
    expect(podcastIndexHits).toEqual([]);
    expectAddressOmitsTerm(page);
    await expect(page.getByText('Coming Soon', { exact: true })).toHaveCount(0);

    await searchGlobal(page).click();
    await expect(page).toHaveURL(/\/search\?/);
    const url = new URL(page.url());
    expect(url.searchParams.get('q')).toBe(PODCAST_TITLE);
    expect(url.searchParams.get('medium')).toBe('all');
    await expect(page.getByLabel('Search by Title...')).toBeVisible();
    await expect(page.getByLabel('Search by Title...')).toHaveValue(PODCAST_TITLE);
  });

  test('When the podcast search matches nothing, the directory message offers Search Global until Clear Search empties the field.', async ({
    page,
  }) => {
    await page.goto('/browse');
    const field = searchField(page);
    await field.fill('zzzz-no-such-directory-title');
    await expect(
      page.getByText(
        'No results found in our directory. You can try searching the global directory.',
        { exact: true }
      )
    ).toBeVisible();
    await expect(searchGlobal(page)).toBeVisible();
    await page.getByRole('button', { name: 'Clear Search', exact: true }).click();
    await expect(field).toHaveValue('');
    await expect(searchGlobal(page)).toHaveCount(0);
  });

  test('When the podcasts page is reloaded, the search field is empty and the address has no directory term.', async ({
    page,
  }) => {
    await page.goto('/browse');
    const field = searchField(page);
    await field.fill(PODCAST_TITLE);
    await expect(page.getByRole('link', { name: PODCAST_TITLE })).toBeVisible();
    await page.reload();
    await expect(searchField(page)).toHaveValue('');
    const url = new URL(page.url());
    expect(url.searchParams.has('q')).toBe(false);
  });

  test('When someone searches episodes by title, Search Global is absent and the matching episode appears.', async ({
    page,
  }) => {
    await page.goto('/browse?tab=episodes');
    const field = searchField(page);
    await expect(searchGlobal(page)).toHaveCount(0);
    await expect(field).toHaveAttribute('placeholder', 'Search by Title...');
    const matched = directoryRequest(page, isItemDirectoryRequest, EPISODE_TITLE);
    await field.fill(EPISODE_TITLE);
    await matched;
    await expect(page.getByText(EPISODE_TITLE, { exact: true })).toBeVisible();
    await expect(searchGlobal(page)).toHaveCount(0);
  });

  test('When someone searches artists by name, the matching artist appears and Search Global shows on the last page.', async ({
    page,
  }) => {
    await page.goto('/browse?tab=artists');
    const field = searchField(page);
    await expect(field).toHaveAttribute('placeholder', 'Search by Name...');
    await expect(searchGlobal(page)).toHaveCount(0);
    const matched = directoryRequest(page, isChannelDirectoryRequest, ARTIST_TITLE);
    await field.fill(ARTIST_TITLE);
    await matched;
    await expect(page.getByText(ARTIST_TITLE, { exact: true })).toBeVisible();
    await expect(searchGlobal(page)).toBeVisible();
  });

  test('When someone searches users by name, Search Global is absent and the matching profile appears.', async ({
    page,
  }) => {
    await page.goto('/browse?tab=users');
    const field = searchField(page);
    await expect(field).toHaveAttribute('placeholder', 'Search by Name...');
    await expect(searchGlobal(page)).toHaveCount(0);
    const matched = directoryRequest(page, isAccountDirectoryRequest, PROFILE_NAME);
    await field.fill(PROFILE_NAME);
    await matched;
    await expect(page.getByText(PROFILE_NAME, { exact: true })).toBeVisible();
    await expect(searchGlobal(page)).toHaveCount(0);
  });

  test('When someone uses Search Global on albums, Search opens on the Music chip with that term.', async ({
    page,
  }) => {
    await page.goto('/browse?tab=albums');
    await searchField(page).fill('local-only');
    await expect(searchGlobal(page)).toBeVisible();
    await searchGlobal(page).click();
    await expect(page).toHaveURL(/\/search\?/);
    const url = new URL(page.url());
    expect(url.searchParams.get('q')).toBe('local-only');
    expect(url.searchParams.get('medium')).toBe('music');
    await expect(page.getByRole('button', { name: 'Music', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  });

  test('When the category list opens and closes without a choice, the podcast search keeps its text.', async ({
    page,
  }) => {
    await page.goto('/browse');
    const field = searchField(page);
    await field.fill(PODCAST_TITLE);
    const categoryChip = page.getByTestId('media-list-category-chip');
    await categoryChip.click();
    await expect(field).toBeHidden();
    await expect(searchGlobal(page)).toBeHidden();
    await expect(categoryChip).toHaveAttribute('aria-expanded', 'true');
    await categoryChip.click();
    await expect(field).toBeVisible();
    await expect(field).toHaveValue(PODCAST_TITLE);
  });

  test('When a category is chosen, the podcast search hides and the category request omits the term, and clearing the category shows an empty field.', async ({
    page,
  }) => {
    await page.goto('/browse');
    const field = searchField(page);
    await field.fill(PODCAST_TITLE);
    const categoryChip = page.getByTestId('media-list-category-chip');
    await categoryChip.click();
    const categoryRequest = page.waitForRequest((request) => {
      const url = request.url();
      return new URL(url).pathname.includes('/channel/category/') && !url.includes('q');
    });
    await page
      .getByTestId('media-list-categories')
      .getByRole('button', { name: 'Arts', exact: true })
      .click();
    await categoryRequest;
    await expect(field).toBeHidden();
    await expect(searchGlobal(page)).toBeHidden();
    await expect(categoryChip).toHaveAccessibleName('Categories: Arts');
    await categoryChip.click();
    await expect(field).toBeVisible();
    await expect(field).toHaveValue('');
  });

  test('When someone searches people by name, Search Global is absent and the matching person appears.', async ({
    page,
  }) => {
    await page.goto('/browse?tab=people');
    await expect(page.getByRole('heading', { name: 'Browse', exact: true })).toBeVisible();
    const field = searchField(page);
    await expect(field).toHaveAttribute('placeholder', 'Search by Name...');
    await expect(searchGlobal(page)).toHaveCount(0);
    const matched = directoryRequest(page, isPersonListRequest, PERSON_NAME);
    await field.fill(PERSON_NAME);
    await matched;
    await expect(page.getByText(PERSON_NAME, { exact: true })).toBeVisible();
    await expect(searchGlobal(page)).toHaveCount(0);
    await expect(page.getByRole('img', { name: PERSON_NAME })).toBeVisible();
    await expect(
      page.getByTestId('media-list-chips-trailing').getByTestId('people-sort-button')
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Subscribe', exact: true })).toHaveCount(0);
  });

  test('people browse turns the page', async ({ page }) => {
    await page.route(/\/api\/v2\/person\?/, (route) => {
      if (route.request().method() !== 'GET') {
        return route.continue();
      }
      const url = new URL(route.request().url());
      if (!url.pathname.endsWith('/person')) {
        return route.continue();
      }
      const pageNum = url.searchParams.get('page') === '2' ? 2 : 1;
      const name = pageNum === 2 ? 'Page Two Person' : 'Page One Person';
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: [
            {
              id_text: `pagePerson${pageNum}`,
              display_name: name,
              summary: null,
              list_image_url: null,
              item_appearance_count: 0,
              channel_cast_count: 0,
              latest_appearance_at: null,
              top_channel_titles: pageNum === 2 ? ['Second Show'] : ['First Show'],
            },
          ],
          meta: { count: 80, limit: 50, page: pageNum },
        }),
      });
    });

    await page.goto('/browse?tab=people');
    await expect(page.getByRole('heading', { name: 'Page One Person', exact: true })).toBeVisible();
    await expect(page.getByText('First Show', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Next Page', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Page Two Person', exact: true })).toBeVisible();
    await expect(page.getByText('Second Show', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Page One Person', exact: true })).toHaveCount(
      0
    );
  });
});

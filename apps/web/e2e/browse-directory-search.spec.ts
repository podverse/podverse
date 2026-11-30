import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { capturePageLoad } from './helpers/stepScreenshots';

const searchField = (page: Page) => page.getByLabel('Search', { exact: true });

const searchGlobal = (page: Page) => page.getByRole('link', { name: 'Search Global', exact: true });

test.describe('Browse directory search', () => {
  test('podcasts shows Search Global, and a typed term shows Coming Soon without a directory search request', async ({
    page,
  }, testInfo) => {
    const searchHits: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes('external-services/podcast-index/search')) {
        searchHits.push(request.url());
      }
    });

    await page.goto('/browse');
    await expect(searchField(page)).toBeVisible();
    await expect(searchGlobal(page)).toBeVisible();
    await capturePageLoad(
      page,
      testInfo,
      'Browse podcasts shows Search and Search Global.',
      searchField(page)
    );

    await searchField(page).fill('local-only');
    await expect(page.getByTestId('browse-directory-search-pending')).toBeVisible();
    await expect(page.getByText('Coming Soon', { exact: true })).toBeVisible();
    await page.waitForTimeout(1200);
    expect(searchHits).toEqual([]);

    await searchGlobal(page).click();
    await expect(page).toHaveURL(/\/search\?/);
    const url = new URL(page.url());
    expect(url.searchParams.get('q')).toBe('local-only');
    expect(url.searchParams.get('medium')).toBe('all');
    await expect(page.getByLabel('Search by Title...')).toHaveValue('local-only');
    await expect(page.getByRole('button', { name: 'All', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  });

  test('episodes keeps the field and hides Search Global', async ({ page }) => {
    await page.goto('/browse?tab=episodes');
    await expect(searchField(page)).toBeVisible();
    await expect(searchGlobal(page)).toHaveCount(0);

    await searchField(page).fill('local-only');
    await expect(page.getByText('Coming Soon', { exact: true })).toBeVisible();
  });

  test('albums hands Search Global off to the Music chip', async ({ page }) => {
    await page.goto('/browse?tab=albums');
    await expect(searchGlobal(page)).toBeVisible();
    await searchField(page).fill('local-only');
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

  test('people keeps its own search and does not show this field', async ({ page }) => {
    await page.goto('/browse?tab=people');
    await expect(page.locator('#browse-directory-search')).toHaveCount(0);
    await expect(searchGlobal(page)).toHaveCount(0);
  });
});

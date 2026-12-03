import { expect, test } from '@playwright/test';

import {
  E2E_PERSON_GUEST_EPISODE_TITLE,
  E2E_PERSON_GUEST_ID_TEXT,
  E2E_PERSON_GUEST_NAME,
  E2E_PERSON_HOST_ID_TEXT,
  E2E_PERSON_HOST_NAME,
  E2E_PODCAST_CHANNEL_TITLE,
} from './helpers/seedConstants';
import { capturePageLoad } from './helpers/stepScreenshots';

test.describe('Person detail', () => {
  test('shows the header, Subscribe, and the seeded podcast', async ({ page }, testInfo) => {
    await page.goto(`/person/${E2E_PERSON_HOST_ID_TEXT}`);

    await expect(page.getByRole('heading', { name: E2E_PERSON_HOST_NAME })).toBeVisible();
    await expect(page.getByRole('img', { name: E2E_PERSON_HOST_NAME })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Subscribe', exact: true })).toBeVisible();
    await expect(page.getByTestId('person-sections-podcasts')).toBeVisible();
    await expect(
      page.getByTestId('person-sections-trailing').getByTestId('person-sort-button')
    ).toBeVisible();
    await expect(page.getByRole('link', { name: E2E_PODCAST_CHANNEL_TITLE })).toBeVisible();

    await capturePageLoad(page, testInfo, 'Person detail with the seeded podcast');
  });

  test('turns to the next page of shows', async ({ page }) => {
    await page.route('**/api/v2/person/*/channels**', (route) => {
      if (route.request().method() !== 'GET') {
        return route.continue();
      }
      const pageNum = new URL(route.request().url()).searchParams.get('page') === '2' ? 2 : 1;
      const title = pageNum === 2 ? 'Page Two Show' : 'Page One Show';
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: [
            {
              id_text: `pageShow${pageNum}`,
              title,
              medium_id: 1,
              image_url: null,
              role: null,
              item_count: 1,
            },
          ],
          meta: { count: 80, limit: 50, page: pageNum },
        }),
      });
    });

    await page.goto(`/person/${E2E_PERSON_HOST_ID_TEXT}`);
    await expect(page.getByRole('heading', { name: 'Page One Show', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Next Page', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Page Two Show', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Page One Show', exact: true })).toHaveCount(0);
  });

  test('lists a credited episode with the episode row', async ({ page }) => {
    await page.goto(`/person/${E2E_PERSON_GUEST_ID_TEXT}`);

    await expect(page.getByRole('heading', { name: E2E_PERSON_GUEST_NAME })).toBeVisible();
    await page.getByTestId('person-sections-episodes').click();
    await expect(
      page.getByRole('heading', { name: E2E_PERSON_GUEST_EPISODE_TITLE, exact: true })
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
    await expect(page.getByText(E2E_PODCAST_CHANNEL_TITLE)).toBeVisible();
  });
});

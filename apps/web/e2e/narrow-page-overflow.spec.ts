import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { E2E_PODCAST_CHANNEL_ID_TEXT } from './helpers/seedConstants';
import { capturePageLoad } from './helpers/stepScreenshots';

const PHONE_WIDTHS = [320, 390] as const;
const LONG_DATE = `${'December 16 2026'.repeat(8)} • 54 min`;

type PageOverflow = {
  delta: number;
};

type DateFit = {
  text: string;
  textOverflow: string;
  overflowX: string;
  dateRight: number;
  rowRight: number;
  dateHeight: number;
  fontSize: number;
  pageDelta: number;
};

const mainOverflow = (page: Page): Promise<PageOverflow> =>
  page.locator('#mainOuterWrapper').evaluate((el): PageOverflow => {
    return { delta: el.scrollWidth - el.clientWidth };
  });

const lengthenFirstDate = (page: Page): Promise<DateFit> =>
  page
    .getByTestId('play-button-row-meta')
    .first()
    .evaluate((meta, longDate: string): DateFit => {
      const date = meta.firstElementChild;
      if (!(date instanceof HTMLElement)) {
        throw new Error('episode row date is missing');
      }
      date.textContent = longDate;
      const row = meta.closest('[class*="row"]');
      if (!(row instanceof HTMLElement)) {
        throw new Error('episode row is missing');
      }
      const main = document.getElementById('mainOuterWrapper');
      if (main === null) {
        throw new Error('main column is missing');
      }
      const dateStyle = getComputedStyle(date);
      const dateRect = date.getBoundingClientRect();
      const rowRect = row.getBoundingClientRect();
      return {
        text: date.textContent ?? '',
        textOverflow: dateStyle.textOverflow,
        overflowX: dateStyle.overflowX,
        dateRight: dateRect.right,
        rowRight: rowRect.right,
        dateHeight: dateRect.height,
        fontSize: Number.parseFloat(dateStyle.fontSize),
        pageDelta: main.scrollWidth - main.clientWidth,
      };
    }, LONG_DATE);

test.describe('Narrow page overflow', () => {
  test('When the membership page is 320px wide, the main column does not scroll sideways.', async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto('/membership');
    await expect(page).toHaveURL((url) => url.pathname === '/membership');
    await expect(
      page.getByRole('heading', { name: 'Membership', exact: true }).first()
    ).toBeVisible();

    const overflow = await mainOverflow(page);
    expect(overflow.delta).toBeLessThanOrEqual(1);

    await capturePageLoad(
      page,
      testInfo,
      'The membership page stays inside a 320px-wide window.',
      page.getByRole('heading', { name: 'Membership', exact: true }).first()
    );
  });

  for (const width of PHONE_WIDTHS) {
    test(`When a podcast episode date is longer than a ${width}px-wide window, the date ellipsizes and the page stays in the window.`, async ({
      page,
    }, testInfo) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(`/podcast/${E2E_PODCAST_CHANNEL_ID_TEXT}`);
      await expect(page).toHaveURL(new RegExp(`/podcast/${E2E_PODCAST_CHANNEL_ID_TEXT}`));
      await expect(page.getByTestId('play-button-row-meta').first()).toBeVisible();

      const before = await mainOverflow(page);
      expect(before.delta).toBeLessThanOrEqual(1);

      const fitted = await lengthenFirstDate(page);
      expect(fitted.text).toBe(LONG_DATE);
      expect(fitted.textOverflow).toBe('ellipsis');
      expect(['hidden', 'clip']).toContain(fitted.overflowX);
      expect(fitted.dateRight).toBeLessThanOrEqual(fitted.rowRight + 1);
      expect(fitted.dateHeight).toBeLessThanOrEqual(fitted.fontSize * 2);
      expect(fitted.pageDelta).toBeLessThanOrEqual(1);

      await capturePageLoad(
        page,
        testInfo,
        `A long episode date ellipsizes on a ${width}px-wide podcast page.`,
        page.getByTestId('play-button-row-meta').first()
      );
    });

    test(`When the episode list is ${width}px wide, the main column does not scroll sideways.`, async ({
      page,
    }, testInfo) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/browse?tab=episodes');
      await expect(page).toHaveURL(
        (url) => url.pathname === '/browse' && url.searchParams.get('tab') === 'episodes'
      );
      const layoutButton = page.getByRole('button', { name: 'Change Layout View' });
      await layoutButton.click();
      await page.getByRole('menuitemradio', { name: 'List View', exact: true }).click();
      await expect(page.getByTestId('play-button-row-meta').first()).toBeVisible();

      const overflow = await mainOverflow(page);
      expect(overflow.delta).toBeLessThanOrEqual(1);

      const fitted = await lengthenFirstDate(page);
      expect(fitted.pageDelta).toBeLessThanOrEqual(1);
      expect(fitted.dateRight).toBeLessThanOrEqual(fitted.rowRight + 1);
      expect(fitted.textOverflow).toBe('ellipsis');
      expect(['hidden', 'clip']).toContain(fitted.overflowX);

      await capturePageLoad(
        page,
        testInfo,
        `A long episode date ellipsizes on a ${width}px-wide episode list.`,
        page.getByTestId('play-button-row-meta').first()
      );
    });
  }
});

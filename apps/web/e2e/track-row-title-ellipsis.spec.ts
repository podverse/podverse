import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { capturePageLoad } from './helpers/stepScreenshots';

const TRACK_TITLE = 'E2E Music Track One';
const LONG_TITLE = `${'Long track title '.repeat(24)}end`;
const LONG_ARTIST = `${'Long artist name '.repeat(24)}end`;

const expectAppPath = async (page: Page, path: string): Promise<void> => {
  await expect(page).toHaveURL((url) => `${url.pathname}${url.search}` === path);
};

type TrackRowEdges = {
  titleRight: number;
  titleHeight: number;
  titleFontSize: number;
  titleText: string;
  artistRight: number | null;
  artistHeight: number | null;
  artistFontSize: number | null;
  artistText: string | null;
  moreLeft: number;
  rowRight: number;
};

const lengthenSeededTrack = (page: Page) =>
  page.getByRole('heading', { name: TRACK_TITLE, exact: true }).evaluate(
    (el, lines: { title: string; artist: string }): TrackRowEdges => {
      el.textContent = lines.title;
      const wrapper = el.parentElement;
      const artist = [...(wrapper?.children ?? [])].find(
        (child) => child !== el && child instanceof HTMLElement && child.tagName !== 'H3'
      );
      if (artist instanceof HTMLElement) {
        artist.textContent = lines.artist;
      }
      const button = el.closest('button');
      const row = button?.parentElement;
      const more = row?.querySelector('button[aria-label="More Options"]');
      if (!(row instanceof HTMLElement) || !(more instanceof HTMLElement)) {
        throw new Error('Track row is missing its more button');
      }
      const titleStyle = getComputedStyle(el);
      const titleRect = el.getBoundingClientRect();
      const moreRect = more.getBoundingClientRect();
      const rowRect = row.getBoundingClientRect();
      const artistStyle = artist instanceof HTMLElement ? getComputedStyle(artist) : null;
      const artistRect = artist instanceof HTMLElement ? artist.getBoundingClientRect() : null;
      const artistFontSize = artistStyle === null ? null : Number.parseFloat(artistStyle.fontSize);
      return {
        titleRight: titleRect.right,
        titleHeight: titleRect.height,
        titleFontSize: Number.parseFloat(titleStyle.fontSize),
        titleText: el.textContent ?? '',
        artistRight: artistRect?.right ?? null,
        artistHeight: artistRect?.height ?? null,
        artistFontSize,
        artistText: artist instanceof HTMLElement ? artist.textContent : null,
        moreLeft: moreRect.left,
        rowRight: rowRect.right,
      };
    },
    { title: LONG_TITLE, artist: LONG_ARTIST }
  );

test.describe('Track row titles', () => {
  test('When a track title is longer than its row, the title and artist line end before the more button.', async ({
    page,
  }, testInfo) => {
    await page.goto('/browse?tab=tracks');
    await expectAppPath(page, '/browse?tab=tracks');
    const layoutButton = page.getByRole('button', { name: 'Change Layout View' });
    await layoutButton.click();
    await page.getByRole('menuitemradio', { name: 'List View', exact: true }).click();
    const seededTitle = page.getByRole('heading', { name: TRACK_TITLE, exact: true });
    await expect(seededTitle).toBeVisible();

    const edges = await lengthenSeededTrack(page);
    const longTitle = page.getByRole('heading', { name: LONG_TITLE, exact: true });

    expect(edges.titleText).toBe(LONG_TITLE);
    expect(edges.titleRight).toBeLessThanOrEqual(edges.moreLeft + 1);
    expect(edges.titleRight).toBeLessThanOrEqual(edges.rowRight + 1);
    expect(edges.titleHeight).toBeLessThanOrEqual(edges.titleFontSize * 2.5);

    expect(edges.artistText).toBe(LONG_ARTIST);
    expect(edges.artistRight).not.toBeNull();
    expect(edges.artistFontSize).not.toBeNull();
    expect(edges.artistHeight).not.toBeNull();
    if (
      edges.artistRight !== null &&
      edges.artistFontSize !== null &&
      edges.artistHeight !== null
    ) {
      expect(edges.artistRight).toBeLessThanOrEqual(edges.moreLeft + 1);
      expect(edges.artistRight).toBeLessThanOrEqual(edges.rowRight + 1);
      expect(edges.artistHeight).toBeLessThanOrEqual(edges.artistFontSize * 2.5);
    }

    await expect(longTitle).toBeVisible();
    await capturePageLoad(
      page,
      testInfo,
      'A long Browse Tracks title and artist line end before the more button.',
      longTitle
    );
  });
});

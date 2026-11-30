import type { Locator, Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { capturePageLoad } from './helpers/stepScreenshots';

async function openBrowse(page: Page) {
  await page.goto('/');
  await expect(page).toHaveURL(/\/browse$/);
  await expect(page.getByRole('heading', { name: 'Browse', exact: true })).toBeVisible();
}

async function contentMaxWidthPx(page: Page): Promise<number> {
  return page.evaluate(() => {
    const probe = document.createElement('div');
    probe.style.setProperty('max-width', 'var(--content-max-width)');
    document.body.appendChild(probe);
    const raw = getComputedStyle(probe).maxWidth;
    probe.remove();
    const value = Number.parseFloat(raw);
    if (!Number.isFinite(value)) {
      throw new Error(`content max-width is not a length: ${raw}`);
    }
    return value;
  });
}

async function columnMaxWidthPx(column: Locator): Promise<number> {
  return column.evaluate((el) => {
    const raw = getComputedStyle(el).maxWidth;
    const value = Number.parseFloat(raw);
    if (!Number.isFinite(value)) {
      throw new Error(`main column max-width is not a length: ${raw}`);
    }
    return value;
  });
}

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  if (box === null) {
    throw new Error('missing box');
  }
  return box;
}

async function selectListView(page: Page) {
  await page.getByTestId('view-selector-button').click();
  await page.getByRole('menuitemradio', { name: 'List View', exact: true }).click();
  await expect(page.getByTestId('main-column')).toBeVisible();
  await expect(page.getByTestId('result-grid')).toHaveCount(0);
}

test.describe('Page column width', () => {
  test('A wide window lets chips and the grid use the main area, and list rows stay in the column.', async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 1920, height: 900 });
    await openBrowse(page);

    const maxWidth = await contentMaxWidthPx(page);
    const main = page.locator('#mainOuterWrapper main');
    const chips = page.getByTestId('media-list-chips');
    const grid = page.getByTestId('result-grid');
    await expect(page.getByTestId('main-column')).toHaveCount(0);

    const mainBox = await boxOf(main);
    const chipsBox = await boxOf(chips);
    const gridBox = await boxOf(grid);
    expect(chipsBox.width).toBeGreaterThan(maxWidth + 120);
    expect(gridBox.width).toBeGreaterThan(maxWidth + 120);
    expect(Math.abs(chipsBox.width - gridBox.width)).toBeLessThanOrEqual(8);
    expect(chipsBox.x).toBeGreaterThanOrEqual(mainBox.x - 1);
    expect(chipsBox.x + chipsBox.width).toBeLessThanOrEqual(mainBox.x + mainBox.width + 1);
    expect(gridBox.x).toBeGreaterThanOrEqual(mainBox.x - 1);
    expect(gridBox.x + gridBox.width).toBeLessThanOrEqual(mainBox.x + mainBox.width + 1);

    await capturePageLoad(
      page,
      testInfo,
      'A wide window lets the chip row and the grid use the main area.',
      chips
    );

    await selectListView(page);
    const column = page.getByTestId('main-column');
    const columnBox = await boxOf(column);
    const listMainBox = await boxOf(main);
    const listChipsBox = await boxOf(chips);
    const columnMax = await columnMaxWidthPx(column);
    expect(Math.abs(columnBox.width - columnMax)).toBeLessThanOrEqual(1);
    expect(listChipsBox.width - columnBox.width).toBeGreaterThan(120);
    expect(listMainBox.x + listMainBox.width - (columnBox.x + columnBox.width)).toBeGreaterThan(
      200
    );

    await capturePageLoad(
      page,
      testInfo,
      'List rows stay in the page column while the chip row stays wide.',
      column
    );
  });

  test('When the window is narrower than the page column, list rows shrink with the window.', async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 1100, height: 800 });
    await openBrowse(page);
    await selectListView(page);

    const column = page.getByTestId('main-column');
    const columnBox = await boxOf(column);
    const maxWidth = await columnMaxWidthPx(column);
    expect(columnBox.width).toBeLessThan(maxWidth - 40);

    await capturePageLoad(
      page,
      testInfo,
      'A narrower window lets the page column shrink under its max width.',
      column
    );
  });
});

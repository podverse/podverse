import { expect, test } from '@playwright/test';

import { expectEmbedDemoLinkResolves } from './helpers/embedAssertions';
import { E2E_EMBED_DEMO_SHOWCASE_IDS } from './helpers/seedConstants';
import { capturePageLoad } from './helpers/stepScreenshots';

test.describe('Embed demo index', () => {
  test('Demo index shows deterministic fixture previews and links resolve to embed shells', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000);

    await page.goto('/embed');
    const chrome = page.locator('[data-appearance="web"]');
    await expect(chrome.getByRole('heading', { level: 1, name: 'Embed Player' })).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Single Episodes, Tracks, and Clips' })
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Podcasts, Albums, and Playlists' })
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Table of Contents', exact: true })
    ).toBeVisible();
    await expect(
      page.getByRole('navigation', { name: 'Table of Contents for Embed Examples' })
    ).toBeVisible();

    const embedPaths: string[] = [];

    for (const showcaseId of E2E_EMBED_DEMO_SHOWCASE_IDS) {
      await expect(page.getByTestId(`embed-demo-preview-${showcaseId}`)).toBeVisible();
      const frameContainer = page.getByTestId(`embed-demo-frame-${showcaseId}`);
      await expect(frameContainer).toBeVisible();
      await expect(frameContainer).toHaveCSS('border-top-style', 'solid');
      await expect(frameContainer).toHaveCSS('border-top-width', '1px');
      await frameContainer.scrollIntoViewIfNeeded();

      const iframe = page.getByTestId(`embed-demo-iframe-${showcaseId}`);
      await expect(iframe).toBeVisible({ timeout: 15_000 });
      await expect(iframe).toHaveCSS('border-top-width', '0px');

      const iframeSrc = await iframe.getAttribute('src');
      expect(iframeSrc).not.toBeNull();
      if (iframeSrc !== null) {
        const embedUrl = new URL(iframeSrc, page.url());
        embedPaths.push(`${embedUrl.pathname}${embedUrl.search}`);
      }

      const podcastAudioShowcaseIds = new Set([
        'episode-audio',
        'clip-audio',
        'chapter-audio',
        'podcast-audio',
      ]);
      if (podcastAudioShowcaseIds.has(showcaseId)) {
        await expect(iframe).toHaveAttribute('src', /chapter_markers=1/);
      }

      const videoShowcaseIds = new Set([
        'episode-video',
        'track-video',
        'clip-video',
        'chapter-video',
        'podcast-video',
        'album-video',
        'episode-chapters-video',
        'podcast-clips-video',
      ]);
      if (videoShowcaseIds.has(showcaseId)) {
        await expect(iframe).toHaveAttribute('src', /presentation=video/);
      }

      const frame = page.frameLocator(`[data-testid="embed-demo-iframe-${showcaseId}"]`);
      if (videoShowcaseIds.has(showcaseId)) {
        await expect(frame.getByTestId('embed-responsive-stage')).toBeVisible({ timeout: 15_000 });
      }
      const embedRoot = frame.getByTestId('embed-root');
      const notFoundShell = frame.getByTestId('embed-not-found-shell');
      const notAvailableShell = frame.getByTestId('embed-not-available');

      await expect(embedRoot.or(notFoundShell).or(notAvailableShell)).toBeVisible({
        timeout: 15_000,
      });
    }

    const hrefs = [...new Set(embedPaths)];

    expect(hrefs.length).toBe(E2E_EMBED_DEMO_SHOWCASE_IDS.length);

    await capturePageLoad(
      page,
      testInfo,
      'The embed demo index lists deterministic fixture iframe previews for every showcase slot.',
      chrome.getByRole('heading', { level: 1, name: 'Embed Player' })
    );

    await test.step('Table of contents jumps to a demo anchor', async () => {
      await page.getByRole('link', { name: 'Episode (Compact)' }).click();
      await expect(page).toHaveURL(/#embed-demo-episode-audio$/);
      await expect(page.locator('#embed-demo-episode-audio')).toBeVisible();
    });

    await test.step('Each example offers a back-to-top link that returns to the page top', async () => {
      await page.getByTestId('embed-demo-back-to-top-episode-audio').click();
      await expect(page).toHaveURL(/#embed-demo-top$/);
      await expect(page.locator('#embed-demo-top')).toBeVisible();
    });

    for (const href of hrefs) {
      await test.step(`Follow demo link ${href}`, async () => {
        await page.goto(href);
        await expectEmbedDemoLinkResolves(page);
      });
    }
  });

  test('Footer embed link opens the demo index', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Embed', exact: true }).click();
    await expect(page).toHaveURL('/embed');
    const chrome = page.locator('[data-appearance="web"]');
    await expect(chrome.getByRole('heading', { level: 1, name: 'Embed Player' })).toBeVisible();
  });
});

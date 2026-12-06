import { expect, test } from '@playwright/test';

import {
  expectHeadDoesNotContain,
  expectMetaDescriptionContains,
  fetchSsrHtml,
} from './helpers/seoHtml';

test.describe('Web SEO static page metadata', () => {
  test('SSR HTML for curated pages uses i18n SEO copy and not feed descriptions', async ({
    request,
  }) => {
    await test.step('A signed-out request for home is sent to Browse', async () => {
      const home = await request.get('/', { maxRedirects: 0 });
      expect(home.status()).toBe(307);
      expect(home.headers().location ?? '').toContain('/browse');
    });

    await test.step('Fetch Browse page SSR HTML and assert curated Browse metadata.', async () => {
      const html = await fetchSsrHtml(request, '/browse');
      expect(html).toContain('<title>Browse');
      expectMetaDescriptionContains(
        html,
        'Browse podcasts, episodes, clips, music, playlists, and profiles on PodverseE2E.'
      );
      expectHeadDoesNotContain(
        html,
        'E2E seeded channel for deterministic media-player podcast tests.'
      );
    });
  });
});

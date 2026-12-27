import { test } from '@playwright/test';

import { E2E_WEB_ORIGIN } from './helpers/e2eUrls';
import { E2E_PODCAST_CHANNEL_ID_TEXT } from './helpers/seedConstants';
import {
  expectCanonical,
  expectHeadContainsCanonicalLink,
  expectHeadDoesNotContainCanonicalHref,
  fetchSsrHtml,
} from './helpers/seoHtml';

test.describe('Web SEO canonical URL', () => {
  test('podcast detail canonical omits query parameters', async ({ request }) => {
    const html = await fetchSsrHtml(
      request,
      `/podcast/${E2E_PODCAST_CHANNEL_ID_TEXT}?page=2&type=episodes`
    );

    expectCanonical(html, `${E2E_WEB_ORIGIN}/podcast/${E2E_PODCAST_CHANNEL_ID_TEXT}`);
    expectHeadDoesNotContainCanonicalHref(
      html,
      `href="${E2E_WEB_ORIGIN}/podcast/${E2E_PODCAST_CHANNEL_ID_TEXT}?page=2&type=episodes"`
    );
    expectHeadContainsCanonicalLink(html);
  });
});

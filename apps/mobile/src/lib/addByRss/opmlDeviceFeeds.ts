/**
 * Which failed OPML rows this phone parses, and how a stored phone follow rewrites that report.
 *
 * A membership import does not parse those rows. The server's result stays, including a directory
 * add the server refused.
 */
import type { OpmlImportStatusResponse } from '@podverse/helpers-requests';

type OpmlFeedResult = OpmlImportStatusResponse['results'][number];

const trimmedFeedUrl = (feedUrl: string): string => feedUrl.trim();

/** Failed feed URLs, in report order. An empty list when this import does not parse on the phone. */
export const selectOpmlFeedsForDeviceParse = (
  report: Pick<OpmlImportStatusResponse, 'results'>,
  phoneParse: boolean
): string[] => {
  if (!phoneParse) {
    return [];
  }

  const feedUrls: string[] = [];
  for (const result of report.results) {
    if (result.outcome !== 'failed') {
      continue;
    }
    const feedUrl = trimmedFeedUrl(result.feedUrl);
    if (feedUrl.length === 0) {
      continue;
    }
    feedUrls.push(feedUrl);
  }
  return feedUrls;
};

const rewriteFailedAsAddedByRss = (result: OpmlFeedResult): OpmlFeedResult => {
  const { error: _error, ...rest } = result;
  return { ...rest, outcome: 'added_by_rss' };
};

/**
 * A new report. Each failed row whose feed URL was stored on the phone becomes `added_by_rss`,
 * and one count moves from `failed` to `addedByRss`. `total` stays as the server reported it.
 */
export const applyOpmlDeviceAdds = (
  report: OpmlImportStatusResponse,
  storedFeedUrls: readonly string[]
): OpmlImportStatusResponse => {
  const stored = new Set(storedFeedUrls);
  let addedByRss = report.totals.addedByRss;
  let failed = report.totals.failed;
  const results = report.results.map((result) => {
    if (result.outcome !== 'failed') {
      return result;
    }
    const feedUrl = trimmedFeedUrl(result.feedUrl);
    if (feedUrl.length === 0 || !stored.has(feedUrl)) {
      return result;
    }
    addedByRss += 1;
    failed -= 1;
    return rewriteFailedAsAddedByRss(result);
  });

  return {
    ...report,
    results,
    totals: {
      ...report.totals,
      addedByRss,
      failed,
    },
  };
};

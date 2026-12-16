import { describe, expect, it } from 'vitest';

import type { OpmlImportStatusResponse } from '@podverse/helpers-requests';

import { applyOpmlDeviceAdds, selectOpmlFeedsForDeviceParse } from './opmlDeviceFeeds';

type OpmlFeedResult = OpmlImportStatusResponse['results'][number];
type OpmlOutcome = OpmlFeedResult['outcome'];

const totals = (
  overrides: Partial<OpmlImportStatusResponse['totals']> = {}
): OpmlImportStatusResponse['totals'] => ({
  addedByRss: 0,
  blocked: 0,
  enqueuedIndexed: 0,
  failed: 0,
  feedLimitReached: 0,
  followLimitReached: 0,
  rateLimited: 0,
  skippedExisting: 0,
  subscribed: 0,
  total: 0,
  ...overrides,
});

const row = (
  feedUrl: string,
  outcome: OpmlOutcome,
  extra?: { error?: string; title?: string }
): OpmlFeedResult => ({
  feedUrl,
  outcome,
  ...extra,
});

const report = (
  results: OpmlFeedResult[],
  totalsOverrides?: Partial<OpmlImportStatusResponse['totals']>
): OpmlImportStatusResponse => ({
  accountId: 1,
  requestId: 'req-1',
  results,
  status: 'completed',
  totals: totals({ total: results.length, ...totalsOverrides }),
  updatedAt: '2026-01-01T00:00:00.000Z',
});

describe('selectOpmlFeedsForDeviceParse', () => {
  it('returns no urls when this import does not parse on the phone', () => {
    const source = report([
      row('https://failed.example/rss', 'failed'),
      row('https://other.example/rss', 'failed', { error: 'host' }),
    ]);

    expect(selectOpmlFeedsForDeviceParse(source, false)).toEqual([]);
  });

  it('returns only failed urls in report order, including a failed directory-add refusal', () => {
    const source = report([
      row('https://subscribed.example/rss', 'subscribed'),
      row('  https://failed.example/a  ', 'failed', { error: 'host' }),
      row('https://indexed.example/rss', 'enqueued_indexed'),
      row('https://already.example/rss', 'added_by_rss'),
      row('https://existing.example/rss', 'already_subscribed'),
      row('https://limited.example/rss', 'rate_limited'),
      row('https://blocked.example/rss', 'blocked'),
      row('https://feed-limit.example/rss', 'feed_limit_reached'),
      row('https://follow-limit.example/rss', 'follow_limit'),
      row('', 'failed'),
      row('   ', 'failed', { error: 'blank' }),
      // The outcome is still failed. This function does not read why the server refused it.
      row('https://directory-refused.example/rss', 'failed', { title: 'Indexed show' }),
      row('https://failed.example/b', 'failed'),
    ]);

    expect(selectOpmlFeedsForDeviceParse(source, true)).toEqual([
      'https://failed.example/a',
      'https://directory-refused.example/rss',
      'https://failed.example/b',
    ]);
  });
});

describe('applyOpmlDeviceAdds', () => {
  it('rewrites a stored failed row to added by rss and leaves a url that was not stored', () => {
    const source = report(
      [
        row('  https://kept.example/rss  ', 'failed', {
          error: 'host',
          title: 'Kept',
        }),
        row('https://left.example/rss', 'failed', { error: 'nope' }),
        row('https://blocked.example/rss', 'blocked'),
        row('https://dir.example/rss', 'subscribed', { title: 'Directory' }),
      ],
      { blocked: 1, failed: 2, subscribed: 1, total: 4 }
    );

    const next = applyOpmlDeviceAdds(source, [
      'https://kept.example/rss',
      'https://blocked.example/rss',
    ]);

    expect(next.results[0]).toEqual({
      feedUrl: '  https://kept.example/rss  ',
      outcome: 'added_by_rss',
      title: 'Kept',
    });
    expect(next.results[0]).not.toHaveProperty('error');
    expect(next.results[1]).toEqual({
      error: 'nope',
      feedUrl: 'https://left.example/rss',
      outcome: 'failed',
    });
    expect(next.results[2]?.outcome).toBe('blocked');
    expect(next.results[3]?.outcome).toBe('subscribed');
    expect(next.totals.failed).toBe(1);
    expect(next.totals.addedByRss).toBe(1);
    expect(next.totals.total).toBe(4);
    expect(next.totals.blocked).toBe(1);
    expect(next.totals.subscribed).toBe(1);
    expect(source.results[0]?.outcome).toBe('failed');
    expect(source.totals.failed).toBe(2);
    expect(source.totals.addedByRss).toBe(0);
  });
});

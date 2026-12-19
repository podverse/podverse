import { describe, expect, it } from 'vitest';

import type { DownloadStatus } from './downloadTypes';
import {
  countInProgressDownloads,
  isInProgressDownloadStatus,
  selectDownloadsToCancelAll,
  sumBadgeCounts,
} from './inProgressDownloadCount';

const row = (status: DownloadStatus): { status: DownloadStatus } => ({ status });

describe('inProgressDownloadCount', () => {
  it('counts queued, downloading, and paused jobs', () => {
    expect(
      countInProgressDownloads([
        row('queued'),
        row('downloading'),
        row('paused'),
        row('complete'),
        row('failed'),
        row('cancelled'),
      ])
    ).toBe(3);
  });

  it('treats a failed job as out of the count until it is queued again', () => {
    expect(isInProgressDownloadStatus('failed')).toBe(false);
    expect(isInProgressDownloadStatus('paused')).toBe(true);
    expect(countInProgressDownloads([row('failed')])).toBe(0);
    expect(countInProgressDownloads([row('queued')])).toBe(1);
  });

  it('selects in-progress jobs for Cancel All and leaves completed and failed rows', () => {
    const selected = selectDownloadsToCancelAll([
      row('queued'),
      row('downloading'),
      row('paused'),
      row('complete'),
      row('failed'),
    ]);
    expect(selected.map((record) => record.status)).toEqual(['queued', 'downloading', 'paused']);
  });

  it('sums row badges for a tab, ignoring zeros and negatives', () => {
    expect(sumBadgeCounts([3])).toBe(3);
    expect(sumBadgeCounts([2, 0, 4])).toBe(6);
    expect(sumBadgeCounts([-1, 2])).toBe(2);
  });
});

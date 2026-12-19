import { PAGINATION } from '@podverse/helpers/pagination';

import type { DownloadKind, DownloadRecord } from './downloadTypes';

export const COMPLETED_DOWNLOADS_PAGE_SIZE = PAGINATION.DEFAULT_LIMIT;

export type CompletedDownloadsChip = 'all' | DownloadKind;

export const COMPLETED_DOWNLOADS_CHIPS = ['all', 'podcast', 'music'] as const;

export const isCompletedDownloadsChip = (value: string): value is CompletedDownloadsChip =>
  value === 'all' || value === 'podcast' || value === 'music';

export type CompletedDownloadsPage = {
  hasMore: boolean;
  rows: DownloadRecord[];
  total: number;
};

/** Completed rows for one chip, most recently updated first, sliced to the loaded page count. */
export const pageCompletedDownloads = (
  records: readonly DownloadRecord[],
  chip: CompletedDownloadsChip,
  visibleCount: number
): CompletedDownloadsPage => {
  const completed = records
    .filter((record) => record.status === 'complete' && (chip === 'all' || record.kind === chip))
    .slice()
    .sort((left, right) => right.updatedAt - left.updatedAt);
  const limit = Math.max(0, visibleCount);
  return {
    hasMore: completed.length > limit,
    rows: completed.slice(0, limit),
    total: completed.length,
  };
};

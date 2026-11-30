import type { FeedDirectoryId, QueryParamsPodcastIndexSearchMedium } from './medium.js';

/** Directory id Browse and Search use. */
export const ACTIVE_FEED_DIRECTORY_ID: FeedDirectoryId = 'podcast-index';

/**
 * Browse chip to the Search medium that directory can query.
 * A chip with no entry has no Search Global control.
 */
const FEED_DIRECTORY_GLOBAL_SEARCH: Record<
  FeedDirectoryId,
  Partial<Record<string, QueryParamsPodcastIndexSearchMedium>>
> = {
  'podcast-index': {
    albums: 'music',
    artists: 'music',
    podcasts: 'all',
  },
};

export function feedDirectoryGlobalSearchMedium(
  directoryId: FeedDirectoryId,
  chip: string
): QueryParamsPodcastIndexSearchMedium | null {
  return FEED_DIRECTORY_GLOBAL_SEARCH[directoryId][chip] ?? null;
}

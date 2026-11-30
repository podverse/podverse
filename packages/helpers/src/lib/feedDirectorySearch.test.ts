import { describe, expect, it } from 'vitest';

import {
  ACTIVE_FEED_DIRECTORY_ID,
  feedDirectoryGlobalSearchMedium,
} from './feedDirectorySearch.js';
import { FEED_DIRECTORY_IDS } from './medium.js';

describe('feedDirectoryGlobalSearchMedium', () => {
  it('uses the Podcast Index directory', () => {
    expect(FEED_DIRECTORY_IDS).toContain(ACTIVE_FEED_DIRECTORY_ID);
    expect(ACTIVE_FEED_DIRECTORY_ID).toBe('podcast-index');
  });

  it('maps podcasts to All and artists and albums to Music', () => {
    expect(feedDirectoryGlobalSearchMedium(ACTIVE_FEED_DIRECTORY_ID, 'podcasts')).toBe('all');
    expect(feedDirectoryGlobalSearchMedium(ACTIVE_FEED_DIRECTORY_ID, 'artists')).toBe('music');
    expect(feedDirectoryGlobalSearchMedium(ACTIVE_FEED_DIRECTORY_ID, 'albums')).toBe('music');
  });

  it('returns null for chips the directory cannot search', () => {
    expect(feedDirectoryGlobalSearchMedium(ACTIVE_FEED_DIRECTORY_ID, 'episodes')).toBeNull();
    expect(feedDirectoryGlobalSearchMedium(ACTIVE_FEED_DIRECTORY_ID, 'clips')).toBeNull();
    expect(feedDirectoryGlobalSearchMedium(ACTIVE_FEED_DIRECTORY_ID, 'tracks')).toBeNull();
    expect(feedDirectoryGlobalSearchMedium(ACTIVE_FEED_DIRECTORY_ID, 'livestreams')).toBeNull();
    expect(feedDirectoryGlobalSearchMedium(ACTIVE_FEED_DIRECTORY_ID, 'playlists')).toBeNull();
    expect(feedDirectoryGlobalSearchMedium(ACTIVE_FEED_DIRECTORY_ID, 'users')).toBeNull();
    expect(feedDirectoryGlobalSearchMedium(ACTIVE_FEED_DIRECTORY_ID, 'people')).toBeNull();
    expect(feedDirectoryGlobalSearchMedium(ACTIVE_FEED_DIRECTORY_ID, 'unknown')).toBeNull();
  });
});

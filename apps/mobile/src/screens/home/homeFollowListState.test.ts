import { describe, expect, it } from 'vitest';

import { shouldShowHomeFollowSearch } from './homeFollowListState';

describe('shouldShowHomeFollowSearch', () => {
  it('shows the People filter only when there are followed rows', () => {
    expect(
      shouldShowHomeFollowSearch({
        isAuthenticated: true,
        mediaType: 'people',
        rowCount: 2,
      })
    ).toBe(true);
    expect(
      shouldShowHomeFollowSearch({
        isAuthenticated: true,
        mediaType: 'people',
        rowCount: 0,
      })
    ).toBe(false);
  });

  it('keeps the filter off for other follow lists and signed-out viewers', () => {
    expect(
      shouldShowHomeFollowSearch({
        isAuthenticated: true,
        mediaType: 'playlists',
        rowCount: 3,
      })
    ).toBe(false);
    expect(
      shouldShowHomeFollowSearch({
        isAuthenticated: false,
        mediaType: 'people',
        rowCount: 3,
      })
    ).toBe(false);
  });
});

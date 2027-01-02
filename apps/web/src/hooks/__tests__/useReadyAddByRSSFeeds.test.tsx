import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { AddByRSSFeedRecord } from '../../utils/addByRSS/types';
import { useReadyAddByRSSFeeds } from '../useReadyAddByRSSFeeds';

const FEED_URL = 'https://feeds.example.com/show.xml';

const feed = (): AddByRSSFeedRecord => ({
  id: 1,
  idText: 'feed-1',
  resourceType: 'podcasts',
  feedUrl: FEED_URL,
  title: 'Feed One',
  imageUrl: null,
  updatedAt: '2026-01-01T00:00:00.000Z',
});

function deferred(): {
  promise: Promise<void>;
  resolve: () => void;
  reject: (error: Error) => void;
} {
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<void>((innerResolve, innerReject) => {
    resolve = innerResolve;
    reject = innerReject;
  });
  return { promise, resolve, reject };
}

const hoisted = vi.hoisted(() => {
  const state: { storedFeeds: AddByRSSFeedRecord[] } = { storedFeeds: [] };
  return {
    state,
    listFeedsWithCredentials: vi.fn(async () => new Set<string>()),
    getAddByRSSFeedsByResourceType: vi.fn(async (): Promise<AddByRSSFeedRecord[]> => []),
    syncAddByRSSFollowStubs: vi.fn(async (): Promise<void> => undefined),
    enqueueAddByRSSFirstParses: vi.fn(async (): Promise<string[]> => []),
    onAddByRSSFeedChanged: vi.fn(() => () => undefined),
  };
});

vi.mock('../../contexts/Account', () => ({
  useAccount: () => ({
    loggedInAccount: {
      id_text: 'acct-1',
      account_following_add_by_rss_channels: [{ feed_url: FEED_URL }],
    },
  }),
}));

vi.mock('../../contexts/Config', () => ({
  useConfig: () => ({
    public: { catalog: { addByRSSEnabled: true } },
  }),
}));

vi.mock('../../utils/addByRSS/credentialStore', () => ({
  listFeedsWithCredentials: hoisted.listFeedsWithCredentials,
}));

vi.mock('../../utils/addByRSS/storage', () => ({
  getAddByRSSFeedsByResourceType: async () => {
    hoisted.getAddByRSSFeedsByResourceType();
    return hoisted.state.storedFeeds;
  },
}));

vi.mock('../../utils/addByRSS/sync', () => ({
  syncAddByRSSFollowStubs: hoisted.syncAddByRSSFollowStubs,
}));

vi.mock('../../utils/addByRSS/firstParse', () => ({
  enqueueAddByRSSFirstParses: hoisted.enqueueAddByRSSFirstParses,
}));

vi.mock('../../utils/addByRSS/feedChangedEvent', () => ({
  onAddByRSSFeedChanged: hoisted.onAddByRSSFeedChanged,
}));

vi.mock('../../utils/addByRSS/refreshAccess', () => ({
  addByRssServerRefreshAllowed: () => true,
}));

describe('useReadyAddByRSSFeeds', () => {
  beforeEach(() => {
    hoisted.state.storedFeeds = [];
    hoisted.listFeedsWithCredentials.mockClear();
    hoisted.getAddByRSSFeedsByResourceType.mockClear();
    hoisted.syncAddByRSSFollowStubs.mockReset();
    hoisted.enqueueAddByRSSFirstParses.mockClear();
    hoisted.onAddByRSSFeedChanged.mockClear();
  });

  it('does not publish an empty list before the follow-stub sync adds the followed feed', async () => {
    const sync = deferred();
    hoisted.syncAddByRSSFollowStubs.mockImplementation(async () => {
      await sync.promise;
      hoisted.state.storedFeeds = [feed()];
    });

    const { result } = renderHook(() => useReadyAddByRSSFeeds(['podcasts']));

    await waitFor(() => {
      expect(hoisted.syncAddByRSSFollowStubs).toHaveBeenCalledWith('acct-1');
    });
    expect(result.current.isReady).toBe(false);
    expect(result.current.feeds).toEqual([]);

    sync.resolve();

    await waitFor(() => {
      expect(result.current.isReady).toBe(true);
    });
    expect(result.current.feeds.map((item) => item.idText)).toEqual(['feed-1']);
  });

  it('publishes local feeds when the follow-stub sync fails', async () => {
    hoisted.state.storedFeeds = [feed()];
    hoisted.syncAddByRSSFollowStubs.mockRejectedValue(new Error('offline'));

    const { result } = renderHook(() => useReadyAddByRSSFeeds(['podcasts']));

    await waitFor(() => {
      expect(result.current.isReady).toBe(true);
    });
    expect(result.current.feeds.map((item) => item.idText)).toEqual(['feed-1']);
  });
});

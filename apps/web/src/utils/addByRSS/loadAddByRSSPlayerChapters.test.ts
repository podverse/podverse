import { beforeEach, describe, expect, it, vi } from 'vitest';

import { loadAddByRSSPlayerChapters } from './loadAddByRSSPlayerChapters';

const hoisted = vi.hoisted(() => ({
  resolveAddByRSSIndexItemFromResourceData: vi.fn(),
  getCachedChaptersTranscript: vi.fn(),
  setCachedChaptersTranscript: vi.fn(),
  reqAccountAddByRSSChaptersTranscript: vi.fn(),
}));

vi.mock('./playFromQueueResource', () => ({
  resolveAddByRSSIndexItemFromResourceData: hoisted.resolveAddByRSSIndexItemFromResourceData,
  getAddByRSSResourceDataFeedUrl: () => 'http://localhost:2111/feeds/feed-podcast-1.rss',
}));

vi.mock('./chaptersTranscript', async () => {
  const actual =
    await vi.importActual<typeof import('./chaptersTranscript')>('./chaptersTranscript');
  return {
    ...actual,
    getCachedChaptersTranscript: hoisted.getCachedChaptersTranscript,
    setCachedChaptersTranscript: hoisted.setCachedChaptersTranscript,
    getAddByRSSChaptersTranscriptCredentials: async () => ({}),
  };
});

vi.mock('../../factories/apiRequestService', () => ({
  getApiRequestService: () => ({
    reqAccountAddByRSSChaptersTranscript: hoisted.reqAccountAddByRSSChaptersTranscript,
  }),
}));

describe('loadAddByRSSPlayerChapters', () => {
  beforeEach(() => {
    hoisted.resolveAddByRSSIndexItemFromResourceData.mockReset();
    hoisted.getCachedChaptersTranscript.mockReset();
    hoisted.setCachedChaptersTranscript.mockReset();
    hoisted.reqAccountAddByRSSChaptersTranscript.mockReset();
  });

  it('returns an empty list when the item has no chapters feed', async () => {
    hoisted.resolveAddByRSSIndexItemFromResourceData.mockResolvedValue({
      indexItem: { bundle: {}, feedUrl: 'http://localhost:2111/feeds/feed-podcast-1.rss' },
      source: 'local',
    });

    await expect(
      loadAddByRSSPlayerChapters({
        accountId: 'acct-1',
        idText: 'rss-1',
        resourceData: { title: 'Episode' },
      })
    ).resolves.toEqual([]);
    expect(hoisted.reqAccountAddByRSSChaptersTranscript).not.toHaveBeenCalled();
  });

  it('maps cached chapters and skips the request', async () => {
    hoisted.resolveAddByRSSIndexItemFromResourceData.mockResolvedValue({
      indexItem: {
        bundle: { chaptersFeed: { url: 'http://localhost:2111/chapters.json' } },
        feedUrl: 'http://localhost:2111/feeds/feed-podcast-1.rss',
      },
      source: 'local',
    });
    hoisted.getCachedChaptersTranscript.mockReturnValue({
      chapters: [
        {
          id_text: 'rss-1-ch-0',
          data_hash: 'hash',
          start_time: 0,
          title: 'Intro',
          table_of_contents: true,
        },
      ],
    });

    const chapters = await loadAddByRSSPlayerChapters({
      accountId: 'acct-1',
      idText: 'rss-1',
      resourceData: { title: 'Episode' },
    });
    expect(chapters).toHaveLength(1);
    expect(chapters[0]?.title).toBe('Intro');
    expect(hoisted.reqAccountAddByRSSChaptersTranscript).not.toHaveBeenCalled();
  });
});

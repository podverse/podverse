import { beforeEach, describe, expect, it, vi } from 'vitest';

import { requestWithMobileAuthRefresh } from '../../auth/authRequestWithRefresh';
import { fixtureAuthContext } from '../../testSupport/authContextFixture';
import { dropHistoryPagesAfterMeaningfulPlay } from './historyPagesAfterPlay';
import type { PlaybackOutboxEnqueueEvent } from './playbackOutbox';
import { playbackOutboxRepository } from './playbackOutboxRepository';
import { queueRepository } from './queueRepository';

const api = vi.hoisted(() => ({
  reqQueueResourceItemAddByRSSAddNowPlaying: vi.fn(),
  reqQueueResourceItemAddNowPlaying: vi.fn(),
  reqQueueUpdateIsActiveQueue: vi.fn(),
}));

vi.mock('./historyPagesAfterPlay', () => ({
  dropHistoryPagesAfterMeaningfulPlay: vi.fn(),
}));

vi.mock('../../auth/authRequestWithRefresh', () => ({
  requestWithMobileAuthRefresh: vi.fn(
    async (_context: unknown, run: (client: typeof api) => Promise<void>) => run(api)
  ),
}));

vi.mock('../../net/connectivity', () => ({
  isEffectivelyOffline: () => false,
}));

vi.mock('../db', () => ({
  getDb: vi.fn(),
  initializeDatabase: vi.fn(),
  safeJsonParse: vi.fn(),
  schema: {},
}));

vi.mock('../sync', () => ({
  readPlaybackClockOffsetMs: vi.fn(),
  writePlaybackClockOffsetMs: vi.fn(),
}));

vi.mock('../queueCompletionStore', () => ({
  noteQueueCompletionFromPlayback: vi.fn(),
}));

vi.mock('../queueProgressStore', () => ({
  setQueueProgressOverride: vi.fn(),
}));

vi.mock('./queueRepository', () => ({
  queueRepository: {
    refreshAfterNowPlayingWrite: vi.fn(),
  },
}));

const context = fixtureAuthContext();

const playEvent = (partial: Partial<PlaybackOutboxEnqueueEvent>): PlaybackOutboxEnqueueEvent => ({
  accountIdText: 'acct',
  eventKind: 'play',
  isPlaying: true,
  occurredAt: Date.parse('2026-12-12T03:22:00.000Z'),
  playbackPosition: 1,
  queueIdText: 'queue-1',
  resourceIdText: 'item-1',
  resourceKind: 'item',
  ...partial,
});

describe('postNowPlayingEvent history reload', () => {
  beforeEach(() => {
    api.reqQueueResourceItemAddByRSSAddNowPlaying.mockReset();
    api.reqQueueResourceItemAddByRSSAddNowPlaying.mockResolvedValue(undefined);
    api.reqQueueResourceItemAddNowPlaying.mockReset();
    api.reqQueueResourceItemAddNowPlaying.mockResolvedValue(undefined);
    api.reqQueueUpdateIsActiveQueue.mockReset();
    vi.mocked(dropHistoryPagesAfterMeaningfulPlay).mockReset();
    vi.mocked(dropHistoryPagesAfterMeaningfulPlay).mockResolvedValue(undefined);
    vi.mocked(queueRepository.refreshAfterNowPlayingWrite).mockReset();
    vi.mocked(queueRepository.refreshAfterNowPlayingWrite).mockResolvedValue(undefined);
  });

  it('drops history pages after a catalog play is saved', async () => {
    const posted = await playbackOutboxRepository.postNowPlayingEvent(context, playEvent({}));

    expect(posted).toBe(true);
    expect(dropHistoryPagesAfterMeaningfulPlay).toHaveBeenCalledWith('queue-1');
    expect(queueRepository.refreshAfterNowPlayingWrite).toHaveBeenCalledWith(context, 'queue-1');
  });

  it('drops history pages after an Add by RSS play that includes resource data', async () => {
    const posted = await playbackOutboxRepository.postNowPlayingEvent(
      context,
      playEvent({
        payload: {
          add_by_rss_resource_data: {
            feed_url: 'https://example.com/feed.xml',
            guid: 'episode-1',
            title: 'Episode',
          },
        },
        resourceIdText: 'hash-1',
        resourceKind: 'add_by_rss',
      })
    );

    expect(posted).toBe(true);
    expect(api.reqQueueResourceItemAddByRSSAddNowPlaying).toHaveBeenCalledOnce();
    expect(dropHistoryPagesAfterMeaningfulPlay).toHaveBeenCalledWith('queue-1');
    expect(queueRepository.refreshAfterNowPlayingWrite).toHaveBeenCalledWith(context, 'queue-1');
  });

  it('does not drop history pages when an Add by RSS play has no resource data', async () => {
    const posted = await playbackOutboxRepository.postNowPlayingEvent(
      context,
      playEvent({
        resourceIdText: 'hash-1',
        resourceKind: 'add_by_rss',
      })
    );

    expect(posted).toBe(false);
    expect(requestWithMobileAuthRefresh).toHaveBeenCalled();
    expect(dropHistoryPagesAfterMeaningfulPlay).not.toHaveBeenCalled();
    expect(queueRepository.refreshAfterNowPlayingWrite).not.toHaveBeenCalled();
  });

  it('leaves history pages in place unless the saved event is a play', async () => {
    for (const eventKind of ['pause', 'progress_tick', 'seek', 'skip', 'complete'] as const) {
      vi.mocked(dropHistoryPagesAfterMeaningfulPlay).mockClear();
      const posted = await playbackOutboxRepository.postNowPlayingEvent(
        context,
        playEvent({ eventKind, isPlaying: eventKind === 'progress_tick' })
      );

      expect(posted).toBe(true);
      expect(dropHistoryPagesAfterMeaningfulPlay).not.toHaveBeenCalled();
      expect(queueRepository.refreshAfterNowPlayingWrite).not.toHaveBeenCalled();
    }
  });

  it('does not drop history pages when the now-playing post fails', async () => {
    api.reqQueueResourceItemAddNowPlaying.mockRejectedValue(new Error('offline'));

    await expect(
      playbackOutboxRepository.postNowPlayingEvent(context, playEvent({}))
    ).rejects.toThrow('offline');
    expect(dropHistoryPagesAfterMeaningfulPlay).not.toHaveBeenCalled();
    expect(queueRepository.refreshAfterNowPlayingWrite).not.toHaveBeenCalled();
  });
});

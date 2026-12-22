import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getAndParseRSSFeedMock, feedLogUpdateMock, recordFeedParseFailureMock } = vi.hoisted(
  () => ({
    getAndParseRSSFeedMock: vi.fn(),
    feedLogUpdateMock: vi.fn(),
    recordFeedParseFailureMock: vi.fn(),
  })
);

vi.mock('@parser/factories/timerManager.js', () => ({
  timerManager: {
    start: vi.fn(),
    end: vi.fn(),
  },
}));

vi.mock('../parser.js', () => ({
  getAndParseRSSFeed: getAndParseRSSFeedMock,
}));

vi.mock('./recordFeedParseFailure.js', () => ({
  markFeedParseFailureRecorded: vi.fn(),
  recordFeedParseFailure: recordFeedParseFailureMock,
}));

vi.mock('@podverse/orm', () => ({
  FeedLogService: class FeedLogService {
    update = feedLogUpdateMock;
  },
}));

vi.mock('@podverse/helpers-requests', () => ({
  getStatusCodeFromError: vi.fn(() => null),
  throwRequestError: vi.fn((error: unknown) => {
    throw error;
  }),
}));

import { FeedNotAFeedError } from '../errors.js';
import { handleRequestRSSFeed } from './feed.js';

const feed: import('@podverse/orm').Feed = Object.assign(Object.create(null), {
  id: 12,
  url: 'https://example.com/feed.xml',
});

describe('handleRequestRSSFeed empty parsed feed', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    feedLogUpdateMock.mockResolvedValue({});
    recordFeedParseFailureMock.mockResolvedValue(undefined);
  });

  it('records parse failure instead of last_finished_parse_time when parsed feed is empty', async () => {
    getAndParseRSSFeedMock.mockResolvedValue(null);

    await expect(handleRequestRSSFeed(feed, 10_000_000)).rejects.toBeInstanceOf(FeedNotAFeedError);

    expect(recordFeedParseFailureMock).toHaveBeenCalledWith(feed, expect.any(Object), {
      last_http_status: 200,
      last_parse_failure_reason: 'not_a_feed',
    });
    expect(feedLogUpdateMock).not.toHaveBeenCalledWith(
      feed,
      expect.objectContaining({ last_finished_parse_time: expect.any(Date) })
    );
  });
});

import { describe, expect, it } from 'vitest';

import {
  isMQAddByRSSMessage,
  isMQFeedMessage,
  isMQOpmlImportMessage,
  parseJsonUnknown,
} from './mqGuards.js';

describe('mqGuards', () => {
  it('parses JSON as unknown', () => {
    expect(parseJsonUnknown('{"accountId":1}')).toEqual({ accountId: 1 });
  });

  it('accepts a complete OPML import message and rejects a missing feeds array', () => {
    expect(
      isMQOpmlImportMessage({
        accountId: 1,
        requestId: 'req-1',
        feeds: [{ feedUrl: 'https://example.com/feed.xml' }],
      })
    ).toBe(true);
    expect(isMQOpmlImportMessage({ accountId: 1, requestId: 'req-1' })).toBe(false);
  });

  it('accepts a complete Add by RSS message and rejects a missing request id', () => {
    expect(
      isMQAddByRSSMessage({
        accountId: 1,
        feedUrl: 'https://example.com/feed.xml',
        requestId: 'req-1',
      })
    ).toBe(true);
    expect(
      isMQAddByRSSMessage({
        accountId: 1,
        feedUrl: 'https://example.com/feed.xml',
      })
    ).toBe(false);
  });

  it('accepts an RSS parser message with a URL or Podcast Index id', () => {
    const options = {
      forceParse: false,
      onDemandParserEvent: {
        accountId: null,
        remoteParentPodcastIndexId: null,
        type: null,
      },
    };
    expect(isMQFeedMessage({ url: 'https://example.com/feed.xml', options })).toBe(true);
    expect(isMQFeedMessage({ podcast_index_id: 12, options })).toBe(true);
    expect(isMQFeedMessage({ options })).toBe(false);
  });
});

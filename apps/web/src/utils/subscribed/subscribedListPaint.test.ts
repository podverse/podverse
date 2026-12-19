import { describe, expect, it } from 'vitest';

import { channelListPaint, itemListEmptyWait } from './subscribedListPaint';

describe('channelListPaint', () => {
  it('is directory for browse even when feeds are not ready and the server page is empty', () => {
    expect(
      channelListPaint({
        subscribed: false,
        serverRowCount: 0,
        feedsReady: false,
        feedCount: 0,
        fullListReady: false,
      })
    ).toBe('directory');
  });

  it('waits when subscribed rows exist and feeds are not ready', () => {
    expect(
      channelListPaint({
        subscribed: true,
        serverRowCount: 2,
        feedsReady: false,
        feedCount: 0,
        fullListReady: false,
      })
    ).toBe('empty-wait');
  });

  it('paints the server page when feeds are ready and there are none', () => {
    expect(
      channelListPaint({
        subscribed: true,
        serverRowCount: 2,
        feedsReady: true,
        feedCount: 0,
        fullListReady: false,
      })
    ).toBe('server-page');
  });

  it('waits when feeds are ready and the full list is not', () => {
    expect(
      channelListPaint({
        subscribed: true,
        serverRowCount: 2,
        feedsReady: true,
        feedCount: 1,
        fullListReady: false,
      })
    ).toBe('empty-wait');
  });

  it('paints the final merge when feeds are ready and the full list is ready', () => {
    expect(
      channelListPaint({
        subscribed: true,
        serverRowCount: 2,
        feedsReady: true,
        feedCount: 1,
        fullListReady: true,
      })
    ).toBe('final-merge');
  });

  it('waits when the subscribed server page is empty and feeds are not ready', () => {
    expect(
      channelListPaint({
        subscribed: true,
        serverRowCount: 0,
        feedsReady: false,
        feedCount: 0,
        fullListReady: false,
      })
    ).toBe('empty-wait');
  });

  it('waits on an empty server page once feeds exist and the full list is not ready', () => {
    expect(
      channelListPaint({
        subscribed: true,
        serverRowCount: 0,
        feedsReady: true,
        feedCount: 1,
        fullListReady: false,
      })
    ).toBe('empty-wait');
  });

  it('paints the server page when the server page is empty, feeds are ready, and there are none', () => {
    expect(
      channelListPaint({
        subscribed: true,
        serverRowCount: 0,
        feedsReady: true,
        feedCount: 0,
        fullListReady: true,
      })
    ).toBe('server-page');
  });
});

describe('itemListEmptyWait', () => {
  const waiting = {
    subscribed: true,
    serverRowCount: 0,
    feedsReady: false,
    pageMixesStoredItems: true,
  };

  it('is true for a subscribed mixing page whose stored read is unfinished', () => {
    expect(itemListEmptyWait(waiting)).toBe(true);
  });

  it('is true when the server page already has rows', () => {
    expect(itemListEmptyWait({ ...waiting, serverRowCount: 3 })).toBe(true);
  });

  it('is false when the page does not mix stored items', () => {
    expect(itemListEmptyWait({ ...waiting, pageMixesStoredItems: false })).toBe(false);
  });

  it('is false when the scope is not subscribed', () => {
    expect(itemListEmptyWait({ ...waiting, subscribed: false })).toBe(false);
  });

  it('is false when the read is already ready', () => {
    expect(itemListEmptyWait({ ...waiting, feedsReady: true })).toBe(false);
  });
});

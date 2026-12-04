export type ChannelListPaint =
  'directory' | 'empty-wait' | 'server-page' | 'provisional-merge' | 'final-merge';

/**
 * Which rows a channel list paints.
 *
 * A filter term is not an input. The caller narrows the rows this chooses, and an active term
 * does not select the empty-wait spinner.
 */
export function channelListPaint(input: {
  subscribed: boolean;
  serverRowCount: number;
  feedsReady: boolean;
  feedCount: number;
  fullListReady: boolean;
}): ChannelListPaint {
  if (!input.subscribed) {
    return 'directory';
  }
  if (input.serverRowCount === 0 && !input.feedsReady) {
    return 'empty-wait';
  }
  if (input.feedsReady && input.feedCount > 0 && input.fullListReady) {
    return 'final-merge';
  }
  if (input.feedsReady && input.feedCount > 0 && !input.fullListReady) {
    return 'provisional-merge';
  }
  return 'server-page';
}

/** True only while a mixing page has no server rows and the stored read is unfinished. */
export function itemListEmptyWait(input: {
  subscribed: boolean;
  serverRowCount: number;
  feedsReady: boolean;
  pageMixesStoredItems: boolean;
}): boolean {
  return (
    input.subscribed &&
    input.pageMixesStoredItems &&
    input.serverRowCount === 0 &&
    !input.feedsReady
  );
}

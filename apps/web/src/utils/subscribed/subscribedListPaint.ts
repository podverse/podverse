export type ChannelListPaint =
  'directory' | 'empty-wait' | 'server-page' | 'provisional-merge' | 'final-merge';

/**
 * Which rows a channel list paints.
 *
 * A filter term is not an input. The caller narrows the rows this chooses, and an active term
 * does not select the empty-wait spinner.
 *
 * Signed-in lists that may mix Add by RSS wait until the stored read finishes, even when the
 * server page already has rows. When ready feeds exist, they also wait for the full subscribed
 * walk and then paint the final merge once. `provisional-merge` is unused: a provisional mix
 * would still reshuffle when the full list arrives.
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
  if (!input.feedsReady) {
    return 'empty-wait';
  }
  if (input.feedCount > 0 && !input.fullListReady) {
    return 'empty-wait';
  }
  if (input.feedCount > 0 && input.fullListReady) {
    return 'final-merge';
  }
  return 'server-page';
}

/**
 * True while a mixing page is still reading stored items. Server rows stay hidden until that
 * read finishes, so Add by RSS items do not insert into a list that already painted.
 */
export function itemListEmptyWait(input: {
  subscribed: boolean;
  serverRowCount: number;
  feedsReady: boolean;
  pageMixesStoredItems: boolean;
}): boolean {
  return input.subscribed && input.pageMixesStoredItems && !input.feedsReady;
}

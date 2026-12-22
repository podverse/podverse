import { describe, expect, it } from 'vitest';

import type { DTOItem } from '@podverse/helpers';
import { LiveItemStatusEnum } from '@podverse/helpers';

import { makeItem, makeLiveItem } from '../../../test/dtoFixtures';
import {
  filterEmbedCurrentlyLiveChannelItems,
  isEmbedItemCurrentlyLive,
} from '../resolveEmbedLiveItemStatus';

function createLiveItem(status: LiveItemStatusEnum): DTOItem {
  return makeItem({
    id: 1,
    id_text: 'live-item',
    live_item: makeLiveItem({
      live_item_status_id: status,
      live_item_status: { id: status },
    }),
  });
}

describe('resolveEmbedLiveItemStatus', () => {
  it('returns null for items without live_item', () => {
    const item = makeItem({ id: 1, id_text: 'episode' });

    expect(isEmbedItemCurrentlyLive(item)).toBe(false);
  });

  it('detects currently live items', () => {
    const item = createLiveItem(LiveItemStatusEnum.Live);

    expect(isEmbedItemCurrentlyLive(item)).toBe(true);
  });

  it('filters channel live items to currently live only', () => {
    const items = [
      createLiveItem(LiveItemStatusEnum.Live),
      createLiveItem(LiveItemStatusEnum.Pending),
      createLiveItem(LiveItemStatusEnum.Ended),
      makeItem({ id: 2, id_text: 'episode' }),
    ];

    expect(filterEmbedCurrentlyLiveChannelItems(items)).toHaveLength(1);
    expect(filterEmbedCurrentlyLiveChannelItems(items)[0]?.id_text).toBe('live-item');
  });
});

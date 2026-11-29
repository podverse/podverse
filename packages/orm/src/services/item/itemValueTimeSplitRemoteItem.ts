import type { ItemValueTimeSplit } from '@orm/entities/item/itemValueTimeSplit.js';
import { ItemValueTimeSplitRemoteItem } from '@orm/entities/item/itemValueTimeSplitRemoteItem.js';
import { BaseRemoteItemsService } from '@orm/services/base/baseRemoteItemsService.js';
import type { EntityManager } from 'typeorm';

import type { RemoteItemDto } from '@podverse/helpers';

export class ItemValueTimeSplitRemoteItemService extends BaseRemoteItemsService<
  ItemValueTimeSplitRemoteItem,
  'item_value_time_split'
> {
  constructor(transactionalEntityManager?: EntityManager) {
    super(ItemValueTimeSplitRemoteItem, 'item_value_time_split', transactionalEntityManager);
  }

  async update(
    item_value_time_split: ItemValueTimeSplit,
    dto: RemoteItemDto
  ): Promise<ItemValueTimeSplitRemoteItem> {
    // This split has one remote item. That row is the remote item, and item_guid is a field on it.
    const [existing] = await this._getAll(item_value_time_split);
    if (existing) {
      return super._update(item_value_time_split, [], dto, undefined, existing);
    }
    return super.update(item_value_time_split, dto);
  }

  async deleteAll(item_value_time_split: ItemValueTimeSplit): Promise<void> {
    return super._deleteAll(item_value_time_split);
  }
}

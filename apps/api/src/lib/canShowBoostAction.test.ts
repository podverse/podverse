import { describe, expect, it } from 'vitest';

import { attachCanShowBoostAction } from './canShowBoostAction.js';

describe('attachCanShowBoostAction', () => {
  it('sets the flag from already-loaded lightning values without a query', async () => {
    const channel = {
      channel_meta_boost: null,
      channel_values: [
        {
          channel_value_recipients: [],
          id: 1,
          method: 'keysend',
          suggested: null,
          type: 'lightning',
        },
      ],
      id: 1,
      podcast_guid: null,
    };

    await attachCanShowBoostAction({ channels: [channel] });

    expect(channel.can_show_boost_action).toBe(true);
    expect(channel.channel_values).toHaveLength(1);
  });

  it('sets the flag false when loaded values have no known rail and no MetaBoost', async () => {
    const channel = {
      channel_meta_boost: null,
      channel_values: [],
      id: 2,
      podcast_guid: null,
    };

    await attachCanShowBoostAction({ channels: [channel] });

    expect(channel.can_show_boost_action).toBe(false);
  });

  it('sets the flag on an item nested channel from loaded values', async () => {
    const channel = {
      channel_meta_boost: { node: 'https://example.com/mb', standard: 'mbrss-v1' },
      channel_values: [
        {
          channel_value_recipients: [],
          id: 1,
          method: 'custom',
          suggested: null,
          type: 'custom',
        },
      ],
      id: 3,
      podcast_guid: 'guid',
    };

    await attachCanShowBoostAction({ items: [{ channel }] });

    expect(channel.can_show_boost_action).toBe(true);
  });

  it('sets the item flag from loaded channel lightning values when item values are empty', async () => {
    const item = {
      channel: {
        channel_meta_boost: null,
        channel_values: [
          {
            channel_value_recipients: [],
            id: 1,
            method: 'keysend',
            suggested: null,
            type: 'lightning',
          },
        ],
        id: 4,
        podcast_guid: null,
      },
      channel_id: 4,
      guid: 'item-guid',
      id: 10,
      item_values: [],
    };

    await attachCanShowBoostAction({ items: [item] });

    expect(item.can_show_boost_action).toBe(true);
  });

  it('sets the item flag from loaded item lightning values when the channel has none', async () => {
    const item = {
      channel: {
        channel_meta_boost: null,
        channel_values: [],
        id: 5,
        podcast_guid: null,
      },
      channel_id: 5,
      guid: 'item-guid',
      id: 11,
      item_values: [{ method: 'keysend', type: 'lightning' }],
    };

    await attachCanShowBoostAction({ items: [item] });

    expect(item.can_show_boost_action).toBe(true);
  });

  it('sets the item flag false when loaded item and channel values have no known rail', async () => {
    const item = {
      channel: {
        channel_meta_boost: null,
        channel_values: [],
        id: 6,
        podcast_guid: null,
      },
      channel_id: 6,
      guid: 'item-guid',
      id: 12,
      item_values: [],
    };

    await attachCanShowBoostAction({ items: [item] });

    expect(item.can_show_boost_action).toBe(false);
  });

  it('uses a separately passed channel when the item has no nested channel', async () => {
    const channel = {
      channel_meta_boost: null,
      channel_values: [
        {
          channel_value_recipients: [],
          id: 1,
          method: 'keysend',
          suggested: null,
          type: 'lightning',
        },
      ],
      id: 7,
      podcast_guid: null,
    };
    const item = {
      channel_id: 7,
      guid: 'item-guid',
      id: 13,
      item_values: [],
    };

    await attachCanShowBoostAction({ channels: [channel], items: [item] });

    expect(item.can_show_boost_action).toBe(true);
  });
});

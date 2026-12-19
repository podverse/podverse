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
});

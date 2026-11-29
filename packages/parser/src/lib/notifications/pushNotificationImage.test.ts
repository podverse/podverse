import { describe, expect, it } from 'vitest';

import { selectPushNotificationImageUrl } from './pushNotificationImage.js';

const origin =
  'https://images.example/episode.jpg?auto=format,compress';
const itemShrunk = 'https://cdn.example/images/item/1/hash-w400-cabc.jpg';
const channelShrunk = 'https://cdn.example/images/channel/6/hash-w400-cdef.jpg';
const itemWebp = 'https://cdn.example/images/item/1/hash-w400-cabc.webp';

describe('selectPushNotificationImageUrl', () => {
  it('uses a shrunk item image ahead of a shrunk channel image', () => {
    expect(
      selectPushNotificationImageUrl(
        [
          { url: origin, image_width_size: null, is_resized: false },
          { url: itemShrunk, image_width_size: 400, is_resized: true },
        ],
        [{ url: channelShrunk, image_width_size: 400, is_resized: true }]
      )
    ).toBe(itemShrunk);
  });

  it('uses a shrunk channel image when the item image is only an origin URL', () => {
    expect(
      selectPushNotificationImageUrl(
        [{ url: origin, image_width_size: null, is_resized: false }],
        [
          { url: origin, image_width_size: null, is_resized: false },
          { url: channelShrunk, image_width_size: 400, is_resized: true },
        ]
      )
    ).toBe(channelShrunk);
  });

  it('skips a shrunk WebP and uses the next compatible image', () => {
    expect(
      selectPushNotificationImageUrl(
        [{ url: itemWebp, image_width_size: 400, is_resized: true }],
        [{ url: channelShrunk, image_width_size: 400, is_resized: true }]
      )
    ).toBe(channelShrunk);
  });

  it('returns null when no shrunk JPEG, PNG, or GIF exists', () => {
    expect(
      selectPushNotificationImageUrl(
        [{ url: origin, image_width_size: 3000, is_resized: false }],
        [{ url: itemWebp, image_width_size: 400, is_resized: true }]
      )
    ).toBeNull();
  });
});

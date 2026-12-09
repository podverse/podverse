import { describe, expect, it } from 'vitest';

import { advanceCoverAttempt } from './coverImageDisplay';
import { itemDetailArtwork } from './itemDetailArtworkUri';

const itemList = 'https://cdn.example.com/item-list.jpg';
const itemHero = 'https://example.com/item-hero.jpg';
const showList = 'https://cdn.example.com/show-list.jpg';
const showHero = 'https://example.com/show.jpg';

const itemImages = [
  { url: itemList, image_width_size: 224, is_resized: true },
  { url: itemHero, image_width_size: 1400, is_resized: false },
];

const channelImages = [{ url: showHero, image_width_size: 1400, is_resized: false }];

describe('itemDetailArtwork', () => {
  it('keeps a success inside the item picture and tries the show only after an error', () => {
    const artwork = itemDetailArtwork(itemImages, channelImages, 400, itemList);

    expect(artwork.urls[0]).toBe(itemList);
    expect(artwork.urls).toContain(showHero);
    expect(artwork.sharpenCount).toBeGreaterThan(0);
    expect(artwork.sharpenCount).toBeLessThan(artwork.urls.length);
    expect(artwork.urls.slice(0, artwork.sharpenCount)).not.toContain(showHero);
    expect(artwork.urls[artwork.sharpenCount]).toBe(showHero);

    const lastItemIndex = artwork.sharpenCount - 1;
    expect(
      advanceCoverAttempt({
        event: 'load',
        index: lastItemIndex,
        sharpenCount: artwork.sharpenCount,
        trySharperUrls: true,
        urlCount: artwork.urls.length,
      })
    ).toBe(artwork.urls.length);
    expect(
      advanceCoverAttempt({
        event: 'error',
        index: lastItemIndex,
        sharpenCount: artwork.sharpenCount,
        trySharperUrls: true,
        urlCount: artwork.urls.length,
      })
    ).toBe(artwork.sharpenCount);
  });

  it('treats a header with no item image as one channel picture', () => {
    const artwork = itemDetailArtwork(
      null,
      [
        { url: showList, image_width_size: 224, is_resized: true },
        { url: showHero, image_width_size: 1400, is_resized: false },
      ],
      400,
      showList
    );

    expect(artwork.urls[0]).toBe(showList);
    expect(artwork.urls).toContain(showHero);
    expect(artwork.sharpenCount).toBe(artwork.urls.length);
  });
});

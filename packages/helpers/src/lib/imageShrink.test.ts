import { describe, expect, it } from 'vitest';

import { sha256Hex } from './hash.js';
import {
  isShrinkEligibleImageUrl,
  keepResizedUrlForSources,
  SHRINK_ELIGIBLE_IMAGE_EXTENSIONS,
  staleResizedRowIds,
} from './imageShrink.js';

const currentSource = 'https://noagendaassets.com/enc/1793324563.294_na-1916-art-feed.jpg';
const previousSource = 'https://noagendaassets.com/enc/1792966763.533_na-1915-art-feed.jpg';

function shrinkThumb(sourceUrl: string): string {
  const hash = sha256Hex(sourceUrl);
  return `https://cdn.example.com/images/channel/3248/${hash}-w400-c081e0b6dfd31a613.webp`;
}

describe('SHRINK_ELIGIBLE_IMAGE_EXTENSIONS', () => {
  it('contains only static raster extensions used by shrink pipeline', () => {
    expect(SHRINK_ELIGIBLE_IMAGE_EXTENSIONS).toEqual(['png', 'jpg', 'jpeg', 'webp']);
  });
});

describe('isShrinkEligibleImageUrl', () => {
  it('returns true for shrink-eligible extensions', () => {
    expect(isShrinkEligibleImageUrl('https://example.com/a.jpg')).toBe(true);
    expect(isShrinkEligibleImageUrl('https://example.com/a.jpeg')).toBe(true);
    expect(isShrinkEligibleImageUrl('https://example.com/a.png')).toBe(true);
    expect(isShrinkEligibleImageUrl('https://example.com/a.webp?x=1')).toBe(true);
  });

  it('returns false for gif and non-image urls', () => {
    expect(isShrinkEligibleImageUrl('https://example.com/a.gif')).toBe(false);
    expect(isShrinkEligibleImageUrl('https://example.com/a.svg')).toBe(false);
    expect(isShrinkEligibleImageUrl('https://example.com/no-extension')).toBe(false);
  });
});

describe('keepResizedUrlForSources', () => {
  it('drops a shrink thumb of a source URL that left the set and keeps the current one', () => {
    expect(keepResizedUrlForSources(shrinkThumb(previousSource), [currentSource])).toBe(false);
    expect(keepResizedUrlForSources(shrinkThumb(currentSource), [currentSource])).toBe(true);
  });

  it('keeps a resized URL that is not a shrink key', () => {
    expect(
      keepResizedUrlForSources('https://cdn.example.com/images/channel/1/manual.webp', [
        currentSource,
      ])
    ).toBe(true);
  });

  it('drops a shrink thumb when no source URLs remain', () => {
    expect(keepResizedUrlForSources(shrinkThumb(currentSource), [])).toBe(false);
  });

  it('keeps the thumb when any current source URL matches', () => {
    expect(
      keepResizedUrlForSources(shrinkThumb(previousSource), [currentSource, previousSource])
    ).toBe(true);
  });
});

describe('staleResizedRowIds', () => {
  it('selects shrink rows whose source left and skips a row with no parent', () => {
    const ids = staleResizedRowIds(
      [
        { id: 10, url: shrinkThumb(previousSource), parentId: 3248 },
        { id: 11, url: shrinkThumb(currentSource), parentId: 3248 },
        { id: 12, url: shrinkThumb(previousSource), parentId: null },
      ],
      new Map([[3248, [currentSource]]])
    );
    expect(ids).toEqual([10]);
  });
});

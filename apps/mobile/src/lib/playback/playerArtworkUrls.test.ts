import { describe, expect, it } from 'vitest';

import { playerArtworkUrlList } from './playerArtworkUrls';

const episode = { url: 'https://cdn.example.com/episode.jpg', image_width_size: null };
const show = { url: 'https://cdn.example.com/show.jpg', image_width_size: 1400 };

describe('playerArtworkUrlList', () => {
  it('tries the episode image before the show image', () => {
    const urls = playerArtworkUrlList({
      channelImages: [show],
      includeChapterImage: false,
      itemImages: [episode],
      role: 'list',
    });

    expect(urls[0]).toBe(episode.url);
    expect(urls).toContain(show.url);
    expect(urls.indexOf(episode.url)).toBeLessThan(urls.indexOf(show.url));
  });

  it('uses the show image when the episode image is not a usable file', () => {
    const urls = playerArtworkUrlList({
      channelImages: [show],
      includeChapterImage: false,
      itemImages: [{ url: 'https://cdn.example.com/episode', image_width_size: null }],
      role: 'list',
    });

    expect(urls[0]).toBe(show.url);
  });

  it('returns no urls when neither image is usable', () => {
    expect(
      playerArtworkUrlList({
        channelImages: [],
        includeChapterImage: false,
        itemImages: [],
        role: 'hero',
      })
    ).toEqual([]);
  });

  it('puts a chapter image ahead of the episode and show images', () => {
    const chapter = 'https://cdn.example.com/chapter.png';
    const urls = playerArtworkUrlList({
      channelImages: [show],
      chapterImageUrl: chapter,
      includeChapterImage: true,
      itemImages: [episode],
      role: 'hero',
    });

    expect(urls[0]).toBe(chapter);
    expect(urls).toContain(episode.url);
    expect(urls).toContain(show.url);
  });
});

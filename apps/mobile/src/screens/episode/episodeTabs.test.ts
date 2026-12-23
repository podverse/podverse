import { describe, expect, it } from 'vitest';

import { resolveEpisodeTabForItem, resolveEpisodeTabs } from './episodeTabs';

const ALWAYS_ON = ['summary', 'clips'] as const;

describe('resolveEpisodeTabs', () => {
  it('omits Summary when the notes are known to be empty', () => {
    expect(resolveEpisodeTabs({ episode: null, previewFlags: null, summary: 'hide' })).toEqual([
      'clips',
    ]);
  });
  it('offers Summary and Clips before any evidence tabs', () => {
    expect(resolveEpisodeTabs({ episode: null, previewFlags: null })).toEqual([...ALWAYS_ON]);
  });

  it('omits Clips when the item is a live item', () => {
    expect(
      resolveEpisodeTabs({
        episode: { live_item: { id: 1 } },
        previewFlags: null,
      })
    ).toEqual(['summary']);
  });

  it('keeps Clips when live_item is null', () => {
    expect(
      resolveEpisodeTabs({
        episode: { live_item: null },
        previewFlags: null,
      })
    ).toEqual([...ALWAYS_ON]);
  });

  it('seeds evidence tabs from cache and keeps them last', () => {
    expect(
      resolveEpisodeTabs({
        episode: null,
        previewFlags: {
          hasChapters: true,
          hasFunding: false,
          hasPeople: true,
          hasSoundbites: true,
          hasTranscript: true,
        },
      })
    ).toEqual(['summary', 'clips', 'chapters', 'soundbites', 'transcript', 'people']);
  });

  it('keeps Funding last when the item has funding rows', () => {
    expect(
      resolveEpisodeTabs({
        episode: {
          item_fundings: [{ id: 1 }],
        },
        previewFlags: null,
      })
    ).toEqual(['summary', 'clips', 'funding']);
  });

  it('offers Funding when the item has none but its channel publishes funding links', () => {
    expect(
      resolveEpisodeTabs({
        channelFundings: [{ id: 1, url: 'https://example.com/support' }],
        episode: {
          item_fundings: [],
        },
        previewFlags: null,
      })
    ).toEqual(['summary', 'clips', 'funding']);
  });

  it('lets the item DTO override cached evidence', () => {
    expect(
      resolveEpisodeTabs({
        episode: {
          item_soundbites: [],
          item_transcripts: [{ url: 'https://example.com/t' }],
        },
        previewFlags: {
          hasChapters: true,
          hasFunding: false,
          hasPeople: false,
          hasSoundbites: true,
          hasTranscript: false,
        },
      })
    ).toEqual(['summary', 'clips', 'transcript']);
  });

  it('keeps People after Funding when the item has both', () => {
    expect(
      resolveEpisodeTabs({
        episode: {
          item_fundings: [{ id: 1 }],
          item_persons: [{ id: 2 }],
        },
        previewFlags: null,
      })
    ).toEqual(['summary', 'clips', 'funding', 'people']);
  });
});

describe('resolveEpisodeTabForItem', () => {
  it('keeps the selected tab when this item supports it', () => {
    expect(
      resolveEpisodeTabForItem({
        selectedTab: 'chapters',
        supportedTabs: ['summary', 'clips', 'chapters'],
      })
    ).toBe('chapters');
  });

  it('falls back to the first offered tab when the selected tab is not available', () => {
    expect(
      resolveEpisodeTabForItem({
        selectedTab: 'transcript',
        supportedTabs: ['summary', 'clips'],
      })
    ).toBe('summary');
    expect(
      resolveEpisodeTabForItem({
        selectedTab: 'summary',
        supportedTabs: ['clips'],
      })
    ).toBe('clips');
  });
});

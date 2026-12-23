import type { ItemSectionChromeFlags } from '../../lib/sectionChromeFlags';
import type { EpisodeTab } from '../../prefs/detailListPrefs';
import { DEFAULT_EPISODE_TAB, EPISODE_TABS } from '../../prefs/detailListPrefs';

export const EPISODE_TAB_LABEL_KEYS: Record<EpisodeTab, string> = {
  chapters: 'info.chapter.chapters',
  clips: 'features.clip.clips',
  funding: 'info.funding',
  people: 'info.people.people',
  soundbites: 'info.soundbite.official_clips',
  summary: 'info.summary.summary',
  transcript: 'info.transcript.transcript',
};

export type EpisodeTabItem = {
  item_chapters_feed?: unknown;
  item_fundings?: readonly unknown[] | null;
  item_persons?: readonly unknown[] | null;
  item_soundbites?: readonly unknown[] | null;
  item_transcripts?: readonly unknown[] | null;
  /** Present on a livestream. A regular episode leaves it null. */
  live_item?: unknown;
};

const ALWAYS_ON_EPISODE_TABS: ReadonlySet<EpisodeTab> = new Set(['clips']);

export const itemHasChapters = (item: EpisodeTabItem): boolean => {
  return item.item_chapters_feed !== null && item.item_chapters_feed !== undefined;
};

export const itemHasSoundbites = (item: EpisodeTabItem): boolean => {
  return (item.item_soundbites?.length ?? 0) > 0;
};

export const itemHasTranscript = (item: EpisodeTabItem): boolean => {
  return (item.item_transcripts?.length ?? 0) > 0;
};

export const itemHasFunding = (item: EpisodeTabItem): boolean => {
  return (item.item_fundings?.length ?? 0) > 0;
};

export const itemHasPeople = (item: EpisodeTabItem): boolean => {
  return (item.item_persons?.length ?? 0) > 0;
};

/** Section chips this pane can seed. Boosts is chosen by the screen that owns the chip row. */
export type EpisodePanePreviewFlags = Omit<ItemSectionChromeFlags, 'hasBoosts'>;

export const itemSectionFlagsFromDto = (item: EpisodeTabItem): EpisodePanePreviewFlags => {
  return {
    hasChapters: itemHasChapters(item),
    hasFunding: itemHasFunding(item),
    hasPeople: itemHasPeople(item),
    hasSoundbites: itemHasSoundbites(item),
    hasTranscript: itemHasTranscript(item),
  };
};

/**
 * Clips is offered for a regular item. A live item omits it, because a livestream is not a
 * downloadable item and never has listener clips. Summary is offered unless this item's notes
 * are known to be empty. Chapters, official clips, and transcript sit after those and appear
 * from cached evidence until the item DTO confirms them. Funding follows when this item or its
 * channel has funding links. People is last, and only when this item has people.
 */
export const resolveEpisodeTabs = ({
  channelFundings,
  episode,
  previewFlags,
  summary = 'show',
}: {
  channelFundings?: readonly unknown[] | null;
  episode: EpisodeTabItem | null;
  previewFlags: EpisodePanePreviewFlags | null;
  summary?: 'hide' | 'pending' | 'show';
}): EpisodeTab[] => {
  const offersClips =
    episode === null || episode.live_item === null || episode.live_item === undefined;
  const hasChapters =
    episode !== null ? itemHasChapters(episode) : previewFlags?.hasChapters === true;
  const hasSoundbites =
    episode !== null ? itemHasSoundbites(episode) : previewFlags?.hasSoundbites === true;
  const hasTranscript =
    episode !== null ? itemHasTranscript(episode) : previewFlags?.hasTranscript === true;
  const hasItemFunding =
    episode !== null ? itemHasFunding(episode) : previewFlags?.hasFunding === true;
  const hasFunding = hasItemFunding || (channelFundings?.length ?? 0) > 0;
  const hasPeople = episode !== null ? itemHasPeople(episode) : previewFlags?.hasPeople === true;

  return EPISODE_TABS.filter((tab) => {
    if (tab === 'summary') {
      return summary !== 'hide';
    }
    if (ALWAYS_ON_EPISODE_TABS.has(tab)) {
      return offersClips;
    }
    if (tab === 'chapters') {
      return hasChapters;
    }
    if (tab === 'soundbites') {
      return hasSoundbites;
    }
    if (tab === 'transcript') {
      return hasTranscript;
    }
    if (tab === 'funding') {
      return hasFunding;
    }
    if (tab === 'people') {
      return hasPeople;
    }
    return false;
  });
};

export const resolveEpisodeTabForItem = ({
  selectedTab,
  supportedTabs,
}: {
  selectedTab: EpisodeTab;
  supportedTabs: readonly EpisodeTab[];
}): EpisodeTab => {
  return supportedTabs.includes(selectedTab)
    ? selectedTab
    : (supportedTabs[0] ?? DEFAULT_EPISODE_TAB);
};

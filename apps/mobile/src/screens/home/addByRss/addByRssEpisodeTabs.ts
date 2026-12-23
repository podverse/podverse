import type { EpisodeTab } from '../../../prefs/detailListPrefs';
import { EPISODE_TABS } from '../../../prefs/detailListPrefs';

/** The episode-page chips an Add by RSS item can have; the others need catalog data. */
export type AddByRssEpisodeTab = Extract<
  EpisodeTab,
  'chapters' | 'funding' | 'people' | 'summary' | 'transcript'
>;

const isAddByRssEpisodeTab = (tab: EpisodeTab): tab is AddByRssEpisodeTab =>
  tab === 'chapters' ||
  tab === 'funding' ||
  tab === 'people' ||
  tab === 'summary' ||
  tab === 'transcript';

/** Chips for one Add by RSS item, in the episode page's order. Summary leads when the item has notes. */
export const resolveAddByRssEpisodeTabs = (input: {
  hasChapters: boolean;
  hasFunding: boolean;
  hasPeople: boolean;
  hasSummary?: boolean;
  hasTranscript: boolean;
}): AddByRssEpisodeTab[] =>
  EPISODE_TABS.filter(isAddByRssEpisodeTab).filter((tab) => {
    switch (tab) {
      case 'summary':
        return input.hasSummary !== false;
      case 'chapters':
        return input.hasChapters;
      case 'funding':
        return input.hasFunding;
      case 'transcript':
        return input.hasTranscript;
      case 'people':
        return input.hasPeople;
      default: {
        const unexpected: never = tab;
        return unexpected;
      }
    }
  });

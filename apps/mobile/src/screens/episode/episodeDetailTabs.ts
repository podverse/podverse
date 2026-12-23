import { insertBoostsChip } from '../../lib/boost/insertBoostsChip';
import type { ItemSectionChromeFlags } from '../../lib/sectionChromeFlags';
import type { EpisodeTab } from '../../prefs/detailListPrefs';
import type { EpisodeTabItem } from './episodeTabs';
import { resolveEpisodeTabs } from './episodeTabs';

export type EpisodeDetailTab = EpisodeTab | 'boosts';

/**
 * Episode chips, with Boosts immediately before Funding when this item can show the public list.
 */
export const resolveEpisodeDetailTabs = (input: {
  channelFundings?: readonly unknown[] | null;
  episode: EpisodeTabItem | null;
  previewFlags: ItemSectionChromeFlags | null;
  hasBoosts: boolean;
  summary?: 'hide' | 'pending' | 'show';
}): EpisodeDetailTab[] => insertBoostsChip(resolveEpisodeTabs(input), input.hasBoosts, 'funding');

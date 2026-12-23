import type { TrackTab } from '../../../prefs/detailListPrefs';
import { TRACK_TABS } from '../../../prefs/detailListPrefs';

/** The track-page chips an Add by RSS item can have. */
export type AddByRssTrackTab = Extract<TrackTab, 'funding' | 'people' | 'summary' | 'transcript'>;

const isAddByRssTrackTab = (tab: TrackTab): tab is AddByRssTrackTab =>
  tab === 'funding' || tab === 'people' || tab === 'summary' || tab === 'transcript';

/** Chips for one Add by RSS track, in the track page's order. Summary leads when the track has notes. */
export const resolveAddByRssTrackTabs = (input: {
  hasFunding: boolean;
  hasPeople: boolean;
  hasSummary?: boolean;
  hasTranscript: boolean;
}): AddByRssTrackTab[] =>
  TRACK_TABS.filter(isAddByRssTrackTab).filter((tab) => {
    switch (tab) {
      case 'summary':
        return input.hasSummary !== false;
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

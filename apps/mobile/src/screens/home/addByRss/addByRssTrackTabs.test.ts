import { describe, expect, it } from 'vitest';

import { resolveAddByRssTrackTabs } from './addByRssTrackTabs';

describe('resolveAddByRssTrackTabs', () => {
  it('offers Summary when the track has no people and no transcript', () => {
    expect(
      resolveAddByRssTrackTabs({ hasFunding: false, hasPeople: false, hasTranscript: false })
    ).toEqual(['summary']);
  });

  it('offers Summary, Lyrics, Funding, and People in track order', () => {
    expect(
      resolveAddByRssTrackTabs({ hasFunding: true, hasPeople: true, hasTranscript: true })
    ).toEqual(['summary', 'transcript', 'funding', 'people']);
  });

  it('offers Summary and People when the track has no transcript', () => {
    expect(
      resolveAddByRssTrackTabs({ hasFunding: false, hasPeople: true, hasTranscript: false })
    ).toEqual(['summary', 'people']);
  });

  it('omits Summary when the track has no notes', () => {
    expect(
      resolveAddByRssTrackTabs({
        hasFunding: false,
        hasPeople: true,
        hasSummary: false,
        hasTranscript: false,
      })
    ).toEqual(['people']);
  });
});

import { describe, expect, it } from 'vitest';

import {
  type AutoDownloadGlobals,
  autoDownloadOverrideIsCustom,
  countInheritedAutoDownloadChanges,
  DEFAULT_AUTO_DOWNLOAD_BACKFILL_COUNT,
  EMPTY_AUTO_DOWNLOAD_OVERRIDE,
  resolveAutoDownloadSettings,
} from './autoDownloadSettings';

const globals = (overrides: Partial<AutoDownloadGlobals> = {}): AutoDownloadGlobals => ({
  masterEnabled: true,
  podcastsEnabled: true,
  musicEnabled: false,
  preferredFormat: 'audio',
  allowAudio: true,
  allowVideo: false,
  allowCellular: false,
  backfillEnabled: true,
  backfillCount: DEFAULT_AUTO_DOWNLOAD_BACKFILL_COUNT,
  downloadAlbumOnSubscribe: true,
  ...overrides,
});

describe('resolveAutoDownloadSettings', () => {
  it('keeps inherited podcasts on and albums off when the master switch is on', () => {
    const podcast = resolveAutoDownloadSettings(globals(), null, 'podcasts');
    const album = resolveAutoDownloadSettings(globals(), null, 'albums');
    expect(podcast.enabled).toBe(true);
    expect(podcast.inherited.enabled).toBe(true);
    expect(album.enabled).toBe(false);
  });

  it('turns inherited channels off when the master switch is off', () => {
    const podcast = resolveAutoDownloadSettings(
      globals({ masterEnabled: false }),
      null,
      'podcasts'
    );
    expect(podcast.enabled).toBe(false);
  });

  it('lets a channel override beat the global default', () => {
    const album = resolveAutoDownloadSettings(
      globals(),
      { ...EMPTY_AUTO_DOWNLOAD_OVERRIDE, enabled: true },
      'albums'
    );
    expect(album.enabled).toBe(true);
    expect(album.inherited.enabled).toBe(false);
  });

  it('locks the preferred format on and uses the other format as fallback', () => {
    const resolved = resolveAutoDownloadSettings(
      globals({ preferredFormat: 'video', allowAudio: true, allowVideo: false }),
      null,
      'podcasts'
    );
    expect(resolved.allowVideo).toBe(true);
    expect(resolved.allowAudio).toBe(true);
  });

  it('never enables auto download for an artist channel', () => {
    const artist = resolveAutoDownloadSettings(
      globals({ musicEnabled: true }),
      { ...EMPTY_AUTO_DOWNLOAD_OVERRIDE, enabled: true },
      'artists'
    );
    expect(artist.enabled).toBe(false);
  });
});

describe('autoDownloadOverrideIsCustom', () => {
  it('is false when every column inherits', () => {
    expect(autoDownloadOverrideIsCustom(null)).toBe(false);
    expect(autoDownloadOverrideIsCustom(EMPTY_AUTO_DOWNLOAD_OVERRIDE)).toBe(false);
  });

  it('is true when any column is set', () => {
    expect(
      autoDownloadOverrideIsCustom({ ...EMPTY_AUTO_DOWNLOAD_OVERRIDE, allowCellular: true })
    ).toBe(true);
  });
});

describe('countInheritedAutoDownloadChanges', () => {
  it('counts inherited podcasts and albums whose resolved settings would change', () => {
    const counts = countInheritedAutoDownloadChanges(
      [
        { channelKind: 'podcasts', override: EMPTY_AUTO_DOWNLOAD_OVERRIDE },
        { channelKind: 'albums', override: EMPTY_AUTO_DOWNLOAD_OVERRIDE },
        {
          channelKind: 'podcasts',
          override: { ...EMPTY_AUTO_DOWNLOAD_OVERRIDE, enabled: false },
        },
        { channelKind: 'artists', override: EMPTY_AUTO_DOWNLOAD_OVERRIDE },
      ],
      globals({ masterEnabled: false }),
      globals({ masterEnabled: true })
    );
    expect(counts).toEqual({ albums: 0, podcasts: 1 });
  });
});

/**
 * Pure auto-download settings. A null override means the channel follows the matching global.
 * No I/O, so the resolver stays unit-testable in node.
 */

export type AutoDownloadChannelKind = 'podcasts' | 'albums' | 'artists';

export type AutoDownloadPreferredFormat = 'audio' | 'video';

export type AutoDownloadGlobals = {
  masterEnabled: boolean;
  podcastsEnabled: boolean;
  musicEnabled: boolean;
  preferredFormat: AutoDownloadPreferredFormat;
  allowAudio: boolean;
  allowVideo: boolean;
  allowCellular: boolean;
  backfillEnabled: boolean;
  backfillCount: number;
  downloadAlbumOnSubscribe: boolean;
};

export type AutoDownloadChannelOverride = {
  enabled: boolean | null;
  allowCellular: boolean | null;
  preferredFormat: AutoDownloadPreferredFormat | null;
  allowAudio: boolean | null;
  allowVideo: boolean | null;
  backfillCount: number | null;
  downloadAlbumOnSubscribe: boolean | null;
};

export type ResolvedAutoDownloadSettings = {
  enabled: boolean;
  allowCellular: boolean;
  preferredFormat: AutoDownloadPreferredFormat;
  allowAudio: boolean;
  allowVideo: boolean;
  backfillEnabled: boolean;
  backfillCount: number;
  downloadAlbumOnSubscribe: boolean;
  inherited: {
    enabled: boolean;
    allowCellular: boolean;
    preferredFormat: boolean;
    allowAudio: boolean;
    allowVideo: boolean;
    backfillCount: boolean;
    downloadAlbumOnSubscribe: boolean;
  };
};

export const DEFAULT_AUTO_DOWNLOAD_MASTER = false;
export const DEFAULT_AUTO_DOWNLOAD_PODCASTS = true;
export const DEFAULT_AUTO_DOWNLOAD_MUSIC = false;
export const DEFAULT_AUTO_DOWNLOAD_PREFERRED_FORMAT: AutoDownloadPreferredFormat = 'audio';
export const DEFAULT_AUTO_DOWNLOAD_ALLOW_AUDIO = true;
export const DEFAULT_AUTO_DOWNLOAD_ALLOW_VIDEO = false;
export const DEFAULT_AUTO_DOWNLOAD_BACKFILL_ENABLED = true;
export const DEFAULT_AUTO_DOWNLOAD_BACKFILL_COUNT = 1;
export const AUTO_DOWNLOAD_BACKFILL_COUNT_MIN = 1;
export const AUTO_DOWNLOAD_BACKFILL_COUNT_MAX = 20;
export const DEFAULT_AUTO_DOWNLOAD_ALBUM_ON_SUBSCRIBE = true;

export const EMPTY_AUTO_DOWNLOAD_OVERRIDE: AutoDownloadChannelOverride = {
  enabled: null,
  allowCellular: null,
  preferredFormat: null,
  allowAudio: null,
  allowVideo: null,
  backfillCount: null,
  downloadAlbumOnSubscribe: null,
};

export const clampAutoDownloadBackfillCount = (value: number): number => {
  if (!Number.isFinite(value)) {
    return DEFAULT_AUTO_DOWNLOAD_BACKFILL_COUNT;
  }
  const rounded = Math.round(value);
  if (rounded < AUTO_DOWNLOAD_BACKFILL_COUNT_MIN) {
    return AUTO_DOWNLOAD_BACKFILL_COUNT_MIN;
  }
  if (rounded > AUTO_DOWNLOAD_BACKFILL_COUNT_MAX) {
    return AUTO_DOWNLOAD_BACKFILL_COUNT_MAX;
  }
  return rounded;
};

export const normalizeFormatToggles = (params: {
  preferredFormat: AutoDownloadPreferredFormat;
  allowAudio: boolean;
  allowVideo: boolean;
}): { allowAudio: boolean; allowVideo: boolean } => {
  if (params.preferredFormat === 'audio') {
    return { allowAudio: true, allowVideo: params.allowVideo };
  }
  return { allowAudio: params.allowAudio, allowVideo: true };
};

const inheritBoolean = (override: boolean | null, globalValue: boolean): boolean =>
  override === null ? globalValue : override;

/**
 * Effective settings for one channel. Artists never auto-download; their pane only offers
 * download-all and delete-all. When the master switch is off, inherited channels stay off.
 */
export const resolveAutoDownloadSettings = (
  globals: AutoDownloadGlobals,
  override: AutoDownloadChannelOverride | null,
  channelKind: AutoDownloadChannelKind
): ResolvedAutoDownloadSettings => {
  const row = override ?? EMPTY_AUTO_DOWNLOAD_OVERRIDE;
  const preferredFormat = row.preferredFormat ?? globals.preferredFormat;
  const formats = normalizeFormatToggles({
    preferredFormat,
    allowAudio: inheritBoolean(row.allowAudio, globals.allowAudio),
    allowVideo: inheritBoolean(row.allowVideo, globals.allowVideo),
  });
  const kindDefault =
    channelKind === 'podcasts'
      ? globals.podcastsEnabled
      : channelKind === 'albums'
        ? globals.musicEnabled
        : false;
  const inheritedEnabled = globals.masterEnabled && kindDefault;
  const enabled = channelKind === 'artists' ? false : inheritBoolean(row.enabled, inheritedEnabled);
  const backfillCount =
    row.backfillCount === null
      ? clampAutoDownloadBackfillCount(globals.backfillCount)
      : clampAutoDownloadBackfillCount(row.backfillCount);

  return {
    enabled,
    allowCellular: inheritBoolean(row.allowCellular, globals.allowCellular),
    preferredFormat,
    allowAudio: formats.allowAudio,
    allowVideo: formats.allowVideo,
    backfillEnabled: globals.backfillEnabled,
    backfillCount,
    downloadAlbumOnSubscribe: inheritBoolean(
      row.downloadAlbumOnSubscribe,
      globals.downloadAlbumOnSubscribe
    ),
    inherited: {
      enabled: row.enabled === null,
      allowCellular: row.allowCellular === null,
      preferredFormat: row.preferredFormat === null,
      allowAudio: row.allowAudio === null,
      allowVideo: row.allowVideo === null,
      backfillCount: row.backfillCount === null,
      downloadAlbumOnSubscribe: row.downloadAlbumOnSubscribe === null,
    },
  };
};

export type AutoDownloadInheritChangeCounts = {
  albums: number;
  podcasts: number;
};

export const countInheritedAutoDownloadChanges = (
  channels: readonly {
    channelKind: AutoDownloadChannelKind;
    override: AutoDownloadChannelOverride;
  }[],
  currentGlobals: AutoDownloadGlobals,
  nextGlobals: AutoDownloadGlobals
): AutoDownloadInheritChangeCounts => {
  const counts: AutoDownloadInheritChangeCounts = { albums: 0, podcasts: 0 };
  for (const channel of channels) {
    if (channel.channelKind === 'artists' || autoDownloadOverrideIsCustom(channel.override)) {
      continue;
    }
    const before = resolveAutoDownloadSettings(
      currentGlobals,
      channel.override,
      channel.channelKind
    );
    const after = resolveAutoDownloadSettings(nextGlobals, channel.override, channel.channelKind);
    if (
      before.enabled === after.enabled &&
      before.allowCellular === after.allowCellular &&
      before.preferredFormat === after.preferredFormat &&
      before.allowAudio === after.allowAudio &&
      before.allowVideo === after.allowVideo &&
      before.backfillCount === after.backfillCount &&
      before.downloadAlbumOnSubscribe === after.downloadAlbumOnSubscribe
    ) {
      continue;
    }
    if (channel.channelKind === 'podcasts') {
      counts.podcasts += 1;
    } else {
      counts.albums += 1;
    }
  }
  return counts;
};

export const autoDownloadOverrideIsCustom = (
  override: AutoDownloadChannelOverride | null
): boolean => {
  if (override === null) {
    return false;
  }
  return (
    override.enabled !== null ||
    override.allowCellular !== null ||
    override.preferredFormat !== null ||
    override.allowAudio !== null ||
    override.allowVideo !== null ||
    override.backfillCount !== null ||
    override.downloadAlbumOnSubscribe !== null
  );
};

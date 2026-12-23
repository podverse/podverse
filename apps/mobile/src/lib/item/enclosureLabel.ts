import { formatBitrate } from '@podverse/helpers';
import type { LabeledItemEnclosure } from '@podverse/helpers/item/itemEnclosure';

type DownloadFormatLabelInput = {
  bitrate: number | null;
  fileExtension: string | null;
  height: number | null;
  mediaType: 'audio' | 'video';
  title: string | null;
};

/**
 * Same labels the player source sheet uses, so a download format row names the file the same way.
 * Takes the format descriptor itself so channel listings can be labeled without item enclosures.
 */
export const buildDownloadFormatLabel = (
  format: DownloadFormatLabelInput,
  t: (key: string, values?: Record<string, string | number>) => string
): string => {
  const title = format.title?.trim();
  if (title !== undefined && title.length > 0) {
    return title;
  }

  const ext = format.fileExtension ?? undefined;
  if (format.mediaType === 'video') {
    const resolution = format.height ?? undefined;
    if (resolution !== undefined && ext !== undefined) {
      return t('media_player.source.video_with_ext_resolution', { ext, resolution });
    }
    if (resolution !== undefined) {
      return t('media_player.source.video_with_resolution', { resolution });
    }
    if (ext !== undefined) {
      return t('media_player.source.video_with_ext', { ext });
    }
    return t('media_player.source.video');
  }

  const bitrate = format.bitrate !== null ? formatBitrate(format.bitrate) : undefined;
  if (bitrate !== undefined && ext !== undefined) {
    if (bitrate.unit === 'kbps') {
      return t('media_player.source.audio_with_ext_bitrate_kbps', { bitrate: bitrate.value, ext });
    }
    return t('media_player.source.audio_with_ext_bitrate_mbps', { bitrate: bitrate.value, ext });
  }
  if (bitrate !== undefined) {
    if (bitrate.unit === 'kbps') {
      return t('media_player.source.audio_with_bitrate_kbps', { bitrate: bitrate.value });
    }
    return t('media_player.source.audio_with_bitrate_mbps', { bitrate: bitrate.value });
  }
  if (ext !== undefined) {
    return t('media_player.source.audio_with_ext', { ext });
  }
  return t('media_player.source.audio');
};

export const buildEnclosureLabel = (
  labeledItemEnclosure: LabeledItemEnclosure,
  t: (key: string, values?: Record<string, string | number>) => string
): string =>
  buildDownloadFormatLabel(
    {
      bitrate: labeledItemEnclosure.enclosure.bitrate ?? null,
      fileExtension: labeledItemEnclosure.fileExtension ?? null,
      height: labeledItemEnclosure.videoHeight ?? labeledItemEnclosure.enclosure.height ?? null,
      mediaType: labeledItemEnclosure.mediaType,
      title: labeledItemEnclosure.enclosure.title ?? null,
    },
    t
  );

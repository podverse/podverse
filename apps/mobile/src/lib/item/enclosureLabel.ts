import type { LabeledItemEnclosure } from '@podverse/helpers/item/itemEnclosure';

/**
 * Same labels the player source sheet uses, so a download format row names the file the same way.
 */
export const buildEnclosureLabel = (
  labeledItemEnclosure: LabeledItemEnclosure,
  t: (key: string, values?: Record<string, string | number>) => string
): string => {
  const title = labeledItemEnclosure.enclosure.title?.trim();
  if (title !== undefined && title.length > 0) {
    return title;
  }

  if (labeledItemEnclosure.mediaType === 'video') {
    const resolution = labeledItemEnclosure.videoHeight;
    const ext = labeledItemEnclosure.fileExtension;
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

  const bitrate = labeledItemEnclosure.audioBitrate;
  const ext = labeledItemEnclosure.fileExtension;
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

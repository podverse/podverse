import type { DTOChannelDownloadFormat } from '../../dtos/channel/channelDownloadFormat.js';
import { isProgressiveDownloadUri, mediaSourcePathExtension } from './mediaSourceClassification.js';

/** The compat enclosure shape shared by parser mapping and Add by RSS stored bundles. */
export type DownloadFormatEnclosureInput = {
  item_enclosure?: {
    type?: string | null;
    bitrate?: number | null;
    height?: number | null;
    title?: string | null;
  } | null;
  item_enclosure_sources?: readonly { uri?: string | null }[] | null;
};

const MIME_FILE_EXTENSIONS: Readonly<Record<string, string>> = {
  'audio/aac': 'aac',
  'audio/mpeg': 'mp3',
  'audio/ogg': 'ogg',
  'audio/opus': 'opus',
  'audio/wav': 'wav',
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/x-matroska': 'mkv',
};

const trimmedOrNull = (value: string | null | undefined): string | null => {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

const finiteNumberOrNull = (value: number | null | undefined): number | null => {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return null;
  }
  return value;
};

const formatKey = (format: DTOChannelDownloadFormat): string =>
  JSON.stringify([
    format.media_type,
    format.mime_type,
    format.file_extension,
    format.bitrate,
    format.height,
    format.title,
  ]);

/**
 * One saveable download format from an enclosure, or null when it has no progressive `http(s)`
 * source. Mirrors the mobile download identity fields so channel listings and item downloads agree.
 */
export function downloadFormatFromEnclosure(
  input: DownloadFormatEnclosureInput
): DTOChannelDownloadFormat | null {
  const enclosure = input.item_enclosure ?? {};
  const rawType = enclosure.type ?? null;
  const mimeType = trimmedOrNull(rawType)?.toLowerCase() ?? null;
  const progressiveUris = (input.item_enclosure_sources ?? [])
    .map((source) => source.uri?.trim() ?? '')
    .filter((uri) => uri !== '' && isProgressiveDownloadUri(uri, mimeType));
  const firstUri = progressiveUris[0];
  if (firstUri === undefined) {
    return null;
  }

  const bitrate = finiteNumberOrNull(enclosure.bitrate);
  const height = finiteNumberOrNull(enclosure.height);
  const mediaType = height !== null || rawType?.startsWith('video/') ? 'video' : 'audio';
  const fileExtension =
    mediaSourcePathExtension(firstUri) ??
    (mimeType !== null ? (MIME_FILE_EXTENSIONS[mimeType] ?? null) : null);

  return {
    bitrate,
    file_extension: fileExtension,
    height,
    media_type: mediaType,
    mime_type: mimeType,
    title: trimmedOrNull(enclosure.title),
  };
}

/** Distinct saveable download formats on one item, in enclosure order. */
export function downloadFormatsForItem(
  enclosures: readonly DownloadFormatEnclosureInput[]
): DTOChannelDownloadFormat[] {
  const seen = new Set<string>();
  const formats: DTOChannelDownloadFormat[] = [];
  for (const enclosure of enclosures) {
    const format = downloadFormatFromEnclosure(enclosure);
    if (format === null) {
      continue;
    }
    const key = formatKey(format);
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    formats.push(format);
  }
  return formats;
}

/**
 * The channel's available download formats: distinct formats from items that offer more than one
 * distinct format. An item whose only alternatives are mirrors of one format does not count.
 * Recomputed from the current parsed items each time, so removed enclosures and dropped items
 * leave the listing.
 */
export function availableDownloadFormatsFromItems(
  items: readonly (readonly DownloadFormatEnclosureInput[])[]
): DTOChannelDownloadFormat[] {
  const seen = new Set<string>();
  const formats: DTOChannelDownloadFormat[] = [];
  for (const enclosures of items) {
    const itemFormats = downloadFormatsForItem(enclosures);
    if (itemFormats.length < 2) {
      continue;
    }
    for (const format of itemFormats) {
      const key = formatKey(format);
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      formats.push(format);
    }
  }
  return formats;
}

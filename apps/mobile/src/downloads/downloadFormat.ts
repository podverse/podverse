import type { DTOItem } from '@podverse/helpers/dto';
import type {
  EnclosureSelectedParams,
  LabeledItemEnclosure,
} from '@podverse/helpers/item/itemEnclosure';
import {
  buildLabeledItemEnclosures,
  labeledItemEnclosuresForDirectDownload,
} from '@podverse/helpers/item/itemEnclosure';

import type { DownloadMediaType } from './downloadTypes';

/**
 * Identity of one saveable download format. Matching later episodes uses these fields, not the
 * enclosure row index, because a later item can list the same file in a different order.
 */
export type DownloadFormatIdentity = {
  bitrate: number | null;
  fileExtension: string | null;
  height: number | null;
  mediaType: DownloadMediaType;
  mime: string | null;
  title: string | null;
};

export type SaveableDownloadFormat = {
  identity: DownloadFormatIdentity;
  labeled: LabeledItemEnclosure;
  selectedParams: EnclosureSelectedParams;
  uri: string;
};

export type ManualDownloadDecision =
  | { kind: 'download'; format: SaveableDownloadFormat }
  | { kind: 'pick'; formats: SaveableDownloadFormat[] }
  | { kind: 'ineligible' };

export type BulkDownloadDecision =
  | { kind: 'download'; format: SaveableDownloadFormat }
  | { kind: 'skip'; reason: 'format_not_allowed' | 'ineligible' };

const trimmedOrNull = (value: string | null | undefined): string | null => {
  if (value === undefined || value === null) {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

const numberOrNull = (value: number | null | undefined): number | null => {
  if (value === undefined || value === null || !Number.isFinite(value)) {
    return null;
  }
  return value;
};

export const downloadFormatIdentityFromLabeled = (
  labeled: LabeledItemEnclosure
): DownloadFormatIdentity => ({
  bitrate: numberOrNull(labeled.enclosure.bitrate),
  fileExtension: trimmedOrNull(labeled.fileExtension)?.toLowerCase() ?? null,
  height: numberOrNull(labeled.enclosure.height),
  mediaType: labeled.mediaType,
  mime: trimmedOrNull(labeled.enclosure.type)?.toLowerCase() ?? null,
  title: trimmedOrNull(labeled.enclosure.title),
});

const fieldMatches = <T>(remembered: T | null, candidate: T | null): boolean => {
  if (remembered === null) {
    return true;
  }
  return remembered === candidate;
};

/** Exact match on every field the remembered choice actually stored. */
export const downloadFormatsMatch = (
  remembered: DownloadFormatIdentity,
  candidate: DownloadFormatIdentity
): boolean => {
  return (
    remembered.mediaType === candidate.mediaType &&
    fieldMatches(remembered.mime, candidate.mime) &&
    fieldMatches(remembered.fileExtension, candidate.fileExtension) &&
    fieldMatches(remembered.bitrate, candidate.bitrate) &&
    fieldMatches(remembered.height, candidate.height) &&
    fieldMatches(remembered.title, candidate.title)
  );
};

const enclosureTypeIndex = (
  labeledItemEnclosures: LabeledItemEnclosure[],
  enclosureAbsoluteIndex: number
): number => {
  const selected = labeledItemEnclosures[enclosureAbsoluteIndex];
  if (selected === undefined) {
    return 0;
  }
  let typeIndex = 0;
  for (let index = 0; index < enclosureAbsoluteIndex; index += 1) {
    if (labeledItemEnclosures[index]?.mediaType === selected.mediaType) {
      typeIndex += 1;
    }
  }
  return typeIndex;
};

export const listSaveableDownloadFormats = (item: DTOItem): SaveableDownloadFormat[] => {
  const labeled = buildLabeledItemEnclosures(item.item_enclosures ?? []);
  const saveable = labeledItemEnclosuresForDirectDownload(labeled);
  const formats: SaveableDownloadFormat[] = [];
  for (const entry of saveable) {
    const uri = entry.enclosure.item_enclosure_sources[0]?.uri?.trim() ?? '';
    if (uri === '') {
      continue;
    }
    const absoluteIndex = labeled.findIndex((candidate) => candidate.enclosure === entry.enclosure);
    formats.push({
      identity: downloadFormatIdentityFromLabeled(entry),
      labeled: entry,
      selectedParams: {
        enclosureRowSelected: enclosureTypeIndex(labeled, absoluteIndex < 0 ? 0 : absoluteIndex),
        sourceRowSelected: 0,
        type: entry.mediaType,
      },
      uri,
    });
  }
  return formats;
};

const findExactMatch = (
  formats: readonly SaveableDownloadFormat[],
  remembered: DownloadFormatIdentity | null
): SaveableDownloadFormat | null => {
  if (remembered === null) {
    return null;
  }
  return formats.find((format) => downloadFormatsMatch(remembered, format.identity)) ?? null;
};

/**
 * A Download tap. One saveable file downloads immediately. Several files ask unless the channel
 * already remembered an exact match. A remembered miss asks again.
 */
export const resolveManualDownload = (
  item: DTOItem,
  remembered: DownloadFormatIdentity | null
): ManualDownloadDecision => {
  const formats = listSaveableDownloadFormats(item);
  if (formats.length === 0) {
    return { kind: 'ineligible' };
  }
  if (formats.length === 1) {
    const only = formats[0];
    return only === undefined ? { kind: 'ineligible' } : { kind: 'download', format: only };
  }
  const match = findExactMatch(formats, remembered);
  if (match !== null) {
    return { kind: 'download', format: match };
  }
  return { kind: 'pick', formats };
};

const firstOfType = (
  formats: readonly SaveableDownloadFormat[],
  mediaType: DownloadMediaType
): SaveableDownloadFormat | null => {
  return formats.find((format) => format.identity.mediaType === mediaType) ?? null;
};

/**
 * Auto-download and Download all. Exact remembered file wins. Otherwise the wanted type is the
 * remembered type, or the auto-download Audio/Video setting. Video may fall back to audio. Audio
 * never falls back to video.
 */
export const resolveBulkDownload = (
  item: DTOItem,
  remembered: DownloadFormatIdentity | null,
  preferredType: DownloadMediaType
): BulkDownloadDecision => {
  const formats = listSaveableDownloadFormats(item);
  if (formats.length === 0) {
    return { kind: 'skip', reason: 'ineligible' };
  }
  const match = findExactMatch(formats, remembered);
  if (match !== null) {
    return { kind: 'download', format: match };
  }
  const wantedType = remembered?.mediaType ?? preferredType;
  const sameType = firstOfType(formats, wantedType);
  if (sameType !== null) {
    return { kind: 'download', format: sameType };
  }
  if (wantedType === 'video') {
    const audio = firstOfType(formats, 'audio');
    if (audio !== null) {
      return { kind: 'download', format: audio };
    }
  }
  return { kind: 'skip', reason: 'format_not_allowed' };
};

export const downloadFormatIdentitiesEqual = (
  left: DownloadFormatIdentity,
  right: DownloadFormatIdentity
): boolean => {
  return (
    left.mediaType === right.mediaType &&
    left.mime === right.mime &&
    left.fileExtension === right.fileExtension &&
    left.bitrate === right.bitrate &&
    left.height === right.height &&
    left.title === right.title
  );
};

export const uniqueDownloadFormats = (items: readonly DTOItem[]): DownloadFormatIdentity[] => {
  const seen = new Set<string>();
  const unique: DownloadFormatIdentity[] = [];
  for (const item of items) {
    for (const format of listSaveableDownloadFormats(item)) {
      const key = [
        format.identity.mediaType,
        format.identity.mime ?? '',
        format.identity.fileExtension ?? '',
        format.identity.bitrate ?? '',
        format.identity.height ?? '',
        format.identity.title ?? '',
      ].join('|');
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      unique.push(format.identity);
    }
  }
  return unique;
};

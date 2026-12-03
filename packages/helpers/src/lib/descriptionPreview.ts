import type { DescriptionNode } from './descriptionDocument.js';
import { DESCRIPTION_PREVIEW_MAX_LENGTH } from './descriptionLimits.js';
import {
  descriptionValueToPlainPreview,
  serializeDescriptionMarkdown,
} from './descriptionMarkdown.js';

type DescriptionPreviewSource =
  { preview?: string | null; value?: string | null; is_truncated?: boolean } | null | undefined;

export function getDescriptionPreviewText(description: DescriptionPreviewSource): string {
  const preview = description?.preview;
  if (typeof preview === 'string' && preview.length > 0) {
    return preview;
  }

  const value = description?.value;
  if (typeof value === 'string' && value.length > 0) {
    return descriptionValueToPlainPreview(value, DESCRIPTION_PREVIEW_MAX_LENGTH);
  }

  return '';
}

/** Full stored notes when present, otherwise the stored preview. Empty when neither has text. */
export function descriptionProseText(description: DescriptionPreviewSource): string {
  const value = description?.value;
  if (typeof value === 'string' && value.length > 0) {
    return value;
  }

  const preview = description?.preview;
  if (typeof preview === 'string' && preview.length > 0) {
    return preview;
  }

  return '';
}

/** True when About or Summary has stored notes or a stored preview to show. */
export function hasDescriptionProse(description: DescriptionPreviewSource): boolean {
  return descriptionProseText(description).length > 0;
}

export function isDescriptionTruncated(description: DescriptionPreviewSource): boolean {
  return description?.is_truncated === true;
}

/** Stored description left on an archived episode or show: the preview, as one markdown paragraph. */
export function buildArchivedDescriptionValue(preview: string): string {
  if (preview.length === 0) {
    return '';
  }
  const paragraph: DescriptionNode = { kind: 'p', children: [{ kind: 'text', text: preview }] };
  return serializeDescriptionMarkdown([paragraph]);
}

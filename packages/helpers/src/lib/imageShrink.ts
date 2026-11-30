import { sha256Hex } from './hash.js';

export type ImageShrinkHint = {
  url: string;
  entityType: 'channel' | 'item';
  hintCreatedAt: string;
};

export type ImageHintsResult = {
  imageHints: ImageShrinkHint[];
};

export const SHRINK_ELIGIBLE_IMAGE_EXTENSIONS = ['png', 'jpg', 'jpeg', 'webp'] as const;

export type ShrinkEligibleImageExtension = (typeof SHRINK_ELIGIBLE_IMAGE_EXTENSIONS)[number];

/** Match image extension before optional query/hash (`.jpg`, `?format=webp` style path suffixes not supported). */
const extractImageExtension = (url: string): string | null => {
  const match = url.match(/(\.|\?)(jpg|jpeg|png|webp|gif)(?=($|\?|#))/i);
  if (!match || !match[2]) {
    return null;
  }
  return match[2].toLowerCase();
};

export function isShrinkEligibleImageUrl(url: string): boolean {
  const extension = extractImageExtension(url);
  if (extension === null) {
    return false;
  }
  return (SHRINK_ELIGIBLE_IMAGE_EXTENSIONS as readonly string[]).includes(extension);
}

/**
 * Object key from image shrink:
 * `images/{channel|item}/{id}/{sha256 of the source URL}-w{width}-c{checksum}.{jpg|webp}`.
 */
const SHRINK_GENERATED_OBJECT_KEY =
  /^images\/(?:channel|item)\/\d+\/([a-f0-9]{64})-w\d+-c[a-f0-9]{16}\.(?:jpg|webp)$/;

/** SHA-256 of the source URL embedded in a shrink-generated public URL. Null for any other URL. */
export function shrinkGeneratedSourceHash(url: string): string | null {
  let pathname: string;
  try {
    pathname = new URL(url).pathname.replace(/^\/+/, '');
  } catch {
    return null;
  }
  const hash = SHRINK_GENERATED_OBJECT_KEY.exec(pathname)?.[1];
  return hash === undefined ? null : hash;
}

/**
 * A shrink-generated thumb stays when its key hash is the SHA-256 of a source URL still on the
 * channel or item. A resized URL that is not that key stays.
 */
export function keepResizedUrlForSources(
  resizedUrl: string,
  sourceUrls: readonly string[]
): boolean {
  const hash = shrinkGeneratedSourceHash(resizedUrl);
  if (hash === null) {
    return true;
  }
  for (const sourceUrl of sourceUrls) {
    if (sha256Hex(sourceUrl) === hash) {
      return true;
    }
  }
  return false;
}

export type ResizedRowRef = {
  id: number;
  url: string;
  parentId: number | null;
};

/** Ids of shrink thumbs whose source URL is not on that channel or item. Other rows stay. */
export function staleResizedRowIds(
  rows: readonly ResizedRowRef[],
  sourceUrlsByParent: ReadonlyMap<number, readonly string[]>
): number[] {
  const ids: number[] = [];
  for (const row of rows) {
    if (row.parentId === null) {
      continue;
    }
    const sourceUrls = sourceUrlsByParent.get(row.parentId) ?? [];
    if (!keepResizedUrlForSources(row.url, sourceUrls)) {
      ids.push(row.id);
    }
  }
  return ids;
}

export function hasImageHints(value: unknown): value is ImageHintsResult {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  if (!('imageHints' in value)) {
    return false;
  }
  const hints = (value as { imageHints?: unknown }).imageHints;
  return Array.isArray(hints);
}

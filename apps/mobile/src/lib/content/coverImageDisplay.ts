/**
 * What a cover slot paints. Blank while a URL is still loading or the screen may still learn
 * one. The headphone bitmap is only for a finished slot with no URL, or after every URL failed.
 */
export type CoverImagePhase =
  | { kind: 'blank' }
  | { kind: 'image'; shownUrl: string | null; url: string }
  | { kind: 'placeholder' };

export function normalizeArtworkUrls(urls: readonly (string | null | undefined)[]): string[] {
  const seen = new Set<string>();
  const normalized: string[] = [];
  for (const url of urls) {
    if (url === null || url === undefined) {
      continue;
    }
    const trimmed = url.trim();
    if (trimmed.length === 0 || seen.has(trimmed)) {
      continue;
    }
    seen.add(trimmed);
    normalized.push(trimmed);
  }
  return normalized;
}

/**
 * `shownUrl` is a file that has already loaded. `attemptIndex` is the URL currently in flight.
 * `pending` means the parent may still append a URL.
 *
 * A loaded file stays up while a later URL loads (`url` is that later file). A slot with nothing
 * loaded yet still reports `image` so the caller can fetch `url` without painting the placeholder.
 */
export function coverImagePhase(input: {
  attemptIndex: number;
  pending: boolean;
  shownUrl: string | null;
  urls: readonly string[];
}): CoverImagePhase {
  const attemptUrl = urlAt(input.urls, input.attemptIndex);

  if (input.shownUrl !== null) {
    return {
      kind: 'image',
      shownUrl: input.shownUrl,
      url: attemptUrl !== null && attemptUrl !== input.shownUrl ? attemptUrl : input.shownUrl,
    };
  }

  if (attemptUrl !== null) {
    return { kind: 'image', shownUrl: null, url: attemptUrl };
  }

  if (input.pending) {
    return { kind: 'blank' };
  }

  return { kind: 'placeholder' };
}

const urlAt = (urls: readonly string[], index: number): string | null => {
  if (index < 0 || index >= urls.length) {
    return null;
  }
  const url = urls[index];
  return url === undefined ? null : url;
};

/**
 * Move past the URL that just settled.
 * `trySharperUrls` requests the next file after a success so a larger copy can replace it.
 * `sharpenCount` limits that walk to a leading prefix of the same picture. Later URLs stay
 * fallbacks. Without `trySharperUrls`, a success is the picture to keep.
 */
export function advanceCoverAttempt(input: {
  event: 'error' | 'load';
  index: number;
  sharpenCount?: number;
  trySharperUrls: boolean;
  urlCount: number;
}): number {
  if (input.index >= input.urlCount) {
    return input.index;
  }
  if (input.event === 'error') {
    return input.index + 1;
  }
  const limit = input.sharpenCount ?? input.urlCount;
  if (input.trySharperUrls && input.index + 1 < limit) {
    return input.index + 1;
  }
  return input.urlCount;
}

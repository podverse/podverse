import type { QueryParamsPodcastIndexSearchMedium } from '@podverse/helpers';

import { ROUTES } from '../../constants/routes';

/** Search screen for a directory term, with the chip that term belongs on. */
export function browseGlobalSearchPath(
  query: string,
  medium: QueryParamsPodcastIndexSearchMedium
): string {
  const params = new URLSearchParams();
  const trimmed = query.trim();
  if (trimmed.length > 0) {
    params.set('q', trimmed);
  }
  params.set('medium', medium);
  return `${ROUTES.SEARCH}?${params.toString()}`;
}

import type { DirectoryFilterIndexSettings } from '@podverse/directory-filter-engine';

import type { DirectoryFilterIndexUid } from './types.js';

const FILTERABLE_ATTRIBUTES: Record<DirectoryFilterIndexUid, string[]> = {
  'directory-channels': ['mediumId'],
  'directory-items': ['mediumId', 'live'],
  'directory-clips': ['mediumId'],
  'directory-playlists': ['mediumId'],
  'directory-accounts': [],
  'directory-people': [],
};

const RANKING_RULES: DirectoryFilterIndexSettings['rankingRules'] = [
  'words',
  'typo',
  'proximity',
  'attribute',
  'exactness',
  { attribute: 'popularity', direction: 'desc' },
  'sort',
];

export function directoryFilterIndexSettings(
  indexUid: DirectoryFilterIndexUid
): DirectoryFilterIndexSettings {
  return {
    searchableAttributes: ['text'],
    filterableAttributes: FILTERABLE_ATTRIBUTES[indexUid],
    sortableAttributes: ['popularity'],
    rankingRules: RANKING_RULES,
  };
}

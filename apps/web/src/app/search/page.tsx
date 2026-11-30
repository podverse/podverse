import { cookies } from 'next/headers';

import { isPodcastIndexSearchMedium, SEARCH_LIST_SORT_PREF_SCOPE } from '@podverse/helpers';

import { getCatalogConfig } from '../../lib/catalog/catalogPolicy';
import { buildNoindexMetadata } from '../../lib/seo/buildNoindexMetadata';
import { getParsedLocalSettings, getStoredSortPref } from '../../utils/localSettings/localSettings';
import { SearchPageClient } from './SearchPageClient';
import { searchMediumForCatalog } from './searchPageMedium';

export async function generateMetadata() {
  // Search results are client-fetched and highly query-specific, so keep this route out of index.
  return buildNoindexMetadata('Search');
}

type SearchPageProps = {
  searchParams: Promise<{ medium?: string | string[]; q?: string | string[] }>;
};

function firstSearchParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? '';
  }
  return value ?? '';
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const params = await searchParams;
  const musicEnabled = getCatalogConfig().musicEnabled;
  const stored = getStoredSortPref(
    getParsedLocalSettings(await cookies()),
    SEARCH_LIST_SORT_PREF_SCOPE
  );
  const urlMedium = firstSearchParam(params.medium);
  const hasExplicitMedium = isPodcastIndexSearchMedium(urlMedium);
  const initialMedium = searchMediumForCatalog(
    hasExplicitMedium ? { type: urlMedium } : stored,
    musicEnabled
  );

  return (
    <SearchPageClient
      hasExplicitMedium={hasExplicitMedium}
      initialMedium={initialMedium}
      initialQuery={firstSearchParam(params.q)}
    />
  );
}

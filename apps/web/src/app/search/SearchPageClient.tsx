'use client';

import type { QueryParamsPodcastIndexSearchMedium } from '@podverse/helpers';

import { MainChipColumn } from '../../components/Main/MainChipColumn';
import { MainWrapper } from '../../components/Main/MainWrapper';
import { SearchPageContextProvider } from './SearchPageContext';
import { SearchPageHeader } from './SearchPageHeader';
import { SearchPageList } from './SearchPageList';
import { SearchMediumChipRow, SearchPageListHeader } from './SearchPageListHeader';

type SearchPageClientProps = {
  hasExplicitMedium: boolean;
  initialMedium: QueryParamsPodcastIndexSearchMedium;
  initialQuery: string;
};

export function SearchPageClient({
  hasExplicitMedium,
  initialMedium,
  initialQuery,
}: SearchPageClientProps) {
  return (
    <SearchPageContextProvider
      hasExplicitMedium={hasExplicitMedium}
      initialMedium={initialMedium}
      initialQuery={initialQuery}
    >
      <MainWrapper>
        <SearchPageHeader />
        <MainChipColumn chips={<SearchMediumChipRow />}>
          <SearchPageListHeader />
          <SearchPageList />
        </MainChipColumn>
      </MainWrapper>
    </SearchPageContextProvider>
  );
}

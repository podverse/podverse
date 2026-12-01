'use client';

import type { ReactNode } from 'react';

import type { DTOItem } from '@podverse/helpers';
import type { QueryParamsGetManyPartial } from '@podverse/helpers-requests';

import { BrowseDirectorySearch } from '../../../components/Browse/BrowseDirectorySearch';
import { MainChipColumn } from '../../../components/Main/MainChipColumn';
import { MainWrapper } from '../../../components/Main/MainWrapper';
import type { MediaListChipsConfig } from '../../../components/MediaListChips/MediaListChips';
import { useLocalSettings } from '../../../contexts/LocalSettings';
import type { MediaListScope } from '../../../utils/mediaListChips';
import { MediaListPageHeader } from '../MediaListPageHeader';
import { EpisodesPageChipRow } from './EpisodesPageChipRow';
import { EpisodesPageContextProvider, useEpisodesPageContext } from './EpisodesPageContext';
import { EpisodesPageList } from './EpisodesPageList';

type EpisodesPageClientProps = {
  chipsConfig: MediaListChipsConfig;
  initialQueryParams: QueryParamsGetManyPartial;
  scope: MediaListScope;
  ssrItems: DTOItem[];
  ssrTotalPages: number;
};

export type EpisodesListProps = Omit<EpisodesPageClientProps, 'chipsConfig'>;

export function EpisodesPageClient(props: EpisodesPageClientProps) {
  const { chipsConfig, initialQueryParams, scope, ssrItems, ssrTotalPages } = props;
  const { viewSelected } = useLocalSettings();

  return (
    <EpisodesPageContextProvider
      initialQueryParams={initialQueryParams}
      scope={scope}
      ssrItems={ssrItems}
      ssrTotalPages={ssrTotalPages}
    >
      <MediaListPageHeader scope={scope} />
      <MainWrapper>
        <MainChipColumn
          chips={<EpisodesPageChipRow chipsConfig={chipsConfig} />}
          constrain={viewSelected !== 'grid'}
        >
          <EpisodesDirectorySearch>
            <EpisodesPageList />
          </EpisodesDirectorySearch>
        </MainChipColumn>
      </MainWrapper>
    </EpisodesPageContextProvider>
  );
}

function EpisodesDirectorySearch({ children }: { children: ReactNode }) {
  const { applyDirectoryTerm, filterParams, isCategoryListOpen, scope } = useEpisodesPageContext();

  return (
    <BrowseDirectorySearch
      active={scope === 'browse'}
      categoryChosen={filterParams.category !== null && filterParams.category !== ''}
      categoryListOpen={isCategoryListOpen}
      chip="episodes"
      onDirectoryTerm={applyDirectoryTerm}
    >
      {children}
    </BrowseDirectorySearch>
  );
}

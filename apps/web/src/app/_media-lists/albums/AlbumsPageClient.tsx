'use client';

import type { ReactNode } from 'react';

import type { DTOChannel } from '@podverse/helpers';
import type { QueryParamsGetManyMusic } from '@podverse/helpers-requests';

import { BrowseDirectorySearch } from '../../../components/Browse/BrowseDirectorySearch';
import { MainChipColumn } from '../../../components/Main/MainChipColumn';
import { MainWrapper } from '../../../components/Main/MainWrapper';
import type { MediaListChipsConfig } from '../../../components/MediaListChips/MediaListChips';
import { useListViewMode } from '../../../hooks/useListViewMode';
import type { MediaListScope } from '../../../utils/mediaListChips';
import { MediaListPageHeader } from '../MediaListPageHeader';
import { AlbumsPageChipRow } from './AlbumsPageChipRow';
import { AlbumsPageContextProvider, useAlbumsPageContext } from './AlbumsPageContext';
import { albumsListViewModeScope } from './AlbumsPageDropdownConfig';
import { AlbumsPageList } from './AlbumsPageList';

type AlbumsPageClientProps = {
  chipsConfig: MediaListChipsConfig;
  initialQueryParams: QueryParamsGetManyMusic;
  scope: MediaListScope;
  ssrChannels: DTOChannel[];
  ssrTotalPages: number;
};

export type AlbumsListProps = Omit<AlbumsPageClientProps, 'chipsConfig'>;

export function AlbumsPageClient(props: AlbumsPageClientProps) {
  const { chipsConfig, initialQueryParams, scope, ssrChannels, ssrTotalPages } = props;
  const { viewSelected } = useListViewMode(albumsListViewModeScope(scope));

  return (
    <AlbumsPageContextProvider
      initialQueryParams={initialQueryParams}
      scope={scope}
      ssrChannels={ssrChannels}
      ssrTotalPages={ssrTotalPages}
    >
      <MediaListPageHeader scope={scope} />
      <MainWrapper>
        <MainChipColumn
          chips={<AlbumsPageChipRow chipsConfig={chipsConfig} />}
          constrain={viewSelected !== 'grid'}
        >
          <AlbumsDirectorySearch>
            <AlbumsPageList />
          </AlbumsDirectorySearch>
        </MainChipColumn>
      </MainWrapper>
    </AlbumsPageContextProvider>
  );
}

function AlbumsDirectorySearch({ children }: { children: ReactNode }) {
  const { applyDirectoryTerm, scope } = useAlbumsPageContext();

  return (
    <BrowseDirectorySearch
      active={scope === 'browse'}
      categoryChosen={false}
      categoryListOpen={false}
      chip="albums"
      onDirectoryTerm={applyDirectoryTerm}
    >
      {children}
    </BrowseDirectorySearch>
  );
}

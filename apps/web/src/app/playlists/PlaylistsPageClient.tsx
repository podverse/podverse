'use client';

import type { ReactNode } from 'react';

import type { DTOPlaylist, QueryParamsQueueMedium } from '@podverse/helpers';
import type { QueryParamsPlaylists } from '@podverse/helpers-requests';

import { BrowseDirectorySearch } from '../../components/Browse/BrowseDirectorySearch';
import { MainChipColumn } from '../../components/Main/MainChipColumn';
import { MainWrapper } from '../../components/Main/MainWrapper';
import type { MediaListChipsConfig } from '../../components/MediaListChips/MediaListChips';
import { PlaylistsPageChipRow } from './PlaylistsPageChipRow';
import { PlaylistsPageContextProvider, usePlaylistsPageContext } from './PlaylistsPageContext';
import { PlaylistsPageHeader } from './PlaylistsPageHeader';
import { PlaylistsPageList } from './PlaylistsPageList';

interface PlaylistsPageClientProps {
  chipsConfig?: MediaListChipsConfig;
  initialQueryParams: QueryParamsPlaylists;
  listScope?: 'page' | 'browse' | 'subscribed';
  musicFilterVisible: boolean;
  rememberedMedium?: QueryParamsQueueMedium;
  ssrPlaylists: DTOPlaylist[];
  ssrTotalPages: number;
}

export type PlaylistsListProps = Omit<PlaylistsPageClientProps, 'chipsConfig'>;

export function PlaylistsPageClient(props: PlaylistsPageClientProps) {
  const {
    chipsConfig,
    initialQueryParams,
    listScope = 'page',
    musicFilterVisible,
    rememberedMedium,
    ssrPlaylists,
    ssrTotalPages,
  } = props;

  return (
    <PlaylistsPageContextProvider
      initialQueryParams={initialQueryParams}
      listScope={listScope}
      musicFilterVisible={musicFilterVisible}
      rememberedMedium={rememberedMedium}
      ssrPlaylists={ssrPlaylists}
      ssrTotalPages={ssrTotalPages}
    >
      <PlaylistsPageHeader />
      <MainWrapper>
        <MainChipColumn chips={<PlaylistsPageChipRow chipsConfig={chipsConfig} />}>
          <PlaylistsDirectorySearch>
            <PlaylistsPageList />
          </PlaylistsDirectorySearch>
        </MainChipColumn>
      </MainWrapper>
    </PlaylistsPageContextProvider>
  );
}

function PlaylistsDirectorySearch({ children }: { children: ReactNode }) {
  const { applyDirectoryTerm, listScope } = usePlaylistsPageContext();

  return (
    <BrowseDirectorySearch
      active={listScope === 'browse'}
      categoryChosen={false}
      categoryListOpen={false}
      chip="playlists"
      onDirectoryTerm={applyDirectoryTerm}
    >
      {children}
    </BrowseDirectorySearch>
  );
}

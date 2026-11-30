'use client';

import type { DTOChannel } from '@podverse/helpers';
import type { QueryParamsGetManyMusic } from '@podverse/helpers-requests';

import { BrowseDirectorySearch } from '../../../components/Browse/BrowseDirectorySearch';
import { MainChipColumn } from '../../../components/Main/MainChipColumn';
import { MainWrapper } from '../../../components/Main/MainWrapper';
import type { MediaListChipsConfig } from '../../../components/MediaListChips/MediaListChips';
import { useListViewMode } from '../../../hooks/useListViewMode';
import type { MediaListScope } from '../../../utils/mediaListChips';
import { MediaListPageHeader } from '../MediaListPageHeader';
import { ArtistsPageChipRow } from './ArtistsPageChipRow';
import { ArtistsPageContextProvider } from './ArtistsPageContext';
import { artistsListViewModeScope } from './ArtistsPageDropdownConfig';
import { ArtistsPageList } from './ArtistsPageList';

type ArtistsPageClientProps = {
  chipsConfig: MediaListChipsConfig;
  initialQueryParams: QueryParamsGetManyMusic;
  scope: MediaListScope;
  ssrChannels: DTOChannel[];
  ssrTotalPages: number;
};

export type ArtistsListProps = Omit<ArtistsPageClientProps, 'chipsConfig'>;

export function ArtistsPageClient(props: ArtistsPageClientProps) {
  const { chipsConfig, initialQueryParams, scope, ssrChannels, ssrTotalPages } = props;
  const { viewSelected } = useListViewMode(artistsListViewModeScope(scope));

  return (
    <ArtistsPageContextProvider
      initialQueryParams={initialQueryParams}
      scope={scope}
      ssrChannels={ssrChannels}
      ssrTotalPages={ssrTotalPages}
    >
      <MediaListPageHeader scope={scope} />
      <MainWrapper>
        <MainChipColumn
          chips={<ArtistsPageChipRow chipsConfig={chipsConfig} />}
          constrain={viewSelected !== 'grid'}
        >
          <BrowseDirectorySearch active={scope === 'browse'} chip="artists">
            <ArtistsPageList />
          </BrowseDirectorySearch>
        </MainChipColumn>
      </MainWrapper>
    </ArtistsPageContextProvider>
  );
}

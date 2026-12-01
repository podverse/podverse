'use client';

import type { ReactNode } from 'react';

import type { DTOChannel } from '@podverse/helpers';
import type { QueryParamsGetMany } from '@podverse/helpers-requests';

import { BrowseDirectorySearch } from '../../../components/Browse/BrowseDirectorySearch';
import { MainChipColumn } from '../../../components/Main/MainChipColumn';
import { MainWrapper } from '../../../components/Main/MainWrapper';
import type { MediaListChipsConfig } from '../../../components/MediaListChips/MediaListChips';
import { useListViewMode } from '../../../hooks/useListViewMode';
import type { MediaListScope } from '../../../utils/mediaListChips';
import { MediaListPageHeader } from '../MediaListPageHeader';
import { PodcastsPageChipRow } from './PodcastsPageChipRow';
import { PodcastsPageContextProvider, usePodcastsPageContext } from './PodcastsPageContext';
import { podcastsListViewModeScope } from './PodcastsPageDropdownConfig';
import { PodcastsPageList } from './PodcastsPageList';

type PodcastsPageClientProps = {
  chipsConfig: MediaListChipsConfig;
  initialFilterTerm: string;
  initialQueryParams: QueryParamsGetMany;
  scope: MediaListScope;
  ssrChannels: DTOChannel[];
  ssrTotalPages: number;
};

export type PodcastsListProps = Omit<PodcastsPageClientProps, 'chipsConfig'>;

export function PodcastsPageClient(props: PodcastsPageClientProps) {
  const { chipsConfig, initialFilterTerm, initialQueryParams, scope, ssrChannels, ssrTotalPages } =
    props;
  const { viewSelected } = useListViewMode(podcastsListViewModeScope(scope));

  return (
    <PodcastsPageContextProvider
      initialFilterTerm={initialFilterTerm}
      initialQueryParams={initialQueryParams}
      scope={scope}
      ssrChannels={ssrChannels}
      ssrTotalPages={ssrTotalPages}
    >
      <MediaListPageHeader scope={scope} />
      <MainWrapper>
        <MainChipColumn
          chips={<PodcastsPageChipRow chipsConfig={chipsConfig} />}
          constrain={viewSelected !== 'grid'}
        >
          <PodcastsDirectorySearch>
            <PodcastsPageList />
          </PodcastsDirectorySearch>
        </MainChipColumn>
      </MainWrapper>
    </PodcastsPageContextProvider>
  );
}

function PodcastsDirectorySearch({ children }: { children: ReactNode }) {
  const { applyDirectoryTerm, filterParams, isCategoryListOpen, scope } = usePodcastsPageContext();

  return (
    <BrowseDirectorySearch
      active={scope === 'browse'}
      categoryChosen={filterParams.category !== null && filterParams.category !== ''}
      categoryListOpen={isCategoryListOpen}
      chip="podcasts"
      onDirectoryTerm={applyDirectoryTerm}
    >
      {children}
    </BrowseDirectorySearch>
  );
}

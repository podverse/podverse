'use client';

import type { ReactNode } from 'react';

import type { DTOItem } from '@podverse/helpers';
import type { QueryParamsGetManyPartialMusic } from '@podverse/helpers-requests';

import { BrowseDirectorySearch } from '../../../components/Browse/BrowseDirectorySearch';
import { MainChipColumn } from '../../../components/Main/MainChipColumn';
import { MainWrapper } from '../../../components/Main/MainWrapper';
import type { MediaListChipsConfig } from '../../../components/MediaListChips/MediaListChips';
import { useLocalSettings } from '../../../contexts/LocalSettings';
import type { MediaListScope } from '../../../utils/mediaListChips';
import { MediaListPageHeader } from '../MediaListPageHeader';
import { TracksPageChipRow } from './TracksPageChipRow';
import { TracksPageContextProvider, useTracksPageContext } from './TracksPageContext';
import { TracksPageList } from './TracksPageList';

type TracksPageClientProps = {
  chipsConfig: MediaListChipsConfig;
  initialQueryParams: QueryParamsGetManyPartialMusic;
  scope: MediaListScope;
  ssrItems: DTOItem[];
  ssrTotalPages: number;
};

export type TracksListProps = Omit<TracksPageClientProps, 'chipsConfig'>;

export function TracksPageClient(props: TracksPageClientProps) {
  const { chipsConfig, initialQueryParams, scope, ssrItems, ssrTotalPages } = props;
  const { viewSelected } = useLocalSettings();

  return (
    <TracksPageContextProvider
      initialQueryParams={initialQueryParams}
      scope={scope}
      ssrItems={ssrItems}
      ssrTotalPages={ssrTotalPages}
    >
      <MediaListPageHeader scope={scope} />
      <MainWrapper>
        <MainChipColumn
          chips={<TracksPageChipRow chipsConfig={chipsConfig} />}
          constrain={viewSelected !== 'grid'}
        >
          <TracksDirectorySearch>
            <TracksPageList />
          </TracksDirectorySearch>
        </MainChipColumn>
      </MainWrapper>
    </TracksPageContextProvider>
  );
}

function TracksDirectorySearch({ children }: { children: ReactNode }) {
  const { applyDirectoryTerm, scope } = useTracksPageContext();

  return (
    <BrowseDirectorySearch
      active={scope === 'browse'}
      categoryChosen={false}
      categoryListOpen={false}
      chip="tracks"
      onDirectoryTerm={applyDirectoryTerm}
    >
      {children}
    </BrowseDirectorySearch>
  );
}

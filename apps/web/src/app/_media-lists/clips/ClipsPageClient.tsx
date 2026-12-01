'use client';

import type { ReactNode } from 'react';

import type { DTOClip } from '@podverse/helpers';
import type { QueryParamsGetManyPartial } from '@podverse/helpers-requests';

import { BrowseDirectorySearch } from '../../../components/Browse/BrowseDirectorySearch';
import { MainChipColumn } from '../../../components/Main/MainChipColumn';
import { MainWrapper } from '../../../components/Main/MainWrapper';
import type { MediaListChipsConfig } from '../../../components/MediaListChips/MediaListChips';
import type { MediaListScope } from '../../../utils/mediaListChips';
import { MediaListPageHeader } from '../MediaListPageHeader';
import { ClipsPageChipRow } from './ClipsPageChipRow';
import { ClipsPageContextProvider, useClipsPageContext } from './ClipsPageContext';
import { ClipsPageList } from './ClipsPageList';

type ClipsPageClientProps = {
  chipsConfig: MediaListChipsConfig;
  initialQueryParams: QueryParamsGetManyPartial;
  scope: MediaListScope;
  ssrClips: DTOClip[];
  ssrTotalPages: number;
};

export type ClipsListProps = Omit<ClipsPageClientProps, 'chipsConfig'>;

export function ClipsPageClient(props: ClipsPageClientProps) {
  const { chipsConfig, initialQueryParams, scope, ssrClips, ssrTotalPages } = props;

  return (
    <ClipsPageContextProvider
      initialQueryParams={initialQueryParams}
      scope={scope}
      ssrClips={ssrClips}
      ssrTotalPages={ssrTotalPages}
    >
      <MediaListPageHeader scope={scope} />
      <MainWrapper>
        <MainChipColumn chips={<ClipsPageChipRow chipsConfig={chipsConfig} />}>
          <ClipsDirectorySearch>
            <ClipsPageList />
          </ClipsDirectorySearch>
        </MainChipColumn>
      </MainWrapper>
    </ClipsPageContextProvider>
  );
}

function ClipsDirectorySearch({ children }: { children: ReactNode }) {
  const { applyDirectoryTerm, filterParams, isCategoryListOpen, scope } = useClipsPageContext();

  return (
    <BrowseDirectorySearch
      active={scope === 'browse'}
      categoryChosen={filterParams.category !== null && filterParams.category !== ''}
      categoryListOpen={isCategoryListOpen}
      chip="clips"
      onDirectoryTerm={applyDirectoryTerm}
    >
      {children}
    </BrowseDirectorySearch>
  );
}

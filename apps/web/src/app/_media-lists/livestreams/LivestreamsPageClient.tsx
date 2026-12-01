'use client';

import type { ReactNode } from 'react';

import type { DTOItem } from '@podverse/helpers';

import { BrowseDirectorySearch } from '../../../components/Browse/BrowseDirectorySearch';
import { MainChipColumn } from '../../../components/Main/MainChipColumn';
import { MainWrapper } from '../../../components/Main/MainWrapper';
import type { MediaListChipsConfig } from '../../../components/MediaListChips/MediaListChips';
import { MediaListChips } from '../../../components/MediaListChips/MediaListChips';
import type { MediaListScope } from '../../../utils/mediaListChips';
import { MediaListPageHeader } from '../MediaListPageHeader';
import {
  LivestreamsPageContextProvider,
  useLivestreamsPageContext,
} from './LivestreamsPageContext';
import { LivestreamsPageList } from './LivestreamsPageList';

type LivestreamsPageClientProps = {
  scope: MediaListScope;
  chipsConfig: MediaListChipsConfig;
  initialPage: number;
  ssrItems: DTOItem[];
  ssrTotalPages: number;
};

export type LivestreamsListProps = Omit<LivestreamsPageClientProps, 'chipsConfig'>;

export function LivestreamsPageClient(props: LivestreamsPageClientProps) {
  const { chipsConfig, initialPage, scope, ssrItems, ssrTotalPages } = props;

  return (
    <LivestreamsPageContextProvider
      initialPage={initialPage}
      scope={scope}
      ssrItems={ssrItems}
      ssrTotalPages={ssrTotalPages}
    >
      <MediaListPageHeader scope={scope} />
      <MainWrapper>
        <MainChipColumn chips={<MediaListChips {...chipsConfig} />}>
          <LivestreamsDirectorySearch>
            <LivestreamsPageList />
          </LivestreamsDirectorySearch>
        </MainChipColumn>
      </MainWrapper>
    </LivestreamsPageContextProvider>
  );
}

function LivestreamsDirectorySearch({ children }: { children: ReactNode }) {
  const { applyDirectoryTerm, scope } = useLivestreamsPageContext();

  return (
    <BrowseDirectorySearch
      active={scope === 'browse'}
      categoryChosen={false}
      categoryListOpen={false}
      chip="livestreams"
      onDirectoryTerm={applyDirectoryTerm}
    >
      {children}
    </BrowseDirectorySearch>
  );
}

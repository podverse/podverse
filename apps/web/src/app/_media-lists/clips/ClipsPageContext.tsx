'use client';

import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

import type { DTOClip } from '@podverse/helpers';
import { getTotalPages, removeQueryParamByPattern } from '@podverse/helpers';
import type { QueryParamsGetManyPartial } from '@podverse/helpers-requests';

import { browseDirectoryListQuery } from '../../../components/Browse/browseDirectoryListQuery';
import { setDirectorySearchError } from '../../../components/Browse/directorySearchErrorStore';
import { isDirectoryFilterHttpError } from '../../../components/Browse/isDirectoryFilterHttpError';
import { useAccount } from '../../../contexts/Account';
import { getApiRequestService } from '../../../factories/apiRequestService';
import { useFilterDefaults } from '../../../hooks/useFilterDefaults';
import { useListPageCache } from '../../../hooks/useListPageCache';
import { useSkipInitialEffect } from '../../../hooks/useSkipInitialEffect';
import type { MediaListScope } from '../../../utils/mediaListChips';
import { getEpisodesPageFilterParams } from '../episodes/EpisodesPageDropdownConfig';

interface ClipsPageContextType {
  scope: MediaListScope;
  filterParams: QueryParamsGetManyPartial;
  setFilterParams: (params: QueryParamsGetManyPartial) => void;
  clips: DTOClip[];
  setClips: (clips: DTOClip[]) => void;
  totalPages: number;
  setTotalPages: (totalPages: number) => void;
  isLoading: boolean;
  setIsLoading: (isLoading: boolean) => void;
  showSubscribeMessage: boolean;
  setShowSubscribeMessage: (show: boolean) => void;
  isCategoryListOpen: boolean;
  setIsCategoryListOpen: (open: boolean) => void;
  applyDirectoryTerm: (term: string | null) => void;
}

const ClipsPageContext = createContext<ClipsPageContextType | undefined>(undefined);

interface ClipsPageContextProviderProps {
  children: ReactNode;
  initialQueryParams: QueryParamsGetManyPartial;
  scope: MediaListScope;
  ssrClips: DTOClip[];
  ssrTotalPages: number;
}

export const ClipsPageContextProvider = ({
  children,
  initialQueryParams,
  scope,
  ssrClips,
  ssrTotalPages,
}: ClipsPageContextProviderProps) => {
  const router = useRouter();
  const [directoryTerm, setDirectoryTerm] = useState<string | null>(null);

  const {
    filterParams,
    setFilterParams,
    data: clips,
    setData: setClips,
    totalPages,
    setTotalPages,
    shouldSkipFetch,
  } = useListPageCache<QueryParamsGetManyPartial, DTOClip[]>({
    routeKey: `${scope}-clips`,
    initialParams: initialQueryParams,
    ssrData: ssrClips ?? [],
    ssrTotalPages,
    cacheWrites: directoryTerm === null,
  });

  const { loggedInAccount } = useAccount();
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [showSubscribeMessage, setShowSubscribeMessage] = useState<boolean>(
    scope === 'subscribed' && loggedInAccount === null
  );
  const [isCategoryListOpen, setIsCategoryListOpen] = useState<boolean>(false);
  const filterParamsRef = useRef(filterParams);
  filterParamsRef.current = filterParams;
  const listRequestIdRef = useRef(0);
  const applyDirectoryTerm = useCallback(
    (term: string | null) => {
      setDirectorySearchError(false);
      setDirectoryTerm(term);
      const current = filterParamsRef.current;
      if (current.page !== 1) {
        setFilterParams({ ...current, page: 1 });
      }
    },
    [setFilterParams]
  );
  const categoryChosen = filterParams.category !== null && filterParams.category !== '';

  // Choosing a category drops the directory term. The category write already sets the page, so
  // this effect leaves filter params alone.
  useEffect(() => {
    if (categoryChosen) {
      setDirectoryTerm(null);
    }
  }, [categoryChosen]);

  useFilterDefaults(scope === 'subscribed' ? 'subscribed-clips' : 'clips', filterParams);

  useSkipInitialEffect(() => {
    if (shouldSkipFetch.current && directoryTerm === null) {
      shouldSkipFetch.current = false;
      return;
    }
    shouldSkipFetch.current = false;

    const requestId = listRequestIdRef.current + 1;
    listRequestIdRef.current = requestId;

    async function fetchItems() {
      if (filterParams.type === 'subscribed') {
        if (!loggedInAccount) {
          setClips([]);
          setShowSubscribeMessage(true);
          setIsLoading(false);
          return;
        }
      }

      setIsLoading(true);
      setDirectorySearchError(false);

      const { currentSort, currentRange, currentType } = getEpisodesPageFilterParams(
        {
          page: filterParams.page,
          type: filterParams.type,
          sort: filterParams.sort,
          range: filterParams.range,
          category: filterParams.category,
        },
        !!loggedInAccount,
        scope
      );

      try {
        const response = await getApiRequestService().reqClipGetManyPublic({
          page: filterParams.page,
          medium: 'av',
          type: currentType,
          sort: currentSort,
          range: currentRange,
          category: filterParams.category,
          ...browseDirectoryListQuery({
            browse: scope === 'browse',
            subscribed: currentType === 'subscribed',
            term: directoryTerm,
            categoryChosen: filterParams.category !== null && filterParams.category !== '',
          }),
        });
        if (listRequestIdRef.current !== requestId) {
          return;
        }

        if (!filterParams.category && new URLSearchParams(window.location.search).has('category')) {
          router.replace(
            removeQueryParamByPattern(
              `${window.location.pathname}${window.location.search}`,
              'category'
            )
          );
        }

        const totalPages = getTotalPages(
          response.meta.count,
          response.meta.limit,
          response.data.length,
          filterParams.page
        );
        setTotalPages(totalPages);
        setClips(response.data);
        setShowSubscribeMessage(false);
      } catch (error) {
        if (listRequestIdRef.current !== requestId) {
          return;
        }
        if (directoryTerm !== null && isDirectoryFilterHttpError(error)) {
          setDirectorySearchError(true);
          setClips([]);
          setTotalPages(1);
        }
      } finally {
        if (listRequestIdRef.current === requestId) {
          setIsLoading(false);
        }
      }
    }
    fetchItems();
  }, [directoryTerm, filterParams, loggedInAccount, scope]);

  return (
    <ClipsPageContext.Provider
      value={{
        scope,
        filterParams,
        setFilterParams,
        clips,
        setClips,
        totalPages,
        setTotalPages,
        isLoading,
        setIsLoading,
        showSubscribeMessage,
        setShowSubscribeMessage,
        isCategoryListOpen,
        setIsCategoryListOpen,
        applyDirectoryTerm,
      }}
    >
      {children}
    </ClipsPageContext.Provider>
  );
};

export const useClipsPageContext = () => {
  const ctx = useContext(ClipsPageContext);
  if (!ctx) {
    throw new Error('useClipsPageContext must be used within a ClipsPageContextProvider');
  }
  return ctx;
};

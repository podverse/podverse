'use client';

import type { ReactNode } from 'react';
import { createContext, useCallback, useContext, useRef, useState } from 'react';

import type { DTOItem } from '@podverse/helpers';
import { getTotalPages } from '@podverse/helpers';
import type { QueryParamsGetManyPartialMusic } from '@podverse/helpers-requests';

import { browseDirectoryListQuery } from '../../../components/Browse/browseDirectoryListQuery';
import { setDirectorySearchError } from '../../../components/Browse/directorySearchErrorStore';
import { isDirectoryFilterHttpError } from '../../../components/Browse/isDirectoryFilterHttpError';
import { useAccount } from '../../../contexts/Account';
import { getApiRequestService } from '../../../factories/apiRequestService';
import { useFilterDefaults } from '../../../hooks/useFilterDefaults';
import { useListPageCache } from '../../../hooks/useListPageCache';
import { useSkipInitialEffect } from '../../../hooks/useSkipInitialEffect';
import type { MediaListScope } from '../../../utils/mediaListChips';
import { getTracksPageFilterParams } from './TracksPageDropdownConfig';

interface TracksPageContextType {
  scope: MediaListScope;
  filterParams: QueryParamsGetManyPartialMusic;
  setFilterParams: (params: QueryParamsGetManyPartialMusic) => void;
  items: DTOItem[];
  setItems: (items: DTOItem[]) => void;
  totalPages: number;
  setTotalPages: (totalPages: number) => void;
  isLoading: boolean;
  setIsLoading: (isLoading: boolean) => void;
  showSubscribeMessage: boolean;
  setShowSubscribeMessage: (show: boolean) => void;
  applyDirectoryTerm: (term: string | null) => void;
}

const TracksPageContext = createContext<TracksPageContextType | undefined>(undefined);

interface TracksPageContextProviderProps {
  children: ReactNode;
  initialQueryParams: QueryParamsGetManyPartialMusic;
  scope: MediaListScope;
  ssrItems: DTOItem[];
  ssrTotalPages: number;
}

export const TracksPageContextProvider = ({
  children,
  initialQueryParams,
  scope,
  ssrItems,
  ssrTotalPages,
}: TracksPageContextProviderProps) => {
  const [directoryTerm, setDirectoryTerm] = useState<string | null>(null);
  const {
    filterParams,
    setFilterParams,
    data: items,
    setData: setItems,
    totalPages,
    setTotalPages,
    shouldSkipFetch,
  } = useListPageCache<QueryParamsGetManyPartialMusic, DTOItem[]>({
    routeKey: `${scope}-tracks`,
    initialParams: initialQueryParams,
    ssrData: ssrItems ?? [],
    ssrTotalPages,
    cacheWrites: directoryTerm === null,
  });

  const { loggedInAccount } = useAccount();
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [showSubscribeMessage, setShowSubscribeMessage] = useState<boolean>(
    scope === 'subscribed' && loggedInAccount === null
  );
  const apiRequestService = getApiRequestService();
  const medium = 'music';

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

  useFilterDefaults(scope === 'subscribed' ? 'subscribed-tracks' : 'tracks', filterParams);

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
          setItems([]);
          setShowSubscribeMessage(true);
          setIsLoading(false);
          return;
        }
      }

      setIsLoading(true);
      setDirectorySearchError(false);

      const { currentSort, currentRange, currentType } = getTracksPageFilterParams(
        {
          page: filterParams.page,
          type: filterParams.type,
          sort: filterParams.sort,
          range: filterParams.range,
        },
        !!loggedInAccount,
        scope
      );

      try {
        const response = await apiRequestService.reqItemGetMany({
          page: filterParams.page,
          medium,
          type: currentType,
          sort: currentSort,
          range: currentRange,
          category: null,
          ...browseDirectoryListQuery({
            browse: scope === 'browse',
            subscribed: currentType === 'subscribed',
            term: directoryTerm,
            categoryChosen: false,
          }),
        });
        if (listRequestIdRef.current !== requestId) {
          return;
        }

        const totalPages = getTotalPages(
          response.meta.count,
          response.meta.limit,
          response.data.length,
          filterParams.page
        );
        setTotalPages(totalPages);
        setItems(response.data);
        setShowSubscribeMessage(false);
      } catch (error) {
        if (listRequestIdRef.current !== requestId) {
          return;
        }
        if (directoryTerm !== null && isDirectoryFilterHttpError(error)) {
          setDirectorySearchError(true);
          setItems([]);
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
    <TracksPageContext.Provider
      value={{
        scope,
        filterParams,
        setFilterParams,
        items,
        setItems,
        totalPages,
        setTotalPages,
        isLoading,
        setIsLoading,
        showSubscribeMessage,
        setShowSubscribeMessage,
        applyDirectoryTerm,
      }}
    >
      {children}
    </TracksPageContext.Provider>
  );
};

export const useTracksPageContext = () => {
  const ctx = useContext(TracksPageContext);
  if (!ctx) {
    throw new Error('useTracksPageContext must be used within a TracksPageContextProvider');
  }
  return ctx;
};

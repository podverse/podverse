'use client';

import type { ReactNode } from 'react';
import { createContext, useCallback, useContext, useRef, useState } from 'react';

import type { DTOItem } from '@podverse/helpers';
import { getTotalPages } from '@podverse/helpers';

import { browseDirectoryListQuery } from '../../../components/Browse/browseDirectoryListQuery';
import { setDirectorySearchError } from '../../../components/Browse/directorySearchErrorStore';
import { isDirectoryFilterHttpError } from '../../../components/Browse/isDirectoryFilterHttpError';
import { useAccount } from '../../../contexts/Account';
import { getApiRequestService } from '../../../factories/apiRequestService';
import { useListPageCache } from '../../../hooks/useListPageCache';
import { useSkipInitialEffect } from '../../../hooks/useSkipInitialEffect';
import type { MediaListScope } from '../../../utils/mediaListChips';

type LivestreamsListParams = { page: number };

interface LivestreamsPageContextType {
  scope: MediaListScope;
  filterParams: LivestreamsListParams;
  setFilterParams: (params: LivestreamsListParams) => void;
  items: DTOItem[];
  totalPages: number;
  isLoading: boolean;
  applyDirectoryTerm: (term: string | null) => void;
}

const LivestreamsPageContext = createContext<LivestreamsPageContextType | undefined>(undefined);

interface LivestreamsPageContextProviderProps {
  children: ReactNode;
  initialPage: number;
  scope: MediaListScope;
  ssrItems: DTOItem[];
  ssrTotalPages: number;
}

export const LivestreamsPageContextProvider = ({
  children,
  initialPage,
  scope,
  ssrItems,
  ssrTotalPages,
}: LivestreamsPageContextProviderProps) => {
  const [directoryTerm, setDirectoryTerm] = useState<string | null>(null);
  const {
    filterParams,
    setFilterParams,
    data: items,
    setData: setItems,
    totalPages,
    setTotalPages,
    shouldSkipFetch,
  } = useListPageCache<LivestreamsListParams, DTOItem[]>({
    routeKey: `${scope}-livestreams`,
    initialParams: { page: initialPage },
    ssrData: ssrItems ?? [],
    ssrTotalPages,
    cacheWrites: directoryTerm === null,
  });

  const { loggedInAccount } = useAccount();
  const [isLoading, setIsLoading] = useState<boolean>(false);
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

  useSkipInitialEffect(() => {
    if (shouldSkipFetch.current && directoryTerm === null) {
      shouldSkipFetch.current = false;
      return;
    }
    shouldSkipFetch.current = false;

    const requestId = listRequestIdRef.current + 1;
    listRequestIdRef.current = requestId;

    async function fetchItems() {
      if (scope === 'subscribed' && !loggedInAccount) {
        setItems([]);
        setTotalPages(1);
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setDirectorySearchError(false);
      try {
        const response = await getApiRequestService().reqLiveItemGetManyUpcoming({
          type: scope === 'browse' ? 'global' : 'subscribed',
          medium: 'all',
          page: filterParams.page,
          ...browseDirectoryListQuery({
            browse: scope === 'browse',
            subscribed: scope !== 'browse',
            term: directoryTerm,
            categoryChosen: false,
          }),
        });
        if (listRequestIdRef.current !== requestId) {
          return;
        }
        setTotalPages(
          getTotalPages(
            response.meta.count,
            response.meta.limit,
            response.data.length,
            filterParams.page
          )
        );
        setItems(response.data);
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
    <LivestreamsPageContext.Provider
      value={{
        scope,
        filterParams,
        setFilterParams,
        items,
        totalPages,
        isLoading,
        applyDirectoryTerm,
      }}
    >
      {children}
    </LivestreamsPageContext.Provider>
  );
};

export const useLivestreamsPageContext = () => {
  const ctx = useContext(LivestreamsPageContext);
  if (!ctx) {
    throw new Error(
      'useLivestreamsPageContext must be used within a LivestreamsPageContextProvider'
    );
  }
  return ctx;
};

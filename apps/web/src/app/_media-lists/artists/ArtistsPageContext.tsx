'use client';

import type { ReactNode } from 'react';
import { createContext, useCallback, useContext, useRef, useState } from 'react';

import type { DTOChannel } from '@podverse/helpers';
import { getTotalPages } from '@podverse/helpers';
import type { QueryParamsGetManyMusic } from '@podverse/helpers-requests';

import { browseDirectoryListQuery } from '../../../components/Browse/browseDirectoryListQuery';
import { setDirectoryFilterError } from '../../../components/Browse/directoryFilterErrorStore';
import { isDirectoryFilterHttpError } from '../../../components/Browse/isDirectoryFilterHttpError';
import { useAccount } from '../../../contexts/Account';
import { getApiRequestService } from '../../../factories/apiRequestService';
import { useFilterDefaults } from '../../../hooks/useFilterDefaults';
import { useListPageCache } from '../../../hooks/useListPageCache';
import { useSkipInitialEffect } from '../../../hooks/useSkipInitialEffect';
import type { MediaListScope } from '../../../utils/mediaListChips';
import { getArtistsPageFilterParams } from './ArtistsPageDropdownConfig';

interface ArtistsPageContextType {
  scope: MediaListScope;
  filterParams: QueryParamsGetManyMusic;
  setFilterParams: (params: QueryParamsGetManyMusic) => void;
  channels: DTOChannel[];
  setChannels: (channels: DTOChannel[]) => void;
  totalPages: number;
  setTotalPages: (totalPages: number) => void;
  isLoading: boolean;
  setIsLoading: (isLoading: boolean) => void;
  showSubscribeMessage: boolean;
  setShowSubscribeMessage: (show: boolean) => void;
  applyDirectoryTerm: (term: string | null) => void;
}

const ArtistsPageContext = createContext<ArtistsPageContextType | undefined>(undefined);

interface ArtistsPageContextProviderProps {
  children: ReactNode;
  initialQueryParams: QueryParamsGetManyMusic;
  scope: MediaListScope;
  ssrChannels: DTOChannel[];
  ssrTotalPages: number;
}

export const ArtistsPageContextProvider = ({
  children,
  initialQueryParams,
  scope,
  ssrChannels,
  ssrTotalPages,
}: ArtistsPageContextProviderProps) => {
  const [directoryTerm, setDirectoryTerm] = useState<string | null>(null);
  const {
    filterParams,
    setFilterParams,
    data: channels,
    setData: setChannels,
    totalPages,
    setTotalPages,
    shouldSkipFetch,
  } = useListPageCache<QueryParamsGetManyMusic, DTOChannel[]>({
    routeKey: `${scope}-artists`,
    initialParams: initialQueryParams,
    ssrData: ssrChannels ?? [],
    ssrTotalPages,
    cacheWrites: directoryTerm === null,
  });

  const { loggedInAccount } = useAccount();
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [showSubscribeMessage, setShowSubscribeMessage] = useState<boolean>(
    scope === 'subscribed' && loggedInAccount === null
  );

  const filterParamsRef = useRef(filterParams);
  filterParamsRef.current = filterParams;
  const listRequestIdRef = useRef(0);
  const applyDirectoryTerm = useCallback(
    (term: string | null) => {
      setDirectoryFilterError(false);
      setDirectoryTerm(term);
      const current = filterParamsRef.current;
      if (current.page !== 1) {
        setFilterParams({ ...current, page: 1 });
      }
    },
    [setFilterParams]
  );

  useFilterDefaults(scope === 'subscribed' ? 'subscribed-artists' : 'artists', filterParams);

  useSkipInitialEffect(() => {
    if (shouldSkipFetch.current && directoryTerm === null) {
      shouldSkipFetch.current = false;
      return;
    }
    shouldSkipFetch.current = false;

    const requestId = listRequestIdRef.current + 1;
    listRequestIdRef.current = requestId;

    async function fetchChannels() {
      if (filterParams.type === 'subscribed') {
        if (!loggedInAccount) {
          setChannels([]);
          setShowSubscribeMessage(true);
          setIsLoading(false);
          return;
        }
      }

      setIsLoading(true);
      setDirectoryFilterError(false);

      const { currentSort, currentRange, currentType } = getArtistsPageFilterParams(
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
        const response = await getApiRequestService().reqChannelGetMany({
          page: filterParams.page,
          medium: 'publisher-music',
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
        setChannels(response.data);
        setShowSubscribeMessage(false);
      } catch (error) {
        if (listRequestIdRef.current !== requestId) {
          return;
        }
        if (directoryTerm !== null && isDirectoryFilterHttpError(error)) {
          setDirectoryFilterError(true);
          setChannels([]);
          setTotalPages(1);
        }
      } finally {
        if (listRequestIdRef.current === requestId) {
          setIsLoading(false);
        }
      }
    }
    fetchChannels();
  }, [directoryTerm, filterParams, loggedInAccount, scope]);

  return (
    <ArtistsPageContext.Provider
      value={{
        scope,
        filterParams,
        setFilterParams,
        channels,
        setChannels,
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
    </ArtistsPageContext.Provider>
  );
};

export const useArtistsPageContext = () => {
  const ctx = useContext(ArtistsPageContext);
  if (!ctx) {
    throw new Error('useArtistsPageContext must be used within a ArtistsPageContextProvider');
  }
  return ctx;
};

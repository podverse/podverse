'use client';

import type { ReactNode } from 'react';
import { createContext, useCallback, useContext, useRef, useState } from 'react';

import type { DTOAccount } from '@podverse/helpers';
import { getTotalPages } from '@podverse/helpers';
import type {
  QueryParamsStatsRange,
  QueryParamsSubscribedFullSort,
  QueryParamsSubscribedType,
} from '@podverse/helpers-requests';

import { browseDirectoryListQuery } from '../../components/Browse/browseDirectoryListQuery';
import { setDirectoryFilterError } from '../../components/Browse/directoryFilterErrorStore';
import { isDirectoryFilterHttpError } from '../../components/Browse/isDirectoryFilterHttpError';
import { useAccount } from '../../contexts/Account';
import { getApiRequestService } from '../../factories/apiRequestService';
import { useFilterDefaults } from '../../hooks/useFilterDefaults';
import { useListPageCache } from '../../hooks/useListPageCache';
import { useSkipInitialEffect } from '../../hooks/useSkipInitialEffect';
import { getProfilesPageFilterParams } from './ProfilesPageDropdownConfig';

export type ProfilesPageQueryParams = {
  page: number;
  type: QueryParamsSubscribedType;
  sort: QueryParamsSubscribedFullSort;
  range: QueryParamsStatsRange | null;
};

interface ProfilesPageContextType {
  listScope: 'page' | 'browse' | 'subscribed';
  filterParams: ProfilesPageQueryParams;
  setFilterParams: (params: ProfilesPageQueryParams) => void;
  accounts: DTOAccount[];
  setAccounts: (accounts: DTOAccount[]) => void;
  totalPages: number;
  setTotalPages: (totalPages: number) => void;
  isLoading: boolean;
  setIsLoading: (isLoading: boolean) => void;
  showSubscribeMessage: boolean;
  setShowSubscribeMessage: (show: boolean) => void;
  applyDirectoryTerm: (term: string | null) => void;
}

const ProfilesPageContext = createContext<ProfilesPageContextType | undefined>(undefined);

interface ProfilesPageContextProviderProps {
  children: ReactNode;
  initialQueryParams: ProfilesPageQueryParams;
  listScope: 'page' | 'browse' | 'subscribed';
  ssrAccounts: DTOAccount[];
  ssrTotalPages: number;
}

export const ProfilesPageContextProvider = ({
  children,
  initialQueryParams,
  listScope,
  ssrAccounts,
  ssrTotalPages,
}: ProfilesPageContextProviderProps) => {
  const [directoryTerm, setDirectoryTerm] = useState<string | null>(null);
  // Use the list page cache hook for back navigation caching
  const {
    filterParams,
    setFilterParams,
    data: accounts,
    setData: setAccounts,
    totalPages,
    setTotalPages,
    shouldSkipFetch,
  } = useListPageCache<ProfilesPageQueryParams, DTOAccount[]>({
    routeKey:
      listScope === 'browse'
        ? 'browse-users'
        : listScope === 'subscribed'
          ? 'subscribed-users'
          : 'profiles',
    initialParams: initialQueryParams,
    ssrData: ssrAccounts ?? [],
    ssrTotalPages,
    cacheWrites: directoryTerm === null,
  });

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const { loggedInAccount } = useAccount();
  const [showSubscribeMessage, setShowSubscribeMessage] = useState<boolean>(
    () => listScope === 'subscribed' && (loggedInAccount === null || loggedInAccount === undefined)
  );
  const apiRequestService = getApiRequestService();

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

  useFilterDefaults(
    listScope === 'browse'
      ? 'browse-users'
      : listScope === 'subscribed'
        ? 'subscribed-users'
        : 'profiles',
    filterParams
  );

  useSkipInitialEffect(() => {
    if (shouldSkipFetch.current && directoryTerm === null) {
      shouldSkipFetch.current = false;
      return;
    }
    shouldSkipFetch.current = false;

    const requestId = listRequestIdRef.current + 1;
    listRequestIdRef.current = requestId;

    async function fetchAccounts() {
      if (filterParams.type === 'subscribed') {
        if (!loggedInAccount) {
          setAccounts([]);
          setShowSubscribeMessage(true);
          setIsLoading(false);
          return;
        }
      }

      setIsLoading(true);
      setDirectoryFilterError(false);

      const { currentSort, currentRange, currentType } = getProfilesPageFilterParams(
        {
          page: filterParams.page,
          type: filterParams.type,
          sort: filterParams.sort,
          range: filterParams.range,
        },
        !!loggedInAccount,
        listScope
      );

      try {
        const response = await apiRequestService.reqAccountGetMany({
          type: currentType,
          sort: currentSort,
          range: currentRange,
          page: filterParams.page,
          ...browseDirectoryListQuery({
            browse: listScope === 'browse',
            subscribed: currentType === 'subscribed',
            term: directoryTerm,
            categoryChosen: false,
          }),
        });
        if (listRequestIdRef.current !== requestId) {
          return;
        }

        const totalPages = getTotalPages(
          response.meta.count || response.data.length,
          response.meta.limit || 50,
          response.data.length,
          filterParams.page
        );
        setTotalPages(totalPages);
        setAccounts(response.data);
        setShowSubscribeMessage(false);
      } catch (error) {
        if (listRequestIdRef.current !== requestId) {
          return;
        }
        if (directoryTerm !== null && isDirectoryFilterHttpError(error)) {
          setDirectoryFilterError(true);
          setAccounts([]);
          setTotalPages(1);
        }
      } finally {
        if (listRequestIdRef.current === requestId) {
          setIsLoading(false);
        }
      }
    }
    fetchAccounts();
  }, [directoryTerm, filterParams, listScope, loggedInAccount]);

  return (
    <ProfilesPageContext.Provider
      value={{
        listScope,
        filterParams,
        setFilterParams,
        accounts,
        setAccounts,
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
    </ProfilesPageContext.Provider>
  );
};

export const useProfilesPageContext = () => {
  const ctx = useContext(ProfilesPageContext);
  if (!ctx) {
    throw new Error('useProfilesPageContext must be used within a ProfilesPageContextProvider');
  }
  return ctx;
};

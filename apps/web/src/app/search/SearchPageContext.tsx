'use client';

import type { ReactNode } from 'react';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

import type {
  DTOChannel,
  QueryParamsPodcastIndexSearchMedium,
  SearchPodcastsFeed,
} from '@podverse/helpers';
import { getTotalPages, SEARCH_LIST_SORT_PREF_SCOPE } from '@podverse/helpers';

import { isDirectoryFilterHttpError } from '../../components/Browse/isDirectoryFilterHttpError';
import { useConfig } from '../../contexts/Config';
import { getApiRequestService } from '../../factories/apiRequestService';
import { useSortPref } from '../../hooks/useSortPref';

type SearchPageParams = {
  medium: QueryParamsPodcastIndexSearchMedium;
  q: string;
};

interface SearchPageContextType {
  searchParams: SearchPageParams;
  setSearchParams: (params: SearchPageParams) => void;
  searchResultFeeds: SearchPodcastsFeed[];
  setSearchResultFeeds: (feeds: SearchPodcastsFeed[]) => void;
  isLoading: boolean;
  setIsLoading: (isLoading: boolean) => void;
  isCatalogSearch: boolean;
  catalogChannels: DTOChannel[];
  catalogFilterError: boolean;
  catalogPage: number;
  setCatalogPage: (page: number) => void;
  catalogTotalPages: number;
}

const SearchPageContext = createContext<SearchPageContextType | undefined>(undefined);

interface SearchPageContextProviderProps {
  children: ReactNode;
  hasExplicitMedium: boolean;
  initialMedium: QueryParamsPodcastIndexSearchMedium;
  initialQuery: string;
}

function writeSearchQueryToUrl(q: string): void {
  const url = new URL(window.location.href);
  const trimmed = q.trim();
  if (trimmed.length > 0) {
    url.searchParams.set('q', trimmed);
  } else {
    url.searchParams.delete('q');
  }
  url.searchParams.delete('medium');
  const next = `${url.pathname}${url.search}${url.hash}`;
  window.history.replaceState(null, '', next);
}

export const SearchPageContextProvider = ({
  children,
  hasExplicitMedium,
  initialMedium,
  initialQuery,
}: SearchPageContextProviderProps) => {
  const trimmedInitialQuery = initialQuery.trim();
  const [searchParams, setSearchParamsState] = useState<SearchPageParams>({
    medium: initialMedium,
    q: trimmedInitialQuery,
  });
  const [searchResultFeeds, setSearchResultFeeds] = useState<SearchPodcastsFeed[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(trimmedInitialQuery.length > 0);
  const isCatalogSearch = useConfig().public.catalog.podcastIndexIdAllowlist !== null;
  const [catalogChannels, setCatalogChannels] = useState<DTOChannel[]>([]);
  const [catalogFilterError, setCatalogFilterError] = useState(false);
  const [catalogPage, setCatalogPage] = useState<number>(1);
  const [catalogTotalPages, setCatalogTotalPages] = useState<number>(1);
  const catalogRequestIdRef = useRef(0);
  const apiRequestService = getApiRequestService();

  const setSearchParams = useCallback((params: SearchPageParams) => {
    setSearchParamsState(params);
    setCatalogPage(1);
    setCatalogFilterError(false);
    writeSearchQueryToUrl(params.q);
  }, []);

  useSortPref({
    hasExplicitUrlParams: hasExplicitMedium,
    scope: SEARCH_LIST_SORT_PREF_SCOPE,
    values: { type: searchParams.medium },
  });

  const skipEmptyMountRef = useRef(true);
  useEffect(() => {
    if (skipEmptyMountRef.current) {
      skipEmptyMountRef.current = false;
      if (searchParams.q.trim() === '') {
        return;
      }
    }

    async function fetchSearchResults() {
      catalogRequestIdRef.current += 1;
      const requestId = catalogRequestIdRef.current;
      const trimmedQ = searchParams.q.trim();
      setIsLoading(true);
      setCatalogFilterError(false);
      if (!trimmedQ) {
        setSearchResultFeeds([]);
        setCatalogChannels([]);
        setCatalogTotalPages(1);
      } else if (isCatalogSearch) {
        try {
          const response = await apiRequestService.reqChannelSearchByTitle({
            q: trimmedQ,
            medium: searchParams.medium,
            page: catalogPage,
          });
          if (requestId !== catalogRequestIdRef.current) {
            return;
          }
          setCatalogChannels(response.data);
          setCatalogTotalPages(
            getTotalPages(
              response.meta.count,
              response.meta.limit,
              response.data.length,
              catalogPage
            )
          );
        } catch (error) {
          if (requestId !== catalogRequestIdRef.current) {
            return;
          }
          setCatalogChannels([]);
          setCatalogTotalPages(1);
          if (isDirectoryFilterHttpError(error)) {
            setCatalogFilterError(true);
          } else {
            console.error('Error fetching catalog search results:', error);
          }
        }
      } else {
        try {
          const response = await apiRequestService.reqPodcastIndexSearchPodcasts({
            medium: searchParams.medium,
            q: trimmedQ,
          });
          setSearchResultFeeds(response.feeds);
        } catch (error) {
          console.error('Error fetching search results:', error);
          setSearchResultFeeds([]);
        }
      }
      setIsLoading(false);
    }
    fetchSearchResults();
  }, [searchParams, catalogPage]);

  return (
    <SearchPageContext.Provider
      value={{
        searchParams,
        setSearchParams,
        searchResultFeeds,
        setSearchResultFeeds,
        isLoading,
        setIsLoading,
        isCatalogSearch,
        catalogChannels,
        catalogFilterError,
        catalogPage,
        setCatalogPage,
        catalogTotalPages,
      }}
    >
      {children}
    </SearchPageContext.Provider>
  );
};

export const useSearchPageContext = () => {
  const ctx = useContext(SearchPageContext);
  if (!ctx) {
    throw new Error('useSearchPageContext must be used within a SearchPageContextProvider');
  }
  return ctx;
};

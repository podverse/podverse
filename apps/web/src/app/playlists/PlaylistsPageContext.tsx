'use client';

import type { ReactNode } from 'react';
import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';

import type { DTOPlaylist, QueryParamsQueueMedium } from '@podverse/helpers';
import { getTotalPages } from '@podverse/helpers';
import type { QueryParamsPlaylists } from '@podverse/helpers-requests';

import { browseDirectoryListQuery } from '../../components/Browse/browseDirectoryListQuery';
import { setDirectorySearchError } from '../../components/Browse/directorySearchErrorStore';
import { isDirectoryFilterHttpError } from '../../components/Browse/isDirectoryFilterHttpError';
import { useAccount } from '../../contexts/Account';
import { useConfig } from '../../contexts/Config';
import { getApiRequestService } from '../../factories/apiRequestService';
import { useFilterDefaults } from '../../hooks/useFilterDefaults';
import { useListPageCache } from '../../hooks/useListPageCache';
import { useSkipInitialEffect } from '../../hooks/useSkipInitialEffect';
import { getPlaylistsPageFilterParams } from './PlaylistsPageDropdownConfig';
import { playlistQueryTag } from './resolvePlaylistsPageFilters';

interface PlaylistsPageContextType {
  listScope: 'page' | 'browse' | 'subscribed';
  filterParams: QueryParamsPlaylists;
  setFilterParams: (params: QueryParamsPlaylists) => void;
  musicFilterVisible: boolean;
  playlists: DTOPlaylist[];
  setPlaylists: (playlists: DTOPlaylist[]) => void;
  totalPages: number;
  setTotalPages: (totalPages: number) => void;
  isLoading: boolean;
  setIsLoading: (isLoading: boolean) => void;
  showLoginMessage: boolean;
  setShowLoginMessage: (show: boolean) => void;
  applyDirectoryTerm: (term: string | null) => void;
}

const PlaylistsPageContext = createContext<PlaylistsPageContextType | undefined>(undefined);

interface PlaylistsPageContextProviderProps {
  children: ReactNode;
  initialQueryParams: QueryParamsPlaylists;
  listScope: 'page' | 'browse' | 'subscribed';
  musicFilterVisible: boolean;
  rememberedMedium?: QueryParamsQueueMedium;
  ssrPlaylists: DTOPlaylist[];
  ssrTotalPages: number;
}

export const PlaylistsPageContextProvider = ({
  children,
  initialQueryParams,
  listScope,
  musicFilterVisible: initialMusicFilterVisible,
  rememberedMedium,
  ssrPlaylists,
  ssrTotalPages,
}: PlaylistsPageContextProviderProps) => {
  const musicEnabled = useConfig().public.catalog.musicEnabled;
  const [directoryTerm, setDirectoryTerm] = useState<string | null>(null);
  // Use the list page cache hook for back navigation caching
  const {
    filterParams,
    setFilterParams: setCachedFilterParams,
    data: playlists,
    setData: setPlaylists,
    totalPages,
    setTotalPages,
    shouldSkipFetch,
  } = useListPageCache<QueryParamsPlaylists, DTOPlaylist[]>({
    routeKey:
      listScope === 'browse'
        ? 'browse-playlists'
        : listScope === 'subscribed'
          ? 'subscribed-playlists'
          : 'playlists',
    initialParams: initialQueryParams,
    ssrData: ssrPlaylists ?? [],
    ssrTotalPages,
    cacheWrites: directoryTerm === null,
  });

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const { loggedInAccount } = useAccount();
  const [showLoginMessage, setShowLoginMessage] = useState<boolean>(
    () => listScope === 'subscribed' && (loggedInAccount === null || loggedInAccount === undefined)
  );
  const [musicFilterVisible, setMusicFilterVisible] = useState(
    () => musicEnabled || initialMusicFilterVisible
  );
  const [keepRememberedMedium, setKeepRememberedMedium] = useState(
    () => rememberedMedium !== undefined
  );
  const playlistRequestIdRef = useRef(0);

  const setFilterParams = useCallback(
    (params: QueryParamsPlaylists) => {
      setKeepRememberedMedium(false);
      setCachedFilterParams(params);
    },
    [setCachedFilterParams]
  );
  const filterParamsRef = useRef(filterParams);
  filterParamsRef.current = filterParams;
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

  const cookieFilterParams = useMemo(() => {
    if (!keepRememberedMedium || rememberedMedium === undefined) {
      return filterParams;
    }
    if (filterParams.medium === rememberedMedium) {
      return filterParams;
    }
    return { ...filterParams, medium: rememberedMedium };
  }, [filterParams, keepRememberedMedium, rememberedMedium]);

  useFilterDefaults(
    listScope === 'browse'
      ? 'browse-playlists'
      : listScope === 'subscribed'
        ? 'subscribed-playlists'
        : 'playlists',
    cookieFilterParams
  );

  useSkipInitialEffect(() => {
    if (shouldSkipFetch.current && directoryTerm === null) {
      shouldSkipFetch.current = false;
      return;
    }
    shouldSkipFetch.current = false;

    const requestId = playlistRequestIdRef.current + 1;
    playlistRequestIdRef.current = requestId;
    const isCurrent = () => playlistRequestIdRef.current === requestId;

    async function fetchPlaylists() {
      if (filterParams.type === 'private' || filterParams.type === 'private_followed') {
        if (!loggedInAccount) {
          if (!isCurrent()) {
            return;
          }
          setPlaylists([]);
          setShowLoginMessage(true);
          return;
        }
      }

      setIsLoading(true);
      setDirectorySearchError(false);

      try {
        const { currentSort, currentRange, currentType, currentMedium } =
          getPlaylistsPageFilterParams(
            {
              page: filterParams.page,
              type: filterParams.type,
              sort: filterParams.sort,
              range: filterParams.range,
              medium: filterParams.medium,
            },
            !!loggedInAccount
          );

        const api = getApiRequestService();
        const visitorTag = playlistQueryTag(currentType, filterParams.tag ?? null);
        const directoryQuery = browseDirectoryListQuery({
          browse: listScope === 'browse',
          subscribed: currentType !== 'public',
          term: directoryTerm,
          categoryChosen: false,
        });
        const listQuery = (
          page: number,
          medium: QueryParamsQueueMedium,
          tag: string | undefined
        ): QueryParamsPlaylists => ({
          page,
          type: currentType,
          sort: currentSort,
          range: currentRange,
          medium,
          ...(tag === undefined ? {} : { tag }),
        });

        if (musicEnabled) {
          const response = await api.reqPlaylistGetMany({
            ...listQuery(filterParams.page, currentMedium, visitorTag),
            ...directoryQuery,
          });
          if (!isCurrent()) {
            return;
          }
          applyPlaylistPage(response, filterParams.page);
          setMusicFilterVisible(true);
          return;
        }

        if (currentMedium === 'music') {
          const response = await api.reqPlaylistGetMany({
            ...listQuery(filterParams.page, 'music', visitorTag),
            ...directoryQuery,
          });
          if (!isCurrent()) {
            return;
          }
          if (response.data.length === 0) {
            setFilterParams({ ...filterParams, medium: 'all', page: 1 });
            return;
          }
          applyPlaylistPage(response, filterParams.page);
          setMusicFilterVisible(true);
          return;
        }

        const [response, musicProbe] = await Promise.all([
          api.reqPlaylistGetMany({
            ...listQuery(filterParams.page, currentMedium, visitorTag),
            ...directoryQuery,
          }),
          api.reqPlaylistGetMany(listQuery(1, 'music', undefined)),
        ]);
        if (!isCurrent()) {
          return;
        }
        applyPlaylistPage(response, filterParams.page);
        setMusicFilterVisible(musicProbe.data.length > 0);
      } catch (error) {
        if (!isCurrent()) {
          return;
        }
        if (directoryTerm !== null && isDirectoryFilterHttpError(error)) {
          setDirectorySearchError(true);
          setPlaylists([]);
          setTotalPages(1);
        }
        setIsLoading(false);
      }
    }

    function applyPlaylistPage(
      response: { data: DTOPlaylist[]; meta: { count: number | null; limit: number } },
      page: number
    ) {
      const nextTotalPages = getTotalPages(
        response.meta.count,
        response.meta.limit,
        response.data.length,
        page
      );
      setTotalPages(nextTotalPages);
      setPlaylists(response.data);
      setShowLoginMessage(false);
      setIsLoading(false);
    }

    void fetchPlaylists();
  }, [directoryTerm, filterParams, listScope, loggedInAccount, musicEnabled, setFilterParams]);

  return (
    <PlaylistsPageContext.Provider
      value={{
        listScope,
        filterParams,
        setFilterParams,
        musicFilterVisible,
        playlists,
        setPlaylists,
        totalPages,
        setTotalPages,
        isLoading,
        setIsLoading,
        showLoginMessage,
        setShowLoginMessage,
        applyDirectoryTerm,
      }}
    >
      {children}
    </PlaylistsPageContext.Provider>
  );
};

export const usePlaylistsPageContext = () => {
  const ctx = useContext(PlaylistsPageContext);
  if (!ctx) {
    throw new Error('usePlaylistsPageContext must be used within a PlaylistsPageContextProvider');
  }
  return ctx;
};

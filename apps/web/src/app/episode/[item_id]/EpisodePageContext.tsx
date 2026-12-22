'use client';

import { useParams } from 'next/navigation';
import type { ReactNode } from 'react';
import { createContext, useContext, useRef, useState } from 'react';

import type { DTOClip, DTOItemChapter, DTOItemSoundbite, TranscriptRow } from '@podverse/helpers';
import { getTotalPages } from '@podverse/helpers';
import type { QueryParamsItem } from '@podverse/helpers-requests';

import { useAccount } from '../../../contexts/Account';
import { checkBackNavFlag } from '../../../contexts/Navigation';
import { getApiRequestService } from '../../../factories/apiRequestService';
import { useCommittedPaginationTotalPages } from '../../../hooks/settledTotalPages';
import { usePageStateCache } from '../../../hooks/usePageStateCache';
import { useSkipInitialEffect } from '../../../hooks/useSkipInitialEffect';
import { useSortPref } from '../../../hooks/useSortPref';
import { buildDetailSortPrefPatch } from '../../../utils/localSettings/detailSortPrefs';
import { definedProps, getPageState } from '../../../utils/pageStateCache';
import { getTranscriptRowsFromTranscriptString } from '../../../utils/transcript';
import { getEpisodePageFilterParams } from './EpisodePageDropdownConfig';

// Type for cached data
interface EpisodePageCachedData {
  itemChapters: DTOItemChapter[];
  itemSoundbites: DTOItemSoundbite[];
  clips: DTOClip[];
  totalPages: number;
  transcriptRows: TranscriptRow[];
}

interface EpisodePageContextType {
  filterParams: QueryParamsItem;
  setFilterParams: (params: QueryParamsItem) => void;
  itemChapters: DTOItemChapter[];
  setItemChapters: (itemChapters: DTOItemChapter[]) => void;
  itemSoundbites: DTOItemSoundbite[];
  setItemSoundbites: (itemSoundbites: DTOItemSoundbite[]) => void;
  clips: DTOClip[];
  setClips: (clips: DTOClip[]) => void;
  totalPages: number;
  setTotalPages: (totalPages: number) => void;
  transcriptRows: TranscriptRow[];
  setTranscriptRows: (transcriptRows: TranscriptRow[]) => void;
  isLoading: boolean;
  setIsLoading: (isLoading: boolean) => void;
}

const EpisodePageContext = createContext<EpisodePageContextType | undefined>(undefined);

interface EpisodePageContextProviderProps {
  children: ReactNode;
  hasExplicitUrlParams: boolean;
  initialQueryParams: QueryParamsItem;
  ssrItemIdText: string;
}

export const EpisodePageContextProvider = ({
  children,
  hasExplicitUrlParams,
  initialQueryParams,
  ssrItemIdText,
}: EpisodePageContextProviderProps) => {
  const params = useParams();

  if (typeof params.item_id !== 'string') {
    return null;
  }

  const item_id = params.item_id;
  const routeKey = `episode-${item_id}`;

  // Use synchronous sessionStorage check instead of async React state
  const isBackNav = checkBackNavFlag();

  // Check for cached state on back navigation
  const cachedState = isBackNav
    ? getPageState<QueryParamsItem, EpisodePageCachedData>(routeKey)
    : null;
  const restoredFromCacheRef = useRef(!!cachedState?.data);

  const [filterParams, setFilterParams] = useState<QueryParamsItem>(
    cachedState?.filterParams ?? initialQueryParams
  );
  const [itemChapters, setItemChapters] = useState<DTOItemChapter[]>(
    cachedState?.data?.itemChapters ?? []
  );
  const [itemSoundbites, setItemSoundbites] = useState<DTOItemSoundbite[]>(
    cachedState?.data?.itemSoundbites ?? []
  );
  const [clips, setClips] = useState<DTOClip[]>(cachedState?.data?.clips ?? []);
  const [totalPagesState, setTotalPagesState] = useState<number>(
    cachedState?.data?.totalPages ?? 1
  );
  const { totalPages, setTotalPages } = useCommittedPaginationTotalPages(
    filterParams,
    totalPagesState,
    setTotalPagesState
  );
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [transcriptRows, setTranscriptRows] = useState<TranscriptRow[]>(
    cachedState?.data?.transcriptRows ?? []
  );
  const { loggedInAccount } = useAccount();

  useSortPref({
    hasExplicitUrlParams,
    scope: { idText: ssrItemIdText, kind: 'item' },
    values: buildDetailSortPrefPatch({
      range: filterParams.range,
      sort: filterParams.sort,
    }),
  });

  // Hook to save/restore page state for back navigation
  usePageStateCache<QueryParamsItem, EpisodePageCachedData>({
    routeKey,
    filterParams,
    setFilterParams,
    data: { itemChapters, itemSoundbites, clips, totalPages: totalPagesState, transcriptRows },
    setData: (cached) => {
      setItemChapters(cached.itemChapters);
      setItemSoundbites(cached.itemSoundbites);
      setClips(cached.clips);
      setTotalPages(cached.totalPages);
      setTranscriptRows(cached.transcriptRows);
    },
    ...definedProps({ cachedScrollPosition: cachedState?.scrollPosition }),
  });

  useSkipInitialEffect(() => {
    // Skip fetch if we just restored from cache - data is already correct
    if (restoredFromCacheRef.current) {
      restoredFromCacheRef.current = false;
      return;
    }

    if (
      filterParams.type === 'summary' ||
      filterParams.type === 'people' ||
      filterParams.type === 'boosts'
    ) {
      return;
    }

    async function fetchItemChapters() {
      const response = await getApiRequestService().reqItemParseAndGetChapters(item_id);

      const totalPages = getTotalPages(
        response.meta.count,
        response.meta.limit,
        response.data.length,
        1
      );
      setTotalPages(totalPages);

      const tocChapters = response.data.filter(
        (ch: DTOItemChapter) => ch.table_of_contents !== false
      );
      setItemChapters(tocChapters);
    }

    async function fetchSoundbites() {
      const { currentSort } = getEpisodePageFilterParams({
        page: filterParams.page,
        type: filterParams.type,
        sort: filterParams.sort,
        range: filterParams.range,
      });

      const response = await getApiRequestService().reqItemSoundbiteGetManyByItemIdText(item_id, {
        page: filterParams.page,
        sort: currentSort === 'oldest' ? 'oldest' : 'recent',
      });

      const totalPages = getTotalPages(
        response.meta.count,
        response.meta.limit,
        response.data.length,
        filterParams.page
      );
      setTotalPages(totalPages);
      setItemSoundbites(response.data);
    }

    async function fetchClips() {
      const { currentSort, currentRange } = getEpisodePageFilterParams({
        page: filterParams.page,
        type: filterParams.type,
        sort: filterParams.sort,
        range: filterParams.range,
      });

      const response = await getApiRequestService().reqClipGetManyByItemPublic({
        idOrIdText: item_id,
        page: filterParams.page,
        sort: currentSort,
        range: currentRange,
      });

      const totalPages = getTotalPages(
        response.meta.count,
        response.meta.limit,
        response.data.length,
        filterParams.page
      );
      setTotalPages(totalPages);
      setClips(response.data);
    }

    async function fetchTranscript() {
      const response = await getApiRequestService().reqItemTranscriptGet(item_id);
      const rows = await getTranscriptRowsFromTranscriptString(response.data);
      setTranscriptRows(rows);
    }

    async function fetchData() {
      setIsLoading(true);

      if (filterParams.type === 'chapters') {
        await fetchItemChapters();
      } else if (filterParams.type === 'soundbites') {
        await fetchSoundbites();
      } else if (filterParams.type === 'clips') {
        await fetchClips();
      } else if (filterParams.type === 'transcript') {
        await fetchTranscript();
      }

      setIsLoading(false);
    }

    fetchData();
  }, [filterParams, loggedInAccount]);

  return (
    <EpisodePageContext.Provider
      value={{
        filterParams,
        setFilterParams,
        itemChapters,
        setItemChapters,
        itemSoundbites,
        setItemSoundbites,
        clips,
        setClips,
        totalPages,
        setTotalPages,
        transcriptRows,
        setTranscriptRows,
        isLoading,
        setIsLoading,
      }}
    >
      {children}
    </EpisodePageContext.Provider>
  );
};

export const useEpisodePageContext = () => {
  const ctx = useContext(EpisodePageContext);
  if (!ctx) {
    throw new Error('useEpisodePageContext must be used within an EpisodePageContextProvider');
  }
  return ctx;
};

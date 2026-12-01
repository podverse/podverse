'use client';

import { useCallback, useRef, useState } from 'react';

import { checkBackNavFlag } from '../contexts/Navigation';
import { definedProps, getPageState } from '../utils/pageStateCache';
import { useSettledTotalPages } from './settledTotalPages';
import { usePageStateCache } from './usePageStateCache';

/**
 * Cached data structure for list pages with pagination
 */
export interface ListPageCachedData<TData> {
  data: TData;
  totalPages: number;
}

interface UseListPageCacheOptions<TParams, TData> {
  routeKey: string;
  initialParams: TParams;
  ssrData: TData;
  ssrTotalPages: number;
  /** When false, navigation drops the stored list instead of saving it. */
  cacheWrites?: boolean;
}

interface UseListPageCacheResult<TParams, TData> {
  filterParams: TParams;
  setFilterParams: (params: TParams) => void;
  data: TData;
  setData: (data: TData) => void;
  totalPages: number;
  setTotalPages: (totalPages: number) => void;
  shouldSkipFetch: React.MutableRefObject<boolean>;
  isRestoredFromCache: React.MutableRefObject<boolean>;
}

/**
 * Hook that encapsulates all caching logic for list pages with pagination.
 * Handles:
 * - Checking for cached state on back navigation (synchronously via sessionStorage)
 * - Initializing state from cache or SSR
 * - Setting up usePageStateCache for saving state
 * - Providing shouldSkipFetch ref to skip unnecessary fetches
 * - Providing isRestoredFromCache ref for list components to skip scroll-to-top
 *
 * Usage:
 * ```
 * const {
 *   filterParams, setFilterParams,
 *   data: channels, setData: setChannels,
 *   totalPages, setTotalPages,
 *   shouldSkipFetch,
 *   isRestoredFromCache
 * } = useListPageCache({
 *   routeKey: "podcasts",
 *   initialParams: initialQueryParams,
 *   ssrData: ssrChannels,
 *   ssrTotalPages,
 * });
 *
 * useSkipInitialEffect(() => {
 *   if (shouldSkipFetch.current) {
 *     shouldSkipFetch.current = false;
 *     return;
 *   }
 *   // ... fetch logic
 * }, [filterParams, loggedInAccount]);
 * ```
 */
export function useListPageCache<TParams extends object, TData>({
  routeKey,
  initialParams,
  ssrData,
  ssrTotalPages,
  cacheWrites = true,
}: UseListPageCacheOptions<TParams, TData>): UseListPageCacheResult<TParams, TData> {
  // Use synchronous sessionStorage check instead of async React state
  // This ensures we detect back navigation on the first render
  const isBackNav = checkBackNavFlag();

  // Check for cached state on back navigation
  const cachedState = isBackNav ? getPageState<TParams, ListPageCachedData<TData>>(routeKey) : null;

  // Skip the fetch when the list was restored from cache.
  const shouldSkipFetch = useRef(!!cachedState?.data);

  // Skip scroll-to-top when this render restores the list from cache.
  const isRestoredFromCache = useRef(!!cachedState?.data);

  // Initialize state from cache or SSR
  const [filterParams, setFilterParams] = useState<TParams>(
    cachedState?.filterParams ?? initialParams
  );
  const [data, setData] = useState<TData>(cachedState?.data?.data ?? ssrData);
  const [totalPagesState, setTotalPagesState] = useState<number>(
    cachedState?.data?.totalPages ?? ssrTotalPages ?? 1
  );
  const [paginationSerial, setPaginationSerial] = useState(0);
  const setTotalPages = useCallback((next: number) => {
    setTotalPagesState(next);
    setPaginationSerial((current) => current + 1);
  }, []);
  const totalPages = useSettledTotalPages(filterParams, totalPagesState, paginationSerial);

  // Set up caching for saves and scroll restoration
  usePageStateCache<TParams, ListPageCachedData<TData>>({
    routeKey,
    filterParams,
    setFilterParams,
    data: { data, totalPages: totalPagesState },
    setData: (cached) => {
      setData(cached.data);
      setTotalPages(cached.totalPages);
    },
    cacheWrites,
    // Pass the cached scroll position for restoration
    ...definedProps({ cachedScrollPosition: cachedState?.scrollPosition }),
  });

  return {
    filterParams,
    setFilterParams,
    data,
    setData,
    totalPages,
    setTotalPages,
    shouldSkipFetch,
    isRestoredFromCache,
  };
}

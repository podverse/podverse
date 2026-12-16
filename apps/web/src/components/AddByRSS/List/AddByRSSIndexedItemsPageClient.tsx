'use client';

import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import React, { useCallback, useEffect, useMemo, useState } from 'react';

import type { AddByRSSParseStatus } from '@podverse/helpers';

import { AddByRSSTrackNodes } from '../../../components/AddByRSS/Artist/Album/Track/AddByRSSTrackNodes';
import { AddByRSSEpisodesListNodes } from '../../../components/AddByRSS/Podcast/Episode/AddByRSSEpisodesListNodes';
import { WebLoadingSpinnerOverlay } from '../../../components/LoadingSpinner/WebLoadingSpinnerOverlay';
import { MainChipColumn } from '../../../components/Main/MainChipColumn';
import { MainWrapper } from '../../../components/Main/MainWrapper';
import type { MediaListChipsConfig } from '../../../components/MediaListChips/MediaListChips';
import { NoResults } from '../../../components/NoResults/NoResults';
import { Pagination } from '../../../components/Pagination/Pagination';
import { dismissToast, showToast, showToastLoading } from '../../../components/Toast/Toast';
import type { ViewSelectedOption } from '../../../components/ViewSelector/ViewSelector';
import { useAccount } from '../../../contexts/Account';
import type { AddByRSSListSortOrder } from '../../../contexts/AddByRSSListContext';
import { useLocalSettings } from '../../../contexts/LocalSettings';
import { useModals } from '../../../contexts/Modals';
import { useCommittedPaginationTotalPages } from '../../../hooks/settledTotalPages';
import { useMembershipGate } from '../../../hooks/useMembershipGate';
import type { AddByRSSParseOutcome } from '../../../utils/addByRSS/actions';
import { applyAddByRSSParseStatus } from '../../../utils/addByRSS/actions';
import {
  ADD_BY_RSS_ITEMS_PAGE_SIZE,
  buildAddByRSSItemsIndex,
  getAddByRSSItemsIndexPageOrEmpty,
  getFastAddByRSSItemsPage,
} from '../../../utils/addByRSS/itemIndex';
import { runAddByRSSParseAll } from '../../../utils/addByRSS/parseAll';
import { getAllAddByRSSFeeds } from '../../../utils/addByRSS/storage';
import { syncAddByRSSCacheWithServer } from '../../../utils/addByRSS/sync';
import type {
  AddByRSSFeedRecord,
  AddByRSSItemIndexItem,
  AddByRSSParsedFeed,
} from '../../../utils/addByRSS/types';
import { AddByRSSListHeader, AddByRSSListToolbar } from './AddByRSSListHeader';
import { indexedItemsPageTotalPages } from './indexedItemsPage';

import styles from '../../../styles/components/Common/List/Podcasts/Episodes/ListEpisodes.module.scss';

const toSortOption = (value: string | null): AddByRSSListSortOrder =>
  value === 'oldest' ? 'oldest' : 'recent';

type AddByRSSIndexedItemsPageClientProps = {
  chipsConfig: MediaListChipsConfig;
  mediumFilter: 'podcast' | 'music';
  emptyMessageKey: 'episodes' | 'tracks';
  renderItems: (params: {
    items: AddByRSSItemIndexItem[];
    viewSelected: ViewSelectedOption;
    sort: AddByRSSListSortOrder;
  }) => React.ReactNode;
};

const AddByRSSIndexedItemsPageClient: React.FC<AddByRSSIndexedItemsPageClientProps> = ({
  chipsConfig,
  mediumFilter,
  emptyMessageKey,
  renderItems,
}) => {
  const tFeatures = useTranslations('features');
  const tMedia = useTranslations('media');
  const tMisc = useTranslations('misc');
  const { loggedInAccount } = useAccount();
  const { setModalAuthLogin } = useModals();
  const { blockUnlessFeature } = useMembershipGate();
  const { viewSelected, setViewSelected } = useLocalSettings();
  const searchParams = useSearchParams();

  const initialPage = useMemo(() => {
    const value = parseInt(searchParams.get('page') ?? '1', 10);
    return Number.isNaN(value) || value < 1 ? 1 : value;
  }, [searchParams]);

  const initialSort = useMemo(() => toSortOption(searchParams.get('sort')), [searchParams]);

  const [page, setPage] = useState(initialPage);
  const [sort, setSort] = useState<AddByRSSListSortOrder>(initialSort);

  const [items, setItems] = useState<AddByRSSItemIndexItem[]>([]);
  const [totalPagesState, setTotalPagesState] = useState(1);
  const { totalPages, setTotalPages } = useCommittedPaginationTotalPages(
    { sort },
    totalPagesState,
    setTotalPagesState
  );
  const [isLoading, setIsLoading] = useState(true);
  const [isIndexBuilding, setIsIndexBuilding] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  const emptyMessage =
    emptyMessageKey === 'episodes'
      ? tMedia('podcast.no_episodes_found')
      : tMedia('music.no_tracks_found');

  const startDelayedLoadingToast = () => {
    let toastId: string | Promise<string> | null = null;
    const timer = setTimeout(() => {
      toastId = showToastLoading(tMisc('loading'));
    }, 250);

    return () => {
      clearTimeout(timer);
      if (toastId) {
        dismissToast(toastId);
      }
    };
  };

  const handleSortChange = (value: AddByRSSListSortOrder) => {
    setSort(value);
    setPage(1);
  };

  useEffect(() => {
    if (searchParams.has('page') || searchParams.has('sort')) {
      setPage(initialPage);
      setSort(initialSort);
    }
  }, [initialPage, initialSort, searchParams]);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setIsLoading(true);

      if (!loggedInAccount) {
        setItems([]);
        setTotalPages(1);
        setIsLoading(false);
        return;
      }

      await syncAddByRSSCacheWithServer(loggedInAccount.id_text);
      if (cancelled) {
        return;
      }

      const indexResult = await getAddByRSSItemsIndexPageOrEmpty({
        sort,
        page,
        pageSize: ADD_BY_RSS_ITEMS_PAGE_SIZE,
        mediumFilter,
      });

      if (cancelled) {
        return;
      }

      const pageCount = indexedItemsPageTotalPages(
        indexResult.totalCount,
        ADD_BY_RSS_ITEMS_PAGE_SIZE
      );
      if (pageCount !== null) {
        setTotalPages(pageCount);
        setItems(indexResult.items);
        setIsLoading(false);
        if (page > pageCount) {
          setPage(pageCount);
        }
        return;
      }

      const feeds = await getAllAddByRSSFeeds();
      if (cancelled) {
        return;
      }

      if (page === 1) {
        const fastItems = getFastAddByRSSItemsPage({
          feeds,
          sort,
          pageSize: ADD_BY_RSS_ITEMS_PAGE_SIZE,
          mediumFilter,
        });
        setItems(fastItems);
      } else {
        setItems([]);
      }
      setTotalPages(1);
      setIsLoading(false);

      if (!isIndexBuilding) {
        setIsIndexBuilding(true);
        void buildAddByRSSItemsIndex(feeds).then(async () => {
          if (cancelled) {
            return;
          }
          const updated = await getAddByRSSItemsIndexPageOrEmpty({
            sort,
            page,
            pageSize: ADD_BY_RSS_ITEMS_PAGE_SIZE,
            mediumFilter,
          });
          if (cancelled) {
            return;
          }
          const pageCount = indexedItemsPageTotalPages(
            updated.totalCount,
            ADD_BY_RSS_ITEMS_PAGE_SIZE
          );
          if (pageCount !== null) {
            setTotalPages(pageCount);
            setItems(updated.items);
            if (page > pageCount) {
              setPage(pageCount);
            }
          }
          setIsIndexBuilding(false);
        });
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [page, sort, isIndexBuilding, loggedInAccount, mediumFilter]);

  const handleParseStatus = useCallback(
    async (
      feedUrl: string,
      parsedFeed: AddByRSSParsedFeed | undefined,
      status: AddByRSSParseStatus,
      cache?: AddByRSSFeedRecord['cache'],
      outcome?: AddByRSSParseOutcome
    ) => {
      await applyAddByRSSParseStatus({
        feedUrl,
        parsedFeed,
        status,
        cache,
        outcome,
      });
    },
    []
  );

  const handleCheckForUpdates = useCallback(async () => {
    if (!loggedInAccount) {
      setModalAuthLogin({ isOpen: true });
      return;
    }
    if (blockUnlessFeature('add_by_rss_refresh')) {
      return;
    }

    setIsUpdating(true);
    const stopLoadingToast = startDelayedLoadingToast();

    const runUpdates = async () => {
      const allFeeds = await getAllAddByRSSFeeds();
      const result = await runAddByRSSParseAll({
        accountId: loggedInAccount.id_text,
        feeds: allFeeds,
        force: false,
        onQueued: async (feedUrl) => handleParseStatus(feedUrl, undefined, 'queued'),
        onStatusUpdate: async (feedUrl, statusResponse) =>
          handleParseStatus(
            feedUrl,
            statusResponse.payload,
            statusResponse.status,
            statusResponse.cache,
            statusResponse
          ),
      });

      // Rebuild index after updates
      const updatedFeeds = await getAllAddByRSSFeeds();
      await buildAddByRSSItemsIndex(updatedFeeds);
      const updated = await getAddByRSSItemsIndexPageOrEmpty({
        sort,
        page,
        pageSize: ADD_BY_RSS_ITEMS_PAGE_SIZE,
        mediumFilter,
      });
      const pageCount = indexedItemsPageTotalPages(updated.totalCount, ADD_BY_RSS_ITEMS_PAGE_SIZE);
      if (pageCount !== null) {
        setTotalPages(pageCount);
        setItems(updated.items);
      }

      return result;
    };

    try {
      const result = await runUpdates();
      if (result.dedupedFeedUrls.length > 0 && result.dedupeTtlSeconds) {
        const minutes = Math.max(1, Math.ceil(result.dedupeTtlSeconds / 60));
        const waitKey =
          minutes === 1 ? 'add_by_rss.wait_to_retry_minute' : 'add_by_rss.wait_to_retry_minutes';
        showToast(tFeatures(waitKey, { minutes }), 'warning');
      } else {
        showToast(tMisc('done'), 'success');
      }
    } catch (error) {
      showToast(tFeatures('add_by_rss.status_failed'), 'error');
      console.error(error);
    } finally {
      stopLoadingToast();
      setIsUpdating(false);
    }
  }, [
    blockUnlessFeature,
    handleParseStatus,
    loggedInAccount,
    mediumFilter,
    page,
    setModalAuthLogin,
    sort,
    tFeatures,
    tMisc,
  ]);

  return (
    <>
      <AddByRSSListHeader title={tFeatures('add_by_rss.label')} />
      <MainWrapper>
        <MainChipColumn
          chips={
            <AddByRSSListToolbar
              chipsConfig={chipsConfig}
              isUpdating={isUpdating}
              onCheckUpdates={handleCheckForUpdates}
              sort={{ onChange: handleSortChange, value: sort }}
              view={{ setViewSelected, viewSelected }}
            />
          }
          constrain={viewSelected !== 'grid'}
        >
          {totalPages > 1 ? (
            <Pagination
              currentPage={page}
              totalPages={totalPages}
              setPage={(nextPage) => {
                setPage(nextPage);
              }}
              paginationControlsClassName={styles.paginationControls}
            >
              {items.length > 0 ? renderItems({ items, viewSelected, sort }) : null}
            </Pagination>
          ) : items.length > 0 ? (
            renderItems({ items, viewSelected, sort })
          ) : isLoading || !loggedInAccount ? null : (
            <NoResults message={emptyMessage} />
          )}
          <WebLoadingSpinnerOverlay isLoading={isLoading} />
        </MainChipColumn>
      </MainWrapper>
    </>
  );
};

export const AddByRSSEpisodesPageClient: React.FC<{
  chipsConfig: MediaListChipsConfig;
}> = ({ chipsConfig }) => (
  <AddByRSSIndexedItemsPageClient
    chipsConfig={chipsConfig}
    mediumFilter="podcast"
    emptyMessageKey="episodes"
    renderItems={({ items, viewSelected, sort }) => (
      <AddByRSSEpisodesListNodes items={items} viewSelected={viewSelected} sortOrder={sort} />
    )}
  />
);

export const AddByRSSTracksPageClient: React.FC<{
  chipsConfig: MediaListChipsConfig;
}> = ({ chipsConfig }) => (
  <AddByRSSIndexedItemsPageClient
    chipsConfig={chipsConfig}
    mediumFilter="music"
    emptyMessageKey="tracks"
    renderItems={({ items, viewSelected, sort }) => (
      <AddByRSSTrackNodes items={items} viewSelected={viewSelected} sortOrder={sort} />
    )}
  />
);

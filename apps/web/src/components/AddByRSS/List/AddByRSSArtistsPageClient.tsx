'use client';

import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import React, { useCallback, useEffect, useMemo, useState } from 'react';

import type { AddByRSSParseStatus } from '@podverse/helpers';
import { PAGINATION } from '@podverse/helpers';
import { isMusicMediumId, parseMediumId } from '@podverse/helpers';

import { AddByRSSArtistNodes } from '../../../components/AddByRSS/Artist/AddByRSSArtistNodes';
import { WebLoadingSpinnerOverlay } from '../../../components/LoadingSpinner/WebLoadingSpinnerOverlay';
import { MainChipColumn } from '../../../components/Main/MainChipColumn';
import { MainWrapper } from '../../../components/Main/MainWrapper';
import type { MediaListChipsConfig } from '../../../components/MediaListChips/MediaListChips';
import { NoResults } from '../../../components/NoResults/NoResults';
import { Pagination } from '../../../components/Pagination/Pagination';
import { dismissToast, showToast, showToastLoading } from '../../../components/Toast/Toast';
import { useAccount } from '../../../contexts/Account';
import type { AddByRSSListSortOrder } from '../../../contexts/AddByRSSListContext';
import { useLocalSettings } from '../../../contexts/LocalSettings';
import { useModals } from '../../../contexts/Modals';
import { useMembershipGate } from '../../../hooks/useMembershipGate';
import type { AddByRSSParseOutcome } from '../../../utils/addByRSS/actions';
import { applyAddByRSSParseStatus } from '../../../utils/addByRSS/actions';
import { runAddByRSSParseAll } from '../../../utils/addByRSS/parseAll';
import {
  getAddByRSSFeedsByResourceType,
  getAllAddByRSSFeeds,
} from '../../../utils/addByRSS/storage';
import type { AddByRSSFeedRecord, AddByRSSParsedFeed } from '../../../utils/addByRSS/types';
import { AddByRSSListHeader, AddByRSSListToolbar } from './AddByRSSListHeader';

import styles from '../../../styles/components/Common/List/Podcasts/ListPodcasts.module.scss';

const toSortOption = (value: string | null): AddByRSSListSortOrder =>
  value === 'oldest' ? 'oldest' : 'recent';

const getFeedLastPubDateMs = (feed: AddByRSSFeedRecord): number => {
  const raw = feed.mappedFeed?.channel?.about?.last_pub_date ?? null;
  if (!raw) {
    return 0;
  }
  if (raw instanceof Date) {
    return raw.getTime();
  }
  const parsed = new Date(raw).getTime();
  return Number.isNaN(parsed) ? 0 : parsed;
};

type AddByRSSArtistsPageClientProps = {
  chipsConfig: MediaListChipsConfig;
};

export const AddByRSSArtistsPageClient: React.FC<AddByRSSArtistsPageClientProps> = ({
  chipsConfig,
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
  const [feeds, setFeeds] = useState<AddByRSSFeedRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);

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
      const records = await getAddByRSSFeedsByResourceType('artists');
      if (cancelled) {
        return;
      }
      const musicFeeds = records.filter((feed) => {
        const mediumId = parseMediumId(feed.mappedFeed?.channel?.channel?.medium_id);
        return isMusicMediumId(mediumId);
      });
      setFeeds(musicFeeds);
      setIsLoading(false);
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, []);

  const sortedFeeds = useMemo(() => {
    const next = [...feeds];
    next.sort((a, b) => {
      const aDate = getFeedLastPubDateMs(a);
      const bDate = getFeedLastPubDateMs(b);
      if (aDate === bDate) {
        return (a.title || a.feedUrl).localeCompare(b.title || b.feedUrl);
      }
      return sort === 'oldest' ? aDate - bDate : bDate - aDate;
    });
    return next;
  }, [feeds, sort]);

  const pageSize = PAGINATION.DEFAULT_LIMIT;
  const totalPages = useMemo(
    () => Math.max(1, Math.ceil(sortedFeeds.length / pageSize)),
    [pageSize, sortedFeeds.length]
  );
  const pagedFeeds = useMemo(() => {
    const startIndex = (page - 1) * pageSize;
    return sortedFeeds.slice(startIndex, startIndex + pageSize);
  }, [page, pageSize, sortedFeeds]);

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  const handleSortChange = (value: AddByRSSListSortOrder) => {
    setSort(value);
    setPage(1);
  };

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

      // Reload artist feeds after updates
      const records = await getAddByRSSFeedsByResourceType('artists');
      const musicFeeds = records.filter((feed) => {
        const mediumId = parseMediumId(feed.mappedFeed?.channel?.channel?.medium_id);
        return isMusicMediumId(mediumId);
      });
      setFeeds(musicFeeds);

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
  }, [blockUnlessFeature, handleParseStatus, loggedInAccount, setModalAuthLogin, tFeatures, tMisc]);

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
              setPage={setPage}
              paginationControlsClassName={styles.paginationControls}
            >
              {pagedFeeds.length > 0 ? (
                <AddByRSSArtistNodes feeds={pagedFeeds} viewSelected={viewSelected} />
              ) : null}
            </Pagination>
          ) : pagedFeeds.length > 0 ? (
            <AddByRSSArtistNodes feeds={pagedFeeds} viewSelected={viewSelected} />
          ) : isLoading || !loggedInAccount ? null : (
            <NoResults message={tMedia('music.no_artists_found')} />
          )}
          <WebLoadingSpinnerOverlay isLoading={isLoading} />
        </MainChipColumn>
      </MainWrapper>
    </>
  );
};

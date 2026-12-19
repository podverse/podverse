import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import type { AddByRSSResourceType, DTOCategory } from '@podverse/helpers';
import { PAGINATION } from '@podverse/helpers';

import { BrowseEmptyResults } from '../../../components/Browse/BrowseEmptyResults';
import { DirectoryGlobalSearchPrompt } from '../../../components/Browse/DirectoryGlobalSearchPrompt';
import { useDirectoryGlobalSearchOffer } from '../../../components/Browse/DirectorySearchHandoff';
import { CategoriesList } from '../../../components/Category/CategoriesList';
import type { PodcastListItem } from '../../../components/Common/Podcast/types';
import { CorePodcasts } from '../../../components/Core/Podcast/CorePodcasts';
import { HowToStartInfo } from '../../../components/HowToStartInfo/HowToStartInfo';
import { SignedOutHomeEmpty } from '../../../components/HowToStartInfo/SignedOutHomeEmpty';
import { WebListLoadingSpinner } from '../../../components/LoadingSpinner/WebListLoadingSpinner';
import { WebLoadingSpinnerOverlay } from '../../../components/LoadingSpinner/WebLoadingSpinnerOverlay';
import { NoResults } from '../../../components/NoResults/NoResults';
import { ROUTES } from '../../../constants/routes';
import { useChannelUnseenBadges } from '../../../hooks/useChannelUnseenBadges';
import { useFullSubscribedChannels } from '../../../hooks/useFullSubscribedChannels';
import { useListViewMode } from '../../../hooks/useListViewMode';
import { useReadyAddByRSSFeeds } from '../../../hooks/useReadyAddByRSSFeeds';
import { onClickAllCategories, onClickCategory } from '../../../utils/categories';
import {
  shouldShowBrowseByRecentAction,
  shouldShowBrowseEmptyMessage,
} from '../../../utils/mediaListChips';
import {
  podcastListItemFromAddByRSSFeed,
  podcastListItemFromChannel,
} from '../../../utils/subscribed/channelListItems';
import {
  mergeSubscribedChannelEntries,
  toEpochMsOrNull,
} from '../../../utils/subscribed/mergeSubscribedChannels';
import { channelListPaint } from '../../../utils/subscribed/subscribedListPaint';
import { selectFilteredSubscribedPage } from './podcastsFilter';
import { usePodcastsPageContext } from './PodcastsPageContext';
import { podcastsListViewModeScope } from './PodcastsPageDropdownConfig';
import { PodcastsSearchInput } from './PodcastsSearchInput';

import styles from '../../../styles/components/Common/List/Podcasts/ListPodcastsFilter.module.scss';

const NO_TYPES: readonly AddByRSSResourceType[] = [];
const ADD_BY_RSS_PODCAST_TYPES = ['podcasts'] as const;
const NO_MERGED_PODCASTS: PodcastListItem[] = [];

export const PodcastsPageList: React.FC = () => {
  const {
    filterParams,
    setFilterParams,
    filterTerm,
    setFilterTerm,
    channels,
    scope,
    totalPages,
    isLoading,
    showSubscribeMessage,
    isCategoryListOpen,
    setIsCategoryListOpen,
  } = usePodcastsPageContext();
  const { viewSelected } = useListViewMode(podcastsListViewModeScope(scope));
  const { medium, page, range, sort, type, category } = filterParams;
  const router = useRouter();
  const tSubscriptions = useTranslations('subscriptions');
  const tMedia = useTranslations('media');
  const offerGlobalSearch = useDirectoryGlobalSearchOffer(isLoading);
  // Only the subscribed list: unseen is measured against what the account follows, so it says
  // nothing about a category or top-charts list the user is browsing.
  const unseenBadges = useChannelUnseenBadges(type === 'subscribed');

  const isSubscribedScope = scope === 'subscribed';
  const trimmedTerm = filterTerm.trim();
  const isFiltering = isSubscribedScope && trimmedTerm !== '';
  const addByRSS = useReadyAddByRSSFeeds(isSubscribedScope ? ADD_BY_RSS_PODCAST_TYPES : NO_TYPES);
  const isMerged = isSubscribedScope && addByRSS.feeds.length > 0;
  const isLocalPaging = isMerged || isFiltering;
  const fullList = useFullSubscribedChannels(isLocalPaging, { medium, range, sort });

  // Local pages are counted separately from server pages. Changing sort, range, or the filter
  // term starts again at page 1, and clearing a term returns to the server page the user left.
  const [localPage, setLocalPage] = useState<number>(1);
  useEffect(() => {
    setLocalPage(1);
  }, [range, sort, trimmedTerm]);

  const fullListWasReadyRef = useRef(fullList.isReady);
  useEffect(() => {
    if (!fullListWasReadyRef.current && fullList.isReady) {
      setLocalPage(1);
    }
    fullListWasReadyRef.current = fullList.isReady;
  }, [fullList.isReady]);

  // Subscribed lists that may mix Add by RSS wait until the stored read and, when feeds
  // exist, the full subscribed walk finish. Then the merged list paints once. A non-empty
  // filter term still waits for that list. The results count and the no-matches message
  // wait for it too.
  const paint = channelListPaint({
    subscribed: isSubscribedScope,
    serverRowCount: channels.length,
    feedsReady: addByRSS.isReady,
    feedCount: addByRSS.feeds.length,
    fullListReady: fullList.isReady,
  });

  const merged = useMemo(() => {
    if (paint !== 'provisional-merge' && paint !== 'final-merge') {
      return NO_MERGED_PODCASTS;
    }

    const serverChannels = paint === 'final-merge' ? fullList.channels : channels;

    return mergeSubscribedChannelEntries({
      server: serverChannels.map((channel) => {
        const item = podcastListItemFromChannel(channel, unseenBadges.get(channel.id_text) ?? null);
        return {
          item,
          title: item.title,
          lastPubDateMs: toEpochMsOrNull(channel.channel_about?.last_pub_date),
        };
      }),
      addByRSS: addByRSS.feeds.map((feed) => {
        const item = podcastListItemFromAddByRSSFeed(feed);
        return {
          item,
          title: item.title,
          lastPubDateMs: toEpochMsOrNull(feed.mappedFeed?.channel?.about?.last_pub_date),
        };
      }),
      sort,
    });
  }, [addByRSS.feeds, channels, fullList.channels, paint, sort, unseenBadges]);

  // Memoized because the list below treats a new `channels` array as a new list and scrolls to the
  // top when it sees one. Rebuilding the slice on every render would scroll the page out from under
  // anyone typing.
  const filtered = useMemo(
    () =>
      selectFilteredSubscribedPage({
        channels: fullList.channels,
        page: localPage,
        pageSize: PAGINATION.DEFAULT_LIMIT,
        term: trimmedTerm,
      }),
    [fullList.channels, localPage, trimmedTerm]
  );

  const mergedSlice = useMemo(
    () =>
      selectFilteredSubscribedPage({
        channels: merged,
        page: localPage,
        pageSize: PAGINATION.DEFAULT_LIMIT,
        term: trimmedTerm,
      }),
    [localPage, merged, trimmedTerm]
  );

  const earlyServerSlice = useMemo(
    () =>
      selectFilteredSubscribedPage({
        channels,
        page: localPage,
        pageSize: PAGINATION.DEFAULT_LIMIT,
        term: trimmedTerm,
      }),
    [channels, localPage, trimmedTerm]
  );

  const showMergedList = isMerged && fullList.isReady;
  const showFilteredOnly = isFiltering && !isMerged && fullList.isReady;
  const narrowServerPage = isFiltering && !fullList.isReady && paint === 'server-page';
  const showMergedPaint = paint === 'provisional-merge' || paint === 'final-merge';
  const matchCount = showMergedList ? mergedSlice.matchCount : filtered.matchCount;
  const showNoFilterMatches = isFiltering && fullList.isReady && matchCount === 0;

  const handleOnClickCategory = (selectedCategory: DTOCategory) => {
    onClickCategory({
      category: selectedCategory,
      setFilterParams,
      filterParams,
      setIsCategoryListOpen,
      linkPath: ROUTES.BROWSE,
      router,
    });
  };

  const handleOnClickAllCategories = () => {
    onClickAllCategories({ filterParams, setFilterParams, setIsCategoryListOpen });
  };

  if (isCategoryListOpen) {
    return (
      <CategoriesList
        onAllCategoriesClick={handleOnClickAllCategories}
        onCategoryClick={handleOnClickCategory}
        selectedCategory={filterParams.category}
      />
    );
  }

  const showEmpty = shouldShowBrowseEmptyMessage({
    isBrowse: scope === 'browse',
    isLoading,
    page,
    rowCount: channels.length,
  });
  const showBrowseByRecent = shouldShowBrowseByRecentAction({
    showEmpty,
    sort: filterParams.sort,
  });
  const handleBrowseByRecent = () => {
    setFilterParams({ ...filterParams, page: 1, sort: 'recent', range: null });
  };

  const pageLocally = narrowServerPage || showMergedPaint || showFilteredOnly;
  const listPage = narrowServerPage
    ? earlyServerSlice.page
    : showMergedPaint
      ? mergedSlice.page
      : showFilteredOnly
        ? filtered.page
        : page;
  const listChannels = narrowServerPage
    ? earlyServerSlice.channels
    : showFilteredOnly
      ? filtered.channels
      : channels;
  const listItems = showMergedPaint ? mergedSlice.channels : undefined;
  const listTotalPages = narrowServerPage
    ? earlyServerSlice.totalPages
    : showMergedPaint
      ? mergedSlice.totalPages
      : showFilteredOnly
        ? filtered.totalPages
        : totalPages;

  return (
    <>
      {/* The subscribed list is already in memory, so the field narrows it locally. Global and
          category lists are paged directory queries, where search is the right tool. */}
      {type === 'subscribed' ? (
        <div className={styles.filterField}>
          <PodcastsSearchInput value={filterTerm} onChange={setFilterTerm} />
        </div>
      ) : null}
      {isSubscribedScope && addByRSS.isReady && !showSubscribeMessage && (
        <HowToStartInfo
          rows={showMergedPaint ? merged : channels}
          totalPages={showMergedList ? mergedSlice.totalPages : totalPages}
        />
      )}
      {showSubscribeMessage ? <SignedOutHomeEmpty /> : null}
      {isSubscribedScope && (
        <p
          className={isFiltering ? styles.resultsCount : styles.resultsCountIdle}
          data-testid="podcasts-filter-results-count"
          role="status"
        >
          {isFiltering && fullList.isReady
            ? tSubscriptions('filter.results_count', { count: matchCount })
            : ''}
        </p>
      )}
      {showNoFilterMatches && (
        <NoResults message={tSubscriptions('no_filter_matches')} role="status" />
      )}
      {showEmpty ? (
        offerGlobalSearch ? (
          <DirectoryGlobalSearchPrompt variant="empty" />
        ) : (
          <BrowseEmptyResults
            message={tMedia('podcast.no_podcasts_found')}
            onBrowseByRecent={showBrowseByRecent ? handleBrowseByRecent : undefined}
          />
        )
      ) : showSubscribeMessage ? null : paint === 'empty-wait' ? (
        <WebListLoadingSpinner isLoading />
      ) : (
        <>
          <CorePodcasts
            page={listPage}
            setPage={
              pageLocally
                ? setLocalPage
                : (nextPage) => setFilterParams({ ...filterParams, page: nextPage })
            }
            channels={listChannels}
            items={listItems}
            totalPages={listTotalPages}
            showSubscribeMessage={showSubscribeMessage}
            type={type}
            category={category}
            unseenBadges={unseenBadges}
            viewSelected={viewSelected}
          />
          {offerGlobalSearch && page === totalPages && channels.length > 0 ? (
            <DirectoryGlobalSearchPrompt variant="lastPage" />
          ) : null}
        </>
      )}
      <WebLoadingSpinnerOverlay isLoading={isLoading} />
    </>
  );
};

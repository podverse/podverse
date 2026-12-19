import { useTranslations } from 'next-intl';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import type { AddByRSSResourceType } from '@podverse/helpers';
import { PAGINATION } from '@podverse/helpers';

import { BrowseEmptyResults } from '../../../components/Browse/BrowseEmptyResults';
import { DirectoryGlobalSearchPrompt } from '../../../components/Browse/DirectoryGlobalSearchPrompt';
import { useDirectoryGlobalSearchOffer } from '../../../components/Browse/DirectorySearchHandoff';
import type { ArtistListItem } from '../../../components/Common/Artist/types';
import { CoreArtists } from '../../../components/Core/Artist/CoreArtists';
import { HowToStartInfo } from '../../../components/HowToStartInfo/HowToStartInfo';
import { WebListLoadingSpinner } from '../../../components/LoadingSpinner/WebListLoadingSpinner';
import { WebLoadingSpinnerOverlay } from '../../../components/LoadingSpinner/WebLoadingSpinnerOverlay';
import { useFullSubscribedChannels } from '../../../hooks/useFullSubscribedChannels';
import { useListViewMode } from '../../../hooks/useListViewMode';
import { useReadyAddByRSSFeeds } from '../../../hooks/useReadyAddByRSSFeeds';
import {
  shouldShowBrowseByRecentAction,
  shouldShowBrowseEmptyMessage,
} from '../../../utils/mediaListChips';
import {
  artistListItemFromAddByRSSFeed,
  artistListItemFromChannel,
} from '../../../utils/subscribed/channelListItems';
import {
  mergeSubscribedChannelEntries,
  toEpochMsOrNull,
} from '../../../utils/subscribed/mergeSubscribedChannels';
import { channelListPaint } from '../../../utils/subscribed/subscribedListPaint';
import { selectFilteredSubscribedPage } from '../podcasts/podcastsFilter';
import { useArtistsPageContext } from './ArtistsPageContext';
import { artistsListViewModeScope } from './ArtistsPageDropdownConfig';

const NO_TYPES: readonly AddByRSSResourceType[] = [];
const ADD_BY_RSS_ARTIST_TYPES = ['artists'] as const;
const NO_MERGED_ARTISTS: ArtistListItem[] = [];

export const ArtistsPageList: React.FC = () => {
  const {
    filterParams,
    scope,
    setFilterParams,
    channels,
    totalPages,
    isLoading,
    showSubscribeMessage,
  } = useArtistsPageContext();
  const { viewSelected } = useListViewMode(artistsListViewModeScope(scope));
  const tMedia = useTranslations('media');
  const offerGlobalSearch = useDirectoryGlobalSearchOffer(isLoading);
  const { medium, page, range, sort, type } = filterParams;

  const isSubscribedScope = scope === 'subscribed';
  const addByRSS = useReadyAddByRSSFeeds(isSubscribedScope ? ADD_BY_RSS_ARTIST_TYPES : NO_TYPES);
  const isMerged = isSubscribedScope && addByRSS.feeds.length > 0;
  const fullList = useFullSubscribedChannels(isMerged, { medium, range, sort });

  const [localPage, setLocalPage] = useState<number>(1);
  useEffect(() => {
    setLocalPage(1);
  }, [range, sort]);

  const fullListWasReadyRef = useRef(fullList.isReady);
  useEffect(() => {
    if (!fullListWasReadyRef.current && fullList.isReady) {
      setLocalPage(1);
    }
    fullListWasReadyRef.current = fullList.isReady;
  }, [fullList.isReady]);

  // Subscribed lists that may mix Add by RSS wait until the stored read and, when feeds
  // exist, the full subscribed walk finish. Then the merged list paints once.
  const paint = channelListPaint({
    subscribed: isSubscribedScope,
    serverRowCount: channels.length,
    feedsReady: addByRSS.isReady,
    feedCount: addByRSS.feeds.length,
    fullListReady: fullList.isReady,
  });

  const merged = useMemo(() => {
    if (paint !== 'provisional-merge' && paint !== 'final-merge') {
      return NO_MERGED_ARTISTS;
    }

    const serverChannels = paint === 'final-merge' ? fullList.channels : channels;

    return mergeSubscribedChannelEntries({
      server: serverChannels.map((channel) => {
        const item = artistListItemFromChannel(channel);
        return {
          item,
          title: item.title,
          lastPubDateMs: toEpochMsOrNull(channel.channel_about?.last_pub_date),
        };
      }),
      addByRSS: addByRSS.feeds.map((feed) => {
        const item = artistListItemFromAddByRSSFeed(feed);
        return {
          item,
          title: item.title,
          lastPubDateMs: toEpochMsOrNull(feed.mappedFeed?.channel?.about?.last_pub_date),
        };
      }),
      sort,
    });
  }, [addByRSS.feeds, channels, fullList.channels, paint, sort]);

  const slice = useMemo(
    () =>
      selectFilteredSubscribedPage({
        channels: merged,
        page: localPage,
        pageSize: PAGINATION.DEFAULT_LIMIT,
        term: '',
      }),
    [localPage, merged]
  );

  const showLocalList = paint === 'provisional-merge' || paint === 'final-merge';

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

  return (
    <>
      {isSubscribedScope && addByRSS.isReady && (
        <HowToStartInfo
          rows={showLocalList ? merged : channels}
          totalPages={paint === 'final-merge' ? slice.totalPages : totalPages}
        />
      )}
      {showEmpty ? (
        offerGlobalSearch ? (
          <DirectoryGlobalSearchPrompt variant="empty" />
        ) : (
          <BrowseEmptyResults
            message={tMedia('music.no_artists_found')}
            onBrowseByRecent={showBrowseByRecent ? handleBrowseByRecent : undefined}
          />
        )
      ) : paint === 'empty-wait' ? (
        <WebListLoadingSpinner isLoading />
      ) : (
        <>
          <CoreArtists
            page={showLocalList ? slice.page : page}
            setPage={
              showLocalList
                ? setLocalPage
                : (nextPage) => setFilterParams({ ...filterParams, page: nextPage })
            }
            channels={channels}
            items={showLocalList ? slice.channels : undefined}
            totalPages={showLocalList ? slice.totalPages : totalPages}
            showSubscribeMessage={showSubscribeMessage}
            type={type}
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

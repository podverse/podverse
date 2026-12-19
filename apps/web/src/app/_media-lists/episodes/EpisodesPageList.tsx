import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import React, { useMemo } from 'react';

import type { AddByRSSResourceType, DTOCategory } from '@podverse/helpers';

import { BrowseEmptyResults } from '../../../components/Browse/BrowseEmptyResults';
import { CategoriesList } from '../../../components/Category/CategoriesList';
import { CoreEpisodes } from '../../../components/Core/Podcast/Episodes/CoreEpisodes';
import { HowToStartInfo } from '../../../components/HowToStartInfo/HowToStartInfo';
import { WebListLoadingSpinner } from '../../../components/LoadingSpinner/WebListLoadingSpinner';
import { WebLoadingSpinnerOverlay } from '../../../components/LoadingSpinner/WebLoadingSpinnerOverlay';
import { useLocalSettings } from '../../../contexts/LocalSettings';
import { useSubscribedAddByRSSItems } from '../../../hooks/useSubscribedAddByRSSItems';
import { onClickAllCategories, onClickCategory } from '../../../utils/categories';
import {
  buildMediaListChipPath,
  shouldShowBrowseByRecentAction,
  shouldShowBrowseEmptyMessage,
} from '../../../utils/mediaListChips';
import { mergeSubscribedItemEntries } from '../../../utils/subscribed/mergeSubscribedItems';
import { itemListEmptyWait } from '../../../utils/subscribed/subscribedListPaint';
import { useEpisodesPageContext } from './EpisodesPageContext';

const NO_TYPES: readonly AddByRSSResourceType[] = [];
const ADD_BY_RSS_EPISODE_TYPES = ['podcasts', 'episodes'] as const;

export const EpisodesPageList: React.FC = () => {
  const {
    filterParams,
    setFilterParams,
    items,
    totalPages,
    isLoading,
    showSubscribeMessage,
    isCategoryListOpen,
    setIsCategoryListOpen,
    scope,
  } = useEpisodesPageContext();
  const { viewSelected } = useLocalSettings();
  const tMedia = useTranslations('media');
  const { page, sort: listSort, type } = filterParams;
  const router = useRouter();
  // Subscribed Episodes offers Recent and Top. Any other sort stays the server list.
  const sort = listSort === 'recent' || listSort === 'top' ? listSort : null;
  const addByRSS = useSubscribedAddByRSSItems(
    scope === 'subscribed' ? ADD_BY_RSS_EPISODE_TYPES : NO_TYPES
  );
  const entries = useMemo(() => {
    if (sort === null || addByRSS.items.length === 0) {
      return undefined;
    }
    return mergeSubscribedItemEntries({
      serverItems: items,
      addByRSSItems: addByRSS.items,
      sort,
      page,
      totalPages,
    });
  }, [addByRSS.items, items, page, sort, totalPages]);
  const pageMixesStoredItems =
    sort !== null && ((sort === 'recent' && page === 1) || (sort === 'top' && page === totalPages));
  // Mixing pages wait until the stored read finishes, even when the server page already has
  // rows, so Add by RSS items do not insert after the first paint.
  const emptyWait = itemListEmptyWait({
    subscribed: scope === 'subscribed',
    serverRowCount: items.length,
    feedsReady: addByRSS.isReady,
    pageMixesStoredItems,
  });

  const handleOnClickCategory = (category: DTOCategory) => {
    onClickCategory({
      category,
      setFilterParams,
      filterParams,
      setIsCategoryListOpen,
      linkPath: buildMediaListChipPath('browse', 'episodes'),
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
    rowCount: items.length,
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
      {type === 'subscribed' && addByRSS.isReady && (
        <HowToStartInfo rows={entries ?? items} totalPages={totalPages} />
      )}
      {showEmpty ? (
        <BrowseEmptyResults
          message={tMedia('podcast.no_episodes_found')}
          onBrowseByRecent={showBrowseByRecent ? handleBrowseByRecent : undefined}
        />
      ) : emptyWait ? (
        <WebListLoadingSpinner isLoading />
      ) : (
        <CoreEpisodes
          page={page}
          setPage={(nextPage) => setFilterParams({ ...filterParams, page: nextPage })}
          channel={null}
          items={items}
          totalPages={totalPages}
          showSubscribeMessage={showSubscribeMessage}
          viewSelected={viewSelected}
          showChannelInfo
          entries={entries}
        />
      )}
      <WebLoadingSpinnerOverlay isLoading={isLoading} />
    </>
  );
};

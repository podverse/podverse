'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import React from 'react';

import { hasDescriptionProse } from '@podverse/helpers';
import {
  buildAddByRssBoostChannel,
  buildAddByRssBoostItem,
  compatItemPersonDtos,
} from '@podverse/parser-mapping';
import type { ChipRowItem } from '@podverse/ui';
import { MainColumnStack, MainSidebarLayout } from '@podverse/ui';

import { AddByRSSArtistHeader } from '../../../components/AddByRSS/Artist/AddByRSSArtistHeader';
import { AddByRSSAlbumHeader } from '../../../components/AddByRSS/Artist/Album/AddByRSSAlbumHeader';
import { AddByRSSLivestreamDetailHeader } from '../../../components/AddByRSS/Livestream/AddByRSSLivestreamDetailHeader';
import { AddByRSSItemPeople } from '../../../components/AddByRSS/People/AddByRSSPeopleSections';
import { AddByRSSPodcastHeader } from '../../../components/AddByRSS/Podcast/AddByRSSPodcastHeader';
import { BoostMessagesSection } from '../../../components/Boost/messages/BoostMessagesSection';
import { useBoostMessagesView } from '../../../components/Boost/messages/useBoostMessagesView';
import { CommonDetailListHeader } from '../../../components/Common/List/CommonDetailListHeader';
import { FundingLinksSection } from '../../../components/Content/Funding/FundingLinksSection';
import { CoreEpisodeSummary } from '../../../components/Core/Podcast/Episodes/CoreEpisodeSummary';
import { DetailListWrapper } from '../../../components/List/DetailListWrapper';
import { WebLoadingYourContentSpinnerOverlay } from '../../../components/LoadingSpinner/WebLoadingSpinnerOverlay';
import { MainChipColumn } from '../../../components/Main/MainChipColumn';
import { MainWrapper } from '../../../components/Main/MainWrapper';
import { NoResults } from '../../../components/NoResults/NoResults';
import { useAccount } from '../../../contexts/Account';
import { useDescriptionClockPlayback } from '../../../hooks/useDescriptionClockPlayback';
import { buildAddByRssFundings } from '../../../utils/addByRSS/funding';
import { findListedAddByRSSLivestream } from '../../../utils/addByRSS/listedFeeds';
import {
  getAddByRSSFeedByIdText,
  getAddByRSSItemByGuid,
  getAddByRSSLivestreamByGuid,
  getAddByRSSLivestreamByIdText,
} from '../../../utils/addByRSS/storage';
import { syncAddByRSSCacheWithServer } from '../../../utils/addByRSS/sync';
import type {
  AddByRSSFeedRecord,
  AddByRSSLivestreamIndexItem,
} from '../../../utils/addByRSS/types';

type AddByRSSLivestreamItemPageClientProps = {
  itemIdText: string;
  mediumSlug: 'podcast' | 'music';
};

export const AddByRSSLivestreamItemPageClient: React.FC<AddByRSSLivestreamItemPageClientProps> = ({
  itemIdText,
  mediumSlug,
}) => {
  const tFeatures = useTranslations('features');
  const tInfo = useTranslations('info');
  const tValue = useTranslations('value');
  const tV4VBoostMessages = useTranslations('v4v.boost_messages');
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { loggedInAccount } = useAccount();
  const [feed, setFeed] = React.useState<AddByRSSFeedRecord | null>(null);
  const [livestream, setLivestream] = React.useState<AddByRSSLivestreamIndexItem | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const initialType = React.useMemo<'summary' | 'boosts' | 'funding' | 'people'>(() => {
    const typeParam = searchParams.get('type');
    if (typeParam === 'boosts' || typeParam === 'funding' || typeParam === 'people') {
      return typeParam;
    }
    return 'summary';
  }, [searchParams]);
  const [selectedTab, setSelectedTab] = React.useState<'summary' | 'boosts' | 'funding' | 'people'>(
    initialType
  );
  const boostChannel = React.useMemo(() => (feed ? buildAddByRssBoostChannel(feed) : null), [feed]);
  const resolveChannelHref = React.useCallback(
    (channelIdText: string) => {
      if (feed?.resourceType === 'artists') {
        return `/add-by-rss/artist/${channelIdText}`;
      }
      if (feed?.resourceType === 'albums') {
        return `/add-by-rss/album/${channelIdText}`;
      }
      return `/add-by-rss/podcast/${channelIdText}`;
    },
    [feed?.resourceType]
  );
  const { canShowBoostTab, boostsPageFetcher, breadcrumbLinkResolver, refreshTrigger } =
    useBoostMessagesView({
      channel: boostChannel,
      itemGuid: livestream?.itemGuid ?? null,
      scopeType: 'livestream',
      channelIdText: feed?.idText ?? null,
      resolveChannelHref,
      resolveItemIdTextByGuid: async (itemGuid) => {
        const livestreamItem = await getAddByRSSLivestreamByGuid(itemGuid);
        if (livestreamItem?.idText) {
          return livestreamItem.idText;
        }

        const item = await getAddByRSSItemByGuid(itemGuid);
        return item?.idText ?? null;
      },
      resolveItemHref: (itemIdText) => `/add-by-rss/${mediumSlug}/livestream/${itemIdText}`,
    });

  const livestreamPeople = React.useMemo(
    () => (livestream === null ? [] : compatItemPersonDtos(livestream.item)),
    [livestream]
  );
  const fundings = React.useMemo(() => buildAddByRssFundings(feed?.mappedFeed), [feed]);
  const hasSummary = hasDescriptionProse({ value: livestream?.item.description ?? null });

  React.useEffect(() => {
    if (livestream === null) {
      return;
    }
    const offered: Array<'summary' | 'boosts' | 'funding' | 'people'> = [];
    if (hasSummary) {
      offered.push('summary');
    }
    if (canShowBoostTab) {
      offered.push('boosts');
    }
    if (fundings.length > 0) {
      offered.push('funding');
    }
    if (livestreamPeople.length > 0) {
      offered.push('people');
    }
    if (offered.includes(selectedTab)) {
      return;
    }
    const next = offered[0];
    if (next !== undefined) {
      setSelectedTab(next);
    }
  }, [canShowBoostTab, fundings.length, hasSummary, livestream, livestreamPeople.length, selectedTab]);

  const handleTabSelect = React.useCallback(
    (tab: 'summary' | 'boosts' | 'funding' | 'people') => {
      setSelectedTab(tab);
      const nextParams = new URLSearchParams(searchParams.toString());
      if (tab === 'summary') {
        nextParams.delete('type');
      } else {
        nextParams.set('type', tab);
      }
      const nextQuery = nextParams.toString();
      router.replace(nextQuery === '' ? pathname : `${pathname}?${nextQuery}`, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  React.useEffect(() => {
    if (searchParams.has('type')) {
      setSelectedTab(initialType);
    }
  }, [initialType, searchParams]);

  React.useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setIsLoading(true);

      if (!itemIdText) {
        setLivestream(null);
        setFeed(null);
        setIsLoading(false);
        return;
      }

      if (!loggedInAccount) {
        setLivestream(null);
        setFeed(null);
        setIsLoading(false);
        return;
      }

      await syncAddByRSSCacheWithServer(loggedInAccount.id_text);
      if (cancelled) {
        return;
      }

      const found = await getAddByRSSLivestreamByIdText(itemIdText);
      if (cancelled) {
        return;
      }

      if (!found) {
        const listed = await findListedAddByRSSLivestream(itemIdText);
        if (cancelled) {
          return;
        }
        setLivestream(listed?.item ?? null);
        setFeed(listed?.feed ?? null);
        setIsLoading(false);
        return;
      }

      const feedRecord = await getAddByRSSFeedByIdText(found.channelIdText);
      if (cancelled) {
        return;
      }

      setLivestream(found);
      setFeed(feedRecord);
      setIsLoading(false);
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [itemIdText, loggedInAccount]);

  const clock = useDescriptionClockPlayback(
    livestream === null ? null : { indexItem: livestream, kind: 'add-by-rss' }
  );

  if (isLoading) {
    return <WebLoadingYourContentSpinnerOverlay isLoading />;
  }

  if (!livestream || !feed) {
    return (
      <MainWrapper>
        <MainSidebarLayout>
          <MainColumnStack>
            <NoResults message={tFeatures('add_by_rss.feed_not_found_local')} />
          </MainColumnStack>
        </MainSidebarLayout>
      </MainWrapper>
    );
  }

  const title = livestream.item.title ?? tInfo('livestream.livestream');
  const boostItem = buildAddByRssBoostItem(livestream);
  const description = livestream.item.description ?? null;

  const items: ChipRowItem<'summary' | 'boosts' | 'funding' | 'people'>[] = [];
  if (hasSummary) {
    items.push({
      key: 'summary',
      label: tInfo('summary.summary'),
    });
  }
  if (canShowBoostTab) {
    items.push({
      key: 'boosts',
      label: tValue('boost'),
    });
  }
  if (fundings.length > 0) {
    items.push({
      key: 'funding',
      label: tInfo('funding'),
    });
  }
  if (livestreamPeople.length > 0) {
    items.push({
      key: 'people',
      label: tInfo('people.people'),
    });
  }

  const section = items.some((item) => item.key === selectedTab)
    ? selectedTab
    : (items[0]?.key ?? null);
  const headerNode =
    feed.resourceType === 'artists' ? (
      <AddByRSSArtistHeader boostItem={boostItem} feed={feed} />
    ) : feed.resourceType === 'albums' ? (
      <AddByRSSAlbumHeader boostItem={boostItem} feed={feed} />
    ) : (
      <AddByRSSPodcastHeader boostItem={boostItem} feed={feed} />
    );

  return (
    <MainWrapper>
      {headerNode}
      <MainChipColumn
        above={
          <AddByRSSLivestreamDetailHeader
            itemIdText={livestream.idText}
            title={title}
            mediumSlug={mediumSlug}
            indexItem={livestream}
          />
        }
        chips={
          <CommonDetailListHeader
            items={items}
            onSelect={handleTabSelect}
            selectedKey={section}
            testId="add-by-rss-livestream-detail-chips"
          />
        }
      >
        <DetailListWrapper>
          {section === 'summary' &&
            (description ? (
              <CoreEpisodeSummary
                description={description}
                descriptionClockLabel={clock.descriptionClockLabel}
                onDescriptionClock={clock.onDescriptionClock}
              />
            ) : null)}
          {section === 'funding' && (
            <FundingLinksSection
              fundings={fundings}
              testIDPrefix="add-by-rss-livestream-detail"
            />
          )}
          {section === 'people' && <AddByRSSItemPeople people={livestreamPeople} />}
          {section === 'boosts' && boostsPageFetcher !== null && (
            <BoostMessagesSection
              heading={tV4VBoostMessages('title')}
              pageFetcher={boostsPageFetcher}
              breadcrumbLinkResolver={breadcrumbLinkResolver}
              refreshTrigger={refreshTrigger}
            />
          )}
        </DetailListWrapper>
      </MainChipColumn>
    </MainWrapper>
  );
};

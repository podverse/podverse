'use client';

import dynamic from 'next/dynamic';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import React from 'react';

import type { TranscriptRow } from '@podverse/helpers';
import {
  descriptionProseText,
  hasDescriptionProse,
  isDescriptionTruncated,
} from '@podverse/helpers';
import { buildAddByRssBoostChannel, buildAddByRssBoostItem } from '@podverse/parser-mapping';
import type { ChipRowItem } from '@podverse/ui';
import { MainColumnStack, MainSidebarLayout } from '@podverse/ui';

import { AddByRSSAlbumHeader } from '../../../components/AddByRSS/Artist/Album/AddByRSSAlbumHeader';
import { AddByRSSTrackDetailHeader } from '../../../components/AddByRSS/Artist/Album/Track/AddByRSSTrackDetailHeader';
import {
  addByRssItemHasPeople,
  AddByRSSItemPeople,
} from '../../../components/AddByRSS/People/AddByRSSPeopleSections';
import { BoostMessagesSection } from '../../../components/Boost/messages/BoostMessagesSection';
import { useBoostMessagesView } from '../../../components/Boost/messages/useBoostMessagesView';
import { CommonDetailListHeader } from '../../../components/Common/List/CommonDetailListHeader';
import { FundingLinksSection } from '../../../components/Content/Funding/FundingLinksSection';
import { CoreEpisodeSummary } from '../../../components/Core/Podcast/Episodes/CoreEpisodeSummary';
import { DetailListWrapper } from '../../../components/List/DetailListWrapper';
import {
  WebLoadingSpinnerOverlay,
  WebLoadingYourContentSpinnerOverlay,
} from '../../../components/LoadingSpinner/WebLoadingSpinnerOverlay';
import { MainChipColumn } from '../../../components/Main/MainChipColumn';
import { MainWrapper } from '../../../components/Main/MainWrapper';
import { NoResults } from '../../../components/NoResults/NoResults';
import { useAccount } from '../../../contexts/Account';
import { getApiRequestService } from '../../../factories/apiRequestService';
import { useDescriptionClockPlayback } from '../../../hooks/useDescriptionClockPlayback';
import type { ArtistLineLink } from '../../../lib/artistPublishers';
import {
  getAddByRSSChaptersTranscriptCredentials,
  getCachedChaptersTranscript,
  getChaptersAndTranscriptUrls,
  setCachedChaptersTranscript,
} from '../../../utils/addByRSS/chaptersTranscript';
import { resolveDeviceArtistLinks } from '../../../utils/addByRSS/deviceArtistLinks';
import { onAddByRSSFeedChanged } from '../../../utils/addByRSS/feedChangedEvent';
import { buildAddByRssFundings } from '../../../utils/addByRSS/funding';
import { findListedAddByRSSTrack } from '../../../utils/addByRSS/listedFeeds';
import {
  getAddByRSSAlbumSourceByIdText,
  getAddByRSSItemByGuid,
  getAddByRSSItemByIdText,
  getAddByRSSLivestreamByGuid,
} from '../../../utils/addByRSS/storage';
import { syncAddByRSSCacheWithServer } from '../../../utils/addByRSS/sync';
import type { AddByRSSFeedRecord, AddByRSSItemIndexItem } from '../../../utils/addByRSS/types';
import { getTranscriptRowsFromTranscriptString } from '../../../utils/transcript';

const ItemTranscript = dynamic(
  () =>
    import('../../../components/ItemTranscript/ItemTranscript').then((m) => ({
      default: m.ItemTranscript,
    })),
  {
    ssr: false,
    loading: () => <div aria-label="Loading transcript" style={{ minHeight: 400 }} />,
  }
);

type AddByRSSTrackItemPageClientProps = {
  itemIdText: string;
};

export const AddByRSSTrackItemPageClient: React.FC<AddByRSSTrackItemPageClientProps> = ({
  itemIdText,
}) => {
  const tFeatures = useTranslations('features');
  const tInfo = useTranslations('info');
  const tMisc = useTranslations('misc');
  const tValue = useTranslations('value');
  const tV4VBoostMessages = useTranslations('v4v.boost_messages');
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { loggedInAccount } = useAccount();
  const accountId = loggedInAccount?.id_text ?? null;
  const [feed, setFeed] = React.useState<AddByRSSFeedRecord | null>(null);
  const [track, setTrack] = React.useState<AddByRSSItemIndexItem | null>(null);
  const [artistLinks, setArtistLinks] = React.useState<ArtistLineLink[]>([]);
  const [artistReloadKey, setArtistReloadKey] = React.useState(0);
  const [isLoading, setIsLoading] = React.useState(true);
  const initialType = React.useMemo<'summary' | 'boosts' | 'transcript' | 'funding' | 'people'>(
    () => {
      const typeParam = searchParams.get('type');
      if (
        typeParam === 'boosts' ||
        typeParam === 'transcript' ||
        typeParam === 'funding' ||
        typeParam === 'people'
      ) {
        return typeParam;
      }
      return 'summary';
    },
    [searchParams]
  );
  const [selectedTab, setSelectedTab] = React.useState<
    'summary' | 'boosts' | 'transcript' | 'funding' | 'people'
  >(initialType);
  const [transcriptRows, setTranscriptRows] = React.useState<TranscriptRow[]>([]);
  const [transcriptLoading, setTranscriptLoading] = React.useState(false);
  const [transcriptError, setTranscriptError] = React.useState<string | null>(null);

  const transcriptUrl = React.useMemo(() => {
    if (!track) return undefined;
    return getChaptersAndTranscriptUrls(track.bundle).transcriptUrl;
  }, [track]);
  const boostChannel = React.useMemo(() => (feed ? buildAddByRssBoostChannel(feed) : null), [feed]);
  const { canShowBoostTab, boostsPageFetcher, breadcrumbLinkResolver, refreshTrigger } =
    useBoostMessagesView({
      channel: boostChannel,
      itemGuid: track?.itemGuid ?? null,
      scopeType: 'track',
      channelIdText: feed?.idText ?? null,
      resolveChannelHref: (channelIdText) => `/add-by-rss/album/${channelIdText}`,
      resolveItemIdTextByGuid: async (itemGuid) => {
        const item = await getAddByRSSItemByGuid(itemGuid);
        if (item?.idText) {
          return item.idText;
        }

        const livestream = await getAddByRSSLivestreamByGuid(itemGuid);
        return livestream?.idText ?? null;
      },
      resolveItemHref: (itemIdText) => `/add-by-rss/track/${itemIdText}`,
    });

  const handleTabSelect = React.useCallback(
    (tab: 'summary' | 'boosts' | 'transcript' | 'funding' | 'people') => {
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
        setTrack(null);
        setFeed(null);
        setIsLoading(false);
        return;
      }

      if (!loggedInAccount) {
        setTrack(null);
        setFeed(null);
        setIsLoading(false);
        return;
      }

      await syncAddByRSSCacheWithServer(loggedInAccount.id_text);
      if (cancelled) {
        return;
      }

      const found = await getAddByRSSItemByIdText(itemIdText);
      if (cancelled) {
        return;
      }

      if (!found) {
        const listed = await findListedAddByRSSTrack(itemIdText);
        if (cancelled) {
          return;
        }
        setTrack(listed?.item ?? null);
        setFeed(listed?.feed ?? null);
        setIsLoading(false);
        return;
      }

      const feedRecord = (await getAddByRSSAlbumSourceByIdText(found.channelIdText))?.feed ?? null;
      if (cancelled) {
        return;
      }

      setTrack(found);
      setFeed(feedRecord);
      setIsLoading(false);
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [itemIdText, loggedInAccount]);

  const artistFeedUrl = feed?.feedUrl;
  const artistChannelIdText = feed?.idText;
  const artistAccountIdText = loggedInAccount?.id_text;

  React.useEffect(() => onAddByRSSFeedChanged(() => setArtistReloadKey((k) => k + 1)), []);

  React.useEffect(() => {
    if (
      artistAccountIdText === undefined ||
      artistFeedUrl === undefined ||
      artistChannelIdText === undefined
    ) {
      setArtistLinks([]);
      return;
    }

    let cancelled = false;
    setArtistLinks([]);

    void resolveDeviceArtistLinks({
      addByRSS: { feedUrl: artistFeedUrl, channelIdText: artistChannelIdText },
      channel: null,
      item: null,
    })
      .then((links) => {
        if (!cancelled) {
          setArtistLinks(links);
        }
      })
      .catch((error: unknown) => {
        console.error('Device artist links could not be read', error);
        if (!cancelled) {
          setArtistLinks([]);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [artistFeedUrl, artistChannelIdText, artistAccountIdText, artistReloadKey]);

  React.useEffect(() => {
    if (!track || !transcriptUrl || selectedTab !== 'transcript') return;

    let cancelled = false;
    setTranscriptError(null);
    setTranscriptLoading(true);
    setTranscriptRows([]);

    const load = async () => {
      const cached = getCachedChaptersTranscript(track.idText);
      if (cached) {
        if (
          cached.transcriptText !== null &&
          cached.transcriptText !== undefined &&
          cached.transcriptText !== ''
        ) {
          const rows = await getTranscriptRowsFromTranscriptString(cached.transcriptText);
          if (!cancelled) setTranscriptRows(rows);
        }
        if (!cancelled) setTranscriptLoading(false);
        return;
      }
      try {
        const credentials = await getAddByRSSChaptersTranscriptCredentials({
          accountId,
          feedUrl: feed?.feedUrl,
          resourceUrls: [transcriptUrl],
        });
        if (cancelled) return;
        const res = await getApiRequestService().reqAccountAddByRSSChaptersTranscript({
          itemIdText: track.idText,
          transcriptUrl,
          feedUrl: feed?.feedUrl,
          ...credentials,
        });
        if (cancelled) return;
        setCachedChaptersTranscript(track.idText, {
          chapters: res.chapters ?? [],
          transcriptText: res.transcriptText,
        });
        if (
          res.transcriptText !== null &&
          res.transcriptText !== undefined &&
          res.transcriptText !== ''
        ) {
          const rows = await getTranscriptRowsFromTranscriptString(res.transcriptText);
          if (!cancelled) setTranscriptRows(rows);
        }
      } catch (err) {
        if (!cancelled) {
          setTranscriptError(err instanceof Error ? err.message : tMisc('error_occurred'));
        }
      } finally {
        if (!cancelled) setTranscriptLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [track, feed, selectedTab, transcriptUrl, tMisc, accountId]);

  const hasItemPeople = addByRssItemHasPeople(track?.bundle.people);
  const hasSummary = hasDescriptionProse(track?.bundle.description);
  const fundings = React.useMemo(() => buildAddByRssFundings(feed?.mappedFeed), [feed]);
  const items = React.useMemo(() => {
    const next: ChipRowItem<'summary' | 'boosts' | 'transcript' | 'funding' | 'people'>[] = [];
    if (hasSummary) {
      next.push({
        key: 'summary',
        label: tInfo('summary.summary'),
      });
    }
    if (canShowBoostTab) {
      next.push({
        key: 'boosts',
        label: tValue('boost'),
      });
    }
    if (transcriptUrl) {
      next.push({
        key: 'transcript',
        label: tInfo('transcript.lyrics'),
      });
    }
    if (fundings.length > 0) {
      next.push({
        key: 'funding',
        label: tInfo('funding'),
      });
    }
    if (hasItemPeople) {
      next.push({
        key: 'people',
        label: tInfo('people.people'),
      });
    }
    return next;
  }, [
    canShowBoostTab,
    fundings.length,
    hasItemPeople,
    hasSummary,
    tInfo,
    tValue,
    transcriptUrl,
  ]);
  const offered = items.map((item) => item.key);
  const section = offered.includes(selectedTab) ? selectedTab : (offered[0] ?? null);
  React.useEffect(() => {
    if (track === null || section === null || section === selectedTab) {
      return;
    }
    setSelectedTab(section);
  }, [section, selectedTab, track]);

  const clock = useDescriptionClockPlayback(
    track === null ? null : { indexItem: track, kind: 'add-by-rss' }
  );

  if (isLoading) {
    return <WebLoadingYourContentSpinnerOverlay isLoading />;
  }

  if (!track || !feed) {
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

  const title = track.bundle.item.title ?? tInfo('track.track');
  const boostItem = buildAddByRssBoostItem(track);
  const description = descriptionProseText(track.bundle.description);

  return (
    <MainWrapper>
      <AddByRSSAlbumHeader boostItem={boostItem} feed={feed} />
      <MainChipColumn
        above={
          <AddByRSSTrackDetailHeader
            itemIdText={track.idText}
            title={title}
            indexItem={track}
            artistLinks={artistLinks}
          />
        }
        chips={
          <CommonDetailListHeader
            items={items}
            onSelect={handleTabSelect}
            selectedKey={section}
            testId="add-by-rss-track-detail-chips"
          />
        }
      >
        <DetailListWrapper fill={section === 'transcript'}>
          {section === 'summary' &&
            (description ? (
              <CoreEpisodeSummary
                description={description}
                descriptionClockLabel={clock.descriptionClockLabel}
                onDescriptionClock={clock.onDescriptionClock}
                isTruncated={isDescriptionTruncated(track.bundle.description)}
                fullNotesUrl={track.bundle.about.website_link_url}
              />
            ) : null)}
          {section === 'boosts' && boostsPageFetcher !== null && (
            <BoostMessagesSection
              heading={tV4VBoostMessages('title')}
              pageFetcher={boostsPageFetcher}
              breadcrumbLinkResolver={breadcrumbLinkResolver}
              refreshTrigger={refreshTrigger}
            />
          )}
          {section === 'funding' && (
            <FundingLinksSection
              fundings={fundings}
              testIDPrefix="add-by-rss-track-detail"
            />
          )}
          {section === 'people' && <AddByRSSItemPeople people={track.bundle.people} />}
          {section === 'transcript' && (
            <>
              {transcriptError ? (
                <NoResults message={transcriptError} />
              ) : (
                <ItemTranscript rows={transcriptRows} />
              )}
              <WebLoadingSpinnerOverlay isLoading={transcriptLoading} />
            </>
          )}
        </DetailListWrapper>
      </MainChipColumn>
    </MainWrapper>
  );
};

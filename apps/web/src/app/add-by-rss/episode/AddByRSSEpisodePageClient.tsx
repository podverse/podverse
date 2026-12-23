'use client';

import dynamic from 'next/dynamic';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import React from 'react';

import type { DTOItemChapter, TranscriptRow } from '@podverse/helpers';
import {
  descriptionProseText,
  hasDescriptionProse,
  isDescriptionTruncated,
} from '@podverse/helpers';
import { buildAddByRssBoostChannel, buildAddByRssBoostItem } from '@podverse/parser-mapping';
import type { ChipRowItem } from '@podverse/ui';
import { MainColumnStack, MainSidebarLayout } from '@podverse/ui';

import {
  addByRssItemHasPeople,
  AddByRSSItemPeople,
} from '../../../components/AddByRSS/People/AddByRSSPeopleSections';
import { AddByRSSPodcastHeader } from '../../../components/AddByRSS/Podcast/AddByRSSPodcastHeader';
import { AddByRSSEpisodeDetailHeader } from '../../../components/AddByRSS/Podcast/Episode/AddByRSSEpisodeDetailHeader';
import { BoostMessagesSection } from '../../../components/Boost/messages/BoostMessagesSection';
import { useBoostMessagesView } from '../../../components/Boost/messages/useBoostMessagesView';
import { ChannelVisitEngageItemOnMount } from '../../../components/ChannelSeen/ChannelVisitEngageItemOnMount';
import { CommonDetailListHeader } from '../../../components/Common/List/CommonDetailListHeader';
import { FundingLinksSection } from '../../../components/Content/Funding/FundingLinksSection';
import { CoreEpisodeSummary } from '../../../components/Core/Podcast/Episodes/CoreEpisodeSummary';
import { DetailListWrapper } from '../../../components/List/DetailListWrapper';
import { ListItemChapters } from '../../../components/List/ItemChapters/ListItemChapters';
import {
  WebLoadingSpinnerOverlay,
  WebLoadingYourContentSpinnerOverlay,
} from '../../../components/LoadingSpinner/WebLoadingSpinnerOverlay';
import { MainChipColumn } from '../../../components/Main/MainChipColumn';
import { MainWrapper } from '../../../components/Main/MainWrapper';
import { NoResults } from '../../../components/NoResults/NoResults';
import { useAccount } from '../../../contexts/Account';
import { useMediaPlayer } from '../../../contexts/MediaPlayer';
import { useMediaPlayerControls } from '../../../contexts/MediaPlayerControls';
import { useMediaPlayerCurrentTime } from '../../../contexts/MediaPlayerCurrentTime';
import { getApiRequestService } from '../../../factories/apiRequestService';
import { useDescriptionClockPlayback } from '../../../hooks/useDescriptionClockPlayback';
import {
  getAddByRSSChaptersTranscriptCredentials,
  getCachedChaptersTranscript,
  getChaptersAndTranscriptUrls,
  mapAddByRSSChaptersToDTOItemChapters,
  setCachedChaptersTranscript,
} from '../../../utils/addByRSS/chaptersTranscript';
import { buildAddByRssFundings } from '../../../utils/addByRSS/funding';
import {
  getAddByRSSFeedByIdText,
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

type AddByRSSEpisodePageClientProps = {
  itemIdText: string;
};

export const AddByRSSEpisodePageClient: React.FC<AddByRSSEpisodePageClientProps> = ({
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
  const { mpAddByRSS, setMPItemChapter, setMPItemChapterShouldSeek } = useMediaPlayer();
  const { seek } = useMediaPlayerControls();
  const { setMPCurrentTime } = useMediaPlayerCurrentTime();
  const [feed, setFeed] = React.useState<AddByRSSFeedRecord | null>(null);
  const [episode, setEpisode] = React.useState<AddByRSSItemIndexItem | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const initialType = React.useMemo<
    'summary' | 'boosts' | 'chapters' | 'transcript' | 'funding' | 'people'
  >(() => {
    const typeParam = searchParams.get('type');
    if (
      typeParam === 'boosts' ||
      typeParam === 'chapters' ||
      typeParam === 'transcript' ||
      typeParam === 'funding' ||
      typeParam === 'people'
    ) {
      return typeParam;
    }
    return 'summary';
  }, [searchParams]);
  const [selectedTab, setSelectedTab] = React.useState<
    'summary' | 'boosts' | 'chapters' | 'transcript' | 'funding' | 'people'
  >(initialType);
  const [itemChapters, setItemChapters] = React.useState<DTOItemChapter[]>([]);
  const [transcriptRows, setTranscriptRows] = React.useState<TranscriptRow[]>([]);
  const [chaptersTranscriptLoading, setChaptersTranscriptLoading] = React.useState(false);
  const [chaptersTranscriptError, setChaptersTranscriptError] = React.useState<string | null>(null);
  const [chaptersPage, setChaptersPage] = React.useState(1);

  const { chaptersFeedUrl, transcriptUrl } = React.useMemo(() => {
    if (!episode) return { chaptersFeedUrl: undefined, transcriptUrl: undefined };
    return getChaptersAndTranscriptUrls(episode.bundle);
  }, [episode]);

  const hasChaptersOrTranscript = Boolean(chaptersFeedUrl || transcriptUrl);
  const boostChannel = React.useMemo(() => (feed ? buildAddByRssBoostChannel(feed) : null), [feed]);
  const { canShowBoostTab, boostsPageFetcher, breadcrumbLinkResolver, refreshTrigger } =
    useBoostMessagesView({
      channel: boostChannel,
      itemGuid: episode?.itemGuid ?? null,
      scopeType: 'item',
      channelIdText: feed?.idText ?? null,
      resolveChannelHref: (channelIdText) => `/add-by-rss/podcast/${channelIdText}`,
      resolveItemIdTextByGuid: async (itemGuid) => {
        const item = await getAddByRSSItemByGuid(itemGuid);
        if (item?.idText) {
          return item.idText;
        }

        const livestream = await getAddByRSSLivestreamByGuid(itemGuid);
        return livestream?.idText ?? null;
      },
      resolveItemHref: (itemIdText) => `/add-by-rss/episode/${itemIdText}`,
    });

  const handleTabSelect = React.useCallback(
    (tab: 'summary' | 'boosts' | 'chapters' | 'transcript' | 'funding' | 'people') => {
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
    if (!episode || !hasChaptersOrTranscript) return;
    if (selectedTab !== 'chapters' && selectedTab !== 'transcript') return;

    let cancelled = false;
    setChaptersTranscriptError(null);
    setChaptersTranscriptLoading(true);
    setItemChapters([]);
    setTranscriptRows([]);

    const load = async () => {
      const { chaptersFeedUrl: cf, transcriptUrl: tu } = getChaptersAndTranscriptUrls(
        episode.bundle
      );
      if (!cf && !tu) {
        setChaptersTranscriptLoading(false);
        return;
      }
      const cached = getCachedChaptersTranscript(episode.idText);
      if (cached) {
        setItemChapters(
          cached.chapters?.length
            ? mapAddByRSSChaptersToDTOItemChapters(cached.chapters).filter(
                (ch) => ch.table_of_contents !== false
              )
            : []
        );
        if (
          cached.transcriptText !== null &&
          cached.transcriptText !== undefined &&
          cached.transcriptText !== ''
        ) {
          const rows = await getTranscriptRowsFromTranscriptString(cached.transcriptText);
          if (!cancelled) setTranscriptRows(rows);
        } else if (!cancelled) {
          setTranscriptRows([]);
        }
        if (!cancelled) setChaptersTranscriptLoading(false);
        return;
      }
      try {
        const credentials = await getAddByRSSChaptersTranscriptCredentials({
          accountId,
          feedUrl: feed?.feedUrl,
          resourceUrls: [cf, tu],
        });
        if (cancelled) return;
        const res = await getApiRequestService().reqAccountAddByRSSChaptersTranscript({
          itemIdText: episode.idText,
          chaptersFeedUrl: cf,
          transcriptUrl: tu,
          feedUrl: feed?.feedUrl,
          ...credentials,
        });
        if (cancelled) return;
        setCachedChaptersTranscript(episode.idText, {
          chapters: res.chapters ?? [],
          transcriptText: res.transcriptText,
        });
        setItemChapters(
          res.chapters?.length
            ? mapAddByRSSChaptersToDTOItemChapters(res.chapters).filter(
                (ch) => ch.table_of_contents !== false
              )
            : []
        );
        if (
          res.transcriptText !== null &&
          res.transcriptText !== undefined &&
          res.transcriptText !== ''
        ) {
          const rows = await getTranscriptRowsFromTranscriptString(res.transcriptText);
          if (!cancelled) setTranscriptRows(rows);
        } else if (!cancelled) {
          setTranscriptRows([]);
        }
      } catch (err) {
        if (!cancelled) {
          setChaptersTranscriptError(err instanceof Error ? err.message : tMisc('error_occurred'));
        }
      } finally {
        if (!cancelled) setChaptersTranscriptLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [episode, feed, selectedTab, hasChaptersOrTranscript, tMisc, accountId]);

  React.useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setIsLoading(true);

      if (!itemIdText) {
        setEpisode(null);
        setFeed(null);
        setIsLoading(false);
        return;
      }

      if (!loggedInAccount) {
        setEpisode(null);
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
        setEpisode(null);
        setFeed(null);
        setIsLoading(false);
        return;
      }

      const feedRecord = await getAddByRSSFeedByIdText(found.channelIdText);
      if (cancelled) {
        return;
      }

      setEpisode(found);
      setFeed(feedRecord);
      setIsLoading(false);
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [itemIdText, loggedInAccount]);

  const hasItemPeople = addByRssItemHasPeople(episode?.bundle.people);
  const hasSummary = hasDescriptionProse(episode?.bundle.description);
  const fundings = React.useMemo(() => buildAddByRssFundings(feed?.mappedFeed), [feed]);
  const items = React.useMemo(() => {
    const next: ChipRowItem<
      'summary' | 'boosts' | 'chapters' | 'transcript' | 'funding' | 'people'
    >[] = [];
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
    if (chaptersFeedUrl) {
      next.push({
        key: 'chapters',
        label: tInfo('chapter.chapters'),
      });
    }
    if (transcriptUrl) {
      next.push({
        key: 'transcript',
        label: tInfo('transcript.transcript'),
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
    chaptersFeedUrl,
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
    if (episode === null || section === null || section === selectedTab) {
      return;
    }
    setSelectedTab(section);
  }, [episode, section, selectedTab]);

  const handlePlayChapter = React.useCallback(
    (chapter: DTOItemChapter) => {
      if (!episode || mpAddByRSS?.idText !== episode.idText) return;
      setMPItemChapter(chapter);
      setMPItemChapterShouldSeek(true);
      const t = Number(chapter.start_time);
      seek(t);
      setMPCurrentTime(t);
    },
    [
      episode,
      mpAddByRSS?.idText,
      seek,
      setMPCurrentTime,
      setMPItemChapter,
      setMPItemChapterShouldSeek,
    ]
  );

  const clock = useDescriptionClockPlayback(
    episode === null ? null : { indexItem: episode, kind: 'add-by-rss' }
  );

  if (isLoading) {
    return <WebLoadingYourContentSpinnerOverlay isLoading />;
  }

  if (!episode || !feed) {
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

  const title = episode.bundle.item.title ?? tInfo('episode.episode');
  const boostItem = buildAddByRssBoostItem(episode);
  const description = descriptionProseText(episode.bundle.description);
  const chaptersTotalPages = itemChapters.length > 0 ? 1 : 1;

  return (
    <MainWrapper>
      <ChannelVisitEngageItemOnMount itemIdText={episode.idText} />
      <AddByRSSPodcastHeader boostItem={boostItem} feed={feed} />
      <MainChipColumn
        above={
          <AddByRSSEpisodeDetailHeader
            itemIdText={episode.idText}
            title={title}
            indexItem={episode}
          />
        }
        chips={
          <CommonDetailListHeader
            items={items}
            onSelect={handleTabSelect}
            selectedKey={section}
            testId="add-by-rss-episode-detail-chips"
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
                isTruncated={isDescriptionTruncated(episode.bundle.description)}
                fullNotesUrl={episode.bundle.about.website_link_url}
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
          {section === 'chapters' && (
            <>
              {chaptersTranscriptError ? (
                <NoResults message={chaptersTranscriptError} />
              ) : (
                <ListItemChapters
                  page={chaptersPage}
                  setPage={setChaptersPage}
                  channel={null}
                  item={null}
                  item_chapters={itemChapters}
                  totalPages={chaptersTotalPages}
                  onPlayChapter={handlePlayChapter}
                  getChapterHref={() => '#'}
                />
              )}
              <WebLoadingSpinnerOverlay isLoading={chaptersTranscriptLoading} />
            </>
          )}
          {section === 'funding' && (
            <FundingLinksSection
              fundings={fundings}
              testIDPrefix="add-by-rss-episode-detail"
            />
          )}
          {section === 'people' && <AddByRSSItemPeople people={episode.bundle.people} />}
          {section === 'transcript' && (
            <>
              {chaptersTranscriptError ? (
                <NoResults message={chaptersTranscriptError} />
              ) : (
                <ItemTranscript rows={transcriptRows} />
              )}
              <WebLoadingSpinnerOverlay isLoading={chaptersTranscriptLoading} />
            </>
          )}
        </DetailListWrapper>
      </MainChipColumn>
    </MainWrapper>
  );
};

'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import type {
  DTOItem,
  DTOPerson,
  DTOPersonChannel,
  PersonContentChip,
  StatsPopularityRange,
} from '@podverse/helpers';
import {
  buildAlbumPath,
  buildArtistPath,
  buildPodcastPath,
  getTotalPages,
  isPersonContentChip,
} from '@podverse/helpers';
import type { ChipRowItem } from '@podverse/ui';
import { Button } from '@podverse/ui';

import { CommonAlbumListRow } from '../../../components/Common/Artist/Album/CommonAlbumRow';
import { CommonTrackListNodes } from '../../../components/Common/Artist/Album/Track/CommonTrackNodes';
import { CommonArtistListRow } from '../../../components/Common/Artist/CommonArtistRow';
import { CommonDetailListHeader } from '../../../components/Common/List/CommonDetailListHeader';
import { CommonLivestreamListNodes } from '../../../components/Common/Livestream/CommonLivestreamNodes';
import { CommonPodcastHeader } from '../../../components/Common/Podcast/CommonPodcastHeader';
import { CommonPodcastHeaderViewDesktop } from '../../../components/Common/Podcast/CommonPodcastHeaderViewDesktop';
import { CommonPodcastHeaderViewTablet } from '../../../components/Common/Podcast/CommonPodcastHeaderViewTablet';
import { CommonPodcastListRow } from '../../../components/Common/Podcast/CommonPodcastRow';
import { CommonEpisodeListNodes } from '../../../components/Common/Podcast/Episode/CommonEpisodeNodes';
import { DetailListWrapper } from '../../../components/List/DetailListWrapper';
import { ListSortChip } from '../../../components/ListSortChip/ListSortChip';
import { MainChipColumn } from '../../../components/Main/MainChipColumn';
import { MainWrapper } from '../../../components/Main/MainWrapper';
import { NoResults } from '../../../components/NoResults/NoResults';
import { Pagination } from '../../../components/Pagination/Pagination';
import { PersonNotificationSettings } from '../../../components/Person/PersonNotificationSettings';
import { PersonPortrait } from '../../../components/Person/PersonPortrait';
import { IMAGES } from '../../../constants/images';
import { useAccount } from '../../../contexts/Account';
import { useModals } from '../../../contexts/Modals';
import { getApiRequestService } from '../../../factories/apiRequestService';
import { useMembershipGate } from '../../../hooks/useMembershipGate';
import {
  getParsedLocalSettings,
  getStoredSortPref,
  updateStoredSortPref,
} from '../../../utils/localSettings/localSettings';
import { scrollMainToTop } from '../../../utils/scroll';

import buttonStyles from '../../../styles/components/Common/Media/Header/SubscribeButton.module.scss';
import desktopStyles from '../../../styles/components/Common/Media/Podcast/PodcastHeaderViewDesktop.module.scss';
import tabletStyles from '../../../styles/components/Common/Media/Podcast/PodcastHeaderViewTablet.module.scss';

import styles from './PersonPageClient.module.scss';

type ChannelChip = 'podcasts' | 'albums' | 'artists';
type ItemChip = 'episodes' | 'tracks' | 'livestreams';
type PersonSection = PersonContentChip | 'settings';
type LoadState = 'error' | 'loading' | 'ready';

/** Person content routes accept at most 50 rows on a page. */
const PERSON_PAGE_LIMIT = 50;

function isChannelChip(chip: PersonContentChip): chip is ChannelChip {
  return chip === 'podcasts' || chip === 'albums' || chip === 'artists';
}

function isItemChip(chip: PersonContentChip): chip is ItemChip {
  return chip === 'episodes' || chip === 'tracks' || chip === 'livestreams';
}

function personScope(idText: string) {
  return { kind: 'list' as const, name: `person-${idText}` };
}

function channelPath(chip: ChannelChip, channel: DTOPersonChannel): string {
  if (chip === 'albums') {
    return buildAlbumPath(channel.id_text);
  }
  if (chip === 'artists') {
    return buildArtistPath(channel.id_text);
  }
  return buildPodcastPath(channel.id_text);
}

export function PersonPageClient({ person }: { person: DTOPerson }) {
  const tInfo = useTranslations('info');
  const tFilters = useTranslations('filters');
  const tMedia = useTranslations('media');
  const tMisc = useTranslations('misc');
  const tErrors = useTranslations('errors');
  const tSettings = useTranslations('settings');
  const { loggedInAccount, setLoggedInAccount } = useAccount();
  const { setModalAuthLogin } = useModals();
  const { tryHandleMembershipGateError } = useMembershipGate();
  const signedIn = loggedInAccount !== null && loggedInAccount !== undefined;
  const counts = person.counts;
  const chips = (
    [
      ['podcasts', counts?.podcasts ?? 0, tMedia('podcast.podcasts')],
      ['episodes', counts?.episodes ?? 0, tMedia('podcast.episodes')],
      ['artists', counts?.artists ?? 0, tMedia('music.artists')],
      ['albums', counts?.albums ?? 0, tMedia('music.albums')],
      ['tracks', counts?.tracks ?? 0, tMedia('music.tracks')],
      ['livestreams', counts?.livestreams ?? 0, tMedia('livestream.livestreams')],
    ] as const
  ).filter((chip) => chip[1] > 0);
  const firstChip = chips[0]?.[0] ?? null;
  const [selected, setSelected] = useState<PersonSection | null>(firstChip);
  const stored = getStoredSortPref(getParsedLocalSettings(), personScope(person.id_text));
  const [sort, setSort] = useState<'recent' | 'top'>(stored?.sort === 'top' ? 'top' : 'recent');
  const [range, setRange] = useState<StatsPopularityRange>(
    stored?.range === 'day' || stored?.range === 'month' || stored?.range === 'all-time'
      ? stored.range
      : 'week'
  );
  const [followed, setFollowed] = useState(person.is_followed === true);
  const [channels, setChannels] = useState<DTOPersonChannel[]>([]);
  const [items, setItems] = useState<DTOItem[]>([]);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    if (selected === 'settings' && !signedIn) {
      setSelected(firstChip);
    }
  }, [firstChip, selected, signedIn]);

  useEffect(() => {
    if (selected === null || selected === 'settings' || !isPersonContentChip(selected)) {
      return;
    }
    let cancelled = false;
    setLoadState('loading');
    const api = getApiRequestService();
    const finishChannels = (
      rows: DTOPersonChannel[],
      count: number,
      limit: number,
      responsePage: number
    ) => {
      if (cancelled) {
        return;
      }
      setChannels(rows);
      setItems([]);
      setTotalPages(getTotalPages(count, limit, rows.length, responsePage));
      setLoadState('ready');
    };
    const finishItems = (
      rows: DTOItem[],
      count: number,
      limit: number,
      responsePage: number
    ) => {
      if (cancelled) {
        return;
      }
      setItems(rows);
      setChannels([]);
      setTotalPages(getTotalPages(count, limit, rows.length, responsePage));
      setLoadState('ready');
    };
    const fail = () => {
      if (!cancelled) {
        setChannels([]);
        setItems([]);
        setTotalPages(1);
        setLoadState('error');
      }
    };
    if (isChannelChip(selected)) {
      api
        .reqPersonChannels(person.id_text, {
          chip: selected,
          limit: PERSON_PAGE_LIMIT,
          page,
          range,
          sort,
        })
        .then((response) => {
          finishChannels(
            response.data,
            response.meta.count,
            response.meta.limit,
            response.meta.page
          );
        })
        .catch(fail);
    } else if (isItemChip(selected)) {
      api
        .reqPersonItems(person.id_text, {
          chip: selected,
          limit: PERSON_PAGE_LIMIT,
          page,
          range,
          sort,
        })
        .then((response) => {
          finishItems(
            response.data,
            response.meta.count,
            response.meta.limit,
            response.meta.page
          );
        })
        .catch(fail);
    }
    return () => {
      cancelled = true;
    };
  }, [page, person.id_text, range, reloadToken, selected, sort]);

  const follow = async () => {
    if (!signedIn) {
      setModalAuthLogin({ isOpen: true });
      return;
    }
    const api = getApiRequestService();
    try {
      if (followed) {
        const updated = await api.reqAccountUnfollowPerson({ person_id_text: person.id_text });
        setLoggedInAccount(updated);
        setFollowed(false);
      } else {
        const updated = await api.reqAccountFollowPerson({ person_id_text: person.id_text });
        setLoggedInAccount(updated);
        setFollowed(true);
      }
    } catch (error) {
      tryHandleMembershipGateError(error);
    }
  };

  const summary = person.summary !== null && person.summary !== '' ? person.summary : null;
  const headerParts = (titleClassName: string) => ({
    buttonsNode: (
      <Button
        className={buttonStyles.button}
        onClick={() => {
          void follow();
        }}
        type="button"
        variant={followed ? 'miniGlowWarning' : 'miniGlow'}
      >
        {followed ? tInfo('people.subscribed') : tInfo('people.subscribe')}
      </Button>
    ),
    imageNode: (
      <PersonPortrait
        alt={person.display_name}
        size={IMAGES.HEADER.DESKTOP.SQUARE.SIZE}
        url={person.list_image_url}
      />
    ),
    subtitleNode: summary === null ? null : <p>{summary}</p>,
    titleNode: <h1 className={titleClassName}>{person.display_name}</h1>,
  });
  const desktopHeader = headerParts(desktopStyles.title);
  const tabletHeader = headerParts(tabletStyles.title);
  const chipItems: ChipRowItem<PersonSection>[] = [
    ...chips.map(([key, , label]) => ({ key, label })),
    ...(signedIn ? [{ key: 'settings' as const, label: tSettings('settings') }] : []),
  ];
  const sortChip =
    selected === null || selected === 'settings' ? undefined : (
      <ListSortChip
        onChange={(nextSort, nextRange) => {
          if (nextSort !== 'recent' && nextSort !== 'top') {
            return;
          }
          setSort(nextSort);
          setRange(nextRange ?? 'week');
          setPage(1);
          updateStoredSortPref(personScope(person.id_text), {
            range: nextRange ?? 'week',
            sort: nextSort,
          });
        }}
        options={[
          { label: tFilters('sort.recent'), value: 'recent' },
          { label: tFilters('sort.top'), value: 'top' },
        ]}
        range={sort === 'top' ? range : null}
        rangeSort="top"
        testId="person-sort"
        value={sort}
      />
    );

  const channelRows =
    selected !== null && isChannelChip(selected)
      ? channels.map((channel) => {
          const row = {
            href: channelPath(selected, channel),
            id: channel.id_text,
            imageCandidates:
              channel.image_url === null || channel.image_url === '' ? [] : [channel.image_url],
            title: channel.title ?? channel.id_text,
          };
          if (selected === 'albums') {
            return <CommonAlbumListRow item={row} key={channel.id_text} />;
          }
          if (selected === 'artists') {
            return <CommonArtistListRow item={row} key={channel.id_text} />;
          }
          return <CommonPodcastListRow item={row} key={channel.id_text} />;
        })
      : null;
  const itemRows =
    selected !== null && isItemChip(selected) && items.length > 0 ? (
      selected === 'tracks' ? (
        <CommonTrackListNodes channel={null} items={items} showChannelInfo viewSelected="rows" />
      ) : selected === 'livestreams' ? (
        <CommonLivestreamListNodes
          items={items}
          showChannelInfo
          showLiveItemStatus
          viewSelected="rows"
        />
      ) : (
        <CommonEpisodeListNodes channel={null} items={items} showChannelInfo viewSelected="rows" />
      )
    ) : null;
  const pagedRows = channelRows ?? itemRows;
  const pageIsEmpty =
    (selected !== null && isChannelChip(selected) && channels.length === 0) ||
    (selected !== null && isItemChip(selected) && items.length === 0);
  const content =
    selected === 'settings' ? (
      <PersonNotificationSettings personIdText={person.id_text} />
    ) : selected === null || loadState === 'loading' ? (
      selected === null ? null : <p role="status">{tMisc('loading')}</p>
    ) : loadState === 'error' ? (
      <>
        <p role="alert">{tErrors('generic')}</p>
        <Button
          onClick={() => {
            setReloadToken((token) => token + 1);
          }}
          type="button"
          variant="secondary"
        >
          {tMisc('try_again')}
        </Button>
      </>
    ) : pageIsEmpty && page <= 1 ? (
      <NoResults role="status" />
    ) : pagedRows === null ? null : (
      <Pagination
        currentPage={page}
        paginationControlsClassName={styles.paginationControls}
        setPage={(nextPage) => {
          setPage(nextPage);
          scrollMainToTop();
        }}
        totalPages={totalPages}
      >
        {pagedRows}
      </Pagination>
    );

  return (
    <MainWrapper>
      <CommonPodcastHeader
        desktop={
          <CommonPodcastHeaderViewDesktop
            buttonsNode={desktopHeader.buttonsNode}
            imageNode={desktopHeader.imageNode}
            subtitleNode={desktopHeader.subtitleNode}
            titleNode={desktopHeader.titleNode}
          />
        }
        tablet={
          <CommonPodcastHeaderViewTablet
            buttonsNode={tabletHeader.buttonsNode}
            imageNode={tabletHeader.imageNode}
            subtitleNode={tabletHeader.subtitleNode}
            titleNode={tabletHeader.titleNode}
          />
        }
      />
      <MainChipColumn
        chips={
          <CommonDetailListHeader
            items={chipItems}
            onSelect={(next) => {
              setSelected(next);
              setPage(1);
              if (next !== 'settings') {
                setLoadState('loading');
              }
            }}
            selectedKey={selected}
            testId="person-sections"
            trailing={sortChip}
          />
        }
      >
        <DetailListWrapper>{content}</DetailListWrapper>
      </MainChipColumn>
    </MainWrapper>
  );
}

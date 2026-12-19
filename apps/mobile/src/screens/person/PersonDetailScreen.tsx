import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text } from 'react-native';

import type {
  DTOItem,
  DTOPerson,
  DTOPersonChannel,
  PersonContentChip,
  SortPrefScope,
  StatsPopularityRange,
} from '@podverse/helpers';
import { isPersonContentChip } from '@podverse/helpers';

import { requestWithMobileAuthRefresh } from '../../auth';
import { useAuth } from '../../auth/AuthProvider';
import { ChannelDetailShell, ChannelHeader } from '../../components/channel';
import { AlbumListRow } from '../../components/content';
import type { SectionChipItem } from '../../components/form';
import {
  MenuSelectChip,
  SettingsDependentGroup,
  SettingsRowDescription,
  SettingsSwitchRow,
} from '../../components/form';
import { Button, Card, CoverImage, FillList, ListRow } from '../../components/primitives';
import { ListEmpty } from '../../components/state/ListEmpty';
import { ListError } from '../../components/state/ListError';
import { LoadingSection } from '../../components/state/LoadingSection';
import { useLoadMoreOnEndReached } from '../../hooks/useLoadMoreOnEndReached';
import { usePersonNotifications } from '../../hooks/usePersonNotifications';
import {
  appendUniqueBy,
  canLoadNextPage,
  LIST_END_REACHED_THRESHOLD,
  listResponseHasMore,
} from '../../lib/pagination/pagedList';
import { toChannelLiveRow } from '../../lib/rows/liveItemRows';
import { buildPublicShareUrl, shareResolvedUrl } from '../../lib/share/shareNowPlaying';
import { useMembershipGate } from '../../membership/MembershipGateProvider';
import { useAccessTier } from '../../membership/useAccessTier';
import type { ChannelBrowseStackParamList } from '../../navigation';
import { buildAlbumDetailParams } from '../../navigation/albumDetailParams';
import { buildArtistDetailParams } from '../../navigation/artistDetailParams';
import { buildEpisodeDetailParams } from '../../navigation/episodeDetailParams';
import { buildPodcastDetailParams } from '../../navigation/podcastDetailParams';
import { buildTrackDetailParams } from '../../navigation/trackDetailParams';
import { readSortPref, writeSortPref } from '../../prefs/sortPrefs';
import { LIST_ROW_ARTWORK_SIZE, screenBodyInsets, settingsCardGap } from '../../theme/screenLayout';
import { useTheme } from '../../theme/useTheme';
import {
  BROWSE_RANGE_MENU_LABEL_KEYS,
  BROWSE_RANGE_OPTIONS,
  isBrowseRangeOption,
} from '../browse/browseTypes';
import type { HomeFeedRowData } from '../home/homeFeedData';
import { mapItemsToHomeFeedRows, mapItemToHomeFeedRow } from '../home/homeFeedData';
import { HomeFeedRow } from '../home/HomeFeedRow';
import type { QueueActionPosition } from '../home/useHomeRowPlayback';
import { useHomeRowPlayback } from '../home/useHomeRowPlayback';
import { useAddToPlaylist } from '../library/useAddToPlaylist';
import { personFollowAccess } from './personFollowAccess';

type PersonDetailScreenProps = NativeStackScreenProps<ChannelBrowseStackParamList, 'PersonDetail'>;

type ChannelChip = 'podcasts' | 'albums' | 'artists';
type PersonSort = 'recent' | 'top';

type ContentRow = {
  id: string;
  imageUrl: string | null;
  meta: string | null;
  onPress: () => void;
  subtitle: string | null;
  title: string;
};

const artworkStyle = StyleSheet.create({
  frame: {
    height: LIST_ROW_ARTWORK_SIZE,
    width: LIST_ROW_ARTWORK_SIZE,
  },
}).frame;

/** Person content routes accept at most 50 rows on a page. */
const PERSON_PAGE_LIMIT = 50;

const CONTENT_CHIPS = [
  { key: 'podcasts', labelKey: 'media.podcast.podcasts' },
  { key: 'episodes', labelKey: 'media.podcast.episodes' },
  { key: 'artists', labelKey: 'media.music.artists' },
  { key: 'albums', labelKey: 'media.music.albums' },
  { key: 'tracks', labelKey: 'media.music.tracks' },
  { key: 'livestreams', labelKey: 'media.livestream.livestreams' },
] as const;

function isChannelChip(chip: PersonContentChip): chip is ChannelChip {
  return chip === 'podcasts' || chip === 'albums' || chip === 'artists';
}

function personScope(personId: string): SortPrefScope {
  return { kind: 'list', name: `person-${personId}` };
}

function firstContentChip(person: DTOPerson): PersonContentChip | null {
  const counts = person.counts;
  const match = CONTENT_CHIPS.find((chip) => (counts?.[chip.key] ?? 0) > 0);
  return match?.key ?? null;
}

function personItemRows(chip: PersonContentChip, items: readonly DTOItem[]): HomeFeedRowData[] {
  if (chip === 'tracks') {
    return mapItemsToHomeFeedRows(items, { compact: true });
  }
  if (chip === 'livestreams') {
    return items.flatMap((item) => {
      const row = toChannelLiveRow(
        mapItemToHomeFeedRow(item),
        item.live_item?.live_item_status_id,
        item.live_item?.start_time
      );
      return row.id.length === 0 ? [] : [row];
    });
  }
  if (chip === 'episodes') {
    return mapItemsToHomeFeedRows(items);
  }
  return [];
}

function textOrNull(value: string | null | undefined): string | null {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  return value;
}

export function PersonDetailScreen({ navigation, route }: PersonDetailScreenProps) {
  const { t } = useTranslation();
  const { styles: themeStyles, tokens } = useTheme();
  const { personId, previewImageUrl, previewTitle } = route.params;
  const { accessToken, clearSession, refreshToken, setAccount, setTokens, status } = useAuth();
  const notifications = usePersonNotifications(personId);
  const { handleGateError, openGate } = useMembershipGate();
  const { evaluateFeature, isTierKnown } = useAccessTier();
  const { playbackNoticeKey, runMarkAsPlayedAction, runPlayAction, runQueueAction } =
    useHomeRowPlayback();
  const { addToPlaylistSheet, requestAddToPlaylist } = useAddToPlaylist();
  const scope = useMemo(() => personScope(personId), [personId]);
  const authContext = useMemo(
    () => ({ accessToken, clearSession, refreshToken, setTokens }),
    [accessToken, clearSession, refreshToken, setTokens]
  );
  const [person, setPerson] = useState<DTOPerson | null>(null);
  const [personStatus, setPersonStatus] = useState<'error' | 'loading' | 'ready'>('loading');
  const [chip, setChip] = useState<PersonContentChip | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sort, setSort] = useState<PersonSort>('recent');
  const [range, setRange] = useState<StatsPopularityRange>('week');
  const [prefsReady, setPrefsReady] = useState(false);
  const [channels, setChannels] = useState<DTOPersonChannel[]>([]);
  const [items, setItems] = useState<DTOItem[]>([]);
  const [contentStatus, setContentStatus] = useState<'error' | 'loading' | 'ready'>('loading');
  const [hasMore, setHasMore] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);
  const pageRef = useRef(1);
  const requestIdRef = useRef(0);
  const [isSavingFollow, setIsSavingFollow] = useState(false);

  const loadPerson = useCallback(async () => {
    setPersonStatus('loading');
    try {
      const loaded = await requestWithMobileAuthRefresh(authContext, async (api) =>
        api.reqPersonByIdText(personId)
      );
      setPerson(loaded);
      setChip((current) => current ?? firstContentChip(loaded));
      setPersonStatus('ready');
    } catch {
      setPersonStatus('error');
    }
  }, [authContext, personId]);

  useEffect(() => {
    void loadPerson();
  }, [loadPerson]);

  useEffect(() => {
    let cancelled = false;
    void readSortPref(scope).then((stored) => {
      if (cancelled) {
        return;
      }
      if (stored?.sort === 'top' || stored?.sort === 'recent') {
        setSort(stored.sort);
      }
      if (stored?.range !== undefined && isBrowseRangeOption(stored.range)) {
        setRange(stored.range);
      }
      setPrefsReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [scope]);

  useEffect(() => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    pageRef.current = 1;
    setHasMore(false);
    setIsLoadingMore(false);
    if (!prefsReady || personStatus !== 'ready') {
      return;
    }
    if (chip === null || !isPersonContentChip(chip)) {
      setChannels([]);
      setItems([]);
      setContentStatus('ready');
      return;
    }
    let cancelled = false;
    setContentStatus('loading');
    const applyChannels = (rows: DTOPersonChannel[], more: boolean) => {
      if (cancelled || requestId !== requestIdRef.current) {
        return;
      }
      setChannels(rows);
      setItems([]);
      setHasMore(more);
      setContentStatus('ready');
    };
    const applyItems = (rows: DTOItem[], more: boolean) => {
      if (cancelled || requestId !== requestIdRef.current) {
        return;
      }
      setItems(rows);
      setChannels([]);
      setHasMore(more);
      setContentStatus('ready');
    };
    const fail = () => {
      if (!cancelled && requestId === requestIdRef.current) {
        setChannels([]);
        setItems([]);
        setHasMore(false);
        setContentStatus('error');
      }
    };
    if (isChannelChip(chip)) {
      requestWithMobileAuthRefresh(authContext, async (api) =>
        api.reqPersonChannels(personId, { chip, limit: PERSON_PAGE_LIMIT, page: 1, range, sort })
      )
        .then((response) => {
          applyChannels(response.data, listResponseHasMore(response.meta, response.data.length));
        })
        .catch(fail);
    } else {
      requestWithMobileAuthRefresh(authContext, async (api) =>
        api.reqPersonItems(personId, { chip, limit: PERSON_PAGE_LIMIT, page: 1, range, sort })
      )
        .then((response) => {
          applyItems(response.data, listResponseHasMore(response.meta, response.data.length));
        })
        .catch(fail);
    }
    return () => {
      cancelled = true;
      requestIdRef.current += 1;
    };
  }, [authContext, chip, personId, personStatus, prefsReady, range, reloadToken, sort]);

  const loadMore = useCallback(async () => {
    if (chip === null || !isPersonContentChip(chip)) {
      return;
    }
    const requestId = requestIdRef.current;
    const nextPage = pageRef.current + 1;
    setIsLoadingMore(true);
    try {
      if (isChannelChip(chip)) {
        const response = await requestWithMobileAuthRefresh(authContext, async (api) =>
          api.reqPersonChannels(personId, {
            chip,
            limit: PERSON_PAGE_LIMIT,
            page: nextPage,
            range,
            sort,
          })
        );
        if (requestId !== requestIdRef.current) {
          return;
        }
        pageRef.current = nextPage;
        setChannels((current) => appendUniqueBy(current, response.data, (row) => row.id_text));
        setHasMore(listResponseHasMore(response.meta, response.data.length));
      } else {
        const response = await requestWithMobileAuthRefresh(authContext, async (api) =>
          api.reqPersonItems(personId, {
            chip,
            limit: PERSON_PAGE_LIMIT,
            page: nextPage,
            range,
            sort,
          })
        );
        if (requestId !== requestIdRef.current) {
          return;
        }
        pageRef.current = nextPage;
        setItems((current) => appendUniqueBy(current, response.data, (row) => row.id_text));
        setHasMore(listResponseHasMore(response.meta, response.data.length));
      }
    } catch {
      if (requestId === requestIdRef.current) {
        setHasMore(false);
      }
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoadingMore(false);
      }
    }
  }, [authContext, chip, personId, range, sort]);

  const canLoadMore = canLoadNextPage({
    hasError: contentStatus === 'error' || personStatus === 'error',
    hasMore,
    isLoading: contentStatus !== 'ready' || personStatus !== 'ready' || !prefsReady,
    isLoadingMore,
  });
  const onEndReached = useLoadMoreOnEndReached({ canLoadMore, loadMore });

  const follow = useCallback(async () => {
    if (isSavingFollow) {
      return;
    }
    const followAccess = evaluateFeature('follow_person');
    const decision = personFollowAccess({
      followAllowed: followAccess.allowed,
      isFollowed: person?.is_followed === true,
      isSignedIn: status === 'authenticated',
      isTierKnown,
    });
    if (decision === 'login') {
      openGate('needs_account');
      return;
    }
    if (decision === 'membership') {
      if (!followAccess.allowed) {
        openGate(followAccess.reason);
      }
      return;
    }
    if (person === null) {
      return;
    }
    setIsSavingFollow(true);
    try {
      if (decision === 'unfollow') {
        const updated = await requestWithMobileAuthRefresh(authContext, async (api) =>
          api.reqAccountUnfollowPerson({ person_id_text: person.id_text })
        );
        setAccount(updated);
        setPerson({ ...person, is_followed: false });
        return;
      }
      const updated = await requestWithMobileAuthRefresh(authContext, async (api) =>
        api.reqAccountFollowPerson({ person_id_text: person.id_text })
      );
      setAccount(updated);
      setPerson({ ...person, is_followed: true });
    } catch (error) {
      handleGateError(error);
    } finally {
      setIsSavingFollow(false);
    }
  }, [
    authContext,
    evaluateFeature,
    handleGateError,
    isSavingFollow,
    isTierKnown,
    openGate,
    person,
    setAccount,
    status,
  ]);

  const openChannel = useCallback(
    (channel: DTOPersonChannel) => {
      const preview = {
        previewImageUrl: channel.image_url,
        previewTitle: channel.title,
      };
      if (chip === 'albums') {
        navigation.navigate(
          'AlbumDetail',
          buildAlbumDetailParams({ albumId: channel.id_text, ...preview })
        );
        return;
      }
      if (chip === 'artists') {
        navigation.navigate(
          'ArtistDetail',
          buildArtistDetailParams({ artistId: channel.id_text, ...preview })
        );
        return;
      }
      navigation.navigate(
        'PodcastDetail',
        buildPodcastDetailParams({ podcastId: channel.id_text, ...preview })
      );
    },
    [chip, navigation]
  );

  const channelRows = useMemo((): ContentRow[] => {
    if (chip === null || !isChannelChip(chip)) {
      return [];
    }
    return channels.map((channel) => ({
      id: channel.id_text,
      imageUrl: channel.image_url,
      meta: null,
      onPress: () => {
        openChannel(channel);
      },
      subtitle: textOrNull(channel.role),
      title: textOrNull(channel.title) ?? channel.id_text,
    }));
  }, [channels, chip, openChannel]);

  const itemRows = useMemo(
    () => (chip === null || isChannelChip(chip) ? [] : personItemRows(chip, items)),
    [chip, items]
  );

  const itemsById = useMemo(() => {
    const byId = new Map<string, DTOItem>();
    for (const item of items) {
      byId.set(item.id_text, item);
    }
    return byId;
  }, [items]);

  const playMediaType = chip === 'tracks' ? 'tracks' : 'episodes';

  const openItemRow = useCallback(
    (row: HomeFeedRowData) => {
      if (chip === 'tracks') {
        runPlayAction(row, 'tracks');
        return;
      }
      navigation.navigate(
        'EpisodeDetail',
        buildEpisodeDetailParams({
          episodeId: row.id,
          previewImageUrl: row.imageUrl,
        })
      );
    },
    [chip, navigation, runPlayAction]
  );

  const openTrack = useCallback(
    (row: HomeFeedRowData) => {
      navigation.navigate(
        'TrackDetail',
        buildTrackDetailParams({
          previewImageUrl: row.imageUrl,
          previewTitle: row.title,
          trackId: row.id,
        })
      );
    },
    [navigation]
  );

  const openItemChannel = useCallback(
    (row: HomeFeedRowData) => {
      if (row.channelId === undefined) {
        return;
      }
      const preview = { previewImageUrl: row.imageUrl, previewTitle: row.subtitle };
      if (row.channelKind === 'artists') {
        navigation.navigate(
          'ArtistDetail',
          buildArtistDetailParams({ artistId: row.channelId, ...preview })
        );
        return;
      }
      if (row.channelKind === 'albums') {
        navigation.navigate(
          'AlbumDetail',
          buildAlbumDetailParams({ albumId: row.channelId, ...preview })
        );
        return;
      }
      navigation.navigate(
        'PodcastDetail',
        buildPodcastDetailParams({ podcastId: row.channelId, ...preview })
      );
    },
    [navigation]
  );

  const playItemRow = useCallback(
    (row: HomeFeedRowData) => {
      runPlayAction(row, playMediaType);
    },
    [playMediaType, runPlayAction]
  );

  const queueItemRow = useCallback(
    (row: HomeFeedRowData, position: QueueActionPosition) => {
      void runQueueAction(row, playMediaType, position);
    },
    [playMediaType, runQueueAction]
  );

  const markItemPlayed = useCallback(
    (row: HomeFeedRowData) => {
      runMarkAsPlayedAction(row, playMediaType);
    },
    [playMediaType, runMarkAsPlayedAction]
  );

  const shareItemRow = useCallback(
    (row: HomeFeedRowData) => {
      const resource = chip === 'tracks' ? 'track' : 'episode';
      shareResolvedUrl(buildPublicShareUrl(resource, row.id));
    },
    [chip]
  );

  const addItemToPlaylist = useCallback(
    (row: HomeFeedRowData) => {
      requestAddToPlaylist({
        idText: row.id,
        kind: 'item',
        medium: chip === 'tracks' ? 'music' : 'av',
      });
    },
    [chip, requestAddToPlaylist]
  );

  const sectionChips = useMemo((): SectionChipItem<PersonContentChip>[] => {
    if (person === null) {
      return [];
    }
    const counts = person.counts;
    return CONTENT_CHIPS.flatMap((entry) => {
      if ((counts?.[entry.key] ?? 0) <= 0) {
        return [];
      }
      return [
        {
          key: entry.key,
          label: t(entry.labelKey),
          testID: `person-detail-section-${entry.key}`,
        },
      ];
    });
  }, [person, t]);

  const sortOptions = useMemo(
    () => [
      { label: t('filters.sort.recent'), value: 'recent' as const },
      { label: t('filters.sort.top'), value: 'top' as const },
    ],
    [t]
  );
  const rangeOptions = useMemo(
    () =>
      BROWSE_RANGE_OPTIONS.map((option) => ({
        label: t(BROWSE_RANGE_MENU_LABEL_KEYS[option]),
        value: option,
      })),
    [t]
  );

  const styles = useMemo(
    () =>
      StyleSheet.create({
        list: {
          flex: 1,
        },
        notice: {
          color: themeStyles.textSecondary.color,
          marginBottom: tokens.spacing.sm,
        },
        listContent: {
          paddingHorizontal: screenBodyInsets(tokens.spacing).paddingHorizontal,
        },
        settings: {
          flexGrow: 1,
          gap: settingsCardGap(tokens.spacing),
          paddingBottom: tokens.spacing.lg,
          paddingHorizontal: screenBodyInsets(tokens.spacing).paddingHorizontal,
        },
      }),
    [themeStyles, tokens]
  );

  const headerTitle = person?.display_name ?? textOrNull(previewTitle) ?? '';
  const followed = person?.is_followed === true;
  const channelHeader = (
    <ChannelHeader
      actions={
        <Button
          label={t(followed ? 'info.people.subscribed' : 'info.people.subscribe')}
          loading={isSavingFollow}
          onPress={() => {
            void follow();
          }}
          size="sm"
          testID="person-detail-subscribe"
          variant="outline"
        />
      }
      artworkContentFit="contain"
      artworkFrameBorder={false}
      artworkPending={
        personStatus === 'loading' &&
        (person?.list_image_url === null || person?.list_image_url === undefined) &&
        (previewImageUrl === null || previewImageUrl === undefined || previewImageUrl.length === 0)
      }
      artworkUri={person?.list_image_url ?? previewImageUrl ?? null}
      artworkUris={[previewImageUrl, person?.list_image_url]}
      description={textOrNull(person?.summary)}
      settings={
        status === 'authenticated'
          ? {
              accessibilityLabel: t('settings.settings'),
              onPress: () => {
                setSettingsOpen((open) => !open);
              },
              selected: settingsOpen,
              testID: 'person-detail-header-settings',
            }
          : undefined
      }
      testID="person-detail-header"
      title={headerTitle}
    />
  );

  const chipTrailing =
    settingsOpen || chip === null ? undefined : (
      <>
        <MenuSelectChip
          heading={t('filters.screen.sort_heading')}
          onSelect={(next) => {
            setSort(next);
            void writeSortPref(scope, { sort: next });
          }}
          options={sortOptions}
          testID="person-detail-sort"
          value={sort}
        />
        {sort === 'top' ? (
          <MenuSelectChip
            heading={t('filters.screen.range_heading')}
            onSelect={(next) => {
              setRange(next);
              void writeSortPref(scope, { range: next });
            }}
            options={rangeOptions}
            testID="person-detail-range"
            value={range}
          />
        ) : null}
      </>
    );

  const settingsBody = (
    <ScrollView contentContainerStyle={styles.settings} style={styles.list}>
      <SettingsDependentGroup
        parent={
          <Card padded={false}>
            <SettingsSwitchRow
              disabled={notifications.isSaving}
              onValueChange={(next) => {
                void notifications.setAllow(next);
              }}
              testID="person-notification-allow"
              title={t('settings.notifications.allow')}
              value={notifications.allow}
            />
          </Card>
        }
        parentLabel={t('settings.notifications.allow')}
        testID="person-notification-settings"
      >
        {notifications.allow ? (
          <Card padded={false}>
            <SettingsSwitchRow
              disabled={notifications.isSaving}
              onValueChange={(next) => {
                void notifications.setTheirShows(next);
              }}
              testID="person-notification-hosted"
              title={t('settings.notifications.their_shows')}
              value={notifications.theirShows}
            >
              <SettingsRowDescription>
                {t('settings.notifications.their_shows_help')}
              </SettingsRowDescription>
            </SettingsSwitchRow>
          </Card>
        ) : null}
      </SettingsDependentGroup>
    </ScrollView>
  );

  const listBody =
    personStatus === 'error' || contentStatus === 'error' ? (
      <ListError
        onRetry={() => {
          if (personStatus === 'error') {
            void loadPerson();
            return;
          }
          setReloadToken((token) => token + 1);
        }}
        testID="person-detail-error"
      />
    ) : contentStatus === 'loading' || personStatus === 'loading' || !prefsReady ? (
      <LoadingSection testID="person-detail-content-loading" />
    ) : chip !== null && !isChannelChip(chip) ? (
      <FillList
        contentContainerStyle={styles.listContent}
        data={itemRows}
        style={styles.list}
        keyExtractor={(row) => row.id}
        ListEmptyComponent={
          <ListEmpty messageKey="features.search.no_results" testID="person-detail-empty" />
        }
        ListHeaderComponent={
          playbackNoticeKey === null ? null : (
            <Text style={styles.notice}>{t(playbackNoticeKey)}</Text>
          )
        }
        onEndReached={onEndReached}
        onEndReachedThreshold={LIST_END_REACHED_THRESHOLD}
        renderItem={({ index, item: row }) => (
          <HomeFeedRow
            downloadItem={itemsById.get(row.id)}
            downloadTestID={`person-item-download-${index}`}
            mediaType={chip === 'tracks' ? 'tracks' : 'episodes'}
            onAddToPlaylistPress={chip === 'livestreams' ? undefined : addItemToPlaylist}
            onGoToChannelPress={openItemChannel}
            onGoToTrackPress={chip === 'tracks' ? openTrack : undefined}
            onMarkAsPlayedPress={chip === 'episodes' ? markItemPlayed : undefined}
            onPlayPress={playItemRow}
            onPress={openItemRow}
            onQueuePress={chip === 'livestreams' ? undefined : queueItemRow}
            onSharePress={shareItemRow}
            row={row}
            showChannelContext
            testID={`person-detail-row-${row.id}`}
          />
        )}
        testID="person-detail-list"
      />
    ) : (
      <FillList
        contentContainerStyle={styles.listContent}
        data={channelRows}
        style={styles.list}
        keyExtractor={(row) => row.id}
        ListEmptyComponent={
          <ListEmpty messageKey="features.search.no_results" testID="person-detail-empty" />
        }
        onEndReached={onEndReached}
        onEndReachedThreshold={LIST_END_REACHED_THRESHOLD}
        renderItem={({ item }) =>
          chip === 'albums' ? (
            <AlbumListRow
              addByRssFeedUrl={null}
              imageUrl={item.imageUrl}
              onPress={item.onPress}
              testID={`person-detail-row-${item.id}`}
              title={item.title}
            />
          ) : (
            <ListRow
              leading={
                <CoverImage
                  decodeEdge={LIST_ROW_ARTWORK_SIZE}
                  opensViewer={false}
                  style={artworkStyle}
                  uri={item.imageUrl}
                />
              }
              meta={item.meta ?? undefined}
              onPress={item.onPress}
              subtitle={item.subtitle ?? undefined}
              testID={`person-detail-row-${item.id}`}
              title={item.title}
            />
          )
        }
        testID="person-detail-list"
      />
    );

  if (personStatus === 'loading' && person === null && textOrNull(previewTitle) === null) {
    return <LoadingSection testID="person-detail-loading" />;
  }

  return (
    <>
      <ChannelDetailShell
        channelHeader={channelHeader}
        chipTrailing={chipTrailing}
        isSectionHydrated
        onSelectSection={(next) => {
          setSettingsOpen(false);
          setChip(next);
        }}
        sectionBody={settingsOpen ? settingsBody : listBody}
        sectionChips={sectionChips}
        sectionsTestID="person-detail-sections"
        selectedSection={settingsOpen ? null : chip}
        testID="person-detail-screen"
      />
      {addToPlaylistSheet}
    </>
  );
}

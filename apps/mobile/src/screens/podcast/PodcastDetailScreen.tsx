import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { ComponentType } from 'react';
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';

import type { DTOChannel } from '@podverse/helpers';
import { primaryChannelLightboxArtworkUrl, primaryChannelListArtworkUrl } from '@podverse/helpers';
import { getBoostEligibilityForContent } from '@podverse/v4v-metaboost';

import { requestWithMobileAuthRefresh, requestWithoutMobileAuth } from '../../auth';
import { useAuth } from '../../auth/AuthProvider';
import { BoostHeaderAction } from '../../components/boost/BoostHeaderAction';
import { useBoostSheet } from '../../components/boost/useBoostSheet';
import { ChannelDetailShell, ChannelHeader, ChannelSettingsPane } from '../../components/channel';
import { buildChannelAboutCells } from '../../components/content/channelAboutCells';
import type { MenuSelectChipOption, SectionChipItem } from '../../components/form';
import { ListSearchField, MenuSelectChip } from '../../components/form';
import { Button } from '../../components/primitives/Button';
import { HeaderBarAction } from '../../components/screen/HeaderBarAction';
import { HeaderBarActions } from '../../components/screen/HeaderBarActions';
import { ListEmpty } from '../../components/state/ListEmpty';
import { getMobileConfig } from '../../config';
import { channelSeenRepository } from '../../data/repositories/channelSeenRepository';
import { downloadsRepository } from '../../data/repositories/downloadsRepository';
import { sectionChromeFlagsRepository } from '../../data/repositories/sectionChromeFlagsRepository';
import { mapDirectoryChannelToSubscribed } from '../../data/repositories/subscriptionsMerge';
import { subscriptionsRepository } from '../../data/repositories/subscriptionsRepository';
import { useChannelNotifications } from '../../hooks/useChannelNotifications';
import { useFirstSubscribePushPrompt } from '../../hooks/useFirstSubscribePushPrompt';
import { resolveSupportedLocale } from '../../i18n/locale';
import { resolveInitialSubscribed } from '../../lib/channelActionChrome';
import { aboutChipVisibility } from '../../lib/content/summaryChipVisibility';
import { homeFeedRefresh } from '../../lib/home/homeFeedRefresh';
import { replaceScreenIfMerged } from '../../lib/mergeRedirectNavigation';
import {
  isPodcastSectionUnavailableOffline,
  OFFLINE_UNAVAILABLE_MESSAGE_KEY,
  resolvePodcastSectionForOfflineMode,
} from '../../lib/offlineModeViews';
import { getCachedChannelSectionFlags } from '../../lib/sectionChromeFlags';
import { SHARE_HEADER_ICON } from '../../lib/share/shareHeaderIcon';
import { buildPublicShareUrl, shareResolvedUrl } from '../../lib/share/shareNowPlaying';
import { useMembershipGate } from '../../membership/MembershipGateProvider';
import { useAccessTier } from '../../membership/useAccessTier';
import type { ChannelBrowseStackParamList } from '../../navigation';
import { usePlaybackRow } from '../../playback/PlaybackProvider';
import type {
  PodcastDetailRange,
  PodcastDetailSort,
  PodcastTab,
} from '../../prefs/detailListPrefs';
import {
  DEFAULT_PODCAST_DETAIL_RANGE,
  DEFAULT_PODCAST_DETAIL_SORT,
  DEFAULT_PODCAST_TAB,
  PODCAST_DETAIL_RANGE_OPTIONS,
  PODCAST_DETAIL_SORT_OPTIONS,
  readPodcastDetailPrefs,
  writePodcastDetailRange,
  writePodcastDetailSort,
} from '../../prefs/detailListPrefs';
import { isOfflineModeEnabled, useOfflineMode } from '../../prefs/offlineMode';
import { BROWSE_RANGE_MENU_LABEL_KEYS } from '../browse/browseTypes';
import {
  channelHasBoosts,
  channelHasFunding,
  channelHasPeople,
  channelHasPodroll,
  channelHasRemoteItems,
  isFilterableSection,
  isSortableSection,
  PODCAST_SECTION_LABEL_KEYS,
  readHasStoredSoundbites,
  resolvePodcastSections,
} from './podcastSections';
import type { PodcastSectionPaneProps } from './sections';
import {
  PodcastAboutSection,
  PodcastBoostsSection,
  PodcastClipsSection,
  PodcastDownloadedSection,
  PodcastEpisodesSection,
  PodcastFundingSection,
  PodcastOfficialClipsSection,
  PodcastPeopleSection,
  PodcastPodrollSection,
  PodcastRemoteItemsSection,
} from './sections';
import { subscribeSyncAccess } from './subscribeSyncAccess';

type PodcastDetailScreenProps = NativeStackScreenProps<
  ChannelBrowseStackParamList,
  'PodcastDetail'
>;

type ChannelLoadResult = { ok: true; response: DTOChannel } | { error: unknown; ok: false };

const SORT_LABEL_KEYS: Record<PodcastDetailSort, string> = {
  oldest: 'filters.sort.oldest',
  recent: 'filters.sort.recent',
  top: 'filters.sort.top',
};

/**
 * One component per section, so adding a section is a label, an availability rule, and an entry
 * here — never a branch inside the screen body.
 */
const SECTION_COMPONENTS: Record<PodcastTab, ComponentType<PodcastSectionPaneProps>> = {
  about: PodcastAboutSection,
  boosts: PodcastBoostsSection,
  clips: PodcastClipsSection,
  downloaded: PodcastDownloadedSection,
  episodes: PodcastEpisodesSection,
  funding: PodcastFundingSection,
  people: PodcastPeopleSection,
  podroll: PodcastPodrollSection,
  remote_items: PodcastRemoteItemsSection,
  soundbites: PodcastOfficialClipsSection,
};

/**
 * A podcast, as one column at every width.
 *
 * The screen owns identity and controls — the channel, the subscribe state, which section is
 * showing and how it is ordered. Artwork and chips stay pinned; the title filter is handed to the
 * active section as its list header. The section owns its own list, because the sections answer to
 * different endpoints and different row shapes, and a single list that tried to serve all of them
 * would branch on section in every callback.
 *
 * Subscribe lives on the channel identity block. RSS and website URLs live on About. Funding is
 * its own chip. Share stays in the stack title bar. The notification bell is the trailing
 * control on the channel header action row. Channel settings are the gear at the top right of
 * that header (`mobile-screen-layout`).
 */
export function PodcastDetailScreen({ navigation, route }: PodcastDetailScreenProps) {
  const { t, i18n } = useTranslation();
  const { boostSheet, openBoost } = useBoostSheet();
  const { accessToken, account, clearSession, refreshToken, setTokens, status } = useAuth();
  const {
    askIfNeeded,
    applyAfterFollow,
    dialog: firstSubscribePushDialog,
  } = useFirstSubscribePushPrompt();
  const { enabled: offlineModeEnabled } = useOfflineMode();
  const {
    podcastId,
    previewImageUrl,
    previewIsSubscribed,
    previewNotificationsEnabled,
    previewTitle,
  } = route.params;
  const cachedChrome = getCachedChannelSectionFlags(podcastId);
  const [channel, setChannel] = useState<DTOChannel | null>(null);
  const [isChannelLoading, setIsChannelLoading] = useState<boolean>(true);
  const [hasSoundbites, setHasSoundbites] = useState<boolean>(
    cachedChrome?.hasOfficialClips === true
  );
  const [previewHasPodroll, setPreviewHasPodroll] = useState<boolean>(
    cachedChrome?.hasPodroll === true
  );
  const [previewHasRemoteItems, setPreviewHasRemoteItems] = useState<boolean>(
    cachedChrome?.hasRemoteItems === true
  );
  const [previewHasFunding, setPreviewHasFunding] = useState<boolean>(
    cachedChrome?.hasFunding === true
  );
  const [previewHasBoosts, setPreviewHasBoosts] = useState<boolean>(
    cachedChrome?.hasBoosts === true
  );
  const [previewHasPeople, setPreviewHasPeople] = useState<boolean>(
    cachedChrome?.hasPeople === true
  );
  const [previewHasAbout, setPreviewHasAbout] = useState<boolean | undefined>(
    cachedChrome?.hasAbout
  );
  const [hasCheckedSoundbites, setHasCheckedSoundbites] = useState<boolean>(cachedChrome !== null);
  const chromeConfirmedRef = useRef(false);
  const [isSubscribed, setIsSubscribed] = useState<boolean>(() =>
    resolveInitialSubscribed(podcastId, previewIsSubscribed)
  );
  const [isSavingSubscription, setIsSavingSubscription] = useState<boolean>(false);
  const [subscriptionNoticeKey, setSubscriptionNoticeKey] = useState<string | null>(null);
  const [section, setSection] = useState<PodcastTab>(DEFAULT_PODCAST_TAB);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const deferredSection = useDeferredValue(section);
  const [isSectionHydrated, setIsSectionHydrated] = useState<boolean>(false);
  const [sort, setSort] = useState<PodcastDetailSort>(DEFAULT_PODCAST_DETAIL_SORT);
  const [range, setRange] = useState<PodcastDetailRange>(DEFAULT_PODCAST_DETAIL_RANGE);
  /**
   * Free text lives only as long as the screen does. A remembered filter would reopen a podcast
   * showing a fraction of its episodes with no hint why, so unlike the order this one is
   * deliberately not carried anywhere. The section chip is also visit-local — every open starts on
   * Episodes.
   */
  const [filterTerm, setFilterTerm] = useState<string>('');
  /**
   * List chrome known before the channel DTO arrives — route preview from the painted source row,
   * then SQLite for deep links into a subscribed show. Replaced when `channel` loads.
   */
  const [previewArtworkUri, setPreviewArtworkUri] = useState<string | null>(
    previewImageUrl !== undefined && previewImageUrl !== null && previewImageUrl.length > 0
      ? previewImageUrl
      : null
  );
  const [previewHeaderTitle, setPreviewHeaderTitle] = useState<string | null>(
    previewTitle !== undefined && previewTitle.length > 0 ? previewTitle : null
  );

  useEffect(() => {
    setPreviewArtworkUri(
      previewImageUrl !== undefined && previewImageUrl !== null && previewImageUrl.length > 0
        ? previewImageUrl
        : null
    );
    setPreviewHeaderTitle(
      previewTitle !== undefined && previewTitle.length > 0 ? previewTitle : null
    );
  }, [podcastId, previewImageUrl, previewTitle]);

  useEffect(() => {
    const nextChrome = getCachedChannelSectionFlags(podcastId);
    chromeConfirmedRef.current = false;
    setChannel(null);
    setIsChannelLoading(true);
    setHasSoundbites(nextChrome?.hasOfficialClips === true);
    setPreviewHasPodroll(nextChrome?.hasPodroll === true);
    setPreviewHasRemoteItems(nextChrome?.hasRemoteItems === true);
    setPreviewHasFunding(nextChrome?.hasFunding === true);
    setPreviewHasBoosts(nextChrome?.hasBoosts === true);
    setPreviewHasPeople(nextChrome?.hasPeople === true);
    setPreviewHasAbout(nextChrome?.hasAbout);
    setHasCheckedSoundbites(nextChrome !== null);
    setIsSubscribed(resolveInitialSubscribed(podcastId, previewIsSubscribed));
  }, [podcastId, previewIsSubscribed]);

  const authContext = useMemo(
    () => ({ accessToken, clearSession, refreshToken, setTokens }),
    [accessToken, clearSession, refreshToken, setTokens]
  );

  /**
   * The channel's own identity, and which of the conditional sections it can offer.
   *
   * Both are read again on every refresh, because a feed can gain a podroll or start marking clips
   * between visits and the chip row has to follow the feed rather than the first thing it saw.
   *
   * Failure is deliberately quiet: the sections below carry their own error states, and a channel
   * that will not load leaves a header with a generic title rather than replacing a working list
   * with an error.
   *
   * The channel is the same for every viewer, so it goes out with no bearer and an access-token
   * refresh does not read it again.
   */
  const loadChannel = useCallback(async () => {
    try {
      const channelRequest: Promise<ChannelLoadResult> | null = offlineModeEnabled
        ? null
        : requestWithoutMobileAuth(async (api) => api.reqChannelGetByIdOrIdText(podcastId)).then(
            (response): ChannelLoadResult => ({ ok: true, response }),
            (error: unknown): ChannelLoadResult => ({ error, ok: false })
          );
      const soundbites = await readHasStoredSoundbites(podcastId);
      setHasSoundbites(soundbites);
      setHasCheckedSoundbites(true);

      if (channelRequest === null) {
        const local = await subscriptionsRepository.getByIdText(podcastId);
        if (local !== null) {
          setPreviewHasPodroll(false);
          setPreviewHasRemoteItems(false);
        }
        chromeConfirmedRef.current = true;
        return;
      }

      const result = await channelRequest;
      if (result.ok) {
        const response = result.response;
        setChannel(response);
        const hasPodroll = channelHasPodroll(response);
        const hasRemoteItems = channelHasRemoteItems(response);
        const hasFunding = channelHasFunding(response);
        const hasBoosts = channelHasBoosts(response);
        const hasPeople = channelHasPeople(response);
        const hasAbout = buildChannelAboutCells(response).length > 0;
        setPreviewHasPodroll(hasPodroll);
        setPreviewHasRemoteItems(hasRemoteItems);
        setPreviewHasFunding(hasFunding);
        setPreviewHasBoosts(hasBoosts);
        setPreviewHasPeople(hasPeople);
        setPreviewHasAbout(hasAbout);
        void sectionChromeFlagsRepository.mergeChannel(podcastId, {
          hasAbout,
          hasBoosts,
          hasFunding,
          hasOfficialClips: soundbites,
          hasPeople,
          hasPodroll,
          hasRemoteItems,
        });
        // This screen is where the show's name is known for a channel the user does not follow, so it
        // is where any download of theirs that has only an id gets one.
        void downloadsRepository.attachChannelToDownloads({
          channelIdText: response.id_text ?? podcastId,
          channelTitle: response.title ?? null,
        });
        chromeConfirmedRef.current = true;
      } else {
        const error = result.error;
        const replaced = await replaceScreenIfMerged({
          currentIdText: podcastId,
          error,
          loadChannel: (idText) =>
            requestWithoutMobileAuth(async (api) => api.reqChannelGetByIdOrIdText(idText)),
          loadItem: (idText) =>
            requestWithoutMobileAuth(async (api) => api.reqItemGetByIdOrIdText(idText)),
          navigation,
        });
        if (replaced) {
          return;
        }
        void sectionChromeFlagsRepository.mergeChannel(podcastId, {
          hasOfficialClips: soundbites,
        });
        chromeConfirmedRef.current = true;
      }
    } finally {
      setIsChannelLoading(false);
    }
  }, [navigation, offlineModeEnabled, podcastId]);

  useEffect(() => {
    void loadChannel();
  }, [loadChannel]);

  useEffect(() => {
    if (getCachedChannelSectionFlags(podcastId) !== null) {
      return;
    }

    let isMounted = true;

    void sectionChromeFlagsRepository.getChannel(podcastId).then((flags) => {
      if (!isMounted || flags === null || chromeConfirmedRef.current) {
        return;
      }
      setHasSoundbites(flags.hasOfficialClips);
      setPreviewHasPodroll(flags.hasPodroll);
      setPreviewHasRemoteItems(flags.hasRemoteItems);
      setPreviewHasFunding(flags.hasFunding);
      setPreviewHasBoosts(flags.hasBoosts);
      setPreviewHasPeople(flags.hasPeople);
      setHasCheckedSoundbites(true);
    });

    return () => {
      isMounted = false;
    };
  }, [podcastId]);

  useEffect(() => {
    let isMounted = true;

    void (async () => {
      const subscribed = await subscriptionsRepository.isSubscribed(podcastId);
      if (isMounted) {
        setIsSubscribed(subscribed);
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [podcastId]);

  /**
   * Deep links (and any navigate that omitted preview) still get list chrome from SQLite when this
   * device already follows the channel. Route preview wins on first paint; this only fills gaps.
   */
  useEffect(() => {
    if (previewHeaderTitle !== null && previewArtworkUri !== null) {
      return;
    }

    let isMounted = true;

    void (async () => {
      const local = await subscriptionsRepository.getByIdText(podcastId);
      if (!isMounted || local === null) {
        return;
      }
      if (previewHeaderTitle === null && local.title.length > 0) {
        setPreviewHeaderTitle(local.title);
      }
      if (previewArtworkUri === null && local.imageUrl !== null && local.imageUrl.length > 0) {
        setPreviewArtworkUri(local.imageUrl);
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [podcastId, previewArtworkUri, previewHeaderTitle]);

  /**
   * Keyed on the channel, so arriving at a second podcast opens on Episodes (or Downloaded while
   * Offline Mode is on) with that podcast's remembered sort and range.
   */
  useEffect(() => {
    let isMounted = true;
    setIsSectionHydrated(false);
    const offline = isOfflineModeEnabled();
    setSection(
      offline
        ? resolvePodcastSectionForOfflineMode(DEFAULT_PODCAST_TAB, [
            'about',
            'clips',
            'downloaded',
            'episodes',
          ])
        : DEFAULT_PODCAST_TAB
    );

    void (async () => {
      const prefs = await readPodcastDetailPrefs(podcastId);
      if (!isMounted) {
        return;
      }
      setSort(prefs.sort);
      setRange(prefs.range);
      setIsSectionHydrated(true);
    })();

    return () => {
      isMounted = false;
    };
  }, [podcastId]);

  /**
   * Opening the channel is what marks it seen — there is no per-episode seen state.
   *
   * The value kept for this visit is the timestamp stored before that write. Episode rows use it
   * to decide which items were new, and null means nothing is new. A later open of the same
   * channel reads the newer timestamp.
   *
   * Written straight to the device rather than through the sync queue, so the badge clears as the
   * screen appears whatever the network is doing. The next reconciliation carries the timestamp to
   * the account, and because seen state only moves forward, a failed one costs nothing.
   *
   * Keyed on the channel alone so returning from an episode does not re-stamp it.
   */
  const [visitSeen, setVisitSeen] = useState<
    { lastSeenAtMs: number | null; podcastId: string } | undefined
  >(undefined);
  const [engagedItemIds, setEngagedItemIds] = useState<ReadonlySet<string>>(new Set());
  const visitLastSeenAtMs =
    visitSeen !== undefined && visitSeen.podcastId === podcastId
      ? visitSeen.lastSeenAtMs
      : undefined;
  const onEngageItem = useCallback((itemId: string) => {
    if (itemId.length === 0) {
      return;
    }
    setEngagedItemIds((previous) => {
      if (previous.has(itemId)) {
        return previous;
      }
      const next = new Set(previous);
      next.add(itemId);
      return next;
    });
  }, []);
  useEffect(() => {
    setEngagedItemIds(new Set());
    let cancelled = false;
    void (async () => {
      const previous = await channelSeenRepository.markSeen(podcastId, 'channel');
      if (!cancelled) {
        setVisitSeen({ lastSeenAtMs: previous, podcastId });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [podcastId]);

  const { activeTarget } = usePlaybackRow();
  useEffect(() => {
    if (activeTarget === null || activeTarget.kind === 'add-by-rss') {
      return;
    }
    if (activeTarget.channel.id_text !== podcastId) {
      return;
    }
    const itemId = activeTarget.item?.id_text;
    if (itemId === undefined || itemId === null || itemId.length === 0) {
      return;
    }
    onEngageItem(itemId);
  }, [activeTarget, onEngageItem, podcastId]);

  const { handleGateError, openGate } = useMembershipGate();
  const { evaluateFeature, isTierKnown } = useAccessTier();
  const notifications = useChannelNotifications({
    channelId: channel?.id ?? null,
    channelIdText: podcastId,
    previewNotificationsEnabled,
  });

  const isSignedIn = status === 'authenticated';
  const canShowBoost = getBoostEligibilityForContent({
    channel,
    valueForValueEnabled: getMobileConfig().isV4vEnabled,
  }).canShowBoostAction;
  const notificationsEnabled = notifications.isEnabled;
  const toggleNotifications = notifications.toggleEnabled;

  const handleShare = useCallback(() => {
    shareResolvedUrl(buildPublicShareUrl('podcast', podcastId));
  }, [podcastId]);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <HeaderBarActions>
          {canShowBoost && channel !== null ? (
            <BoostHeaderAction
              onPress={() => {
                openBoost({ addByRss: null, channel, item: null });
              }}
              testID="podcast-detail-boost"
            />
          ) : null}
          <HeaderBarAction
            accessibilityLabel={t('features.share')}
            icon={SHARE_HEADER_ICON}
            onPress={handleShare}
            testID="podcast-detail-share"
          />
        </HeaderBarActions>
      ),
    });
  }, [canShowBoost, channel, handleShare, navigation, openBoost, t]);

  /**
   * Signed out, the local write is the subscription. Signed in, the follow goes to the server
   * first and the local row is written only after it sticks. A denial leaves nothing local.
   *
   * Unsubscribing is never gated. The local removal happens first and stands even if the server
   * call fails.
   */
  const handleSubscriptionToggle = useCallback(async () => {
    if (isSavingSubscription) {
      return;
    }

    setSubscriptionNoticeKey(null);

    if (isSubscribed) {
      setIsSavingSubscription(true);
      try {
        const result = await subscriptionsRepository.unsubscribe({
          accountSync: isSignedIn ? authContext : undefined,
          idText: podcastId,
          source: 'directory',
        });
        setIsSubscribed(false);
        homeFeedRefresh.notify();
        if (result.serverError) {
          setSubscriptionNoticeKey('errors.generic');
        }
      } finally {
        setIsSavingSubscription(false);
      }
      return;
    }

    const entry = channel === null ? null : mapDirectoryChannelToSubscribed(channel);
    if (entry === null) {
      setSubscriptionNoticeKey('errors.generic');
      return;
    }

    const subscribeAccess = evaluateFeature('subscribe_sync');
    const accessMode = subscribeSyncAccess({
      isSignedIn,
      isTierKnown,
      subscribeSyncAllowed: subscribeAccess.allowed,
    });
    if (accessMode === 'gate' && !subscribeAccess.allowed) {
      openGate(subscribeAccess.reason);
      return;
    }

    const sendsFollow = accessMode === 'wait' || accessMode === 'sync';
    let pushChoice: Awaited<ReturnType<typeof askIfNeeded>> = null;
    let accountIdText: string | null = null;
    if (sendsFollow) {
      accountIdText = account?.id_text ?? null;
      pushChoice = accountIdText === null ? null : await askIfNeeded(accountIdText);
    }

    setIsSavingSubscription(true);
    try {
      if (sendsFollow) {
        try {
          await requestWithMobileAuthRefresh(authContext, async (api) =>
            api.reqAccountFollowChannel({ channel_id_text: podcastId })
          );
        } catch (error) {
          if (handleGateError(error)) {
            return;
          }
          setSubscriptionNoticeKey('errors.generic');
          return;
        }

        if (accountIdText !== null) {
          await applyAfterFollow({
            accountIdText,
            auth: authContext,
            channelIdText: podcastId,
            choice: pushChoice,
            locale: resolveSupportedLocale(i18n.language),
          });
        }
      }

      await subscriptionsRepository.subscribeLocal(entry);
      setIsSubscribed(true);
      homeFeedRefresh.notify();
    } finally {
      setIsSavingSubscription(false);
    }
  }, [
    account?.id_text,
    applyAfterFollow,
    askIfNeeded,
    authContext,
    channel,
    evaluateFeature,
    handleGateError,
    i18n.language,
    isSavingSubscription,
    isSignedIn,
    isSubscribed,
    isTierKnown,
    openGate,
    podcastId,
  ]);

  const availableSections = useMemo(
    () =>
      resolvePodcastSections({
        channel,
        hasSoundbites,
        includeAbout:
          aboutChipVisibility({
            channelLoaded: channel !== null,
            learned: previewHasAbout,
            offered: channel !== null && buildChannelAboutCells(channel).length > 0,
          }) === 'show',
        previewHasBoosts,
        previewHasFunding,
        previewHasPeople,
        previewHasPodroll,
        previewHasRemoteItems,
        valueForValueEnabled: getMobileConfig().isV4vEnabled,
      }),
    [
      channel,
      hasSoundbites,
      previewHasAbout,
      previewHasBoosts,
      previewHasFunding,
      previewHasPeople,
      previewHasPodroll,
      previewHasRemoteItems,
    ]
  );

  /**
   * A selected section still has to exist on this podcast — one whose feed has dropped its
   * podroll or remote item list cannot stay on it. Falls back to Episodes (or Downloaded while
   * Offline Mode is on).
   *
   * Held until the channel and the stored episodes have both been read, because a cache miss must
   * not be treated as absence or an Official clips, Podroll, or Remote Items pane would be thrown
   * away mid-visit.
   */
  useEffect(() => {
    if (channel === null || !hasCheckedSoundbites) {
      return;
    }
    if (!availableSections.includes(section)) {
      setSection(
        offlineModeEnabled
          ? resolvePodcastSectionForOfflineMode(section, availableSections)
          : DEFAULT_PODCAST_TAB
      );
    }
  }, [availableSections, channel, hasCheckedSoundbites, offlineModeEnabled, section]);

  /**
   * Turning Offline Mode on while already on this screen (or finishing hydrate after the mode
   * flag arrives) switches the chip to Downloaded. Manual chip taps while Offline Mode is on still
   * update `section`. Keyed on podcast identity so a later chrome update does not yank the chip
   * back after a tap.
   */
  useEffect(() => {
    if (!offlineModeEnabled || !isSectionHydrated) {
      return;
    }
    setSection('downloaded');
  }, [isSectionHydrated, offlineModeEnabled, podcastId]);

  const handleSectionSelect = useCallback((next: PodcastTab) => {
    setSettingsOpen(false);
    setSection(next);
  }, []);

  const handleSettingsPress = useCallback(() => {
    setSettingsOpen((open) => !open);
  }, []);

  const handleSortSelect = useCallback(
    (next: PodcastDetailSort) => {
      setSort(next);
      void writePodcastDetailSort(podcastId, next);
    },
    [podcastId]
  );

  const handleRangeSelect = useCallback(
    (next: PodcastDetailRange) => {
      setRange(next);
      void writePodcastDetailRange(podcastId, next);
    },
    [podcastId]
  );

  const sectionChips = useMemo<SectionChipItem<PodcastTab>[]>(
    () =>
      availableSections.map((available) => ({
        key: available,
        label: t(PODCAST_SECTION_LABEL_KEYS[available]),
        testID: `podcast-detail-section-${available}`,
      })),
    [availableSections, t]
  );

  const sortOptions = useMemo<MenuSelectChipOption<PodcastDetailSort>[]>(
    () =>
      PODCAST_DETAIL_SORT_OPTIONS.map((option) => ({
        label: t(SORT_LABEL_KEYS[option]),
        value: option,
      })),
    [t]
  );

  const rangeOptions = useMemo<MenuSelectChipOption<PodcastDetailRange>[]>(
    () =>
      PODCAST_DETAIL_RANGE_OPTIONS.map((option) => ({
        label: t(BROWSE_RANGE_MENU_LABEL_KEYS[option]),
        value: option,
      })),
    [t]
  );

  const channelArtworkUri = primaryChannelListArtworkUrl(channel?.channel_images);
  const artworkUri = channelArtworkUri ?? previewArtworkUri;
  const artworkPending =
    isChannelLoading && channelArtworkUri === null && previewArtworkUri === null;
  const headerTitle = channel?.title ?? previewHeaderTitle ?? t('media.podcast.podcast');
  const sortEnabled = isSortableSection(section);
  const isSectionPending = section !== deferredSection;
  const channelHeader = (
    <ChannelHeader
      actions={
        <Button
          label={t(isSubscribed ? 'features.unsubscribe' : 'features.subscribe')}
          loading={isSavingSubscription}
          onPress={() => {
            void handleSubscriptionToggle();
          }}
          size="sm"
          testID="podcast-detail-subscribe-toggle"
          variant="outline"
        />
      }
      artworkPending={artworkPending}
      artworkUri={artworkUri}
      artworkUris={[previewArtworkUri, channelArtworkUri]}
      notice={subscriptionNoticeKey === null ? null : t(subscriptionNoticeKey)}
      notifications={{
        accessibilityLabel: t(
          notificationsEnabled
            ? 'features.notifications.disable_notifications_for_this_podcast'
            : 'features.notifications.enable_notifications_for_this_podcast'
        ),
        enabled: notificationsEnabled,
        onPress: () => {
          void toggleNotifications();
        },
        testID: 'podcast-detail-notifications-toggle',
      }}
      settings={{
        accessibilityLabel: t('settings.settings'),
        onPress: handleSettingsPress,
        selected: settingsOpen,
        testID: 'podcast-detail-header-settings',
      }}
      testID="podcast-detail-header"
      title={headerTitle}
      viewerUri={primaryChannelLightboxArtworkUrl(channel?.channel_images) ?? artworkUri}
    />
  );

  const listHeader = isFilterableSection(deferredSection) ? (
    <ListSearchField
      label={t('filters.list.title_label')}
      onChangeTerm={setFilterTerm}
      placeholder={t('filters.list.placeholder')}
      term={filterTerm}
      testID="podcast-detail-search"
    />
  ) : null;

  const SectionPane = SECTION_COMPONENTS[deferredSection];
  const sectionUnavailableOffline =
    offlineModeEnabled && isPodcastSectionUnavailableOffline(deferredSection);
  const settingsBody = (
    <ChannelSettingsPane
      channel={channel}
      notifications={notifications}
      testIDPrefix="podcast-detail"
    />
  );
  const sectionListBody = sectionUnavailableOffline ? (
    <ListEmpty
      messageKey={OFFLINE_UNAVAILABLE_MESSAGE_KEY}
      testID="podcast-detail-offline-unavailable"
    />
  ) : (
    <SectionPane
      channel={channel}
      channelIdText={podcastId}
      engagedItemIds={engagedItemIds}
      filterTerm={filterTerm}
      isChannelLoading={isChannelLoading || isSectionPending}
      listHeader={listHeader}
      notifications={notifications}
      onEngageItem={onEngageItem}
      onRefreshChannel={loadChannel}
      range={range}
      sort={sort}
      visitLastSeenAtMs={visitLastSeenAtMs}
    />
  );
  const sectionBody = settingsOpen ? settingsBody : sectionListBody;

  const chipTrailing =
    settingsOpen || !sortEnabled ? undefined : (
      <>
        <MenuSelectChip
          heading={t('filters.screen.sort_heading')}
          onSelect={handleSortSelect}
          options={sortOptions}
          testID="podcast-detail-sort"
          value={sort}
        />
        {sort === 'top' ? (
          <MenuSelectChip
            heading={t('filters.screen.range_heading')}
            onSelect={handleRangeSelect}
            options={rangeOptions}
            testID="podcast-detail-range"
            value={range}
          />
        ) : null}
      </>
    );

  return (
    <>
      <ChannelDetailShell
        channelHeader={channelHeader}
        chipTrailing={chipTrailing}
        isSectionHydrated={isSectionHydrated}
        loadingTestID="podcast-detail-section-loading"
        onSelectSection={handleSectionSelect}
        sectionBody={sectionBody}
        sectionChips={sectionChips}
        sectionsTestID="podcast-detail-sections"
        selectedSection={settingsOpen ? null : section}
        testID="podcast-detail-screen"
      />
      {boostSheet}
      {firstSubscribePushDialog}
    </>
  );
}

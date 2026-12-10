import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import type {
  DTOAccountRecommendation,
  DTOAccountRecommendationList,
  DTOPersonRecommendation,
  DTOPersonRecommendationList,
  DTORecommendationPersonSection,
  DTORecommendationShowSection,
  RecommendationChip,
  RecommendationNotice,
} from '@podverse/helpers';
import {
  commaSeparatedLine,
  isRecommendationShowChip,
  isTasteProfileTrackingAllowed,
  primaryChannelListArtworkUrl,
  RECOMMENDATION_PERSON_SOURCES,
  recommendationShowSourcesForChip,
} from '@podverse/helpers';

import { useAuth } from '../../auth/AuthProvider';
import type { AuthRequestDeps } from '../../auth/authRequestWithRefresh';
import {
  requestWithMobileAuthRefresh,
  requestWithoutMobileAuth,
} from '../../auth/authRequestWithRefresh';
import { PersonListRow } from '../../components/person/PersonListRow';
import { Button, SwipeActionRow } from '../../components/primitives';
import { CallToActionSection } from '../../components/state/CallToActionSection';
import { LoadingSection } from '../../components/state/LoadingSection';
import { RetryableError } from '../../components/state/RetryableError';
import { subscriptionsRepository } from '../../data/repositories/subscriptionsRepository';
import type { BrowseStackParamList } from '../../navigation';
import {
  BROWSE_STACK_ROUTES,
  buildAlbumDetailParams,
  buildArtistDetailParams,
  buildPodcastDetailParams,
  getEnclosingTabNavigation,
  MORE_STACK_ROUTES,
} from '../../navigation';
import type { HomeViewMode } from '../../prefs/homeListPrefs';
import { DEFAULT_HOME_VIEW_MODE } from '../../prefs/homeListPrefs';
import {
  hideRecommendationChannel,
  readHiddenRecommendationChannels,
} from '../../prefs/recommendationHiddenChannels';
import { getTasteProfileAgreementCurrentVersion } from '../../tasteProfileConsent/tasteProfileConsentGate';
import {
  screenBodyInsets,
  settingsCardGap,
  settingsCardInnerGap,
} from '../../theme/screenLayout';
import { typography } from '../../theme/typography';
import { useFeedListColumns } from '../../theme/useFeedListColumns';
import { useTheme } from '../../theme/useTheme';
import type { HomeFeedRowData } from '../home/homeFeedData';
import type { HomeFeedGridCellRemoveAction } from '../home/HomeFeedGridCell';
import { HomeFeedGridCell } from '../home/HomeFeedGridCell';
import { HomeFeedRow } from '../home/HomeFeedRow';
import { MediaTypeSelector } from '../home/MediaTypeSelector';
import {
  readRecommendationChip,
  readRecommendationViewMode,
  writeRecommendationChip,
  writeRecommendationViewMode,
} from './recommendationsListPrefs';
import { RecommendationsOverflowMenu } from './RecommendationsOverflowMenu';

const CHIPS = [
  'podcasts',
  'albums',
  'artists',
  'people',
] as const satisfies readonly RecommendationChip[];

const CHIP_LABEL_KEYS: Record<RecommendationChip, string> = {
  albums: 'media.music.albums',
  artists: 'media.music.artists',
  people: 'info.people.people',
  podcasts: 'media.podcast.podcasts',
};

type LoadState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error' }
  | {
      status: 'ready';
      items: DTOAccountRecommendation[];
      notice: RecommendationNotice | null;
      personSections: DTORecommendationPersonSection[];
      sections: DTORecommendationShowSection[];
    };

function openShow(
  navigation: NativeStackNavigationProp<BrowseStackParamList, 'BrowseRoot'>,
  chip: 'podcasts' | 'albums' | 'artists',
  item: DTOAccountRecommendation
) {
  const idText = item.channel.id_text;
  const previewTitle = item.channel.title;
  const previewImageUrl = primaryChannelListArtworkUrl(item.channel.channel_images);
  if (chip === 'albums') {
    navigation.navigate(
      BROWSE_STACK_ROUTES.AlbumDetail,
      buildAlbumDetailParams({ albumId: idText, previewImageUrl, previewTitle })
    );
    return;
  }
  if (chip === 'artists') {
    navigation.navigate(
      BROWSE_STACK_ROUTES.ArtistDetail,
      buildArtistDetailParams({ artistId: idText, previewImageUrl, previewTitle })
    );
    return;
  }
  navigation.navigate(
    BROWSE_STACK_ROUTES.PodcastDetail,
    buildPodcastDetailParams({ podcastId: idText, previewImageUrl, previewTitle })
  );
}

function isPersonRecommendationList(
  page: DTOAccountRecommendationList | DTOPersonRecommendationList
): page is DTOPersonRecommendationList {
  const source = page.sections[0]?.source;
  return source === 'followed_shows' || source === 'recommended_shows';
}

function recommendationRow(item: DTOAccountRecommendation, untitled: string): HomeFeedRowData {
  const title = item.channel.title?.trim() || untitled;
  return {
    id: item.channel.id_text,
    imageUrl: primaryChannelListArtworkUrl(item.channel.channel_images),
    subtitle: null,
    title,
  };
}

export function RecommendationsScreen() {
  const { t } = useTranslation();
  const { styles: themeStyles, tokens } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<BrowseStackParamList, 'BrowseRoot'>>();
  const auth = useAuth();
  const [chip, setChip] = useState<RecommendationChip>('podcasts');
  const chipRef = useRef<RecommendationChip>('podcasts');
  const [chipReady, setChipReady] = useState(false);
  const [viewMode, setViewMode] = useState<HomeViewMode>(DEFAULT_HOME_VIEW_MODE);
  const [retryCount, setRetryCount] = useState(0);
  const [state, setState] = useState<LoadState>({ status: 'idle' });
  const [people, setPeople] = useState<DTOPersonRecommendation[]>([]);
  // Tokens make the session; the account snapshot arrives behind sync. Do not treat a missing
  // snapshot as signed-out — that shows a Login button that cannot open the auth sheet.
  const isAuthenticated = auth.status === 'authenticated';
  const hasAccount = auth.account !== null;
  const trackingAllowed = isTasteProfileTrackingAllowed(
    auth.account?.account_settings,
    getTasteProfileAgreementCurrentVersion()
  );

  const openSettings = useCallback(() => {
    getEnclosingTabNavigation(navigation)?.navigate('More', {
      screen: MORE_STACK_ROUTES.MoreSettingsTasteProfile,
    });
  }, [navigation]);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      void readRecommendationChip().then(async (stored) => {
        const mode = await readRecommendationViewMode(stored);
        if (cancelled) {
          return;
        }
        chipRef.current = stored;
        setChip(stored);
        setViewMode(mode);
        setChipReady(true);
      });
      return () => {
        cancelled = true;
      };
    }, [])
  );

  useFocusEffect(
    useCallback(() => {
      if (!chipReady) {
        return;
      }
      let cancelled = false;
      setState({ status: 'loading' });
      const applyShow = (page: DTOAccountRecommendationList) => {
        if (cancelled) {
          return;
        }
        const sections =
          page.sections.length > 0
            ? page.sections
            : recommendationShowSourcesForChip(
                isRecommendationShowChip(chip) ? chip : 'podcasts'
              ).map((source) => ({
                source,
                items: source === 'listeners' ? page.items : [],
                empty_reason: source === 'listeners' && page.items.length === 0 ? source : null,
              }));
        setPeople([]);
        setState({
          status: 'ready',
          items: sections.flatMap((section) => section.items),
          notice: page.notice,
          personSections: [],
          sections,
        });
      };
      const applyPeople = (page: DTOPersonRecommendationList) => {
        if (cancelled) {
          return;
        }
        const personSections =
          page.sections.length > 0
            ? page.sections
            : RECOMMENDATION_PERSON_SOURCES.map((source) => ({
                source,
                items: page.items,
                empty_reason: page.items.length === 0 ? source : null,
              }));
        setPeople(personSections.flatMap((section) => section.items));
        setState({
          status: 'ready',
          items: [],
          notice: page.notice,
          personSections,
          sections: [],
        });
      };
      if (!isAuthenticated) {
        void (async () => {
          try {
            const follows = await subscriptionsRepository.list();
            const hidden = await readHiddenRecommendationChannels();
            const channelIdTexts = follows
              .filter((follow) => follow.source === 'directory')
              .map((follow) => follow.idText);
            const page = await requestWithoutMobileAuth((api) =>
              api.reqRecommendationsPreview({
                chip,
                channel_id_texts: channelIdTexts,
                hidden_channel_id_texts: hidden,
              })
            );
            if (chip === 'people') {
              if (isPersonRecommendationList(page)) {
                applyPeople(page);
              }
              return;
            }
            if (!isPersonRecommendationList(page)) {
              applyShow(page);
            }
          } catch {
            if (!cancelled) {
              setState({ status: 'error' });
            }
          }
        })();
        return () => {
          cancelled = true;
        };
      }
      if (!hasAccount) {
        return () => {
          cancelled = true;
        };
      }
      const deps: AuthRequestDeps = {
        accessToken: auth.accessToken,
        clearSession: auth.clearSession,
        refreshToken: auth.refreshToken,
        setTokens: auth.setTokens,
      };
      const load =
        chip === 'people'
          ? requestWithMobileAuthRefresh(deps, (api) => api.reqAccountPersonRecommendations()).then(
              applyPeople
            )
          : requestWithMobileAuthRefresh(deps, (api) =>
              api.reqAccountRecommendations({ chip })
            ).then(applyShow);
      void load.catch(() => {
        if (!cancelled) {
          setPeople([]);
          setState({ status: 'error' });
        }
      });
      return () => {
        cancelled = true;
      };
    }, [
      auth.accessToken,
      auth.clearSession,
      auth.refreshToken,
      auth.setTokens,
      chip,
      chipReady,
      hasAccount,
      isAuthenticated,
      retryCount,
    ])
  );

  const hideChannelFromLists = useCallback(
    (channelIdText: string) => {
      setState((current) => {
        if (current.status !== 'ready') {
          return current;
        }
        const sections = current.sections.map((section) => {
          const nextItems = section.items.filter((item) => item.channel.id_text !== channelIdText);
          return {
            ...section,
            items: nextItems,
            empty_reason: nextItems.length === 0 ? section.source : null,
          };
        });
        return {
          ...current,
          items: sections.flatMap((section) => section.items),
          sections,
        };
      });
      if (!isAuthenticated) {
        void hideRecommendationChannel(channelIdText);
        return;
      }
      const deps: AuthRequestDeps = {
        accessToken: auth.accessToken,
        clearSession: auth.clearSession,
        refreshToken: auth.refreshToken,
        setTokens: auth.setTokens,
      };
      void requestWithMobileAuthRefresh(deps, (api) =>
        api.reqAccountChannelHiddenHide({ channel_id_text: channelIdText })
      ).catch((error) => {
        console.warn('[RecommendationsScreen] hide failed', error);
        setRetryCount((count) => count + 1);
      });
    },
    [auth.accessToken, auth.clearSession, auth.refreshToken, auth.setTokens, isAuthenticated]
  );

  const items = state.status === 'ready' ? state.items : [];
  const visibleCount = chip === 'people' ? people.length : items.length;
  const isGridView = viewMode === 'grid' && visibleCount > 0;
  const { cellWidth, onListLayout } = useFeedListColumns({
    gap: tokens.spacing.md,
    horizontalInset: tokens.spacing.lg,
    isGridView,
  });

  const styles = useMemo(() => {
    const bodyInsets = screenBodyInsets(tokens.spacing);

    return StyleSheet.create({
      columnCell: {
        width: cellWidth,
      },
      columnWrapper: {
        gap: tokens.spacing.md,
      },
      content: {
        flexGrow: 1,
        gap: settingsCardGap(tokens.spacing),
        paddingBottom: tokens.spacing.lg,
        paddingHorizontal: bodyInsets.paddingHorizontal,
      },
      note: {
        gap: tokens.spacing.md,
        paddingBottom: tokens.spacing.lg,
      },
      noteText: {
        ...typography.body,
        color: themeStyles.textSecondary.color,
      },
      section: {
        gap: settingsCardInnerGap(tokens.spacing),
      },
      sectionEmpty: {
        ...typography.prose,
        color: themeStyles.textSecondary.color,
      },
      sectionTitle: {
        ...typography.heading,
        color: themeStyles.textPrimary.color,
      },
      screen: {
        backgroundColor: themeStyles.screen.backgroundColor,
        flex: 1,
      },
      selectorSection: {
        ...bodyInsets,
      },
    });
  }, [cellWidth, themeStyles, tokens]);

  const selectChip = useCallback((next: RecommendationChip) => {
    chipRef.current = next;
    setChip(next);
    void writeRecommendationChip(next);
    void readRecommendationViewMode(next).then((mode) => {
      if (chipRef.current === next) {
        setViewMode(mode);
      }
    });
  }, []);

  const handleViewModeChange = useCallback((nextViewMode: HomeViewMode) => {
    setViewMode(nextViewMode);
    void writeRecommendationViewMode(chipRef.current, nextViewMode);
  }, []);

  const refreshRecommendations = useCallback(() => {
    if (!isAuthenticated || !hasAccount) {
      setRetryCount((count) => count + 1);
      return;
    }
    const deps: AuthRequestDeps = {
      accessToken: auth.accessToken,
      clearSession: auth.clearSession,
      refreshToken: auth.refreshToken,
      setTokens: auth.setTokens,
    };
    void requestWithMobileAuthRefresh(deps, (api) =>
      api.reqAccountRecommendationsRefresh({ chip: chipRef.current })
    )
      .then(() => {
        setRetryCount((count) => count + 1);
      })
      .catch(() => {
        setRetryCount((count) => count + 1);
      });
  }, [
    auth.accessToken,
    auth.clearSession,
    auth.refreshToken,
    auth.setTokens,
    hasAccount,
    isAuthenticated,
  ]);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <RecommendationsOverflowMenu
          onEdit={isAuthenticated ? openSettings : undefined}
          onRefresh={isAuthenticated ? refreshRecommendations : undefined}
          onViewModeChange={handleViewModeChange}
          viewMode={viewMode}
        />
      ),
    });
  }, [
    handleViewModeChange,
    isAuthenticated,
    navigation,
    openSettings,
    refreshRecommendations,
    viewMode,
  ]);

  const openRow = useCallback(
    (row: HomeFeedRowData) => {
      if (chip === 'people') {
        navigation.navigate(BROWSE_STACK_ROUTES.PersonDetail, {
          personId: row.id,
          previewImageUrl: row.imageUrl,
          previewTitle: row.title,
        });
        return;
      }
      const item = items.find((candidate) => candidate.channel.id_text === row.id);
      if (item === undefined) {
        return;
      }
      openShow(navigation, chip, item);
    },
    [chip, items, navigation]
  );

  const hideLabel = t('features.recommendations.hide');

  const gridRemoveAction = useMemo<HomeFeedGridCellRemoveAction>(
    () => ({
      label: hideLabel,
      onRemove: (row) => {
        hideChannelFromLists(row.id);
      },
    }),
    [hideLabel, hideChannelFromLists]
  );

  const renderItem = useCallback(
    ({ item }: { item: HomeFeedRowData }) => {
      if (isGridView) {
        return (
          <View style={styles.columnCell}>
            <HomeFeedGridCell
              artworkEdge={cellWidth}
              imageContentFit={chip === 'people' ? 'contain' : undefined}
              imageFrameBorder={chip === 'people' ? false : undefined}
              onPress={openRow}
              removeAction={chip === 'people' || !isAuthenticated ? undefined : gridRemoveAction}
              row={item}
              testID={`recommendations-row-${item.id}`}
            />
          </View>
        );
      }

      if (chip === 'people' || !isAuthenticated) {
        return chip === 'people' ? (
          <PersonListRow
            channels={item.subtitle ?? undefined}
            imageUrl={item.imageUrl}
            name={item.title}
            onPress={() => {
              openRow(item);
            }}
            testID={`recommendations-row-${item.id}`}
          />
        ) : (
          <HomeFeedRow
            mediaType={chip}
            onPlayPress={openRow}
            onPress={openRow}
            row={item}
            testID={`recommendations-row-${item.id}`}
          />
        );
      }
      return (
        <SwipeActionRow
          actionTestID={`recommendations-hide-${item.id}`}
          onRemove={() => {
            hideChannelFromLists(item.id);
          }}
          removeLabel={hideLabel}
          testID={`recommendations-row-${item.id}-swipe`}
        >
          <HomeFeedRow
            mediaType={chip}
            onPlayPress={openRow}
            onPress={openRow}
            row={item}
            testID={`recommendations-row-${item.id}`}
          />
        </SwipeActionRow>
      );
    },
    [
      cellWidth,
      chip,
      gridRemoveAction,
      hideLabel,
      hideChannelFromLists,
      isAuthenticated,
      isGridView,
      openRow,
      styles.columnCell,
    ]
  );

  const header =
    isAuthenticated && hasAccount && !trackingAllowed && visibleCount > 0 ? (
      <View style={styles.note}>
        <Text style={styles.noteText}>{t('features.recommendations.paused')}</Text>
        <Button
          label={t('features.recommendations.enable')}
          onPress={openSettings}
          testID="recommendations-taste-profile-settings"
          variant="secondary"
        />
      </View>
    ) : null;

  const ready = state.status === 'ready' ? state : null;
  const showSections = ready === null || chip === 'people' ? [] : ready.sections;
  const personSections = ready === null || chip !== 'people' ? [] : ready.personSections;

  return (
    <View style={styles.screen} testID="recommendations-screen">
      <View style={styles.selectorSection}>
        <MediaTypeSelector
          labelKeys={CHIP_LABEL_KEYS}
          onChange={selectChip}
          selectedMediaType={chip}
          testIDPrefix="recommendations"
          types={CHIPS}
        />
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        onLayout={onListLayout}
        testID="recommendations-scroll"
      >
        {header}
        {isAuthenticated && ready?.notice === 'taste_profile_off' ? (
          <CallToActionSection
            actionLabelKey="features.recommendations.enable"
            messageKey="features.recommendations.need_taste_profile"
            onAction={openSettings}
            testID="recommendations-need-taste-profile"
          />
        ) : null}
        {isAuthenticated &&
        (!hasAccount || state.status === 'loading' || state.status === 'idle') ? (
          <LoadingSection testID="recommendations-loading" />
        ) : null}
        {!isAuthenticated && state.status === 'loading' ? (
          <LoadingSection testID="recommendations-loading" />
        ) : null}
        {state.status === 'error' ? (
          <RetryableError
            errorKey="features.recommendations.load_error"
            onRetry={() => {
              setRetryCount((count) => count + 1);
            }}
            testID="recommendations-error"
          />
        ) : null}
        {showSections.map((section) => (
          <View
            key={section.source}
            style={styles.section}
            testID={`recommendations-section-${section.source}`}
          >
            <Text accessibilityRole="header" style={styles.sectionTitle}>
              {section.source === 'listeners'
                ? t('features.recommendations.section_listeners')
                : section.source === 'creators'
                  ? t('features.recommendations.section_creators')
                  : section.source === 'people'
                    ? t('features.recommendations.section_shared_people')
                    : t('features.recommendations.section_categories')}
            </Text>
            {section.items.length === 0 ? (
              <Text style={styles.sectionEmpty}>
                {section.source === 'listeners'
                  ? t(
                      isAuthenticated
                        ? 'features.recommendations.empty_listeners'
                        : 'features.recommendations.empty_listeners_signed_out'
                    )
                  : section.source === 'creators'
                    ? t('features.recommendations.empty_creators')
                    : section.source === 'people'
                      ? t('features.recommendations.empty_shared_people')
                      : t('features.recommendations.empty_categories')}
              </Text>
            ) : (
              <View style={isGridView ? styles.columnWrapper : undefined}>
                {section.items.map((item) => {
                  const row = recommendationRow(item, t('misc.untitled'));
                  return <View key={row.id}>{renderItem({ item: row })}</View>;
                })}
              </View>
            )}
          </View>
        ))}
        {personSections.map((section) => (
          <View
            key={section.source}
            style={styles.section}
            testID={`recommendations-section-${section.source}`}
          >
            <Text accessibilityRole="header" style={styles.sectionTitle}>
              {t(
                section.source === 'followed_shows'
                  ? 'features.recommendations.section_people_followed'
                  : 'features.recommendations.section_people_recommended'
              )}
            </Text>
            {section.items.length === 0 ? (
              <Text style={styles.sectionEmpty}>
                {t(
                  section.source === 'followed_shows'
                    ? 'features.recommendations.empty_people_followed'
                    : 'features.recommendations.empty_people_recommended'
                )}
              </Text>
            ) : (
              section.items.map((item) => {
                const row = {
                  id: item.person.id_text,
                  imageUrl: item.person.list_image_url,
                  subtitle: commaSeparatedLine(item.person.top_channel_titles),
                  title: item.person.display_name,
                };
                return <View key={row.id}>{renderItem({ item: row })}</View>;
              })
            )}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

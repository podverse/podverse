import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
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
  isRecommendationSectionCollapsed,
  isRecommendationShowChip,
  isTasteProfileTrackingAllowed,
  primaryChannelListArtworkUrl,
  RECOMMENDATION_PERSON_SOURCES,
  recommendationSectionCollapseKey,
  recommendationShowSourcesForChip,
  withRecommendationSectionOpen,
} from '@podverse/helpers';

import { useAuth } from '../../auth/AuthProvider';
import type { AuthRequestDeps } from '../../auth/authRequestWithRefresh';
import {
  requestWithMobileAuthRefresh,
  requestWithoutMobileAuth,
} from '../../auth/authRequestWithRefresh';
import { PersonListRow } from '../../components/person/PersonListRow';
import { Button, CaretDisclosure, SwipeActionRow } from '../../components/primitives';
import { GatedHeaderBarAction } from '../../components/screen/GatedHeaderBarAction';
import { ListScreenBody } from '../../components/screen/ListScreenBody';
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
import {
  hideRecommendationChannel,
  readHiddenRecommendationChannels,
} from '../../prefs/recommendationHiddenChannels';
import {
  readCollapsedRecommendationSections,
  readCollapsedRecommendationSectionsMemory,
  writeCollapsedRecommendationSections,
} from '../../prefs/recommendationSectionCollapse';
import { getTasteProfileAgreementCurrentVersion } from '../../tasteProfileConsent/tasteProfileConsentGate';
import { screenBodyInsets, settingsCardGap, settingsCardInnerGap } from '../../theme/screenLayout';
import { typography } from '../../theme/typography';
import { useTheme } from '../../theme/useTheme';
import type { HomeFeedRowData } from '../home/homeFeedData';
import { HomeFeedRow } from '../home/HomeFeedRow';
import { MediaTypeSelector } from '../home/MediaTypeSelector';
import { readRecommendationChip, writeRecommendationChip } from './recommendationsListPrefs';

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
      chip: RecommendationChip;
      items: DTOAccountRecommendation[];
      notice: RecommendationNotice | null;
      personSections: DTORecommendationPersonSection[];
      sections: DTORecommendationShowSection[];
    };

function isShowingChip(current: LoadState, chip: RecommendationChip): boolean {
  return current.status === 'ready' && current.chip === chip;
}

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
  const [collapsed, setCollapsed] = useState(readCollapsedRecommendationSectionsMemory);
  useEffect(() => {
    let cancelled = false;
    void readCollapsedRecommendationSections().then((stored) => {
      if (!cancelled) {
        setCollapsed(stored);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);
  const chipRef = useRef<RecommendationChip>('podcasts');
  const [chipReady, setChipReady] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [state, setState] = useState<LoadState>({ status: 'idle' });
  const stateRef = useRef(state);
  stateRef.current = state;
  const [people, setPeople] = useState<DTOPersonRecommendation[]>([]);
  // Tokens make the session. The account snapshot arrives behind sync, so a missing snapshot
  // waits for that account before the list reads recommendations.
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
      void readRecommendationChip().then((stored) => {
        if (cancelled) {
          return;
        }
        chipRef.current = stored;
        setChip(stored);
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
      // A return to this chip keeps the list already on screen. The refetch replaces it when
      // the response arrives. A different chip still shows the spinner.
      setState((current) => (isShowingChip(current, chip) ? current : { status: 'loading' }));
      const failLoad = () => {
        if (isShowingChip(stateRef.current, chip)) {
          return;
        }
        setPeople([]);
        setState({ status: 'error' });
      };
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
          chip,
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
          chip,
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
              failLoad();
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
          failLoad();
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

  const styles = useMemo(() => {
    const bodyInsets = screenBodyInsets(tokens.spacing);

    return StyleSheet.create({
      content: {
        flexGrow: 1,
        gap: settingsCardGap(tokens.spacing),
        paddingBottom: tokens.spacing.lg,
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
  }, [themeStyles, tokens]);

  const selectChip = useCallback((next: RecommendationChip) => {
    chipRef.current = next;
    setChip(next);
    void writeRecommendationChip(next);
  }, []);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <GatedHeaderBarAction
          accessibilityLabel={t('misc.settings')}
          gate="signed-in"
          icon="settings-outline"
          onPress={openSettings}
          testID="recommendations-settings"
        />
      ),
    });
  }, [navigation, openSettings, t]);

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

  const renderItem = useCallback(
    ({ item }: { item: HomeFeedRowData }) => {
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
    [chip, hideLabel, hideChannelFromLists, isAuthenticated, openRow]
  );

  const setSectionOpen = (source: string, open: boolean) => {
    const key = recommendationSectionCollapseKey(chip, source);
    if (key === null) {
      return;
    }
    const next = withRecommendationSectionOpen(collapsed, key, open);
    setCollapsed(next);
    void writeCollapsedRecommendationSections(next);
  };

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
      <ListScreenBody>
        <ScrollView contentContainerStyle={styles.content} testID="recommendations-scroll">
          {header}
          {ready?.notice === 'taste_profile_off' ? (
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
          {showSections.map((section) => {
            const collapseKey = recommendationSectionCollapseKey(chip, section.source);
            return (
              <View
                key={section.source}
                style={styles.section}
                testID={`recommendations-section-${section.source}`}
              >
                <CaretDisclosure
                  header={
                    <Text accessibilityRole="header" style={styles.sectionTitle}>
                      {section.source === 'listeners'
                        ? t('features.recommendations.section_listeners')
                        : section.source === 'creators'
                          ? t('features.recommendations.section_creators')
                          : section.source === 'people'
                            ? t('features.recommendations.section_shared_people')
                            : t('features.recommendations.section_categories')}
                    </Text>
                  }
                  onToggle={(open) => {
                    setSectionOpen(section.source, open);
                  }}
                  open={!isRecommendationSectionCollapsed(collapsed, collapseKey)}
                  testID={`recommendations-section-${section.source}-toggle`}
                >
                  {section.items.length === 0 ? (
                    <Text style={styles.sectionEmpty}>
                      {section.source === 'listeners' && !trackingAllowed
                        ? t('features.recommendations.listeners_taste_profile_off')
                        : section.source === 'listeners'
                          ? t('features.recommendations.empty_listeners')
                          : section.source === 'creators'
                            ? t('features.recommendations.empty_creators')
                            : section.source === 'people'
                              ? t('features.recommendations.empty_shared_people')
                              : t('features.recommendations.empty_categories')}
                    </Text>
                  ) : (
                    section.items.map((item) => {
                      const row = recommendationRow(item, t('misc.untitled'));
                      return <View key={row.id}>{renderItem({ item: row })}</View>;
                    })
                  )}
                </CaretDisclosure>
              </View>
            );
          })}
          {personSections.map((section) => {
            const collapseKey = recommendationSectionCollapseKey(chip, section.source);
            return (
              <View
                key={section.source}
                style={styles.section}
                testID={`recommendations-section-${section.source}`}
              >
                <CaretDisclosure
                  header={
                    <Text accessibilityRole="header" style={styles.sectionTitle}>
                      {t(
                        section.source === 'followed_shows'
                          ? 'features.recommendations.section_people_followed'
                          : 'features.recommendations.section_people_recommended'
                      )}
                    </Text>
                  }
                  onToggle={(open) => {
                    setSectionOpen(section.source, open);
                  }}
                  open={!isRecommendationSectionCollapsed(collapsed, collapseKey)}
                  testID={`recommendations-section-${section.source}-toggle`}
                >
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
                </CaretDisclosure>
              </View>
            );
          })}
        </ScrollView>
      </ListScreenBody>
    </View>
  );
}

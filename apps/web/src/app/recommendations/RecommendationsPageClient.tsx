'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useState } from 'react';

import type {
  DTOAccountRecommendation,
  DTOAccountRecommendationList,
  DTOPersonRecommendationList,
  DTORecommendationPersonSection,
  DTORecommendationShowSection,
  RecommendationChip,
  RecommendationShowChip,
} from '@podverse/helpers';
import {
  buildAlbumPath,
  buildArtistPath,
  buildDTOChannelImageLoadCandidates,
  buildPersonPath,
  buildPodcastPath,
  commaSeparatedLine,
  isRecommendationShowChip,
  RECOMMENDATION_PERSON_SOURCES,
  recommendationShowSourcesForChip,
  recommendationsListViewModeScope,
} from '@podverse/helpers';
import { Button, CallToActionMessage, MainHeader } from '@podverse/ui';

import { WebLoadingSpinnerOverlay } from '../../components/LoadingSpinner/WebLoadingSpinnerOverlay';
import { MainChipColumn } from '../../components/Main/MainChipColumn';
import { MainWrapper } from '../../components/Main/MainWrapper';
import { MediaListChips } from '../../components/MediaListChips/MediaListChips';
import { RecommendationChannelNodes } from '../../components/Recommendations/RecommendationChannelNodes';
import type { ViewSelectedOption } from '../../components/ViewSelector/ViewSelector';
import { ViewSelector } from '../../components/ViewSelector/ViewSelector';
import { IMAGES } from '../../constants/images';
import { ROUTES } from '../../constants/routes';
import { useAccount } from '../../contexts/Account';
import { getApiRequestService } from '../../factories/apiRequestService';
import { useListViewMode } from '../../hooks/useListViewMode';

import styles from './RecommendationsPage.module.scss';

type LoadState =
  | { status: 'idle' }
  | { status: 'loading'; chip: RecommendationChip }
  | { status: 'error'; chip: RecommendationChip }
  | { status: 'ready'; chip: RecommendationShowChip; page: DTOAccountRecommendationList }
  | { status: 'ready'; chip: 'people'; page: DTOPersonRecommendationList };

const SHOW_SECTION_TITLE = {
  listeners: 'section_listeners',
  creators: 'section_creators',
  people: 'section_shared_people',
  categories: 'section_categories',
} as const;

const SHOW_SECTION_EMPTY = {
  listeners: 'empty_listeners',
  creators: 'empty_creators',
  people: 'empty_shared_people',
  categories: 'empty_categories',
} as const;

const PERSON_SECTION_TITLE = {
  followed_shows: 'section_people_followed',
  recommended_shows: 'section_people_recommended',
} as const;

const PERSON_SECTION_EMPTY = {
  followed_shows: 'empty_people_followed',
  recommended_shows: 'empty_people_recommended',
} as const;

function emptyShowSections(chip: RecommendationShowChip): DTORecommendationShowSection[] {
  return recommendationShowSourcesForChip(chip).map((source) => ({
    source,
    items: [],
    empty_reason: source,
  }));
}

function emptyPersonSections(): DTORecommendationPersonSection[] {
  return RECOMMENDATION_PERSON_SOURCES.map((source) => ({
    source,
    items: [],
    empty_reason: source,
  }));
}

function isPersonRecommendationList(
  page: DTOAccountRecommendationList | DTOPersonRecommendationList
): page is DTOPersonRecommendationList {
  return page.sections.some(
    (section) => section.source === 'followed_shows' || section.source === 'recommended_shows'
  );
}

function showSectionsFromPage(
  page: DTOAccountRecommendationList | null,
  chip: RecommendationShowChip
): DTORecommendationShowSection[] {
  if (page !== null && Array.isArray(page.sections) && page.sections.length > 0) {
    return page.sections;
  }
  if (page !== null && page.items.length > 0) {
    return [{ source: 'listeners', items: page.items, empty_reason: null }];
  }
  return emptyShowSections(chip);
}

type RecommendationsPageClientProps = {
  chip: RecommendationChip;
  urlChip: RecommendationChip | null;
  chips: readonly RecommendationChip[];
};

function showPath(chip: 'podcasts' | 'albums' | 'artists', idText: string): string {
  if (chip === 'albums') {
    return buildAlbumPath(idText);
  }
  if (chip === 'artists') {
    return buildArtistPath(idText);
  }
  return buildPodcastPath(idText);
}

function listImageCandidates(item: DTOAccountRecommendation): string[] {
  return buildDTOChannelImageLoadCandidates(
    item.channel.channel_images,
    IMAGES.LIST.PODCASTS.SIZE_FIND_TARGET,
    'lesser'
  );
}

function RecommendationNodes({
  chip,
  items,
  onHide,
  untitled,
  viewSelected,
}: {
  chip: 'podcasts' | 'albums' | 'artists';
  items: DTOAccountRecommendation[];
  onHide?: (channelIdText: string) => void;
  untitled: string;
  viewSelected: ViewSelectedOption;
}) {
  return (
    <RecommendationChannelNodes
      items={items.map((item) => ({
        href: showPath(chip, item.channel.id_text),
        id: item.channel.id_text,
        imageCandidates: listImageCandidates(item),
        title: item.channel.title?.trim() || untitled,
      }))}
      onHide={onHide}
      viewSelected={viewSelected}
    />
  );
}

export function RecommendationsPageClient({
  chip,
  urlChip,
  chips,
}: RecommendationsPageClientProps) {
  const t = useTranslations('features.recommendations');
  const tMisc = useTranslations('misc');
  const router = useRouter();
  const { loggedInAccount } = useAccount();
  const { setViewSelected, viewSelected } = useListViewMode(
    chip === 'people'
      ? { kind: 'list', name: 'recommendations-people' }
      : recommendationsListViewModeScope(chip)
  );
  const [state, setState] = useState<LoadState>({ status: 'idle' });
  const [refreshKey, setRefreshKey] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const signedIn = loggedInAccount !== null && loggedInAccount !== undefined;

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        setRefreshKey((key) => key + 1);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setState({ status: 'loading', chip });
    const finish = () => {
      cancelled = true;
    };
    if (!signedIn) {
      void getApiRequestService()
        .reqRecommendationsPreview({
          chip,
          channel_id_texts: [],
          hidden_channel_id_texts: [],
        })
        .then((page) => {
          if (cancelled) {
            return;
          }
          if (chip === 'people' && isPersonRecommendationList(page)) {
            setState({ status: 'ready', chip: 'people', page });
            return;
          }
          if (chip !== 'people' && !isPersonRecommendationList(page)) {
            setState({ status: 'ready', chip, page });
          }
        })
        .catch(() => {
          if (!cancelled) {
            setState({ status: 'error', chip });
          }
        });
      return finish;
    }
    if (chip === 'people') {
      void getApiRequestService()
        .reqAccountPersonRecommendations()
        .then((page) => {
          if (!cancelled) {
            setState({ status: 'ready', chip: 'people', page });
          }
        })
        .catch(() => {
          if (!cancelled) {
            setState({ status: 'error', chip });
          }
        });
      return finish;
    }
    void getApiRequestService()
      .reqAccountRecommendations({ chip })
      .then((page) => {
        if (!cancelled) {
          setState({ status: 'ready', chip, page });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setState({ status: 'error', chip });
        }
      });
    return finish;
  }, [chip, loggedInAccount?.id_text, refreshKey, signedIn]);

  const hideChannelFromLists = useCallback((channelIdText: string) => {
    setState((current) => {
      if (current.status !== 'ready' || current.chip === 'people') {
        return current;
      }
      const sections = current.page.sections.map((section) => {
        const items = section.items.filter((item) => item.channel.id_text !== channelIdText);
        return {
          ...section,
          items,
          empty_reason: items.length === 0 ? section.source : null,
        };
      });
      return {
        ...current,
        page: {
          ...current.page,
          items: sections.flatMap((section) => section.items),
          sections,
        },
      };
    });
    void getApiRequestService()
      .reqAccountChannelHiddenHide({ channel_id_text: channelIdText })
      .catch((error) => {
        console.error('[RecommendationsPageClient] hide failed', error);
        setRefreshKey((key) => key + 1);
      });
  }, []);

  const refreshRecommendations = useCallback(() => {
    if (!signedIn || refreshing) {
      return;
    }
    setRefreshing(true);
    void getApiRequestService()
      .reqAccountRecommendationsRefresh({ chip })
      .then((page) => {
        if (chip === 'people' && isPersonRecommendationList(page)) {
          setState({ status: 'ready', chip: 'people', page });
          return;
        }
        if (chip !== 'people' && !isPersonRecommendationList(page)) {
          setState({ status: 'ready', chip, page });
        }
      })
      .catch((error) => {
        console.error('[RecommendationsPageClient] refresh failed', error);
        setRefreshKey((key) => key + 1);
      })
      .finally(() => {
        setRefreshing(false);
      });
  }, [chip, refreshing, signedIn]);

  const shown: LoadState =
    state.status === 'idle' || state.chip !== chip ? { status: 'loading', chip } : state;
  const readyPage = shown.status === 'ready' ? shown.page : null;
  const notice =
    signedIn && readyPage !== null && readyPage.notice === 'taste_profile_off'
      ? 'taste_profile_off'
      : null;
  const openSettings = () => {
    router.push(`${ROUTES.SETTINGS}?tab=recommendations`);
  };
  const showChip = isRecommendationShowChip(chip) ? chip : null;
  const showSections =
    showChip === null
      ? []
      : shown.status === 'ready' && shown.chip === showChip
        ? showSectionsFromPage(shown.page, showChip)
        : emptyShowSections(showChip);
  const personSections =
    chip !== 'people'
      ? []
      : shown.status === 'ready' && shown.chip === 'people' && shown.page.sections.length > 0
        ? shown.page.sections
        : emptyPersonSections();

  return (
    <>
      <MainHeader title={t('title')} />
      <MainWrapper>
        <MainChipColumn
          chips={
            <MediaListChips
              actions={
                signedIn ? (
                  <>
                    <Button
                      disabled={refreshing}
                      onClick={refreshRecommendations}
                      type="button"
                      variant="mini"
                    >
                      {t('refresh')}
                    </Button>
                    <Button onClick={openSettings} type="button" variant="mini">
                      {tMisc('edit')}
                    </Button>
                  </>
                ) : undefined
              }
              actionsTestId="recommendations-list-actions"
              chips={chips}
              page="recommendations"
              selected={chip}
              trailing={
                <ViewSelector setViewSelected={setViewSelected} viewSelected={viewSelected} />
              }
              urlChip={urlChip}
            />
          }
          constrain={viewSelected !== 'grid'}
        >
          {notice === 'taste_profile_off' ? (
            <CallToActionMessage
              buttonLabel={t('enable')}
              message={t('need_taste_profile')}
              onButtonClick={openSettings}
            />
          ) : null}
          {shown.status === 'error' ? (
            <p className={styles.status} role="alert">
              {t('load_error')}
            </p>
          ) : null}
          <WebLoadingSpinnerOverlay isLoading={shown.status === 'loading'} />
          {showChip !== null && shown.status === 'ready' && shown.chip === showChip
            ? showSections.map((section) => (
                <section className={styles.section} key={section.source}>
                  <h2 className={styles.sectionTitle}>{t(SHOW_SECTION_TITLE[section.source])}</h2>
                  {section.items.length === 0 ? (
                    <p className={styles.sectionEmpty}>
                      {t(
                        !signedIn && section.source === 'listeners'
                          ? 'empty_listeners_signed_out'
                          : SHOW_SECTION_EMPTY[section.source]
                      )}
                    </p>
                  ) : (
                    <RecommendationNodes
                      chip={showChip}
                      items={section.items}
                      onHide={signedIn ? hideChannelFromLists : undefined}
                      untitled={tMisc('untitled')}
                      viewSelected={viewSelected}
                    />
                  )}
                </section>
              ))
            : null}
          {chip === 'people' && shown.status === 'ready' && shown.chip === 'people'
            ? personSections.map((section) => (
                <section className={styles.section} key={section.source}>
                  <h2 className={styles.sectionTitle}>{t(PERSON_SECTION_TITLE[section.source])}</h2>
                  {section.items.length === 0 ? (
                    <p className={styles.sectionEmpty}>{t(PERSON_SECTION_EMPTY[section.source])}</p>
                  ) : (
                    <RecommendationChannelNodes
                      items={section.items.map((item) => ({
                        href: buildPersonPath(item.person.id_text),
                        id: item.person.id_text,
                        imageCandidates:
                          item.person.list_image_url !== null && item.person.list_image_url !== ''
                            ? [item.person.list_image_url]
                            : [],
                        subtitle: commaSeparatedLine(item.person.top_channel_titles),
                        title: item.person.display_name,
                      }))}
                      viewSelected={viewSelected}
                    />
                  )}
                </section>
              ))
            : null}
        </MainChipColumn>
      </MainWrapper>
    </>
  );
}

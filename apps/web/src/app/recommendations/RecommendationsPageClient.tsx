'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { useCallback, useEffect, useState } from 'react';
import { FaGear } from 'react-icons/fa6';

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
  isRecommendationSectionCollapsed,
  isRecommendationShowChip,
  isTasteProfileTrackingAllowed,
  RECOMMENDATION_PERSON_SOURCES,
  recommendationSectionCollapseKey,
  recommendationShowSourcesForChip,
  withRecommendationSectionOpen,
} from '@podverse/helpers';
import { CallToActionMessage, CaretDisclosure, IconButton, MainHeader } from '@podverse/ui';

import { WebLoadingSpinnerOverlay } from '../../components/LoadingSpinner/WebLoadingSpinnerOverlay';
import { MainChipColumn } from '../../components/Main/MainChipColumn';
import { MainWrapper } from '../../components/Main/MainWrapper';
import { MediaListChips } from '../../components/MediaListChips/MediaListChips';
import { RecommendationChannelNodes } from '../../components/Recommendations/RecommendationChannelNodes';
import { IMAGES } from '../../constants/images';
import { ROUTES } from '../../constants/routes';
import { useAccount } from '../../contexts/Account';
import { useConfig } from '../../contexts/Config';
import { useModals } from '../../contexts/Modals';
import { getApiRequestService } from '../../factories/apiRequestService';
import { setCollapsedRecommendationSections } from '../../utils/localSettings/localSettings';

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
  collapsedSections: readonly string[];
};

function RecommendationSection({
  children,
  chip,
  collapsed,
  onToggle,
  source,
  title,
}: {
  children: ReactNode;
  chip: RecommendationChip;
  collapsed: readonly string[];
  onToggle: (source: string, open: boolean) => void;
  source: string;
  title: string;
}) {
  const key = recommendationSectionCollapseKey(chip, source);
  return (
    <section className={styles.section}>
      <CaretDisclosure
        header={<h2 className={styles.sectionTitle}>{title}</h2>}
        onToggle={(open) => {
          onToggle(source, open);
        }}
        open={!isRecommendationSectionCollapsed(collapsed, key)}
        summaryClassName={styles.summary}
        testId={`recommendations-section-${source}`}
      >
        {children}
      </CaretDisclosure>
    </section>
  );
}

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
}: {
  chip: 'podcasts' | 'albums' | 'artists';
  items: DTOAccountRecommendation[];
  onHide?: (channelIdText: string) => void;
  untitled: string;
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
    />
  );
}

export function RecommendationsPageClient({
  chip,
  urlChip,
  chips,
  collapsedSections,
}: RecommendationsPageClientProps) {
  const [collapsed, setCollapsed] = useState(collapsedSections);
  const t = useTranslations('features.recommendations');
  const tMisc = useTranslations('misc');
  const tSettings = useTranslations('settings');
  const router = useRouter();
  const { loggedInAccount } = useAccount();
  const config = useConfig();
  const trackingAllowed = isTasteProfileTrackingAllowed(
    loggedInAccount?.account_settings,
    config.public.legal.tasteProfileAgreement.version
  );
  const { setModalAuthLogin } = useModals();
  const [state, setState] = useState<LoadState>({ status: 'idle' });
  const [refreshKey, setRefreshKey] = useState(0);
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

  const shown: LoadState =
    state.status === 'idle' || state.chip !== chip ? { status: 'loading', chip } : state;
  const readyPage = shown.status === 'ready' ? shown.page : null;
  const notice =
    signedIn && readyPage !== null && readyPage.notice === 'taste_profile_off'
      ? 'taste_profile_off'
      : null;
  const setSectionOpen = (source: string, open: boolean) => {
    const key = recommendationSectionCollapseKey(chip, source);
    if (key === null) {
      return;
    }
    const next = withRecommendationSectionOpen(collapsed, key, open);
    setCollapsed(next);
    setCollapsedRecommendationSections(next);
  };
  const openSettings = () => {
    if (!signedIn) {
      setModalAuthLogin({ isOpen: true });
      return;
    }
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
      <MainHeader
        buttonsNode={
          <IconButton
            appearance="ghost"
            aria-label={tSettings('settings')}
            onClick={openSettings}
            testId="recommendations-settings"
          >
            <FaGear />
          </IconButton>
        }
        title={t('title')}
      />
      <MainWrapper>
        <MainChipColumn
          chips={
            <MediaListChips
              chips={chips}
              page="recommendations"
              selected={chip}
              urlChip={urlChip}
            />
          }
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
                <RecommendationSection
                  chip={showChip}
                  collapsed={collapsed}
                  key={section.source}
                  onToggle={setSectionOpen}
                  source={section.source}
                  title={t(SHOW_SECTION_TITLE[section.source])}
                >
                  {section.items.length === 0 ? (
                    <p className={styles.sectionEmpty}>
                      {t(
                        section.source === 'listeners' && !trackingAllowed
                          ? 'listeners_taste_profile_off'
                          : SHOW_SECTION_EMPTY[section.source]
                      )}
                    </p>
                  ) : (
                    <RecommendationNodes
                      chip={showChip}
                      items={section.items}
                      onHide={signedIn ? hideChannelFromLists : undefined}
                      untitled={tMisc('untitled')}
                    />
                  )}
                </RecommendationSection>
              ))
            : null}
          {chip === 'people' && shown.status === 'ready' && shown.chip === 'people'
            ? personSections.map((section) => (
                <RecommendationSection
                  chip={chip}
                  collapsed={collapsed}
                  key={section.source}
                  onToggle={setSectionOpen}
                  source={section.source}
                  title={t(PERSON_SECTION_TITLE[section.source])}
                >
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
                    />
                  )}
                </RecommendationSection>
              ))
            : null}
        </MainChipColumn>
      </MainWrapper>
    </>
  );
}

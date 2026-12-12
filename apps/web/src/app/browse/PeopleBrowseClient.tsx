'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import type { DTOPerson, SortPrefScope, StatsPopularityRange } from '@podverse/helpers';
import {
  browseListScope,
  buildPersonPath,
  commaSeparatedLine,
  getTotalPages,
} from '@podverse/helpers';

import { browseDirectoryListQuery } from '../../components/Browse/browseDirectoryListQuery';
import { BrowseDirectorySearch } from '../../components/Browse/BrowseDirectorySearch';
import { SignedOutHomeEmpty } from '../../components/HowToStartInfo/SignedOutHomeEmpty';
import { Link } from '../../components/Link/Link';
import { renderDividedRows } from '../../components/List/renderDividedRows';
import { ListSortChip } from '../../components/ListSortChip/ListSortChip';
import { MainChipColumn } from '../../components/Main/MainChipColumn';
import { MainWrapper } from '../../components/Main/MainWrapper';
import type { MediaListChipsConfig } from '../../components/MediaListChips/MediaListChips';
import { MediaListChips } from '../../components/MediaListChips/MediaListChips';
import { NoResults } from '../../components/NoResults/NoResults';
import { Pagination } from '../../components/Pagination/Pagination';
import { PersonPortrait } from '../../components/Person/PersonPortrait';
import { IMAGES } from '../../constants/images';
import { useAccount } from '../../contexts/Account';
import { useConfig } from '../../contexts/Config';
import { getApiRequestService } from '../../factories/apiRequestService';
import {
  getParsedLocalSettings,
  getStoredSortPref,
  updateStoredSortPref,
} from '../../utils/localSettings/localSettings';
import { scrollMainToTop } from '../../utils/scroll';
import { MediaListPageHeader } from '../_media-lists/MediaListPageHeader';

import listNodeStyles from '../../styles/components/Common/List/ListNodes.module.scss';
import listStyles from '../../styles/components/Common/List/Podcasts/ListPodcastRow.module.scss';
import styles from './PeopleBrowseClient.module.scss';

const BROWSE_PEOPLE_SCOPE = browseListScope('people');
const SUBSCRIBED_PEOPLE_SCOPE: SortPrefScope = { kind: 'list', name: 'subscribed-people' };
/** Person list routes accept at most 50 rows on a page. */
const PEOPLE_PAGE_LIMIT = 50;

type PeopleSort = 'recent' | 'top';

function readOpening(
  scope: SortPrefScope,
  browseSort: string | null
): { range: StatsPopularityRange; sort: PeopleSort } {
  const stored = getStoredSortPref(getParsedLocalSettings(), scope);
  const storedSort = stored?.sort === 'top' || stored?.sort === 'recent' ? stored.sort : null;
  const envSort = browseSort === 'top' || browseSort === 'recent' ? browseSort : null;
  const sort = storedSort ?? envSort ?? 'recent';
  const range =
    stored?.range === 'day' ||
    stored?.range === 'week' ||
    stored?.range === 'month' ||
    stored?.range === 'all-time'
      ? stored.range
      : 'week';
  return { range, sort };
}

function PeopleBrowseRow({ person }: { person: DTOPerson }) {
  const channels = commaSeparatedLine(person.top_channel_titles);
  return (
    <Link className={listStyles.link} href={buildPersonPath(person.id_text)}>
      <div className={listStyles.listItem}>
        <div className={listStyles.artwork}>
          <PersonPortrait
            alt={person.display_name}
            size={IMAGES.LIST.PODCASTS.SIZE}
            url={person.list_image_url}
          />
        </div>
        <div className={`${listStyles.content} ${styles.content}`}>
          <h3 className={listStyles.title}>{person.display_name}</h3>
          {channels !== '' ? <p className={styles.channels}>{channels}</p> : null}
        </div>
      </div>
    </Link>
  );
}

export function PeopleBrowseClient({
  chipsConfig,
  variant = 'browse',
}: {
  chipsConfig: MediaListChipsConfig;
  variant?: 'browse' | 'subscribed';
}) {
  const tFilters = useTranslations('filters');
  const tInfo = useTranslations('info');
  const config = useConfig();
  const { loggedInAccount } = useAccount();
  const scope = variant === 'subscribed' ? SUBSCRIBED_PEOPLE_SCOPE : BROWSE_PEOPLE_SCOPE;
  const signedOut =
    variant === 'subscribed' && (loggedInAccount === null || loggedInAccount === undefined);
  const opening = readOpening(
    scope,
    variant === 'browse' ? config.public.listScreens.browse.sort : null
  );
  const [sort, setSort] = useState<PeopleSort>(opening.sort);
  const [range, setRange] = useState<StatsPopularityRange>(opening.range);
  const [directoryTerm, setDirectoryTerm] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [people, setPeople] = useState<DTOPerson[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (signedOut) {
      setPeople([]);
      setTotalPages(1);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setPeople([]);
    const api = getApiRequestService();
    const request =
      variant === 'subscribed'
        ? api.reqPersonListSubscribed({ limit: PEOPLE_PAGE_LIMIT, page, q: query, range, sort })
        : api.reqPersonList({
            limit: PEOPLE_PAGE_LIMIT,
            page,
            range,
            sort,
            ...browseDirectoryListQuery({
              browse: true,
              categoryChosen: false,
              subscribed: false,
              term: directoryTerm,
            }),
          });
    request
      .then((response) => {
        if (!cancelled) {
          setPeople(response.data);
          setTotalPages(
            getTotalPages(
              response.meta.count,
              response.meta.limit,
              response.data.length,
              response.meta.page
            )
          );
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPeople([]);
          setTotalPages(1);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [directoryTerm, page, query, range, signedOut, sort, variant]);

  const sortChip = (
    <ListSortChip
      onChange={(nextSort, nextRange) => {
        if (nextSort !== 'recent' && nextSort !== 'top') {
          return;
        }
        setSort(nextSort);
        setRange(nextRange ?? 'week');
        setPage(1);
        updateStoredSortPref(scope, {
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
      testId="people-sort"
      value={sort}
    />
  );

  return (
    <>
      <MediaListPageHeader scope={variant} />
      <MainWrapper>
        <MainChipColumn
          chips={
            <MediaListChips
              chips={chipsConfig.chips}
              page={chipsConfig.page}
              selected={chipsConfig.selected}
              trailing={sortChip}
              urlChip={chipsConfig.urlChip}
            />
          }
        >
          {signedOut ? (
            <SignedOutHomeEmpty />
          ) : (
            <BrowseDirectorySearch
              active={variant === 'browse'}
              categoryChosen={false}
              categoryListOpen={false}
              chip="people"
              onDirectoryTerm={(term) => {
                setDirectoryTerm(term);
                setPage(1);
              }}
            >
              {variant === 'subscribed' ? (
                <div className={styles.search}>
                  <label>
                    {tInfo('people.search_placeholder')}
                    <input
                      data-testid="people-search"
                      onChange={(event) => {
                        setQuery(event.target.value);
                        setPage(1);
                      }}
                      type="search"
                      value={query}
                    />
                  </label>
                </div>
              ) : null}
              {!loading && people.length === 0 ? (
                <NoResults message={tInfo('people.no_people_found')} />
              ) : null}
              {people.length > 0 ? (
                <Pagination
                  currentPage={page}
                  paginationControlsClassName={styles.paginationControls}
                  setPage={(nextPage) => {
                    setPage(nextPage);
                    scrollMainToTop();
                  }}
                  totalPages={totalPages}
                >
                  <div className={listNodeStyles.listTight}>
                    {renderDividedRows(
                      people,
                      (person) => person.id_text,
                      (person) => (
                        <PeopleBrowseRow person={person} />
                      )
                    )}
                  </div>
                </Pagination>
              ) : null}
            </BrowseDirectorySearch>
          )}
        </MainChipColumn>
      </MainWrapper>
    </>
  );
}

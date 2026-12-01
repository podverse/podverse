'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import type { DTOPerson, SortPrefScope, StatsPopularityRange } from '@podverse/helpers';
import { browseListScope, buildPersonPath } from '@podverse/helpers';
import { Button, MainHeader } from '@podverse/ui';

import { browseDirectoryListQuery } from '../../components/Browse/browseDirectoryListQuery';
import { BrowseDirectorySearch } from '../../components/Browse/BrowseDirectorySearch';
import { SignedOutHomeEmpty } from '../../components/HowToStartInfo/SignedOutHomeEmpty';
import { Link } from '../../components/Link/Link';
import { ListSortChip } from '../../components/ListSortChip/ListSortChip';
import { MainChipColumn } from '../../components/Main/MainChipColumn';
import { MainWrapper } from '../../components/Main/MainWrapper';
import type { MediaListChipsConfig } from '../../components/MediaListChips/MediaListChips';
import { MediaListChips } from '../../components/MediaListChips/MediaListChips';
import { NoResults } from '../../components/NoResults/NoResults';
import { useAccount } from '../../contexts/Account';
import { useConfig } from '../../contexts/Config';
import { useModals } from '../../contexts/Modals';
import { getApiRequestService } from '../../factories/apiRequestService';
import { useMembershipGate } from '../../hooks/useMembershipGate';
import {
  getParsedLocalSettings,
  getStoredSortPref,
  updateStoredSortPref,
} from '../../utils/localSettings/localSettings';

const BROWSE_PEOPLE_SCOPE = browseListScope('people');
const SUBSCRIBED_PEOPLE_SCOPE: SortPrefScope = { kind: 'list', name: 'subscribed-people' };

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

export function PeopleBrowseClient({
  chipsConfig,
  variant = 'browse',
}: {
  chipsConfig: MediaListChipsConfig;
  variant?: 'browse' | 'subscribed';
}) {
  const tFilters = useTranslations('filters');
  const tInfo = useTranslations('info');
  const tSubscriptions = useTranslations('subscriptions');
  const config = useConfig();
  const { loggedInAccount } = useAccount();
  const { setModalAuthLogin } = useModals();
  const { tryHandleMembershipGateError } = useMembershipGate();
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
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (signedOut) {
      setPeople([]);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const api = getApiRequestService();
    const request =
      variant === 'subscribed'
        ? api.reqPersonListSubscribed({ limit: 50, page: 1, q: query, range, sort })
        : api.reqPersonList({
            limit: 50,
            page: 1,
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
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPeople([]);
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
  }, [directoryTerm, query, range, signedOut, sort, variant]);

  const follow = async (person: DTOPerson) => {
    if (loggedInAccount === null || loggedInAccount === undefined) {
      setModalAuthLogin({ isOpen: true });
      return;
    }
    const api = getApiRequestService();
    try {
      if (person.is_followed === true) {
        await api.reqAccountUnfollowPerson({ person_id_text: person.id_text });
      } else {
        await api.reqAccountFollowPerson({ person_id_text: person.id_text });
      }
      setPeople((current) =>
        current.map((row) =>
          row.id_text === person.id_text
            ? { ...row, is_followed: person.is_followed !== true }
            : row
        )
      );
    } catch (error) {
      tryHandleMembershipGateError(error);
    }
  };

  const sortChip = (
    <ListSortChip
      onChange={(nextSort, nextRange) => {
        if (nextSort !== 'recent' && nextSort !== 'top') {
          return;
        }
        setSort(nextSort);
        setRange(nextRange ?? 'week');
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
      {variant === 'subscribed' ? <MainHeader title={tSubscriptions('subscribed')} /> : null}
      <MainWrapper>
        <MainChipColumn
          chips={
            <MediaListChips
              chips={chipsConfig.chips}
              page={chipsConfig.page}
              selected={chipsConfig.selected}
              trailing={variant === 'subscribed' ? sortChip : undefined}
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
              onDirectoryTerm={setDirectoryTerm}
            >
              {variant === 'subscribed' ? (
                <div>
                  <label>
                    {tInfo('people.search_placeholder')}
                    <input
                      data-testid="people-search"
                      onChange={(event) => {
                        setQuery(event.target.value);
                      }}
                      type="search"
                      value={query}
                    />
                  </label>
                </div>
              ) : (
                sortChip
              )}
              {!loading && people.length === 0 ? (
                <NoResults message={tInfo('people.no_people_found')} />
              ) : null}
              {people.map((person) => (
                <div key={person.id_text}>
                  <Link href={buildPersonPath(person.id_text)}>{person.display_name}</Link>
                  <Button
                    onClick={() => {
                      void follow(person);
                    }}
                    type="button"
                    variant="secondary"
                  >
                    {person.is_followed === true
                      ? tInfo('people.subscribed')
                      : tInfo('people.subscribe')}
                  </Button>
                </div>
              ))}
            </BrowseDirectorySearch>
          )}
        </MainChipColumn>
      </MainWrapper>
    </>
  );
}

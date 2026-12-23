import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, StyleSheet } from 'react-native';

import type { DTOAccount, DTOPerson, DTOPlaylist, QueryParamsQueueMedium } from '@podverse/helpers';
import { commaSeparatedLine, MediumEnum } from '@podverse/helpers';

import { useAuth } from '../../auth/AuthProvider';
import { PlaylistListRow, ProfileListRow } from '../../components/content';
import { ListSearchField, ListSearchHeader } from '../../components/form';
import { PersonListRow } from '../../components/person/PersonListRow';
import { FillList } from '../../components/primitives';
import { ListScreenBody } from '../../components/screen/ListScreenBody';
import { AuthAwareLoadState } from '../../components/state/AuthAwareLoadState';
import { ListEmpty } from '../../components/state/ListEmpty';
import { followedDirectoryRepository } from '../../data/repositories/followedDirectoryRepository';
import { playlistRepository } from '../../data/repositories/playlistRepository';
import type { HomeStackParamList } from '../../navigation';
import { HOME_STACK_ROUTES } from '../../navigation';
import type { HomeRangeOption, HomeSortOption } from '../../prefs/homeListPrefs';
import { homeFollowSortToApiSort, homePeopleSortToApiSort } from '../../prefs/homeListPrefs';
import { useOfflineMode } from '../../prefs/offlineMode';
import { useTheme } from '../../theme/useTheme';
import { browseEmptyMessageKey } from '../browse/browseTypes';
import type { HomeFollowMediaType } from './homeFollowListState';
import { shouldShowHomeFollowSearch } from './homeFollowListState';

type HomeFollowListProps = {
  mediaType: HomeFollowMediaType;
  medium: QueryParamsQueueMedium;
  range: HomeRangeOption;
  sort: HomeSortOption;
};

type FollowRow =
  | { id: string; kind: 'person'; person: DTOPerson }
  | { id: string; kind: 'playlist'; playlist: DTOPlaylist }
  | { id: string; kind: 'user'; account: DTOAccount };

const playlistsForMedium = (
  playlists: DTOPlaylist[],
  medium: QueryParamsQueueMedium
): DTOPlaylist[] => {
  if (medium === 'all') {
    return playlists;
  }
  if (medium === 'music') {
    return playlists.filter((playlist) => playlist.medium_id === MediumEnum.Music);
  }
  return playlists.filter((playlist) => playlist.medium_id === MediumEnum.AV);
};

const peopleMatching = (people: DTOPerson[], query: string): DTOPerson[] => {
  const needle = query.trim().toLocaleLowerCase();
  if (needle === '') {
    return people;
  }
  return people.filter((person) => person.display_name.toLocaleLowerCase().includes(needle));
};

export function HomeFollowList({ mediaType, medium, range, sort }: HomeFollowListProps) {
  const { t } = useTranslation();
  const { tokens } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<HomeStackParamList>>();
  const { accessToken, clearSession, refreshToken, setTokens, status } = useAuth();
  const { enabled: offlineModeEnabled } = useOfflineMode();
  const [rows, setRows] = useState<FollowRow[]>([]);
  const [query, setQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const authContext = useMemo(
    () => ({ accessToken, clearSession, refreshToken, setTokens }),
    [accessToken, clearSession, refreshToken, setTokens]
  );

  useEffect(() => {
    setQuery('');
  }, [mediaType]);

  useEffect(() => {
    let cancelled = false;
    const load = async (): Promise<void> => {
      setErrorKey(null);
      if (status === 'authenticated') {
        setIsLoading(true);
      }
      if (status !== 'authenticated') {
        if (!cancelled) {
          setRows([]);
          setIsLoading(false);
        }
        return;
      }
      try {
        if (mediaType === 'playlists') {
          const cached = playlistsForMedium(await playlistRepository.listFollowedCached(), medium);
          if (!cancelled && (cached.length > 0 || offlineModeEnabled)) {
            setRows(
              cached.map((playlist) => ({ id: playlist.id_text, kind: 'playlist', playlist }))
            );
            setIsLoading(false);
          }
          if (offlineModeEnabled) {
            return;
          }
          const response = await playlistRepository.listFollowed(
            authContext,
            {
              medium,
              page: 1,
              range: sort === 'popularity' ? range : null,
              sort: homeFollowSortToApiSort(sort),
            },
            { refresh: true }
          );
          if (!cancelled) {
            setRows(
              response.data.map((playlist) => ({
                id: playlist.id_text,
                kind: 'playlist',
                playlist,
              }))
            );
            setIsLoading(false);
          }
          return;
        }
        if (mediaType === 'users') {
          const cached = await followedDirectoryRepository.listAccountsCached();
          if (!cancelled && (cached.length > 0 || offlineModeEnabled)) {
            setRows(cached.map((account) => ({ account, id: account.id_text, kind: 'user' })));
            setIsLoading(false);
          }
          if (offlineModeEnabled) {
            return;
          }
          const accounts = await followedDirectoryRepository.refreshAccounts(authContext, {
            range: sort === 'popularity' ? range : null,
            sort: homeFollowSortToApiSort(sort),
          });
          if (!cancelled) {
            setRows(accounts.map((account) => ({ account, id: account.id_text, kind: 'user' })));
            setIsLoading(false);
          }
          return;
        }
        const cached = await followedDirectoryRepository.listPeopleCached();
        if (!cancelled && (cached.length > 0 || offlineModeEnabled)) {
          setRows(cached.map((person) => ({ id: person.id_text, kind: 'person', person })));
          setIsLoading(false);
        }
        if (offlineModeEnabled) {
          return;
        }
        const people = await followedDirectoryRepository.refreshPeople(authContext, {
          query: '',
          range,
          sort: homePeopleSortToApiSort(sort),
        });
        if (!cancelled) {
          setRows(people.map((person) => ({ id: person.id_text, kind: 'person', person })));
          setIsLoading(false);
        }
      } catch {
        if (!cancelled) {
          setIsLoading(false);
          setErrorKey('errors.generic');
        }
      } finally {
        if (!cancelled) {
          setIsRefreshing(false);
        }
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [authContext, mediaType, medium, offlineModeEnabled, range, reloadToken, sort, status]);

  const visibleRows = useMemo(() => {
    if (mediaType !== 'people' || query.trim() === '') {
      return rows;
    }
    const matched = new Set(
      peopleMatching(
        rows.flatMap((row) => (row.kind === 'person' ? [row.person] : [])),
        query
      ).map((person) => person.id_text)
    );
    return rows.filter((row) => row.kind === 'person' && matched.has(row.id));
  }, [mediaType, query, rows]);

  const openRow = useCallback(
    (row: FollowRow) => {
      if (row.kind === 'playlist') {
        navigation.navigate(HOME_STACK_ROUTES.PlaylistDetail, { playlistId: row.playlist.id_text });
        return;
      }
      if (row.kind === 'user') {
        navigation.navigate(HOME_STACK_ROUTES.Profile, { accountIdText: row.account.id_text });
        return;
      }
      navigation.navigate(HOME_STACK_ROUTES.PersonDetail, {
        personId: row.person.id_text,
        previewImageUrl: row.person.list_image_url,
        previewTitle: row.person.display_name,
      });
    },
    [navigation]
  );

  const styles = useMemo(
    () =>
      StyleSheet.create({
        listContent: {
          flexGrow: 1,
          paddingBottom: tokens.spacing.lg,
        },
      }),
    [tokens]
  );

  const showAuthRequired = status === 'anonymous';
  const showLoading =
    status === 'unknown' || (status === 'authenticated' && isLoading && rows.length === 0);
  const showEmpty = !showAuthRequired && !showLoading && errorKey === null && rows.length === 0;
  const showPeopleSearch = shouldShowHomeFollowSearch({
    isAuthenticated: status === 'authenticated',
    mediaType,
    rowCount: rows.length,
  });
  const showNoFilterMatches =
    showPeopleSearch && query.trim().length > 0 && visibleRows.length === 0;

  const listHeader = useMemo(
    () => (
      <>
        {showPeopleSearch ? (
          <ListSearchHeader hasItemsBelow>
            <ListSearchField
              label={t('filters.list.title_label')}
              onChangeTerm={setQuery}
              placeholder={t('info.people.search_placeholder')}
              term={query}
              testID="home-people-search"
            />
          </ListSearchHeader>
        ) : null}
        {showNoFilterMatches ? (
          <ListEmpty
            messageKey="subscriptions.no_filter_matches"
            testID="home-follow-no-filter-matches"
          />
        ) : null}
      </>
    ),
    [query, showNoFilterMatches, showPeopleSearch, t]
  );

  return (
    <ListScreenBody testID="home-follow-list">
      <AuthAwareLoadState
        emptyMessageKey={browseEmptyMessageKey(mediaType)}
        emptyTestID={showAuthRequired ? 'home-follow-login' : 'home-follow-empty'}
        errorKey={rows.length === 0 ? errorKey : null}
        inset={false}
        isLoading={showLoading}
        onRetry={() => {
          setReloadToken((token) => token + 1);
        }}
        showAuthRequired={showAuthRequired}
        showEmpty={showEmpty}
      >
        <FillList
          ListHeaderComponent={listHeader}
          contentContainerStyle={styles.listContent}
          data={visibleRows}
          keyExtractor={(row) => row.id}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              onRefresh={() => {
                setIsRefreshing(true);
                setReloadToken((token) => token + 1);
              }}
              refreshing={isRefreshing}
            />
          }
          renderItem={({ item }) => {
            if (item.kind === 'playlist') {
              return (
                <PlaylistListRow
                  onPress={() => {
                    openRow(item);
                  }}
                  playlist={item.playlist}
                  showCreator
                  testID={`home-playlist-row-${item.id}`}
                />
              );
            }
            if (item.kind === 'user') {
              return (
                <ProfileListRow
                  account={item.account}
                  onPress={() => {
                    openRow(item);
                  }}
                  testID={`home-user-row-${item.id}`}
                />
              );
            }
            return (
              <PersonListRow
                channels={commaSeparatedLine(item.person.top_channel_titles)}
                imageUrl={item.person.list_image_url}
                name={item.person.display_name}
                onPress={() => {
                  openRow(item);
                }}
                testID={`home-person-row-${item.id}`}
              />
            );
          }}
          testID="home-follow-rows"
        />
      </AuthAwareLoadState>
    </ListScreenBody>
  );
}

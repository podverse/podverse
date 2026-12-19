import type { NavigationProp, ParamListBase } from '@react-navigation/native';
import { CommonActions, useNavigation } from '@react-navigation/native';
import type { ReactNode } from 'react';
import { useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { AddByRSSResourceData, DTOPlaylist } from '@podverse/helpers';
import {
  getAddByRSSHashIdsForResourceData,
  isPlaylistResourceAlreadyPresent,
} from '@podverse/helpers';
import type { ReqPlaylistPrivateContainsParams } from '@podverse/helpers-requests';

import { useAuth } from '../../auth/AuthProvider';
import { PlaylistListRow } from '../../components/content/PlaylistListRow';
import type { FormAction } from '../../components/form';
import { FormActions } from '../../components/form';
import { AppOverlay, OverlayPanel } from '../../components/overlay';
import { HeaderBarChrome } from '../../components/screen/HeaderBarChrome';
import { ListError } from '../../components/state/ListError';
import { ListLoading } from '../../components/state/ListLoading';
import { playlistRepository } from '../../data';
import { useLoadMoreOnEndReached } from '../../hooks/useLoadMoreOnEndReached';
import { isApiNotFoundError } from '../../lib/apiErrorStatus';
import {
  appendUniqueBy,
  canLoadNextPage,
  LIST_END_REACHED_THRESHOLD,
  listResponseHasMore,
} from '../../lib/pagination/pagedList';
import { nextPlaylistMembership } from '../../lib/playlist/playlistMembership';
import { useMembershipGate } from '../../membership/MembershipGateProvider';
import { useAccessTier } from '../../membership/useAccessTier';
import { useAccountGate } from '../../membership/useFeatureGate';
import { useMembership } from '../../membership/useMembership';
import { LIBRARY_STACK_ROUTES } from '../../navigation';
import { SlideUpDismissFrame } from '../../navigation/SlideUpDismissContent';
import { SlideUpDismissGesture } from '../../navigation/SlideUpDismissGesture';
import { useTheme } from '../../theme/useTheme';
import { playlistWriteAccess } from './playlistWriteAccess';

/**
 * A resource the user wants to insert at the first position in a playlist.
 */
export type AddToPlaylistTarget =
  | { kind: 'item' | 'clip' | 'soundbite'; idText: string; medium: 'av' | 'music' }
  | { kind: 'add-by-rss'; medium: 'av' | 'music'; resourceData: AddByRSSResourceData };

const FIRST_PAGE = 1;

function containsParams(target: AddToPlaylistTarget): ReqPlaylistPrivateContainsParams {
  if (target.kind === 'clip') {
    return { clip_id_text: target.idText };
  }
  if (target.kind === 'soundbite') {
    return { item_soundbite_id_text: target.idText };
  }
  if (target.kind === 'add-by-rss') {
    return { add_by_rss_resource_data: target.resourceData };
  }
  return { item_id_text: target.idText };
}

function withMembership(
  playlists: DTOPlaylist[],
  playlistIdText: string,
  itemCount: number
): DTOPlaylist[] {
  return playlists.map((playlist) =>
    playlist.id_text === playlistIdText ? { ...playlist, item_count: itemCount } : playlist
  );
}

type PlaylistAuth = Parameters<typeof playlistRepository.addItemFirst>[0];

async function addResourceToPlaylist(
  auth: PlaylistAuth,
  playlistIdText: string,
  target: AddToPlaylistTarget
): Promise<void> {
  if (target.kind === 'clip') {
    await playlistRepository.addClipFirst(auth, playlistIdText, target.idText);
    return;
  }
  if (target.kind === 'soundbite') {
    await playlistRepository.addSoundbiteFirst(auth, playlistIdText, target.idText);
    return;
  }
  if (target.kind === 'add-by-rss') {
    await playlistRepository.addAddByRssFirst(auth, playlistIdText, target.resourceData);
    return;
  }
  await playlistRepository.addItemFirst(auth, playlistIdText, target.idText);
}

async function removeResourceFromPlaylist(
  auth: PlaylistAuth,
  playlistIdText: string,
  target: AddToPlaylistTarget
): Promise<void> {
  if (target.kind === 'clip') {
    await playlistRepository.deleteClip(auth, playlistIdText, target.idText);
    return;
  }
  if (target.kind === 'soundbite') {
    await playlistRepository.deleteSoundbite(auth, playlistIdText, target.idText);
    return;
  }
  if (target.kind === 'add-by-rss') {
    const hashes = getAddByRSSHashIdsForResourceData(target.resourceData);
    let lastError: unknown;
    for (const hash of hashes) {
      try {
        await playlistRepository.deleteAddByRss(auth, playlistIdText, hash);
        return;
      } catch (error) {
        if (!isApiNotFoundError(error)) {
          throw error;
        }
        lastError = error;
      }
    }
    throw lastError instanceof Error ? lastError : new Error('Playlist remove failed');
  }
  await playlistRepository.deleteItem(auth, playlistIdText, target.idText);
}

type UseAddToPlaylist = {
  /** Opens the picker for a resource. Signed out, opens the login dialog. */
  requestAddToPlaylist: (target: AddToPlaylistTarget) => void;
  /** Render once in the host screen tree; drives the picker overlay + notices. */
  addToPlaylistSheet: ReactNode;
};

/**
 * Shared "Add to playlist" affordance. Returns an imperative opener plus a full-screen overlay
 * the caller renders once. The overlay lists owned playlists for the target medium. A check marks
 * playlists that already hold the resource. A tap adds it at the top or removes it.
 */
export function useAddToPlaylist(): UseAddToPlaylist {
  const { t } = useTranslation();
  const { styles: themeStyles, tokens } = useTheme();
  const insets = useSafeAreaInsets();
  const { accessToken, clearSession, refreshToken, setTokens, status } = useAuth();
  const { isTierKnown } = useAccessTier();
  const membership = useMembership();
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const { handleGateError, openGate } = useMembershipGate();
  const blockIfSignedOut = useAccountGate();

  const [target, setTarget] = useState<AddToPlaylistTarget | null>(null);
  const [playlists, setPlaylists] = useState<DTOPlaylist[]>([]);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);
  const [hasLoadMoreError, setHasLoadMoreError] = useState<boolean>(false);
  const pageRef = useRef<number>(FIRST_PAGE);
  const generationRef = useRef<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [containedIds, setContainedIds] = useState<ReadonlySet<string>>(new Set());
  const [busyIds, setBusyIds] = useState<ReadonlySet<string>>(new Set());
  const busyRef = useRef<Set<string>>(new Set());
  const [noticeKey, setNoticeKey] = useState<string | null>(null);

  const authArgs = useMemo(
    () => ({ accessToken, clearSession, refreshToken, setTokens }),
    [accessToken, clearSession, refreshToken, setTokens]
  );

  const loadPlaylists = useCallback(
    async (nextTarget: AddToPlaylistTarget) => {
      const generation = generationRef.current;
      setIsLoading(true);
      setNoticeKey(null);
      try {
        const [response, containing] = await Promise.all([
          playlistRepository.listOwned(
            authArgs,
            {
              medium: nextTarget.medium,
              page: FIRST_PAGE,
              range: null,
              sort: 'a_z',
            },
            { refresh: true }
          ),
          playlistRepository.containingIdTexts(authArgs, containsParams(nextTarget)),
        ]);
        if (generation !== generationRef.current) {
          return;
        }
        setPlaylists(response.data);
        setContainedIds(new Set(containing));
        setHasMore(listResponseHasMore(response.meta, response.data.length));
      } catch {
        if (generation !== generationRef.current) {
          return;
        }
        setPlaylists([]);
        setNoticeKey('errors.generic');
      } finally {
        if (generation === generationRef.current) {
          setIsLoading(false);
        }
      }
    },
    [authArgs]
  );

  const loadNextPlaylistsPage = useCallback(async () => {
    if (target === null) {
      return;
    }

    const generation = generationRef.current;
    const nextPage = pageRef.current + 1;
    setIsLoadingMore(true);
    setHasLoadMoreError(false);
    try {
      const response = await playlistRepository.listOwned(
        authArgs,
        {
          medium: target.medium,
          page: nextPage,
          range: null,
          sort: 'a_z',
        },
        { refresh: true }
      );
      if (generation !== generationRef.current) {
        return;
      }
      setPlaylists((current) =>
        appendUniqueBy(current, response.data, (playlist) => playlist.id_text)
      );
      pageRef.current = nextPage;
      setHasMore(listResponseHasMore(response.meta, response.data.length));
    } catch {
      if (generation !== generationRef.current) {
        return;
      }
      setHasLoadMoreError(true);
    } finally {
      if (generation === generationRef.current) {
        setIsLoadingMore(false);
      }
    }
  }, [authArgs, target]);

  const requestAddToPlaylist = useCallback(
    (next: AddToPlaylistTarget) => {
      if (blockIfSignedOut()) {
        return;
      }
      generationRef.current += 1;
      setHasMore(false);
      setIsLoadingMore(false);
      setHasLoadMoreError(false);
      pageRef.current = FIRST_PAGE;
      setTarget(next);
      setNoticeKey(null);
      setPlaylists([]);
      setContainedIds(new Set());
      setBusyIds(new Set());
      setIsLoading(true);
      void loadPlaylists(next);
    },
    [blockIfSignedOut, loadPlaylists]
  );

  const closeSheet = useCallback(() => {
    generationRef.current += 1;
    setHasMore(false);
    setIsLoadingMore(false);
    setHasLoadMoreError(false);
    pageRef.current = FIRST_PAGE;
    setTarget(null);
    setNoticeKey(null);
    setContainedIds(new Set());
    setBusyIds(new Set());
  }, []);

  const handleEndReached = useLoadMoreOnEndReached({
    canLoadMore:
      target !== null &&
      canLoadNextPage({
        hasError: hasLoadMoreError,
        hasMore,
        isLoading,
        isLoadingMore,
      }),
    loadMore: loadNextPlaylistsPage,
  });

  const togglePlaylist = useCallback(
    async (playlist: DTOPlaylist) => {
      if (target === null || busyRef.current.has(playlist.id_text)) {
        return;
      }
      const contained = containedIds.has(playlist.id_text);
      const decision = playlistWriteAccess({
        hasValidMembership: membership.isMember,
        isSignedIn: status === 'authenticated',
        isTierKnown,
        write: contained ? 'remove' : 'add',
      });
      if (decision === 'login') {
        openGate('needs_account');
        return;
      }
      if (decision === 'membership') {
        openGate(membership.isExpired ? 'membership_expired' : 'needs_membership');
        return;
      }
      busyRef.current.add(playlist.id_text);
      const next = nextPlaylistMembership(playlist.item_count, contained);
      const previousCount = playlist.item_count;
      setBusyIds((current) => new Set(current).add(playlist.id_text));
      setNoticeKey(null);
      setPlaylists((current) => withMembership(current, playlist.id_text, next.itemCount));
      setContainedIds((current) => {
        const updated = new Set(current);
        if (next.contained) {
          updated.add(playlist.id_text);
        } else {
          updated.delete(playlist.id_text);
        }
        return updated;
      });
      try {
        if (contained) {
          await removeResourceFromPlaylist(authArgs, playlist.id_text, target);
        } else {
          await addResourceToPlaylist(authArgs, playlist.id_text, target);
        }
        await playlistRepository.setOwnedItemCount(playlist.id_text, next.itemCount);
        setNoticeKey(
          contained
            ? 'features.playlist.removed_from_playlist'
            : 'features.playlist.added_to_playlist'
        );
      } catch (error) {
        if (!contained && isPlaylistResourceAlreadyPresent(error)) {
          await playlistRepository.setOwnedItemCount(playlist.id_text, next.itemCount);
          setNoticeKey('features.playlist.added_to_playlist');
          return;
        }
        if (handleGateError(error)) {
          closeSheet();
          return;
        }
        setPlaylists((current) => withMembership(current, playlist.id_text, previousCount));
        setContainedIds((current) => {
          const updated = new Set(current);
          if (contained) {
            updated.add(playlist.id_text);
          } else {
            updated.delete(playlist.id_text);
          }
          return updated;
        });
        setNoticeKey(contained ? 'features.playlist.remove_error' : 'features.playlist.add_error');
      } finally {
        busyRef.current.delete(playlist.id_text);
        setBusyIds((current) => {
          const updated = new Set(current);
          updated.delete(playlist.id_text);
          return updated;
        });
      }
    },
    [
      authArgs,
      closeSheet,
      containedIds,
      handleGateError,
      isTierKnown,
      membership.isExpired,
      membership.isMember,
      openGate,
      status,
      target,
    ]
  );

  const canOpenPlaylistCreate = useMemo(() => {
    return navigation.getState().routeNames.includes(LIBRARY_STACK_ROUTES.PlaylistCreate);
  }, [navigation]);

  const handleCreatePlaylist = useCallback(() => {
    const decision = playlistWriteAccess({
      hasValidMembership: membership.isMember,
      isSignedIn: status === 'authenticated',
      isTierKnown,
      write: 'create',
    });
    if (decision === 'login') {
      openGate('needs_account');
      return;
    }
    if (decision === 'membership') {
      openGate(membership.isExpired ? 'membership_expired' : 'needs_membership');
      return;
    }

    closeSheet();
    navigation.dispatch(CommonActions.navigate({ name: LIBRARY_STACK_ROUTES.PlaylistCreate }));
  }, [
    closeSheet,
    isTierKnown,
    membership.isExpired,
    membership.isMember,
    navigation,
    openGate,
    status,
  ]);

  const styles = useMemo(
    () =>
      StyleSheet.create({
        actions: {
          paddingBottom: tokens.spacing.lg,
          paddingHorizontal: tokens.spacing.lg,
        },
        body: {
          flex: 1,
        },
        notice: {
          color: themeStyles.textSecondary.color,
          fontSize: 13,
          paddingHorizontal: tokens.spacing.lg,
          paddingVertical: tokens.spacing.md,
        },
        optionsScroll: {
          flex: 1,
        },
        inset: {
          flex: 1,
          paddingBottom: insets.bottom,
        },
        panel: {
          flex: 1,
        },
      }),
    [insets.bottom, themeStyles, tokens]
  );

  const playlistListFooter = useMemo(() => {
    if (isLoadingMore) {
      return <ListLoading testID="add-to-playlist-loading-more" />;
    }
    if (hasLoadMoreError) {
      return (
        <ListError
          messageKey="errors.generic"
          onRetry={() => {
            void loadNextPlaylistsPage();
          }}
          testID="add-to-playlist-load-more-error"
        />
      );
    }
    return undefined;
  }, [hasLoadMoreError, isLoadingMore, loadNextPlaylistsPage]);

  const showEmpty = !isLoading && noticeKey === null && playlists.length === 0;
  const playlistSheetActions: readonly FormAction[] = canOpenPlaylistCreate
    ? [
        {
          label: t('features.playlist.create_playlist'),
          onPress: handleCreatePlaylist,
          testID: 'add-to-playlist-create',
          variant: 'secondary',
        },
      ]
    : [];

  const addToPlaylistSheet = (
    <AppOverlay animation="slide" onRequestClose={closeSheet} visible={target !== null}>
      <OverlayPanel style={styles.panel} testID="add-to-playlist-sheet">
        <SlideUpDismissGesture enabled holdOffsetOnDismiss onDismiss={closeSheet}>
          <View style={styles.inset}>
            <HeaderBarChrome
              backAccessibilityLabel={t('misc.dismiss')}
              backIcon="chevron-down"
              backTestID="add-to-playlist-close"
              onBack={closeSheet}
              title={t('features.playlist.add_to_playlist')}
            />
            <SlideUpDismissFrame>
              {(dismissScroll) => (
                <>
                  <View style={styles.body}>
                    {isLoading ? (
                      <Text style={styles.notice} testID="add-to-playlist-loading">
                        {t('misc.loading_your_content')}
                      </Text>
                    ) : null}
                    {showEmpty ? (
                      <Text style={styles.notice} testID="add-to-playlist-empty">
                        {t('features.playlist.my_playlists')}
                      </Text>
                    ) : null}
                    {!isLoading && playlists.length > 0 ? (
                      <GestureDetector gesture={dismissScroll.gesture}>
                        <FlatList
                          ListFooterComponent={playlistListFooter}
                          collapsable={false}
                          data={playlists}
                          keyExtractor={(playlist) => playlist.id_text}
                          onEndReached={handleEndReached}
                          onEndReachedThreshold={LIST_END_REACHED_THRESHOLD}
                          onScroll={dismissScroll.onScroll}
                          renderItem={({ item: playlist }) => (
                            <PlaylistListRow
                              busy={busyIds.has(playlist.id_text)}
                              checked={containedIds.has(playlist.id_text)}
                              onPress={() => {
                                void togglePlaylist(playlist);
                              }}
                              playlist={playlist}
                              showCreator={false}
                              testID={`add-to-playlist-option-${playlist.id_text}`}
                            />
                          )}
                          scrollEventThrottle={16}
                          style={styles.optionsScroll}
                        />
                      </GestureDetector>
                    ) : null}
                    {noticeKey !== null ? (
                      <Text style={styles.notice} testID="add-to-playlist-notice">
                        {t(noticeKey)}
                      </Text>
                    ) : null}
                  </View>
                  {playlistSheetActions.length > 0 ? (
                    <FormActions actions={playlistSheetActions} style={styles.actions} />
                  ) : null}
                </>
              )}
            </SlideUpDismissFrame>
          </View>
        </SlideUpDismissGesture>
      </OverlayPanel>
    </AppOverlay>
  );

  return { addToPlaylistSheet, requestAddToPlaylist };
}

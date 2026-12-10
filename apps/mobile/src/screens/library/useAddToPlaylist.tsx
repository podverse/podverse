import type { NavigationProp, ParamListBase } from '@react-navigation/native';
import { CommonActions, useNavigation } from '@react-navigation/native';
import type { ReactNode } from 'react';
import { useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { AddByRSSResourceData, DTOPlaylist } from '@podverse/helpers';

import { useAuth } from '../../auth/AuthProvider';
import type { FormAction } from '../../components/form';
import { FormActions } from '../../components/form';
import { AppOverlay, OverlayPanel } from '../../components/overlay';
import { HeaderBarChrome } from '../../components/screen/HeaderBarChrome';
import { ListError } from '../../components/state/ListError';
import { ListLoading } from '../../components/state/ListLoading';
import { playlistRepository } from '../../data';
import { useLoadMoreOnEndReached } from '../../hooks/useLoadMoreOnEndReached';
import {
  appendUniqueBy,
  canLoadNextPage,
  LIST_END_REACHED_THRESHOLD,
  listResponseHasMore,
} from '../../lib/pagination/pagedList';
import { useMembershipGate } from '../../membership/MembershipGateProvider';
import { useAccessTier } from '../../membership/useAccessTier';
import { useAccountGate } from '../../membership/useFeatureGate';
import { LIBRARY_STACK_ROUTES } from '../../navigation';
import { SlideUpDismissFrame } from '../../navigation/SlideUpDismissContent';
import { SlideUpDismissGesture } from '../../navigation/SlideUpDismissGesture';
import { useTheme } from '../../theme/useTheme';

/**
 * A resource the user wants to insert at the first position in a playlist.
 */
export type AddToPlaylistTarget =
  | { kind: 'item' | 'clip' | 'soundbite'; idText: string; medium: 'av' | 'music' }
  | { kind: 'add-by-rss'; medium: 'av' | 'music'; resourceData: AddByRSSResourceData };

const FIRST_PAGE = 1;

type UseAddToPlaylist = {
  /** Opens the picker for a resource. Signed out, opens the login dialog. */
  requestAddToPlaylist: (target: AddToPlaylistTarget) => void;
  /** Render once in the host screen tree; drives the picker overlay + notices. */
  addToPlaylistSheet: ReactNode;
};

/**
 * Shared "Add to playlist" affordance. Returns an imperative opener plus a full-screen overlay
 * the caller renders once. The overlay lists owned playlists for the target medium and adds
 * the resource to the top of the selected playlist.
 */
export function useAddToPlaylist(): UseAddToPlaylist {
  const { t } = useTranslation();
  const { styles: themeStyles, tokens } = useTheme();
  const insets = useSafeAreaInsets();
  const { accessToken, clearSession, refreshToken, setTokens, status } = useAuth();
  const { evaluateFeature, isTierKnown } = useAccessTier();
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
  const [isSaving, setIsSaving] = useState<boolean>(false);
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
        const response = await playlistRepository.listOwned(
          authArgs,
          {
            medium: nextTarget.medium,
            page: FIRST_PAGE,
            range: null,
            sort: 'a_z',
          },
          { refresh: true }
        );
        if (generation !== generationRef.current) {
          return;
        }
        setPlaylists(response.data);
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

  const addToPlaylist = useCallback(
    async (playlist: DTOPlaylist) => {
      if (target === null || isSaving) {
        return;
      }
      setIsSaving(true);
      setNoticeKey(null);
      try {
        if (target.kind === 'clip') {
          await playlistRepository.addClipFirst(authArgs, playlist.id_text, target.idText);
        } else if (target.kind === 'soundbite') {
          await playlistRepository.addSoundbiteFirst(authArgs, playlist.id_text, target.idText);
        } else if (target.kind === 'add-by-rss') {
          await playlistRepository.addAddByRssFirst(
            authArgs,
            playlist.id_text,
            target.resourceData
          );
        } else {
          await playlistRepository.addItemFirst(authArgs, playlist.id_text, target.idText);
        }
        setNoticeKey('features.playlist.added_to_playlist');
      } catch (error) {
        if (handleGateError(error)) {
          closeSheet();
          return;
        }
        setNoticeKey('features.playlist.add_error');
      } finally {
        setIsSaving(false);
      }
    },
    [authArgs, closeSheet, handleGateError, isSaving, target]
  );

  const canOpenPlaylistCreate = useMemo(() => {
    return navigation.getState().routeNames.includes(LIBRARY_STACK_ROUTES.PlaylistCreate);
  }, [navigation]);

  const handleCreatePlaylist = useCallback(() => {
    if (status !== 'authenticated') {
      openGate('needs_account');
      return;
    }
    if (isTierKnown) {
      const access = evaluateFeature('add_by_rss_add');
      if (!access.allowed) {
        openGate(access.reason);
        return;
      }
    }

    closeSheet();
    navigation.dispatch(CommonActions.navigate({ name: LIBRARY_STACK_ROUTES.PlaylistCreate }));
  }, [closeSheet, evaluateFeature, isTierKnown, navigation, openGate, status]);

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
        optionRow: {
          borderTopColor: themeStyles.border.borderColor,
          borderTopWidth: 1,
          paddingHorizontal: tokens.spacing.lg,
          paddingVertical: tokens.spacing.md,
        },
        optionText: {
          color: themeStyles.textPrimary.color,
          fontSize: 16,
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
                          data={playlists}
                          keyExtractor={(playlist) => playlist.id_text}
                          onEndReached={handleEndReached}
                          onEndReachedThreshold={LIST_END_REACHED_THRESHOLD}
                          onScroll={dismissScroll.onScroll}
                          renderItem={({ item: playlist }) => (
                            <Pressable
                              accessibilityRole="button"
                              disabled={isSaving}
                              onPress={() => {
                                void addToPlaylist(playlist);
                              }}
                              style={styles.optionRow}
                              testID={`add-to-playlist-option-${playlist.id_text}`}
                            >
                              <Text style={styles.optionText}>
                                {playlist.title ?? playlist.id_text}
                              </Text>
                            </Pressable>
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

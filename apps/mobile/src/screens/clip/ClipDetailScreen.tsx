import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { DTOChannel, DTOClip, DTOItem } from '@podverse/helpers';
import { isRemovedSource } from '@podverse/helpers';
import { getErrorResponseBody, getErrorResponseStatus } from '@podverse/helpers/error';
import { formatHHMMSS } from '@podverse/helpers/time';
import type { PlaybackTarget } from '@podverse/playback-core';

import { requestWithMobileAuthRefresh } from '../../auth';
import { useAuth } from '../../auth/AuthProvider';
import { BoostHeaderAction } from '../../components/boost/BoostHeaderAction';
import { useBoostSheet } from '../../components/boost/useBoostSheet';
import { DescriptionText } from '../../components/content';
import { ConfirmDialog } from '../../components/feedback/ConfirmDialog';
import { FormActions } from '../../components/form';
import { ListError } from '../../components/state/ListError';
import { ListLoading } from '../../components/state/ListLoading';
import { getItemPrimaryImageUrl } from '../../data/repositories/channelItemWindow';
import { clipRepository } from '../../data/repositories/clipRepository';
import { useItemBoostHeader } from '../../hooks/useItemBoostHeader';
import { useItemDescription } from '../../hooks/useItemDescription';
import { getClipEpisodeId, rememberClipEpisodeId } from '../../lib/clipEpisodeMemory';
import { cacheItemDescriptionFromDetail } from '../../lib/content/itemDescriptionAccess';
import { mobileBrandName } from '../../lib/mobileBrandName';
import { useMembershipGate } from '../../membership/MembershipGateProvider';
import { useAccessTier } from '../../membership/useAccessTier';
import { useMembership } from '../../membership/useMembership';
import type { ClipDetailRouteParams } from '../../navigation';
import { buildEpisodeDetailParams, CHANNEL_BROWSE_STACK_ROUTES } from '../../navigation';
import { navigateToMakeClipScreen } from '../../navigation';
import { usePlaybackSession } from '../../playback/PlaybackProvider';
import { useItemDescriptionClock } from '../../playback/useItemDescriptionClock';
import {
  BottomChromeScrollSpacer,
  useBottomChromeScrollIndicatorInsets,
} from '../../theme/bottomChromeOverlayInset';
import { formActionsTopGap } from '../../theme/screenLayout';
import { useTheme } from '../../theme/useTheme';
import { HomeFeedRow } from '../home/HomeFeedRow';
import { useHomeRowPlayback } from '../home/useHomeRowPlayback';
import { clipAuthoringPressAccess } from './clipAuthoringAccess';
import { useClipPlayback } from './useClipPlayback';

type ClipDetailScreenProps = {
  navigation: NativeStackNavigationProp<Record<string, object | undefined>>;
  route: { params: ClipDetailRouteParams };
};

const parseSeconds = (value: string): number => {
  const parsed = Number.parseFloat(value);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return 0;
  }
  return Math.floor(parsed);
};

const isVisitorRemovedClip = (error: unknown): boolean => {
  if (getErrorResponseStatus(error) !== 410) {
    return false;
  }
  const body = getErrorResponseBody(error);
  return body !== undefined && body.removed === true;
};

const snapshotTitles = (clip: DTOClip): string | null => {
  const episode = clip.removed_source?.item_title?.trim() ?? '';
  const show = clip.removed_source?.channel_title?.trim() ?? '';
  const parts = [episode, show].filter((part) => part.length > 0);
  return parts.length > 0 ? parts.join(' • ') : null;
};

const itemFromTarget = (target: PlaybackTarget | null): DTOItem | null => {
  if (target === null || target.kind === 'add-by-rss') {
    return null;
  }
  return target.item;
};

export function ClipDetailScreen({ navigation, route }: ClipDetailScreenProps) {
  const { t } = useTranslation();
  const { styles: themeStyles, tokens } = useTheme();
  const scrollIndicatorInsets = useBottomChromeScrollIndicatorInsets();
  const { account, accessToken, clearSession, refreshToken, setTokens, status } = useAuth();
  const { boostSheet, openBoost } = useBoostSheet();
  const { playbackNoticeKey, runBoundedClipPlay } = useClipPlayback();
  const { runQueueAction } = useHomeRowPlayback();
  const { activeTarget, loadItemPausedAt } = usePlaybackSession();
  const { handleGateError, openGate } = useMembershipGate();
  const { evaluateFeature, isTierKnown } = useAccessTier();
  const membership = useMembership();
  const { clipId, episodeId: routeEpisodeId, previewCanShowBoostAction } = route.params;
  const [clip, setClip] = useState<DTOClip | null>(null);
  const [item, setItem] = useState<DTOItem | null>(null);
  const [channel, setChannel] = useState<DTOChannel | null>(null);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [visitorRemoved, setVisitorRemoved] = useState<boolean>(false);
  const authRef = useRef({ accessToken, clearSession, refreshToken, setTokens });
  authRef.current = { accessToken, clearSession, refreshToken, setTokens };
  const clipRef = useRef<DTOClip | null>(clip);
  const [loadedClipId, setLoadedClipId] = useState(clipId);
  if (loadedClipId !== clipId) {
    clipRef.current = null;
    setLoadedClipId(clipId);
    setClip(null);
    setItem(null);
    setChannel(null);
    setErrorKey(null);
    setVisitorRemoved(false);
    setIsLoading(true);
  } else {
    clipRef.current = clip;
  }
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<boolean>(false);
  const onItemDescriptionClock = useItemDescriptionClock(item, channel);

  const styles = useMemo(
    () =>
      StyleSheet.create({
        boundedButton: {
          alignSelf: 'flex-start',
          backgroundColor: themeStyles.buttonPrimary.backgroundColor,
          borderRadius: tokens.radii.round,
          marginTop: tokens.spacing.md,
          paddingHorizontal: tokens.spacing.lg,
          paddingVertical: tokens.spacing.sm,
        },
        boundedButtonLabel: {
          color: themeStyles.buttonPrimary.color,
          fontSize: 14,
          fontWeight: '700',
        },
        card: {
          backgroundColor: tokens.background.secondary,
          borderColor: themeStyles.border.borderColor,
          borderRadius: tokens.radii.md,
          borderWidth: 1,
          marginTop: tokens.spacing.md,
          padding: tokens.spacing.lg,
        },
        cardRow: {
          borderTopWidth: 0,
        },
        cardHeading: {
          color: themeStyles.textPrimary.color,
          fontSize: 20,
          fontWeight: '700',
        },
        cardText: {
          color: themeStyles.textSecondary.color,
          fontSize: 14,
          marginTop: tokens.spacing.sm,
        },
        cardLink: {
          color: tokens.text.link,
          fontSize: 14,
          marginTop: tokens.spacing.sm,
          textDecorationLine: 'underline',
        },
        content: {
          padding: tokens.spacing.lg,
          paddingBottom: tokens.spacing['2xl'],
        },
        heading: {
          color: themeStyles.textPrimary.color,
          fontSize: 28,
          fontWeight: '700',
          marginBottom: tokens.spacing.md,
        },
        notice: {
          color: themeStyles.textSecondary.color,
          fontSize: 13,
          marginTop: tokens.spacing.sm,
        },
        ownerActions: {
          marginTop: formActionsTopGap(tokens.spacing),
        },
      }),
    [themeStyles, tokens]
  );

  const loadClip = useCallback(async () => {
    const keepVisible = clipRef.current !== null;
    if (!keepVisible) {
      setIsLoading(true);
    }
    setErrorKey(null);
    setVisitorRemoved(false);
    const auth = authRef.current;
    try {
      const clipResponse = await requestWithMobileAuthRefresh(auth, async (api) =>
        api.reqClipGet(clipId)
      );
      setClip(clipResponse);

      if (isRemovedSource(clipResponse)) {
        setItem(null);
        setChannel(null);
        return;
      }

      const itemId = clipResponse.item?.id_text ?? String(clipResponse.item_id);
      rememberClipEpisodeId(clipId, itemId);
      const itemResponse = await requestWithMobileAuthRefresh(auth, async (api) =>
        api.reqItemGetByIdOrIdText(itemId)
      );
      rememberClipEpisodeId(clipId, itemResponse.id_text);
      setItem(itemResponse);
      void cacheItemDescriptionFromDetail(itemResponse);

      const channelResponse = await requestWithMobileAuthRefresh(auth, async (api) =>
        api.reqChannelGetByIdOrIdText(itemResponse.channel_id)
      );
      setChannel(channelResponse);
    } catch (error) {
      if (isVisitorRemovedClip(error)) {
        setVisitorRemoved(true);
        setErrorKey(null);
        setClip(null);
        setItem(null);
        setChannel(null);
        return;
      }
      if (!keepVisible) {
        setVisitorRemoved(false);
        setErrorKey('errors.generic');
        setClip(null);
        setItem(null);
        setChannel(null);
      }
    } finally {
      setIsLoading(false);
    }
  }, [clipId]);

  useFocusEffect(
    useCallback(() => {
      void loadClip();
      return () => undefined;
    }, [loadClip])
  );

  const itemDescription = useItemDescription(item);
  const clipHasOwnDescription =
    clip?.description !== undefined && clip.description !== null && clip.description.length > 0;
  const clipDescriptionHtml =
    clip?.description !== undefined && clip.description !== null && clip.description.length > 0
      ? clip.description
      : (itemDescription?.html ?? (itemDescription?.preview || null));
  const activeItemId = itemFromTarget(activeTarget)?.id_text ?? null;
  const isOwnedClip =
    clip?.account?.id_text !== undefined &&
    account?.id_text !== undefined &&
    clip.account.id_text === account.id_text;
  const ownerRemoved = clip !== null && isRemovedSource(clip);
  const removedSentence = t('info.removed.clip_source_removed', { brand_name: mobileBrandName() });
  const ownerSnapshot = clip !== null ? snapshotTitles(clip) : null;
  const boostItemIdText = item?.id_text ?? routeEpisodeId ?? getClipEpisodeId(clipId) ?? '';
  const { canShowBoost, onBoostPress } = useItemBoostHeader(
    channel,
    item,
    boostItemIdText,
    openBoost,
    previewCanShowBoostAction
  );

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () =>
        canShowBoost ? (
          <BoostHeaderAction onPress={onBoostPress} testID="clip-detail-boost" />
        ) : null,
    });
  }, [canShowBoost, navigation, onBoostPress]);

  const handleOpenEdit = useCallback(() => {
    if (clip === null || item === null || channel === null) {
      return;
    }

    const decision = clipAuthoringPressAccess({
      authoringAllowed: evaluateFeature('clip_authoring').allowed,
      isSignedIn: status === 'authenticated',
      isTierKnown,
      press: 'edit',
    });
    if (decision === 'login') {
      openGate('needs_account');
      return;
    }
    if (decision === 'membership') {
      openGate(membership.isExpired ? 'membership_expired' : 'needs_membership');
      return;
    }

    void (async () => {
      if (activeItemId !== item.id_text) {
        await loadItemPausedAt(item, channel, parseSeconds(clip.start_time));
      }
      navigateToMakeClipScreen({ mode: 'edit', clipId: clip.id_text });
    })();
  }, [
    activeItemId,
    channel,
    clip,
    evaluateFeature,
    isTierKnown,
    item,
    loadItemPausedAt,
    membership.isExpired,
    openGate,
    status,
  ]);

  const handleDelete = useCallback(() => {
    if (clip === null) {
      return;
    }

    void (async () => {
      try {
        await clipRepository.delete(
          {
            accessToken,
            clearSession,
            refreshToken,
            setTokens,
          },
          clip.id_text
        );
        navigation.goBack();
      } catch (error) {
        if (!handleGateError(error)) {
          setErrorKey('errors.generic');
        }
      } finally {
        setShowDeleteConfirm(false);
      }
    })();
  }, [accessToken, clearSession, clip, handleGateError, navigation, refreshToken, setTokens]);

  return (
    <>
      <ScrollView
        contentContainerStyle={styles.content}
        scrollIndicatorInsets={scrollIndicatorInsets}
        style={{ backgroundColor: themeStyles.screen.backgroundColor }}
        testID="clip-detail-screen"
      >
        {visitorRemoved ? null : (
          <Text style={styles.heading}>{clip?.title ?? t('features.clip.clip')}</Text>
        )}
        {isLoading ? <ListLoading testID="clip-detail-loading" /> : null}
        {!isLoading && errorKey !== null ? (
          <ListError
            messageKey={errorKey}
            onRetry={() => {
              void loadClip();
            }}
            testID="clip-detail-error"
          />
        ) : null}
        {!isLoading && errorKey === null && visitorRemoved ? (
          <Text style={styles.cardText} testID="clip-detail-removed">
            {removedSentence}
          </Text>
        ) : null}
        {!isLoading && errorKey === null && ownerRemoved && clip !== null ? (
          <View style={styles.card}>
            <Text style={styles.cardHeading}>{clip.title ?? t('features.clip.clip')}</Text>
            {ownerSnapshot !== null ? <Text style={styles.cardText}>{ownerSnapshot}</Text> : null}
            <Text style={styles.cardText}>
              {t('features.clip.clip_time_range', {
                hhmmssEnd: formatHHMMSS(Number(clip.end_time)),
                hhmmssStart: formatHHMMSS(Number(clip.start_time)),
              })}
            </Text>
            <Text style={styles.cardText} testID="clip-detail-removed">
              {removedSentence}
            </Text>
            {isOwnedClip ? (
              <FormActions
                actions={[
                  {
                    label: t('features.clip.delete_clip'),
                    onPress: () => {
                      setShowDeleteConfirm(true);
                    },
                    testID: 'clip-detail-delete',
                    variant: 'danger',
                  },
                ]}
                style={styles.ownerActions}
              />
            ) : null}
          </View>
        ) : null}
        {!isLoading && errorKey === null && !ownerRemoved && clip !== null && item !== null ? (
          <>
            <View style={styles.card}>
              <Text style={styles.cardHeading}>{clip.title ?? t('features.clip.clip')}</Text>
              <Text style={styles.cardText}>
                {item.title ?? t('media.podcast.episode')} •{' '}
                {channel?.title ?? t('media.podcast.podcast')}
              </Text>
              <Text style={styles.cardText}>
                {t('features.clip.clip_time_range', {
                  hhmmssEnd: formatHHMMSS(Number(clip.end_time)),
                  hhmmssStart: formatHHMMSS(Number(clip.start_time)),
                })}
              </Text>
              <Pressable
                onPress={() => {
                  runBoundedClipPlay({
                    clipId: clip.id_text,
                    endTime: clip.end_time ?? null,
                    itemId: item.id_text,
                    startTime: clip.start_time,
                  });
                }}
                style={styles.boundedButton}
                testID="clip-detail-bounded-play"
              >
                <Text style={styles.boundedButtonLabel}>{t('media_player.play')}</Text>
              </Pressable>
              {playbackNoticeKey !== null ? (
                <Text style={styles.notice}>{t(playbackNoticeKey)}</Text>
              ) : null}
              {isOwnedClip ? (
                <FormActions
                  actions={[
                    {
                      label: t('features.clip.edit_clip'),
                      onPress: handleOpenEdit,
                      testID: 'clip-detail-edit',
                      variant: 'secondary',
                    },
                    {
                      label: t('features.clip.delete_clip'),
                      onPress: () => {
                        setShowDeleteConfirm(true);
                      },
                      testID: 'clip-detail-delete',
                      variant: 'danger',
                    },
                  ]}
                  style={styles.ownerActions}
                />
              ) : null}
            </View>

            <View style={styles.card}>
              <Text style={styles.cardHeading}>{t('info.summary.summary')}</Text>
              <DescriptionText
                collapseLength={null}
                emptyLabel={t('info.summary.no_summary')}
                html={clipDescriptionHtml}
                linkStyle={styles.cardLink}
                onDescriptionClock={clipHasOwnDescription ? undefined : onItemDescriptionClock}
                resetKey={clipId}
                showMoreStyle={styles.cardLink}
                testID="clip-detail-description"
                textStyle={styles.cardText}
                truncation={
                  !clipHasOwnDescription && itemDescription?.isTruncated === true
                    ? { kind: 'item', linkUrl: itemDescription.linkUrl }
                    : undefined
                }
              />
            </View>

            <View style={styles.card}>
              <HomeFeedRow
                mediaType="clips"
                style={styles.cardRow}
                onPlayPress={() => {
                  runBoundedClipPlay({
                    clipId: clip.id_text,
                    endTime: clip.end_time ?? null,
                    itemId: item.id_text,
                    startTime: clip.start_time,
                  });
                }}
                onPress={() => {
                  navigation.navigate(
                    CHANNEL_BROWSE_STACK_ROUTES.EpisodeDetail,
                    buildEpisodeDetailParams({
                      episodeId: item.id_text,
                      previewImageUrl: getItemPrimaryImageUrl({
                        channel: channel ?? undefined,
                        item_images: item.item_images,
                      }),
                    })
                  );
                }}
                onQueuePress={(row, position) => {
                  runQueueAction(row, 'clips', position);
                }}
                row={{
                  id: clip.id_text,
                  imageUrl: getItemPrimaryImageUrl({
                    channel: channel ?? undefined,
                    item_images: item.item_images,
                  }),
                  subtitle: channel?.title ?? null,
                  title: clip.title ?? item.title ?? clip.id_text,
                }}
              />
            </View>
          </>
        ) : null}
        <ConfirmDialog
          body={t('features.clip.delete_clip_confirm')}
          cancelLabel={t('misc.cancel')}
          cancelTestID="clip-detail-delete-cancel"
          confirmLabel={t('features.clip.delete_clip')}
          confirmTestID="clip-detail-delete-confirm"
          onCancel={() => {
            setShowDeleteConfirm(false);
          }}
          onConfirm={handleDelete}
          testID="clip-detail-delete-dialog"
          title={t('features.clip.delete_clip')}
          visible={showDeleteConfirm}
        />
        <BottomChromeScrollSpacer />
      </ScrollView>
      {boostSheet}
    </>
  );
}

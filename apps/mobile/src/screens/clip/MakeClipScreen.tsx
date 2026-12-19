import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';

import { CLIP_END_PREVIEW_LEAD_SECONDS } from '@podverse/helpers';
import {
  MEDIA_JUMP_BACK_SECONDS,
  MEDIA_JUMP_FORWARD_SECONDS,
  MEDIA_MINI_JUMP_SECONDS,
} from '@podverse/helpers';
import { SharableStatusEnum } from '@podverse/helpers';

import { PodverseVideoSurfaceView } from '../../../modules/podverse-media-engine';
import { useAuth } from '../../auth/AuthProvider';
import { nativePlaybackBridge } from '../../bridge/nativePlaybackBridge';
import { ClipTimeCard } from '../../components/clip/ClipTimeCard';
import { ManagedCopyModal } from '../../components/content/ManagedCopyModal';
import { ConfirmDialog } from '../../components/feedback/ConfirmDialog';
import { FormActions, FormField, OptionChipGroup, TextField } from '../../components/form';
import { FullPlayerScrubber } from '../../components/player/FullPlayerScrubber';
import { MakeClipTransportRow } from '../../components/player/MakeClipTransportRow';
import { CoverImage } from '../../components/primitives';
import { HeaderBarAction } from '../../components/screen/HeaderBarAction';
import { HeaderBarChrome } from '../../components/screen/HeaderBarChrome';
import { KeyboardAwareScrollView } from '../../components/screen/KeyboardAwareScrollView';
import { KeyboardAwareView } from '../../components/screen/KeyboardAwareView';
import { LoadingSection } from '../../components/state/LoadingSection';
import { useActionError } from '../../feedback/ActionErrorProvider';
import { useManagedCopy } from '../../hooks/useManagedCopy';
import { buildPublicShareUrl, shareResolvedUrl } from '../../lib/share/shareNowPlaying';
import { useMembershipGate } from '../../membership/MembershipGateProvider';
import { useAccessTier } from '../../membership/useAccessTier';
import { useMembership } from '../../membership/useMembership';
import { SlideUpDismissFrame } from '../../navigation/SlideUpDismissContent';
import {
  BindSlideUpCardDismiss,
  SlideUpDismissGesture,
} from '../../navigation/SlideUpDismissGesture';
import {
  ROOT_SLIDE_UP_ANIMATION_MS,
  routeNameUnderSlideUpCard,
} from '../../navigation/slideUpScreen';
import {
  isBannerNotificationVisible,
  subscribeBannerNotificationQueue,
} from '../../notifications/bannerNotificationStore';
import { setClipVideoSurfaceActive } from '../../playback/clipVideoSurfaceStore';
import { usePlaybackSession } from '../../playback/PlaybackProvider';
import { useNowPlayingChapters } from '../../playback/useNowPlayingChapters';
import {
  getVideoPresentedSnapshot,
  subscribeVideoPresented,
} from '../../playback/videoFullscreenStore';
import type { ClipVisibility } from '../../prefs/clipPrefs';
import { hasSeenMakeClipHowToPref, writeSeenMakeClipHowToPref } from '../../prefs/clipPrefs';
import { LIST_ROW_ARTWORK_SIZE, screenBodyInsets } from '../../theme/screenLayout';
import { useTheme } from '../../theme/useTheme';
import { clipAuthoringPressAccess } from './clipAuthoringAccess';
import { MakeClipHowToCard } from './MakeClipHowToCard';
import type { MakeClipValidationReason } from './makeClipValidation';
import type { DeleteClipResult, SaveClipResult } from './useMakeClipForm';
import { useMakeClipForm } from './useMakeClipForm';

type MakeClipStackParamList = {
  MakeClip: { mode: 'create' } | { mode: 'edit'; clipId: string };
};

type MakeClipScreenProps = NativeStackScreenProps<MakeClipStackParamList, 'MakeClip'>;

const VALIDATION_REASON_COPY_KEYS: Record<MakeClipValidationReason, string> = {
  end_must_be_after_start: 'features.clip.end_must_be_after_start',
  start_required: 'misc.required',
};

const VISIBILITY_OPTIONS: readonly { labelKey: string; testID: string; value: ClipVisibility }[] = [
  {
    labelKey: 'misc.sharable_status.public',
    testID: 'make-clip-visibility-public',
    value: SharableStatusEnum.Public,
  },
  {
    labelKey: 'misc.sharable_status.unlisted',
    testID: 'make-clip-visibility-unlisted',
    value: SharableStatusEnum.Unlisted,
  },
  {
    labelKey: 'misc.sharable_status.private',
    testID: 'make-clip-visibility-private',
    value: SharableStatusEnum.Private,
  },
];

export function MakeClipScreen({ navigation, route }: MakeClipScreenProps) {
  const { t } = useTranslation();
  const { styles: themeStyles, tokens } = useTheme();
  const bannerVisible = useSyncExternalStore(
    subscribeBannerNotificationQueue,
    isBannerNotificationVisible
  );
  const {
    beginAuthoringHold,
    clearPauseBoundary,
    endAuthoringHold,
    jumpBy,
    lastPlaybackError,
    lastPlaybackErrorLogId,
    nowPlaying,
    pause,
    previewWindow,
    resume,
    retryPlayback,
    transportState,
  } = usePlaybackSession();
  const { chapters } = useNowPlayingChapters();
  const { status } = useAuth();
  const { handleGateError, openGate } = useMembershipGate();
  const { evaluateFeature, isTierKnown } = useAccessTier();
  const membership = useMembership();
  const { openPlaybackError } = useActionError();
  const form = useMakeClipForm(route.params);
  const videoPresented = useSyncExternalStore(subscribeVideoPresented, getVideoPresentedSnapshot);
  const clipSurfaceReturnTarget = useRef<'full' | 'mini'>(
    routeNameUnderSlideUpCard(navigation) === 'FullPlayer' ? 'full' : 'mini'
  );
  const dismissTarget = useRef<(() => void) | null>(null);
  const commitClose = useCallback(() => {
    navigation.goBack();
  }, [navigation]);
  const handleClose = useCallback(() => {
    const playDismiss = dismissTarget.current;
    if (playDismiss !== null) {
      playDismiss();
      return;
    }
    commitClose();
  }, [commitClose]);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [createdClipUrl, setCreatedClipUrl] = useState<string | null>(null);
  const [isFaqOpen, setIsFaqOpen] = useState<boolean>(false);
  const [isHowToOpen, setIsHowToOpen] = useState<boolean>(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<boolean>(false);
  const faqCopy = useManagedCopy({ enabled: isFaqOpen, slug: 'faq' });
  const howToCopy = useManagedCopy({ enabled: isHowToOpen, slug: 'clip-how-to' });

  // Clip authoring must keep the current item now-playing even if the playhead reaches the end
  // with nothing queued next. This screen never auto-dismisses on an empty session.
  useEffect(() => {
    beginAuthoringHold();
    return () => {
      endAuthoringHold();
      clearPauseBoundary();
    };
  }, [beginAuthoringHold, clearPauseBoundary, endAuthoringHold]);

  useEffect(() => {
    setClipVideoSurfaceActive(true);
    return () => {
      setClipVideoSurfaceActive(false);
      nativePlaybackBridge.animateVideoSurface(
        clipSurfaceReturnTarget.current,
        ROOT_SLIDE_UP_ANIMATION_MS
      );
    };
  }, []);

  const onClipVideoSurfaceLayout = useCallback(() => {
    requestAnimationFrame(() => {
      nativePlaybackBridge.animateVideoSurface('clip', ROOT_SLIDE_UP_ANIMATION_MS);
    });
  }, []);

  useEffect(() => {
    if (route.params.mode !== 'create') {
      return;
    }
    let cancelled = false;
    void hasSeenMakeClipHowToPref().then((hasSeen) => {
      if (cancelled || hasSeen) {
        return;
      }
      setIsHowToOpen(true);
      void writeSeenMakeClipHowToPref();
    });
    return () => {
      cancelled = true;
    };
  }, [route.params.mode]);

  const styles = useMemo(
    () =>
      StyleSheet.create({
        body: {
          ...screenBodyInsets(tokens.spacing),
          gap: tokens.spacing.xl,
          paddingBottom: tokens.spacing['2xl'],
        },
        artwork: {
          height: LIST_ROW_ARTWORK_SIZE,
          width: LIST_ROW_ARTWORK_SIZE,
        },
        footer: {
          gap: tokens.spacing.md,
        },
        identity: {
          alignItems: 'center',
          flexDirection: 'row',
          gap: tokens.spacing.md,
        },
        identityCopy: {
          flex: 1,
        },
        identitySubtitle: {
          color: themeStyles.textSecondary.color,
          marginTop: tokens.spacing.xs,
        },
        identityTitle: {
          color: themeStyles.textPrimary.color,
          fontSize: 18,
          fontWeight: '700',
        },
        linkRow: {
          flexDirection: 'row',
          justifyContent: 'space-evenly',
        },
        linkText: {
          color: tokens.text.link,
          fontWeight: '600',
        },
        playback: {
          gap: tokens.spacing.md,
        },
        root: {
          backgroundColor: themeStyles.screen.backgroundColor,
          flex: 1,
        },
        timeRow: {
          alignItems: 'flex-start',
          flexDirection: 'row',
          gap: tokens.spacing.md,
        },
        videoBand: {
          aspectRatio: 16 / 9,
          backgroundColor: tokens.background.primary,
          overflow: 'hidden',
          width: '100%',
        },
        timeSlot: {
          flex: 1,
        },
      }),
    [themeStyles, tokens]
  );

  const isEdit = route.params.mode === 'edit';
  const canSave = !form.isSaving && form.currentResource !== null;
  const heading = t(isEdit ? 'features.clip.edit_clip' : 'features.clip.create_clip');
  const visibilityOptions = useMemo(
    () =>
      VISIBILITY_OPTIONS.map((option) => ({
        label: t(option.labelKey),
        testID: option.testID,
        value: option.value,
      })),
    [t]
  );

  const handleSaveResult = useCallback(
    (result: SaveClipResult) => {
      if (result.ok) {
        if (isEdit) {
          navigation.goBack();
          return;
        }

        const clipUrl = buildPublicShareUrl('clip', result.clip.id_text);
        if (clipUrl === null) {
          navigation.goBack();
          return;
        }
        setCreatedClipUrl(clipUrl);
        return;
      }

      if (result.reason === 'request_error') {
        if (!handleGateError(result.error)) {
          setErrorKey('errors.generic');
        }
        return;
      }

      if (result.reason === 'validation') {
        setErrorKey(VALIDATION_REASON_COPY_KEYS[result.validationReason]);
        return;
      }

      setErrorKey('errors.generic');
    },
    [handleGateError, isEdit, navigation]
  );

  const handleSave = useCallback(() => {
    if (!canSave) {
      return;
    }

    const decision = clipAuthoringPressAccess({
      authoringAllowed: evaluateFeature('clip_authoring').allowed,
      isSignedIn: status === 'authenticated',
      isTierKnown,
      press: 'save',
    });
    if (decision === 'login') {
      openGate('needs_account');
      return;
    }
    if (decision === 'membership') {
      openGate(membership.isExpired ? 'membership_expired' : 'needs_membership');
      return;
    }

    setErrorKey(null);
    void form.saveClip().then(handleSaveResult);
  }, [
    canSave,
    evaluateFeature,
    form,
    handleSaveResult,
    isTierKnown,
    membership.isExpired,
    openGate,
    status,
  ]);

  const handleDeleteResult = useCallback(
    (result: DeleteClipResult) => {
      if (result.ok) {
        setShowDeleteConfirm(false);
        navigation.goBack();
        return;
      }

      if (result.reason === 'request_error' && !handleGateError(result.error)) {
        setErrorKey('errors.generic');
      }
    },
    [handleGateError, navigation]
  );

  const handleDelete = useCallback(() => {
    setErrorKey(null);
    void form.deleteClip().then(handleDeleteResult);
  }, [form, handleDeleteResult]);

  const closeCreatedDialog = useCallback(() => {
    setCreatedClipUrl(null);
    navigation.goBack();
  }, [navigation]);

  const dismissError = useCallback(() => {
    setErrorKey(null);
  }, []);

  const onStartPreview = useCallback(() => {
    if (form.startSeconds === null) {
      return;
    }
    void previewWindow({
      fromSeconds: form.startSeconds,
      pauseAtSeconds: form.endSeconds,
    });
  }, [form.endSeconds, form.startSeconds, previewWindow]);

  const onEndPreview = useCallback(() => {
    if (form.endSeconds === null) {
      return;
    }

    void previewWindow({
      fromSeconds: Math.max(0, form.endSeconds - CLIP_END_PREVIEW_LEAD_SECONDS),
      pauseAtSeconds: form.endSeconds,
    });
  }, [form.endSeconds, previewWindow]);

  return (
    <SlideUpDismissGesture
      active={!bannerVisible}
      animateIn
      enabled={!bannerVisible}
      onDismiss={commitClose}
    >
      <BindSlideUpCardDismiss target={dismissTarget} />
      <View style={styles.root} testID="make-clip-screen">
        <HeaderBarChrome
          backAccessibilityLabel={t('misc.dismiss')}
          backIcon="chevron-down"
          backTestID="make-clip-close"
          onBack={handleClose}
          right={
            <HeaderBarAction
              accessibilityLabel={t('misc.save')}
              disabled={!canSave}
              label={form.isSaving ? t('misc.saving') : t('misc.save')}
              onPress={handleSave}
              testID="make-clip-save"
            />
          }
          title={heading}
        />
        <KeyboardAwareView style={styles.root}>
          <SlideUpDismissFrame>
            {(dismissScroll) =>
              form.isLoading ? (
                <LoadingSection testID="make-clip-loading" />
              ) : (
                <GestureDetector gesture={dismissScroll.gesture}>
                  <KeyboardAwareScrollView
                    collapsable={false}
                    contentContainerStyle={styles.body}
                    keyboardShouldPersistTaps="handled"
                    onScroll={dismissScroll.onScroll}
                    scrollEventThrottle={16}
                    style={styles.root}
                  >
                    {videoPresented ? (
                      <View
                        onLayout={onClipVideoSurfaceLayout}
                        style={styles.videoBand}
                        testID="make-clip-video-surface"
                      >
                        <PodverseVideoSurfaceView style={StyleSheet.absoluteFill} targetId="clip" />
                      </View>
                    ) : null}
                    {nowPlaying !== null ? (
                      <View style={styles.identity}>
                        <CoverImage
                          opensViewer={false}
                          style={styles.artwork}
                          uri={nowPlaying.imageUrl}
                        />
                        <View style={styles.identityCopy}>
                          <Text numberOfLines={2} style={styles.identityTitle}>
                            {nowPlaying.title}
                          </Text>
                          {nowPlaying.channelTitle !== null ? (
                            <Text numberOfLines={1} style={styles.identitySubtitle}>
                              {nowPlaying.channelTitle}
                            </Text>
                          ) : null}
                        </View>
                      </View>
                    ) : null}
                    <FormField label={t('misc.sharable_status.sharable_status')}>
                      <OptionChipGroup
                        options={visibilityOptions}
                        onChange={form.setVisibility}
                        testID="make-clip-visibility"
                        value={form.visibility}
                      />
                    </FormField>
                    <TextField
                      accessibilityLabel={t('misc.title')}
                      eyebrow={t('misc.title')}
                      onChangeText={form.setTitle}
                      placeholder={t('misc.optional')}
                      testID="make-clip-title"
                      value={form.title}
                    />
                    <View style={styles.timeRow}>
                      <View style={styles.timeSlot}>
                        <ClipTimeCard
                          emptyHintKey="misc.required"
                          label={t('features.clip.start_time')}
                          onCapture={form.captureStartTime}
                          onPreview={onStartPreview}
                          previewAccessibilityLabel={t('features.clip.start_time_play_aria')}
                          previewTestID="make-clip-start-preview"
                          seconds={form.startSeconds}
                          testID="make-clip-start-time"
                        />
                      </View>
                      <View style={styles.timeSlot}>
                        <ClipTimeCard
                          emptyHintKey="misc.optional"
                          label={t('features.clip.end_time')}
                          onCapture={form.captureEndTime}
                          onClear={form.clearEndTime}
                          onPreview={onEndPreview}
                          previewAccessibilityLabel={t('features.clip.end_time_play_aria')}
                          previewTestID="make-clip-end-preview"
                          seconds={form.endSeconds}
                          testID="make-clip-end-time"
                        />
                      </View>
                    </View>
                    <View style={styles.playback}>
                      <FullPlayerScrubber chapters={chapters} />
                      <MakeClipTransportRow
                        onJumpBack={() => {
                          jumpBy(-MEDIA_JUMP_BACK_SECONDS);
                        }}
                        onJumpBackSmall={() => {
                          jumpBy(-MEDIA_MINI_JUMP_SECONDS);
                        }}
                        onJumpForward={() => {
                          jumpBy(MEDIA_JUMP_FORWARD_SECONDS);
                        }}
                        onJumpForwardSmall={() => {
                          jumpBy(MEDIA_MINI_JUMP_SECONDS);
                        }}
                        onPause={pause}
                        onPlay={() => {
                          void resume();
                        }}
                        onErrorPress={() => {
                          openPlaybackError(
                            lastPlaybackError,
                            () => {
                              void retryPlayback();
                            },
                            lastPlaybackErrorLogId
                          );
                        }}
                        state={transportState}
                      />
                    </View>
                    <View style={styles.footer}>
                      {isEdit ? (
                        <FormActions
                          actions={[
                            {
                              label: t('features.clip.delete_clip'),
                              onPress: () => {
                                setShowDeleteConfirm(true);
                              },
                              testID: 'make-clip-delete',
                              variant: 'danger',
                            },
                          ]}
                        />
                      ) : null}
                      <View style={styles.linkRow}>
                        <Pressable
                          accessibilityRole="link"
                          onPress={() => {
                            setIsHowToOpen(true);
                          }}
                          testID="make-clip-how-to"
                        >
                          <Text style={styles.linkText}>{t('misc.how_to')}</Text>
                        </Pressable>
                        <Pressable
                          accessibilityRole="link"
                          onPress={() => {
                            setIsFaqOpen(true);
                          }}
                          testID="make-clip-faq"
                        >
                          <Text style={styles.linkText}>{t('misc.faq')}</Text>
                        </Pressable>
                      </View>
                    </View>
                  </KeyboardAwareScrollView>
                </GestureDetector>
              )
            }
          </SlideUpDismissFrame>
        </KeyboardAwareView>
        <ConfirmDialog
          body={errorKey === null ? '' : t(errorKey)}
          cancelLabel=""
          cancelTestID="make-clip-error-dismiss"
          confirmLabel={t('misc.ok')}
          confirmOnly
          confirmTestID="make-clip-error-ok"
          onCancel={dismissError}
          onConfirm={dismissError}
          testID="make-clip-error"
          title={heading}
          visible={errorKey !== null}
        />
        <ConfirmDialog
          body={t('features.clip.delete_clip_confirm')}
          cancelLabel={t('misc.cancel')}
          cancelTestID="make-clip-delete-cancel"
          confirmLabel={t('features.clip.delete_clip')}
          confirmTestID="make-clip-delete-confirm"
          onCancel={() => {
            setShowDeleteConfirm(false);
          }}
          onConfirm={handleDelete}
          testID="make-clip-delete-dialog"
          title={t('features.clip.delete_clip')}
          visible={showDeleteConfirm}
        />
        <ConfirmDialog
          body={createdClipUrl ?? ''}
          cancelLabel={t('misc.close')}
          cancelTestID="make-clip-created-close"
          confirmLabel={t('features.share')}
          confirmTestID="make-clip-created-share"
          onCancel={closeCreatedDialog}
          onConfirm={() => {
            shareResolvedUrl(createdClipUrl);
            closeCreatedDialog();
          }}
          testID="make-clip-created-dialog"
          title={t('features.clip.clip_created')}
          visible={createdClipUrl !== null}
        />
        <MakeClipHowToCard
          backAccessibilityLabel={t('misc.close')}
          backTestID="make-clip-how-to-close"
          errorKey={howToCopy.errorKey}
          isLoading={howToCopy.isLoading}
          markdown={howToCopy.markdown}
          onClose={() => {
            setIsHowToOpen(false);
          }}
          onRetry={howToCopy.retry}
          testID="make-clip-how-to-modal"
          title={t('misc.how_to')}
          visible={isHowToOpen}
        />
        <ManagedCopyModal
          backAccessibilityLabel={t('misc.close')}
          backTestID="make-clip-faq-close"
          errorKey={faqCopy.errorKey}
          isLoading={faqCopy.isLoading}
          markdown={faqCopy.markdown}
          onClose={() => {
            setIsFaqOpen(false);
          }}
          onRetry={faqCopy.retry}
          testID="make-clip-faq-modal"
          title={t('misc.faq')}
          visible={isFaqOpen}
        />
      </View>
    </SlideUpDismissGesture>
  );
}

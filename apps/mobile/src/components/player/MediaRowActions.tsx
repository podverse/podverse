import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { memo, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { StyleProp, TextStyle, ViewStyle } from 'react-native';
import { StyleSheet, Text, View } from 'react-native';

import type { EnclosureSelectedParams } from '@podverse/helpers/item/itemEnclosure';
import { clampRatio } from '@podverse/helpers/math';

import { stopPropagation } from '../../lib/gesture/stopPropagation';
import {
  normalizeHomeFeedPlaybackMediaId,
  playbackTargetRowMediaId,
} from '../../lib/playback/buildPlaybackTarget';
import { usePlaybackRowDisplay } from '../../playback/crossDevice/useCrossDevicePlayerDisplay';
import { usePlaybackProgress, usePlaybackRow } from '../../playback/PlaybackProvider';
import { LIST_ROW_ACTION_ICON_SIZE, LIST_ROW_PLAY_ICON_SIZE } from '../../theme/screenLayout';
import { typography } from '../../theme/typography';
import { useTheme } from '../../theme/useTheme';
import type { ThemedStylesTheme } from '../../theme/useThemedStyles';
import { useThemedStyles } from '../../theme/useThemedStyles';
import type { BadgeTone, ButtonSize, ButtonVariant } from '../primitives';
import { Badge, Button, MoreMenu, ProgressTrack } from '../primitives';
import { EnclosureSourcePickerSheet } from './EnclosureSourcePickerSheet';
import { shouldMountRowMoreMenu } from './rowMoreMenuMount';

/**
 * One "more" menu entry. `label` is passed **already localized** by the caller (or produced by
 * `buildMediaRowMoreActions`) so this component never hardcodes English per-action copy. `key` is a
 * stable identifier used for React keys and the default testID suffix.
 */
export type MediaRowMoreAction = {
  key: string;
  label: string;
  onPress: () => void;
  testID?: string;
  disabled?: boolean;
  /** Danger rows (Delete) use the danger text token. */
  tone?: 'danger';
};

export type MediaRowActionsProps = {
  /**
   * Localized Play/Pause label (caller owns play↔pause copy). Required when `showPlayButton` is
   * true (the default).
   */
  playLabel?: string;
  /** Required when `showPlayButton` is true (the default). */
  onPlayPress?: () => void;
  playTestID?: string;
  playVariant?: ButtonVariant;
  /** More-menu entries. When empty/undefined the More trigger is not rendered. */
  moreActions?: MediaRowMoreAction[];
  moreTestID?: string;
  /**
   * Sits in the trailing cluster, immediately left of More. List rows pass the one-tap download
   * control here so the title row can use the full header width.
   */
  beforeMore?: ReactNode;
  /** Optional heading shown at the top of the more menu. */
  sheetTitle?: string;
  size?: ButtonSize;
  /** Suffix appended to default testIDs (e.g. a row id) so sibling rows stay unique. */
  idSuffix?: string;
  /**
   * `icons` draws Play and More as icon-only controls with duration beside Play and More pushed to
   * the trailing edge. `labels` keeps the labeled pills in a tight cluster.
   */
  appearance?: 'icons' | 'labels';
  /**
   * Already-formatted duration shown beside Play when `appearance` is `icons`. A set `statusLabel`
   * takes this slot instead.
   */
  durationLabel?: string | null;
  durationTestID?: string;
  /**
   * Already-localized livestream status (Live, Scheduled, Ended) for `appearance` `icons`. It takes
   * the duration slot beside Play, or the leading edge of the band when Play is hidden.
   */
  statusLabel?: string | null;
  statusTestID?: string;
  statusTone?: BadgeTone;
  /**
   * When set (icons appearance), match against the active playback target so this row can show
   * pause + an in-row progress track. Prefer a content `id_text` (or a home-feed prefixed id).
   */
  playbackMediaId?: string | null;
  /**
   * When false, an active row still switches Play to Pause but does not mount the in-row track.
   * The track is also omitted when there is no duration to display; More still sits on the trailing
   * edge.
   */
  showActiveProgress?: boolean;
  /**
   * When false, omit Play/Pause, duration, and in-row progress. Without a `statusLabel` only More
   * renders, and the container stays compact (no flex grow) so it can sit inline in a row and stay
   * vertically centered. With one, the status sits at the leading edge and More at the trailing
   * edge.
   */
  showPlayButton?: boolean;
  /** Queue completed flag. Draws the Played check left of the in-row progress track. */
  completed?: boolean;
  /**
   * Saved listen fraction for an episode that is not the local now-playing row. The active local
   * row keeps the live track. A row playing on another device does not also draw this.
   */
  savedProgressRatio?: number | null;
};

/** Minimal translate signature so the pure builder is unit-testable without i18next. */
export type MediaRowTranslate = (key: string) => string;

/**
 * Handlers for the standard web-parity intents. Only intents with a handler are emitted, so a call
 * site advertises exactly what mobile supports. Order mirrors the web `ItemRowMoreActions` menu,
 * then Download or Delete last. Download sits in this list even when the row also has a one-tap
 * download icon.
 */
export type MediaRowMoreActionHandlers = {
  onQueueNext?: () => void;
  onQueueLast?: () => void;
  onAddToPlaylist?: () => void;
  onGoToTrack?: () => void;
  onGoToAlbum?: () => void;
  onGoToArtist?: () => void;
  onMarkAsPlayed?: () => void;
  onDownload?: () => void;
  onShare?: () => void;
};

const MORE_ACTION_SPECS: {
  intent: keyof MediaRowMoreActionHandlers;
  key: string;
  i18nKey: string;
}[] = [
  { i18nKey: 'features.queue.queue_next', intent: 'onQueueNext', key: 'queue-next' },
  { i18nKey: 'features.queue.queue_last', intent: 'onQueueLast', key: 'queue-last' },
  {
    i18nKey: 'features.playlist.add_to_playlist',
    intent: 'onAddToPlaylist',
    key: 'add-to-playlist',
  },
  { i18nKey: 'media.music.track_go_to', intent: 'onGoToTrack', key: 'go-to-track' },
  { i18nKey: 'media.music.album_go_to', intent: 'onGoToAlbum', key: 'go-to-album' },
  { i18nKey: 'media.music.artist_go_to', intent: 'onGoToArtist', key: 'go-to-artist' },
  { i18nKey: 'features.history.mark_as_played', intent: 'onMarkAsPlayed', key: 'mark-as-played' },
  { i18nKey: 'features.share', intent: 'onShare', key: 'share' },
  { i18nKey: 'features.download.download_episode', intent: 'onDownload', key: 'download' },
];

/**
 * Pure builder that maps intent handlers to localized `MediaRowMoreAction`s with the **correct**
 * `features.*` i18n keys, with separate queue-next and queue-last actions. Kept side-effect free for
 * unit tests: pass a translate fn and the handlers you support; only those are returned, in web-menu
 * order.
 */
export const buildMediaRowMoreActions = (
  translate: MediaRowTranslate,
  handlers: MediaRowMoreActionHandlers,
  options?: { downloadLabelKey?: string; downloadTone?: 'danger'; idSuffix?: string }
): MediaRowMoreAction[] => {
  const suffix = options?.idSuffix ?? '';
  return MORE_ACTION_SPECS.flatMap((spec) => {
    const onPress = handlers[spec.intent];
    if (onPress === undefined) {
      return [];
    }
    const i18nKey =
      spec.intent === 'onDownload' && options?.downloadLabelKey !== undefined
        ? options.downloadLabelKey
        : spec.i18nKey;
    return [
      {
        key: spec.key,
        label: translate(i18nKey),
        onPress,
        testID: `media-row-action-${spec.key}${suffix}`,
        tone: spec.intent === 'onDownload' ? options?.downloadTone : undefined,
      },
    ];
  });
};

/**
 * Playhead fill for the active list row only. Subscribes to progress ticks in isolation so sibling
 * rows that only watch the session context do not re-render on every timeupdate.
 */
function MediaRowActiveProgress({ testID }: { testID?: string }) {
  const { durationSeconds, positionSeconds } = usePlaybackProgress();
  const ratio = durationSeconds > 0 ? clampRatio(positionSeconds / durationSeconds) : 0;

  return (
    <ProgressTrack
      fillTestID={testID !== undefined ? `${testID}-fill` : undefined}
      height={3}
      ratio={ratio}
      style={mediaRowProgressTrackStyle}
      testID={testID}
    />
  );
}

const mediaRowProgressTrackStyle = { flex: 1, minWidth: 32 };

const durationStyle = ({ tokens }: ThemedStylesTheme) => ({
  ...typography.body,
  color: tokens.text.accent,
  flexShrink: 0,
});

type MediaRowActionStyles = {
  container: ViewStyle;
  duration: TextStyle;
  leading: ViewStyle;
  statusBadge: ViewStyle;
  trailing: ViewStyle;
};

const statusBadgeStyle: ViewStyle = {
  alignSelf: 'center',
};

const createLabelStyles = (theme: ThemedStylesTheme): MediaRowActionStyles =>
  StyleSheet.create({
    container: {
      alignItems: 'center',
      flexDirection: 'row' as const,
      gap: theme.tokens.spacing.sm,
    },
    duration: durationStyle(theme),
    leading: {
      alignItems: 'center',
      flex: undefined,
      flexDirection: 'row' as const,
      gap: theme.tokens.spacing.base,
      minWidth: 0,
    },
    statusBadge: statusBadgeStyle,
    trailing: {
      alignItems: 'center',
      flexDirection: 'row' as const,
      gap: theme.tokens.spacing.sm,
    },
  });

const createIconPlayStyles = (theme: ThemedStylesTheme): MediaRowActionStyles =>
  StyleSheet.create({
    container: {
      alignItems: 'center',
      flex: 1,
      flexDirection: 'row' as const,
      gap: theme.tokens.spacing.sm,
      justifyContent: 'space-between' as const,
    },
    duration: durationStyle(theme),
    leading: {
      alignItems: 'center',
      flex: 1,
      flexDirection: 'row' as const,
      gap: theme.tokens.spacing.base,
      minWidth: 0,
    },
    statusBadge: statusBadgeStyle,
    trailing: {
      alignItems: 'center',
      flexDirection: 'row' as const,
      gap: theme.tokens.spacing.sm,
    },
  });

const createIconMoreOnlyStyles = (theme: ThemedStylesTheme): MediaRowActionStyles =>
  StyleSheet.create({
    container: {
      alignItems: 'center',
      flexDirection: 'row' as const,
      gap: theme.tokens.spacing.sm,
    },
    duration: durationStyle(theme),
    leading: {
      alignItems: 'center',
      flex: 1,
      flexDirection: 'row' as const,
      gap: theme.tokens.spacing.base,
      minWidth: 0,
    },
    statusBadge: statusBadgeStyle,
    trailing: {
      alignItems: 'center',
      flexDirection: 'row' as const,
      gap: theme.tokens.spacing.sm,
    },
  });

/**
 * Shared media-row action affordance mirroring web `PlayButtonRow` + `ItemRowMoreActions` intents:
 * an inline Play/Pause control plus an optional "More options" trigger opening `MoreMenu`.
 * Set `showPlayButton` to false for a compact More-only control (music track list rows).
 * Per-action copy is localized by the caller; the generic chrome uses i18n here.
 *
 * Presses stop propagation so the control works inside a row `Pressable` without also triggering
 * row navigation.
 *
 * When `playbackMediaId` is set, session match drives pause chrome and mounts an isolated progress
 * track for the active local row only (ticks do not re-render sibling rows). A saved episode
 * ratio draws that same track without following the playhead.
 */
export const MediaRowActions = memo(function MediaRowActions({
  playLabel,
  onPlayPress,
  playTestID,
  playVariant = 'secondary',
  moreActions,
  moreTestID,
  beforeMore,
  sheetTitle,
  size = 'sm',
  idSuffix = '',
  appearance = 'labels',
  durationLabel = null,
  durationTestID,
  statusLabel = null,
  statusTestID,
  statusTone = 'neutral',
  playbackMediaId = null,
  showActiveProgress = true,
  showPlayButton = true,
  completed = false,
  savedProgressRatio = null,
}: MediaRowActionsProps) {
  const { t } = useTranslation();
  const { tokens } = useTheme();
  const {
    activeTarget,
    enclosureSelectedParams,
    itemLabeledEnclosures,
    switchEnclosureSelectedParams,
  } = usePlaybackRow();
  const [isSheetVisible, setIsSheetVisible] = useState(false);
  const [hasOpenedSheet, setHasOpenedSheet] = useState(false);
  const [isSourcePickerVisible, setIsSourcePickerVisible] = useState(false);
  const useIcons = appearance === 'icons';
  const hasStatus = useIcons && statusLabel !== null && statusLabel.length > 0;
  const hasDuration = !hasStatus && durationLabel !== null && durationLabel.length > 0;
  const statusText = hasStatus && statusLabel !== null ? statusLabel : null;
  // Icon rows follow legacy: Play is the glowing ring; More is a bare ellipsis (no outline).
  const playButtonVariant: ButtonVariant = useIcons ? 'play' : playVariant;
  const moreButtonVariant: ButtonVariant = useIcons ? 'ghost' : playVariant;

  const resolvedPlaybackMediaId =
    playbackMediaId !== null ? normalizeHomeFeedPlaybackMediaId(playbackMediaId) : null;
  const activeMediaId = activeTarget !== null ? playbackTargetRowMediaId(activeTarget) : null;
  const isActiveRow = activeMediaId !== null && activeMediaId === resolvedPlaybackMediaId;
  const canOpenSourcePicker = isActiveRow && itemLabeledEnclosures.length > 1;

  const menuActions = useMemo<MediaRowMoreAction[]>(() => {
    const actions = moreActions ?? [];
    if (!canOpenSourcePicker) {
      return actions;
    }
    return [
      {
        key: 'source',
        label: t('media_player.source.source'),
        onPress: () => {
          setIsSourcePickerVisible(true);
        },
        testID: `media-row-action-source${idSuffix}`,
      },
      ...actions,
    ];
  }, [canOpenSourcePicker, idSuffix, moreActions, t]);

  const hasMoreActions = menuActions.length > 0;

  useEffect(() => {
    if (!canOpenSourcePicker) {
      setIsSourcePickerVisible(false);
    }
  }, [canOpenSourcePicker]);

  const styles = useThemedStyles(
    useIcons
      ? showPlayButton || hasStatus
        ? createIconPlayStyles
        : createIconMoreOnlyStyles
      : createLabelStyles
  );

  const closeSheet = () => {
    setIsSheetVisible(false);
  };

  const moreIconColor = tokens.button.secondaryColor;
  const statusBadge =
    statusText === null ? null : (
      <Badge
        label={statusText}
        size="md"
        style={styles.statusBadge}
        testID={statusTestID}
        tone={statusTone}
      />
    );

  const moreButton = hasMoreActions ? (
    <Button
      accessibilityLabel={t('media.more_options')}
      icon={
        useIcons ? (
          <Ionicons
            color={moreIconColor}
            name="ellipsis-horizontal"
            size={LIST_ROW_ACTION_ICON_SIZE}
          />
        ) : undefined
      }
      iconOnly={useIcons}
      label={t('media.more_options')}
      onPress={(event) => {
        stopPropagation(event);
        setHasOpenedSheet(true);
        setIsSheetVisible(true);
      }}
      size={size}
      testID={moreTestID ?? `media-row-more${idSuffix}`}
      variant={moreButtonVariant}
    />
  ) : null;

  const playControl =
    showPlayButton && playLabel !== undefined && onPlayPress !== undefined ? (
      useIcons ? (
        playbackMediaId !== null && playbackMediaId.length > 0 ? (
          <MediaRowIconsLeading
            completed={completed}
            completedColor={tokens.text.link}
            savedProgressRatio={savedProgressRatio}
            durationLabel={durationLabel}
            durationStyle={styles.duration}
            durationTestID={durationTestID}
            hasDuration={hasDuration}
            idSuffix={idSuffix}
            leadingStyle={styles.leading}
            onPlayPress={onPlayPress}
            playLabel={playLabel}
            playTestID={playTestID}
            playVariant={playButtonVariant}
            playbackMediaId={playbackMediaId}
            showActiveProgress={showActiveProgress}
            size={size}
            statusBadge={statusBadge}
          />
        ) : (
          <View style={styles.leading}>
            <MediaRowPlayButton
              idSuffix={idSuffix}
              onPlayPress={onPlayPress}
              playLabel={playLabel}
              playTestID={playTestID}
              playVariant={playButtonVariant}
              showPauseIcon={false}
              size={size}
              useIcons={useIcons}
            />
            {statusBadge ??
              (hasDuration ? (
                <Text style={styles.duration} testID={durationTestID}>
                  {durationLabel}
                </Text>
              ) : null)}
          </View>
        )
      ) : (
        <MediaRowPlayButton
          idSuffix={idSuffix}
          onPlayPress={onPlayPress}
          playLabel={playLabel}
          playTestID={playTestID}
          playVariant={playButtonVariant}
          showPauseIcon={false}
          size={size}
          useIcons={false}
        />
      )
    ) : null;

  const leadingControl =
    playControl ?? (hasStatus ? <View style={styles.leading}>{statusBadge}</View> : null);

  const trailingControl =
    beforeMore !== undefined && beforeMore !== null ? (
      <View style={styles.trailing}>
        {beforeMore}
        {moreButton}
      </View>
    ) : (
      moreButton
    );

  return (
    <View style={styles.container}>
      {leadingControl}
      {trailingControl}

      {shouldMountRowMoreMenu(hasMoreActions, hasOpenedSheet) ? (
        <MoreMenu
          cancelLabel={t('misc.cancel')}
          onCancel={closeSheet}
          sections={[
            {
              items: menuActions.map((action) => ({
                disabled: action.disabled,
                key: action.key,
                label: action.label,
                onPress: action.onPress,
                testID: action.testID ?? `media-row-action-${action.key}${idSuffix}`,
                tone: action.tone,
              })),
              key: 'actions',
              title: sheetTitle,
            },
          ]}
          testID={`media-row-menu${idSuffix}`}
          visible={isSheetVisible}
        />
      ) : null}
      {canOpenSourcePicker ? (
        <EnclosureSourcePickerSheet
          labeledItemEnclosures={itemLabeledEnclosures}
          onCancel={() => {
            setIsSourcePickerVisible(false);
          }}
          onSelectParams={(params: EnclosureSelectedParams) => {
            void switchEnclosureSelectedParams(params);
          }}
          selectedParams={enclosureSelectedParams}
          testID={`media-row-source-picker${idSuffix}`}
          visible={isSourcePickerVisible}
        />
      ) : null}
    </View>
  );
});

type MediaRowPlayButtonProps = {
  playLabel: string;
  onPlayPress: () => void;
  playTestID?: string;
  playVariant: ButtonVariant;
  size: ButtonSize;
  idSuffix: string;
  useIcons: boolean;
  showPauseIcon: boolean;
};

/**
 * Play / pause for list rows and detail chrome. Loading and error stay on the mini player and
 * full player (`PlayerTransportButton`) so these rows do not spin or flash retry on every item.
 */
function MediaRowPlayButton({
  playLabel,
  onPlayPress,
  playTestID,
  playVariant,
  size,
  idSuffix,
  useIcons,
  showPauseIcon,
}: MediaRowPlayButtonProps) {
  const { t } = useTranslation();
  const { tokens } = useTheme();
  const playIconColor = useIcons ? tokens.button.secondaryColor : tokens.text.accent;
  const resolvedPlayLabel = showPauseIcon ? t('media_player.pause') : playLabel;

  return (
    <Button
      accessibilityLabel={resolvedPlayLabel}
      icon={
        useIcons ? (
          <Ionicons
            color={playIconColor}
            name={showPauseIcon ? 'pause' : 'play'}
            size={LIST_ROW_PLAY_ICON_SIZE}
          />
        ) : undefined
      }
      iconOnly={useIcons}
      label={resolvedPlayLabel}
      onPress={(event) => {
        stopPropagation(event);
        onPlayPress();
      }}
      size={size}
      testID={playTestID ?? `media-row-play${idSuffix}`}
      variant={playVariant}
    />
  );
}

type MediaRowIconsLeadingProps = {
  playbackMediaId: string;
  playLabel: string;
  onPlayPress: () => void;
  playTestID?: string;
  playVariant: ButtonVariant;
  size: ButtonSize;
  idSuffix: string;
  hasDuration: boolean;
  durationLabel: string | null;
  durationTestID?: string;
  leadingStyle: StyleProp<ViewStyle>;
  durationStyle: StyleProp<TextStyle>;
  showActiveProgress: boolean;
  statusBadge: ReactNode;
  completed: boolean;
  completedColor: string;
  savedProgressRatio: number | null;
};

/**
 * Session subscriber for icon rows that can become now-playing. Progress ticks stay in
 * `MediaRowActiveProgress` so only the active row's bar re-renders on timeupdate.
 */
function MediaRowIconsLeading({
  playbackMediaId,
  playLabel,
  onPlayPress,
  playTestID,
  playVariant,
  size,
  idSuffix,
  hasDuration,
  durationLabel,
  durationTestID,
  leadingStyle,
  durationStyle,
  showActiveProgress,
  statusBadge,
  completed,
  completedColor,
  savedProgressRatio,
}: MediaRowIconsLeadingProps) {
  const { activeMediaId, isPlaying, isRemote } = usePlaybackRowDisplay();
  const resolvedPlaybackMediaId = normalizeHomeFeedPlaybackMediaId(playbackMediaId);
  const isActiveRow = activeMediaId !== null && activeMediaId === resolvedPlaybackMediaId;
  const showPauseIcon = isActiveRow && isPlaying;
  const showLiveProgress = isActiveRow && !isRemote && showActiveProgress && hasDuration;
  const showSavedProgress =
    !showLiveProgress &&
    !(isActiveRow && isRemote) &&
    statusBadge === null &&
    savedProgressRatio !== null &&
    savedProgressRatio > 0;

  return (
    <View style={leadingStyle}>
      <MediaRowPlayButton
        idSuffix={idSuffix}
        onPlayPress={onPlayPress}
        playLabel={playLabel}
        playTestID={playTestID}
        playVariant={playVariant}
        showPauseIcon={showPauseIcon}
        size={size}
        useIcons
      />
      {statusBadge ??
        (hasDuration ? (
          <Text style={durationStyle} testID={durationTestID}>
            {durationLabel}
          </Text>
        ) : null)}
      {completed && statusBadge === null ? (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          testID={`media-row-completed${idSuffix}`}
        >
          <Ionicons color={completedColor} name="checkmark" size={LIST_ROW_PLAY_ICON_SIZE} />
        </View>
      ) : null}
      {showLiveProgress ? (
        <MediaRowActiveProgress
          testID={durationTestID !== undefined ? `${durationTestID}-progress` : undefined}
        />
      ) : showSavedProgress && savedProgressRatio !== null ? (
        <ProgressTrack
          height={3}
          ratio={savedProgressRatio}
          style={mediaRowProgressTrackStyle}
          testID={`media-row-progress${idSuffix}`}
        />
      ) : null}
    </View>
  );
}

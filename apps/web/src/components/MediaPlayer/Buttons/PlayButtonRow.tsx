import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { FaCheck, FaPause, FaPlay } from 'react-icons/fa6';

import type {
  AddByRSSResourceData,
  DTOClip,
  DTOItem,
  DTOItemChapter,
  DTOItemSoundbite,
} from '@podverse/helpers';
import { clampRatio } from '@podverse/helpers/math';

import { useMediaPlayer } from '../../../contexts/MediaPlayer';
import { useMediaPlayerCurrentTime } from '../../../contexts/MediaPlayerCurrentTime';
import { useRemotePlaybackPositionSeconds } from '../../../hooks/useRemotePlaybackPositionSeconds';
import { useRemotePlayerDisplay } from '../../../hooks/useRemotePlayerDisplay';
import { useRemoteRowPlayback } from '../../../hooks/useRemoteRowPlayback';
import { checkIsLiveItem } from '../../../utils/mediaPlayer/mediaPlayerItemEnclosureType';

import styles from '../../../styles/components/MediaPlayer/Buttons/PlayButtonRow.module.scss';

type PlayButtonRowProps = {
  clip?: DTOClip;
  item: DTOItem | null;
  item_soundbite?: DTOItemSoundbite;
  item_chapter?: DTOItemChapter;
  /** When provided (e.g. add-by-RSS livestream row), match now-playing by idText; item may be null. */
  addByRSSIdText?: string;
  /** Add by RSS hash ids for this row (getAddByRSSHashIds), to match playback on another device. */
  addByRSSHashIds?: readonly string[];
  onClick: () => void;
  /** Hide the circular Play/Pause control for informational rows such as queue Now Playing. */
  showPlayButton?: boolean;
  /**
   * Rendered after the play button and before the date or remaining time (for example More).
   */
  afterPlay?: ReactNode;
  /**
   * Date, duration, or time range for this row. It stays left of the in-row progress bar.
   */
  beforeProgress?: ReactNode;
  /**
   * Queue completed flag for this row. A chapter row ignores it: chapters have no completed flag
   * of their own.
   */
  completed?: boolean;
  /**
   * Saved listen fraction for this episode when it is not the live row. Clip, chapter, soundbite,
   * and livestream rows ignore it.
   */
  savedProgressRatio?: number | null;
};

function isAddByRSSLivestreamResource(resourceData: AddByRSSResourceData): boolean {
  return (
    (resourceData.liveItem !== null && resourceData.liveItem !== undefined) ||
    (resourceData.livestream_item !== null && resourceData.livestream_item !== undefined)
  );
}

function PlayButtonRowProgressTrack({ ratio }: { ratio: number }) {
  const percent = clampRatio(ratio) * 100;

  return (
    <div
      aria-hidden="true"
      className={styles.playButtonRowProgress}
      data-testid="play-button-row-progress"
    >
      <div className={styles.playButtonRowProgressFill} style={{ width: `${percent}%` }} />
    </div>
  );
}

/**
 * Playhead for the active list row only. Reads current time from the dedicated context so sibling
 * `PlayButtonRow` instances (session match only) do not re-render on every timeupdate.
 */
function PlayButtonRowProgress() {
  const { mpDuration } = useMediaPlayer();
  const { mpCurrentTime } = useMediaPlayerCurrentTime();
  const ratio = mpDuration > 0 ? mpCurrentTime / mpDuration : 0;

  return <PlayButtonRowProgressTrack ratio={ratio} />;
}

/**
 * Playhead for the row matching playback on another device. Only that row mounts this, so only
 * it follows the remote position.
 */
function RemotePlayButtonRowProgress() {
  const remote = useRemotePlayerDisplay();
  const positionSeconds = useRemotePlaybackPositionSeconds(true);
  const durationSeconds = remote?.state.duration_seconds ?? 0;
  const position = positionSeconds ?? 0;
  const ratio = durationSeconds > 0 ? position / durationSeconds : 0;

  return <PlayButtonRowProgressTrack ratio={ratio} />;
}

export const PlayButtonRow: React.FC<PlayButtonRowProps> = ({
  clip,
  item,
  item_chapter,
  item_soundbite,
  addByRSSIdText,
  addByRSSHashIds,
  onClick,
  showPlayButton = true,
  afterPlay,
  beforeProgress,
  completed = false,
  savedProgressRatio = null,
}) => {
  const { mpIsPlaying, mpItem, mpItemChapter, mpItemSoundbite, mpClip, mpAddByRSS } =
    useMediaPlayer();
  const tFeatures = useTranslations('features');
  const tMediaPlayer = useTranslations('media_player');
  const remoteRow = useRemoteRowPlayback({
    itemIdText: item?.id_text ?? null,
    chapterIdText: item_chapter?.id_text ?? null,
    clipIdText: clip?.id_text ?? null,
    soundbiteIdText: item_soundbite?.id_text ?? null,
    addByRSSHashIds: addByRSSHashIds ?? null,
  });

  if (!item && !addByRSSIdText) {
    return null;
  }

  let isLocalMatch = false;
  if (addByRSSIdText && mpAddByRSS?.idText === addByRSSIdText) {
    isLocalMatch = true;
  } else if (item_chapter && item) {
    isLocalMatch = mpItemChapter?.id_text === item_chapter.id_text;
  } else if (item_soundbite && item) {
    isLocalMatch = mpItemSoundbite?.id_text === item_soundbite.id_text;
  } else if (clip && item) {
    isLocalMatch = mpClip?.id_text === clip.id_text;
  } else if (mpItem && item) {
    isLocalMatch = mpItem.id_text === item.id_text;
  }

  const isPlaying = (isLocalMatch && mpIsPlaying) || remoteRow.isPlaying;
  const label = isPlaying ? tMediaPlayer('pause') : tMediaPlayer('play');
  const icon = isPlaying ? <FaPause /> : <FaPlay />;

  const isClipChapterOrSoundbite = Boolean(clip || item_chapter || item_soundbite);
  const isLocalLivestream =
    isLocalMatch &&
    !isClipChapterOrSoundbite &&
    ((item !== null && checkIsLiveItem(item)) ||
      (addByRSSIdText !== undefined &&
        mpAddByRSS !== null &&
        mpAddByRSS.idText === addByRSSIdText &&
        isAddByRSSLivestreamResource(mpAddByRSS.resourceData)));

  const showSavedProgress =
    !isClipChapterOrSoundbite &&
    (item === null || !checkIsLiveItem(item)) &&
    savedProgressRatio !== null &&
    savedProgressRatio > 0;
  const progress =
    isLocalMatch && !isLocalLivestream ? (
      <PlayButtonRowProgress />
    ) : remoteRow.showsProgress ? (
      <RemotePlayButtonRowProgress />
    ) : showSavedProgress && savedProgressRatio !== null ? (
      <PlayButtonRowProgressTrack ratio={savedProgressRatio} />
    ) : null;
  const showCompleted =
    completed && item_chapter === undefined && (item === null || !checkIsLiveItem(item));

  return (
    <div
      className={
        progress !== null ? styles.playButtonRowClusterActive : styles.playButtonRowCluster
      }
    >
      {showPlayButton ? (
        <button
          className={styles.playButtonRow}
          aria-label={label}
          data-media-player-playing={isPlaying ? 'true' : undefined}
          onClick={onClick}
          type="button"
        >
          {icon}
        </button>
      ) : null}
      {afterPlay}
      {beforeProgress !== undefined && beforeProgress !== null ? (
        <div className={styles.playButtonRowMeta} data-testid="play-button-row-meta">
          {beforeProgress}
        </div>
      ) : null}
      {showCompleted ? (
        <span
          aria-label={tFeatures('history.played')}
          className={styles.playButtonRowCompleted}
          data-testid="play-button-row-completed"
          role="img"
        >
          <FaCheck aria-hidden="true" />
        </span>
      ) : null}
      {progress}
    </div>
  );
};

type EpisodeHeaderPlayProgressProps = {
  addByRSSHashIds?: readonly string[] | null;
  addByRSSIdText?: string | null;
  completed: boolean;
  item?: DTOItem | null;
  savedProgressRatio: number | null;
};

/**
 * Played check and listen bar for an episode detail header.
 *
 * The live fill is its own leaf, so the header follows the playhead only while this episode is
 * playing on this device. A saved position draws the same track when playback is elsewhere.
 */
export const EpisodeHeaderPlayProgress: React.FC<EpisodeHeaderPlayProgressProps> = ({
  addByRSSHashIds = null,
  addByRSSIdText = null,
  completed,
  item = null,
  savedProgressRatio,
}) => {
  const tFeatures = useTranslations('features');
  const { mpAddByRSS, mpClip, mpItem, mpItemSoundbite } = useMediaPlayer();
  const remoteRow = useRemoteRowPlayback({
    addByRSSHashIds,
    chapterIdText: null,
    clipIdText: null,
    itemIdText: item?.id_text ?? null,
    soundbiteIdText: null,
  });

  if (item === null && (addByRSSIdText === null || addByRSSIdText.length === 0)) {
    return null;
  }

  const isLocalMatch =
    (addByRSSIdText !== null &&
      addByRSSIdText.length > 0 &&
      mpAddByRSS?.idText === addByRSSIdText) ||
    (item !== null &&
      mpClip === null &&
      mpItemSoundbite === null &&
      mpItem?.id_text === item.id_text);
  const isLocalLivestream =
    isLocalMatch &&
    ((item !== null && checkIsLiveItem(item)) ||
      (addByRSSIdText !== null &&
        mpAddByRSS !== null &&
        mpAddByRSS.idText === addByRSSIdText &&
        isAddByRSSLivestreamResource(mpAddByRSS.resourceData)));
  const progress =
    isLocalMatch && !isLocalLivestream ? (
      <PlayButtonRowProgress />
    ) : remoteRow.showsProgress ? (
      <RemotePlayButtonRowProgress />
    ) : !isLocalLivestream && savedProgressRatio !== null && savedProgressRatio > 0 ? (
      <PlayButtonRowProgressTrack ratio={savedProgressRatio} />
    ) : null;
  const showCompleted = completed && !isLocalLivestream;

  if (!showCompleted && progress === null) {
    return null;
  }

  return (
    <div
      className={
        progress !== null ? styles.playButtonRowClusterActive : styles.playButtonRowCluster
      }
    >
      {showCompleted ? (
        <span
          aria-label={tFeatures('history.played')}
          className={styles.playButtonRowCompleted}
          data-testid="play-button-row-completed"
          role="img"
        >
          <FaCheck aria-hidden="true" />
        </span>
      ) : null}
      {progress}
    </div>
  );
};

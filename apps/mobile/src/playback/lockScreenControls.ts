/**
 * Which pair of lock-screen side buttons a podcast uses.
 *
 * The lock screen has one left button and one right button. Time jumps and previous/next cannot
 * show together. `PodverseAudioEngine` on iOS and Android applies this same split. Music ignores
 * the choice and keeps previous and next. A live source with no seek window keeps neither pair.
 */
export const LOCK_SCREEN_PODCAST_CONTROLS = [
  'time-jumps',
  'episode-skip',
  'chapter-then-episode',
  'chapter-then-time-jumps',
] as const;

export type LockScreenPodcastControls = (typeof LOCK_SCREEN_PODCAST_CONTROLS)[number];

export const DEFAULT_LOCK_SCREEN_PODCAST_CONTROLS: LockScreenPodcastControls = 'time-jumps';

const LOCK_SCREEN_PODCAST_CONTROLS_SET: ReadonlySet<string> = new Set(LOCK_SCREEN_PODCAST_CONTROLS);

export const isLockScreenPodcastControls = (value: string): value is LockScreenPodcastControls => {
  return LOCK_SCREEN_PODCAST_CONTROLS_SET.has(value);
};

export type LockScreenSideButtons = {
  /** Previous and next. False means the 10-second and 30-second jumps. */
  track: boolean;
  /** The previous/next press moves by chapter. False means it moves by episode. */
  chapterPress: boolean;
};

/**
 * Side buttons for a podcast. `hasChapters` is false for a clip, a soundbite, a livestream, and
 * an episode whose chapter list is empty or still loading. On the last chapter, next stays on
 * that episode; this function only chooses the buttons.
 */
export const resolveLockScreenPodcastControls = (
  mode: LockScreenPodcastControls,
  hasChapters: boolean
): LockScreenSideButtons => {
  switch (mode) {
    case 'episode-skip':
      return { chapterPress: false, track: true };
    case 'chapter-then-episode':
      return { chapterPress: hasChapters, track: true };
    case 'chapter-then-time-jumps':
      return { chapterPress: hasChapters, track: hasChapters };
    case 'time-jumps':
      return { chapterPress: false, track: false };
  }
};

/** Catalog key under `settings.lock_screen` for the choice a listener sees. */
export const lockScreenPodcastControlsLabelKey = (mode: LockScreenPodcastControls): string => {
  return `settings.lock_screen.${mode.replaceAll('-', '_')}`;
};

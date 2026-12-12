import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  DEFAULT_LOCK_SCREEN_PODCAST_CONTROLS,
  isLockScreenPodcastControls,
  type LockScreenPodcastControls,
} from '../playback/lockScreenControls';

const STORAGE_KEY = 'lock_screen_podcast_controls';

export const readLockScreenPodcastControlsPref = async (): Promise<LockScreenPodcastControls> => {
  const stored = await AsyncStorage.getItem(STORAGE_KEY);
  if (stored !== null && isLockScreenPodcastControls(stored)) {
    return stored;
  }
  return DEFAULT_LOCK_SCREEN_PODCAST_CONTROLS;
};

export const writeLockScreenPodcastControlsPref = async (
  mode: LockScreenPodcastControls
): Promise<void> => {
  await AsyncStorage.setItem(STORAGE_KEY, mode);
};

import * as Haptics from 'expo-haptics';

/**
 * One success notification for the finished boost group. Reduce Motion skips it.
 * A binary that does not include the module yet rejects the call; the summary still shows.
 */
export function playBoostSuccessHaptic(reduceMotion: boolean): void {
  if (reduceMotion) {
    return;
  }
  try {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
  } catch {
    // The call can throw when the installed binary does not include the module yet.
  }
}

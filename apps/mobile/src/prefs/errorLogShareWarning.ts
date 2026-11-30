import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Whether this device skips the warning before an error log is shared, copied, or emailed.
 * An unreadable store counts as not skipped, so the warning still shows. Sign-out and a custom
 * API address change leave the choice in place.
 */

const ERROR_LOG_SHARE_WARNING_HIDDEN_KEY = 'error_log.share_warning_hidden';
const HIDDEN_VALUE = '1';

export const isErrorLogShareWarningHidden = async (): Promise<boolean> => {
  try {
    const stored = await AsyncStorage.getItem(ERROR_LOG_SHARE_WARNING_HIDDEN_KEY);
    return stored === HIDDEN_VALUE;
  } catch (error) {
    console.warn('Could not read the error log share warning choice', error);
    return false;
  }
};

export const hideErrorLogShareWarning = async (): Promise<void> => {
  await AsyncStorage.setItem(ERROR_LOG_SHARE_WARNING_HIDDEN_KEY, HIDDEN_VALUE);
};

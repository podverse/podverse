import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import {
  createNwcBalanceWatch,
  NWC_BALANCE_REFRESH_INTERVAL_MS,
} from './nwcBalanceRefresh';
import { getMobileNwcController } from './nwcController';

const balanceWatch = createNwcBalanceWatch(
  (options) => getMobileNwcController().refresh(options),
  NWC_BALANCE_REFRESH_INTERVAL_MS
);

/**
 * Reads the wallet balance while `shown` is true and the app is in the foreground.
 * Screens that are open together share one read.
 */
export const useNwcBalanceWhileShown = (shown: boolean): void => {
  const [foreground, setForeground] = useState(AppState.currentState === 'active');

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      setForeground(nextState === 'active');
    });
    return () => {
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (!shown || !foreground) {
      return;
    }
    return balanceWatch.start();
  }, [foreground, shown]);
};

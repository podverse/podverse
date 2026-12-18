import type { BoostPaymentMethodState } from '@podverse/v4v-helpers';

/**
 * How often an open wallet screen asks for the balance, and how recent a read must be before
 * opening another screen skips a second request. A pull does not use this wait.
 */
export const NWC_BALANCE_REFRESH_INTERVAL_MS = 30_000;

/**
 * Focus skips a read that just happened. A pull, and each interval tick, always asks.
 * The controller applies `minAgeMs`.
 */
export const nwcWalletRefreshOptions = (source: 'focus' | 'pull'): { minAgeMs?: number } =>
  source === 'focus' ? { minAgeMs: NWC_BALANCE_REFRESH_INTERVAL_MS } : {};

/** The connected balance sentence, or null when no wallet is connected. */
export const nwcConnectedBalanceText = (
  state: BoostPaymentMethodState,
  unavailable: string,
  sats: (count: number) => string
): string | null => {
  if (state.status !== 'connected') {
    return null;
  }
  if (state.balance === null) {
    return unavailable;
  }
  return sats(state.balance.amount);
};

export type NwcBalanceRead = (options?: { minAgeMs?: number }) => void | Promise<void>;

/**
 * One wallet read for every screen that is showing the balance. The first screen reads
 * immediately. Another screen that opens while one is already showing does not add a read.
 * The interval stops when the last screen stops.
 */
export const createNwcBalanceWatch = (
  read: NwcBalanceRead,
  intervalMs: number
): { start: () => () => void } => {
  let holders = 0;
  let timer: ReturnType<typeof setInterval> | null = null;
  return {
    start: () => {
      holders += 1;
      if (holders === 1) {
        void read({ minAgeMs: intervalMs });
        timer = setInterval(() => {
          void read();
        }, intervalMs);
      }
      return () => {
        holders -= 1;
        if (holders > 0 || timer === null) {
          return;
        }
        clearInterval(timer);
        timer = null;
      };
    },
  };
};

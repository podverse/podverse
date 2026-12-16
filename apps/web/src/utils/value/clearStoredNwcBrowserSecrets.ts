type NwcSecretStorage = Pick<Storage, 'removeItem'>;

const NWC_CONNECTION_KEY = 'podverse.nwc.connection';
const NWC_PENDING_KEY = 'podverse.nwc.pending';
const NWC_DISPLAY_KEY = 'podverse.nwc.display';

const NWC_BROWSER_SECRET_KEYS = [NWC_CONNECTION_KEY, NWC_PENDING_KEY, NWC_DISPLAY_KEY] as const;

/**
 * Deletes leftover website NWC keys. It never reads them. A spending secret must not enter
 * page memory, so this does not open a wallet client.
 */
export const clearStoredNwcBrowserSecrets = (storage?: NwcSecretStorage): void => {
  const target = storage ?? (typeof window === 'undefined' ? null : window.localStorage);
  if (target === null) {
    return;
  }
  for (const key of NWC_BROWSER_SECRET_KEYS) {
    try {
      target.removeItem(key);
    } catch {
      // A blocked store still must not be read.
    }
  }
};

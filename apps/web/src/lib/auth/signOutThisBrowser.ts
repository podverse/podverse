import { getApiRequestService } from '../../factories/apiRequestService';
import { clearAddByRSSCredentialsForSignOut } from '../../utils/addByRSS/credentialStore';
import { clearStoredNwcBrowserSecrets } from '../../utils/value/clearStoredNwcBrowserSecrets';
import { moveBrowserAfterSignOut } from './pendingSettingsNavigation';

/**
 * Clears this browser's Add by RSS credentials, deletes leftover NWC keys without reading them,
 * ends the session, and reloads.
 */
export async function signOutThisBrowser(accountIdText: string | null | undefined): Promise<void> {
  await clearAddByRSSCredentialsForSignOut(accountIdText);
  clearStoredNwcBrowserSecrets();
  try {
    await getApiRequestService().reqAuthLogout();
  } catch {
    // The cookie may already be gone.
  }
  moveBrowserAfterSignOut();
}

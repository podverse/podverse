/**
 * Where an Add by RSS feed is fetched and parsed.
 *
 * A loaded account parses on the phone when it cannot save Add by RSS on the server, and on the
 * server when it can. An authenticated session whose account snapshot has not loaded yet answers
 * `'server'`, so the phone does not fetch the feed host while that snapshot is loading. A
 * signed-out phone parses on the device. Every caller that picks between the two goes through
 * this function.
 */
import { deriveMembershipState, evaluateFeatureAccess } from '@podverse/helpers';
import type { DTOAccount } from '@podverse/helpers/dto';

export type AddByRssParsePath = 'server' | 'device';

/**
 * `'device'` when there is no account and the session is not authenticated, and when a loaded
 * account cannot save Add by RSS on the server. An authenticated session whose account snapshot
 * has not loaded yet still answers `'server'`.
 */
export const resolveAddByRssParsePath = (
  account: DTOAccount | null,
  options?: { isAuthenticated?: boolean }
): AddByRssParsePath => {
  if (account === null) {
    return options?.isAuthenticated === true ? 'server' : 'device';
  }
  return evaluateFeatureAccess('add_by_rss_add', deriveMembershipState(account)).allowed
    ? 'server'
    : 'device';
};

/**
 * The account id a phone follow stores, or null when this follow stays the signed-out user's.
 * An id is returned only when it is non-empty and the account cannot save Add by RSS on the
 * server. The phone-follow path is the only caller.
 */
export const resolveDeviceAccountIdForPhoneFollow = (params: {
  accountIdText: string | null;
  serverAddAllowed: boolean;
}): string | null => {
  if (params.serverAddAllowed) {
    return null;
  }
  if (params.accountIdText === null || params.accountIdText.length === 0) {
    return null;
  }
  return params.accountIdText;
};

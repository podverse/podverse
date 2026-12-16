import { deriveMembershipState, evaluateFeatureAccess } from '@podverse/helpers';

/** True when this account may refresh Add by RSS on the server, including an automatic first parse. */
export function addByRssServerRefreshAllowed(
  account: Parameters<typeof deriveMembershipState>[0]
): boolean {
  return evaluateFeatureAccess('add_by_rss_refresh', deriveMembershipState(account)).allowed;
}

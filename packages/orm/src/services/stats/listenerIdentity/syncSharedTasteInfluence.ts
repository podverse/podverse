import type { EntityManager } from 'typeorm';

import { AccountMembershipEnum, resolveProductMembershipDefaultsFromEnv } from '@podverse/helpers';

/**
 * Sets `influences_shared_taste` from the current membership. A taste row influences other
 * listeners' show similarity only when the account is Premium, the membership has not expired,
 * and `trackStats` is on (the per-account override, or the Premium default when the override
 * is null). Trial never influences, including when `trackStats` is forced on. A missing
 * membership status does not influence.
 *
 * `influence_updated_at` moves only when the flag changes. Score fade keeps using
 * `scores_updated_at`.
 */
const SYNC_SHARED_TASTE_INFLUENCE_SQL = `UPDATE stats_taste_profile AS taste
SET influences_shared_taste = eligible.influences,
    influence_updated_at = NOW()
FROM (
  SELECT listener.listener_id,
         COALESCE(
           status.account_membership_id = $1::int
           AND status.membership_expires_at IS NOT NULL
           AND status.membership_expires_at >= NOW()
           AND COALESCE(status.track_stats, $2::boolean),
           FALSE
         ) AS influences
  FROM listener_identity.stats_listener AS listener
  LEFT JOIN account_membership_status AS status
    ON status.account_id = listener.account_id
) AS eligible
WHERE taste.listener_id = eligible.listener_id
  AND taste.influences_shared_taste IS DISTINCT FROM eligible.influences`;

export async function syncSharedTasteInfluence(manager: EntityManager): Promise<void> {
  const premiumTrackStats = resolveProductMembershipDefaultsFromEnv().premiumTrackStats;
  await manager.query(SYNC_SHARED_TASTE_INFLUENCE_SQL, [
    AccountMembershipEnum.Premium,
    premiumTrackStats,
  ]);
}

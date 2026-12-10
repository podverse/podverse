import { useCallback } from 'react';

import type { GatedFeature } from '@podverse/helpers';

import { useAuth } from '../auth/AuthProvider';
import { useMembershipGate } from './MembershipGateProvider';
import { useAccessTier } from './useAccessTier';

/** A membership feature, or an action that only needs a signed-in account. */
export type HeaderBarGate = GatedFeature | 'signed-in';

/**
 * True means the press should stop. While the tier is unknown the action runs and the server
 * decides, so someone who just signed in is not told to sign in.
 */
export function useHeaderBarGate(gate: HeaderBarGate): () => boolean {
  const { status } = useAuth();
  const { openGate } = useMembershipGate();
  const { evaluateFeature, isTierKnown } = useAccessTier();

  return useCallback((): boolean => {
    if (gate === 'signed-in') {
      if (status === 'authenticated') {
        return false;
      }
      openGate('needs_account');
      return true;
    }
    if (!isTierKnown) {
      return false;
    }
    const access = evaluateFeature(gate);
    if (access.allowed) {
      return false;
    }
    openGate(access.reason);
    return true;
  }, [evaluateFeature, gate, isTierKnown, openGate, status]);
}

/** True means the press should stop. See `useHeaderBarGate`. */
export function useFeatureGate(feature: GatedFeature): () => boolean {
  return useHeaderBarGate(feature);
}

/** True means the press should stop. Signed out, opens the login dialog. */
export function useAccountGate(): () => boolean {
  return useHeaderBarGate('signed-in');
}

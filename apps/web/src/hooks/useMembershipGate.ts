import { useTranslations } from 'next-intl';
import { useCallback, useMemo } from 'react';

import type { AccessTier, FeatureAccess, GatedFeature } from '@podverse/helpers';
import {
  accessTierFromMembership,
  APP_ROUTES,
  deriveMembershipState,
  evaluateFeatureAccess,
} from '@podverse/helpers';

import { useAccount } from '../contexts/Account';
import { useConfig } from '../contexts/Config';
import { useModals } from '../contexts/Modals';
import type {
  Membership403FeatureContext,
  MembershipRequiredReason,
} from '../utils/membership/modalForMembership403';
import {
  getMembership403ModalProps,
  membershipRequiredModalProps,
} from '../utils/membership/modalForMembership403';

/**
 * Web membership gate. A tapped membership-only action and a membership 403 open the same dialog
 * through `modalLoginRequired`.
 *
 * - `accessTier` / `evaluateFeature` answer whether this account may do the action before a
 *   request. A caller may still keep its own login dialog.
 * - `blockUnlessMember` and `blockUnlessFeature` open that dialog when the account needs a
 *   membership or a renewal, and return true when the caller must stop. Signed out, and a
 *   `needs_account` result, return false so the caller keeps its login dialog. `accessTier`
 *   `membership` continues, including a Trial member the server may still refuse.
 * - `tryHandleMembershipGateError` opens the same dialog after a request. A lapsed Trial or
 *   Premium account gets one dialog whose button goes to the renew page. A signed-in account that
 *   is not a member and is not expired gets the premium-required dialog whose button goes to the
 *   membership page. Returns true when it opened the modal.
 *
 * Pass a `featureContext` only where the body is specific (`directory_add_by_rss`). `generic` uses
 * the shared expired or premium-required copy. A manual-refresh limit does not open a dialog.
 */
export function useMembershipGate(): {
  accessTier: AccessTier;
  evaluateFeature: (feature: GatedFeature) => FeatureAccess;
  tryHandleMembershipGateError: (
    error: unknown,
    options?: { featureContext?: Membership403FeatureContext }
  ) => boolean;
  blockUnlessMember: () => boolean;
  blockUnlessFeature: (
    feature: GatedFeature,
    featureContext?: Membership403FeatureContext
  ) => boolean;
} {
  const tMembership = useTranslations('membership');
  const { setModalLoginRequired } = useModals();
  const { loggedInAccount } = useAccount();
  const contactEmail = useConfig().public.contact.email;

  const membership = useMemo(() => deriveMembershipState(loggedInAccount), [loggedInAccount]);
  const accessTier = useMemo(() => accessTierFromMembership(membership), [membership]);

  const evaluateFeature = useCallback(
    (feature: GatedFeature): FeatureAccess => evaluateFeatureAccess(feature, membership),
    [membership]
  );

  const openMembershipDialog = useCallback(
    (reason: MembershipRequiredReason, featureContext: Membership403FeatureContext) => {
      setModalLoginRequired(
        membershipRequiredModalProps({
          reason,
          renewPath: reason === 'membership_expired' ? APP_ROUTES.MEMBERSHIP_RENEW : null,
          featureContext,
          contactEmail,
          tMembership,
        })
      );
    },
    [contactEmail, setModalLoginRequired, tMembership]
  );

  const tryHandleMembershipGateError = useCallback(
    (error: unknown, options?: { featureContext?: Membership403FeatureContext }): boolean => {
      const membershipModal = getMembership403ModalProps({
        error,
        contactEmail,
        featureContext: options?.featureContext ?? 'generic',
        tMembership,
      });
      if (membershipModal === null) {
        return false;
      }
      setModalLoginRequired(membershipModal);
      return true;
    },
    [contactEmail, setModalLoginRequired, tMembership]
  );

  const blockUnlessMember = useCallback((): boolean => {
    if (!membership.isLoggedIn) {
      return false;
    }
    if (accessTier === 'membership') {
      return false;
    }
    if (membership.isExpired) {
      openMembershipDialog('membership_expired', 'generic');
      return true;
    }
    openMembershipDialog('needs_membership', 'generic');
    return true;
  }, [accessTier, membership, openMembershipDialog]);

  const blockUnlessFeature = useCallback(
    (feature: GatedFeature, featureContext?: Membership403FeatureContext): boolean => {
      const decision = evaluateFeature(feature);
      if (decision.allowed) {
        return false;
      }
      if (decision.reason === 'needs_account') {
        return false;
      }
      if (decision.reason === 'membership_expired' || decision.reason === 'needs_membership') {
        openMembershipDialog(decision.reason, featureContext ?? 'generic');
        return true;
      }
      return false;
    },
    [evaluateFeature, openMembershipDialog]
  );

  return {
    accessTier,
    evaluateFeature,
    tryHandleMembershipGateError,
    blockUnlessMember,
    blockUnlessFeature,
  };
}

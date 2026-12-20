import type { AccessDenialReason, MembershipTier } from '@podverse/helpers';
import { membershipPurchaseAction, membershipPurchaseMessageKey } from '@podverse/helpers';

export type MembershipGateFeatureContext = 'generic' | 'directory_add_by_rss';

export type MembershipGateConfirmDestination = 'login' | 'membership' | 'renew';

/** Filled color for a gate confirm. Login and Sign Up stay primary. The other confirms use success. */
export type MembershipGateConfirmVariant = 'primary' | 'success';

export type MembershipGateMessageKeys = {
  bodyKey: string;
  titleKey: string;
};

type PurchaseLabelMembership = {
  isLoggedIn: boolean;
  tier: MembershipTier | null;
};

/** Copy for the follow-tier dialog. Close only: there is no renew path and no email action. */
export function followLimitDialogCopy(limit: number): {
  bodyKey: 'membership.follow_limit_reached';
  bodyValues: { limit: number };
  titleKey: 'membership.gate.title_limit';
} {
  return {
    bodyKey: 'membership.follow_limit_reached',
    bodyValues: { limit },
    titleKey: 'membership.gate.title_limit',
  };
}

/**
 * Reason and feature context → dialog i18n keys. Every denial has its own generic pair.
 * `needs_membership` with `directory_add_by_rss` is the one body that differs by context.
 * A lapsed Trial and a lapsed Premium share `membership_expired`.
 */
export function membershipGateMessageKeys(
  reason: AccessDenialReason,
  featureContext: MembershipGateFeatureContext = 'generic'
): MembershipGateMessageKeys {
  switch (reason) {
    case 'limit_reached':
      return {
        bodyKey: 'membership.gate.body_limit',
        titleKey: 'membership.gate.title_limit',
      };
    case 'membership_expired':
      return {
        bodyKey: 'membership.membership_expired',
        titleKey: 'membership.gate.settings_row_title',
      };
    case 'needs_account':
      return {
        bodyKey: 'membership.gate.body_needs_account',
        titleKey: 'membership.gate.title_needs_account',
      };
    case 'needs_membership':
      return {
        bodyKey:
          featureContext === 'directory_add_by_rss'
            ? 'membership.directory_add_by_rss_trial_blocked'
            : 'membership.feature_premium_only_explanation',
        titleKey: 'membership.premium_required',
      };
  }
}

/** Drops the `<mail>` and `</mail>` markers and leaves the rest of the string. */
export function stripMailTags(body: string): string {
  return body.replaceAll('<mail>', '').replaceAll('</mail>', '');
}

function purchaseLabelKey(membership: PurchaseLabelMembership): string {
  const messageKey = membershipPurchaseMessageKey(membershipPurchaseAction(membership));
  if (messageKey === 'gate.sign_up') {
    return 'authentication.sign_up';
  }
  return `membership.${messageKey}`;
}

/**
 * Confirm label on the shared gate dialog. `needs_account` is Login.
 * `membership_expired` is Extend Membership. `needs_membership` is the upgrade label.
 * `limit_reached` uses `membershipPurchaseAction`.
 */
export function membershipGateConfirmLabelKey(
  reason: AccessDenialReason,
  membership: PurchaseLabelMembership
): string {
  switch (reason) {
    case 'needs_account':
      return 'authentication.login';
    case 'membership_expired':
      return 'membership.extend_my_membership';
    case 'needs_membership':
      return 'membership.cta_upgrade_text';
    case 'limit_reached':
      return purchaseLabelKey(membership);
  }
}

/**
 * Login is primary. `membership_expired` and `needs_membership` are success.
 * `limit_reached` follows `membershipPurchaseAction`.
 */
export function membershipGateConfirmVariant(
  reason: AccessDenialReason,
  membership: PurchaseLabelMembership
): MembershipGateConfirmVariant {
  switch (reason) {
    case 'needs_account':
      return 'primary';
    case 'membership_expired':
    case 'needs_membership':
      return 'success';
    case 'limit_reached': {
      const action = membershipPurchaseAction(membership);
      if (action === 'buy' || action === 'extend') {
        return 'success';
      }
      return 'primary';
    }
  }
}

export function membershipGateConfirmTestID(reason: AccessDenialReason): string {
  switch (reason) {
    case 'needs_account':
      return 'premium-gate-login';
    case 'limit_reached':
    case 'membership_expired':
    case 'needs_membership':
      return 'premium-gate-renew';
  }
}

/** Where the confirm button goes: Login, the Membership screen, or Extend Membership. */
export function membershipGateConfirmDestination(
  reason: AccessDenialReason
): MembershipGateConfirmDestination {
  switch (reason) {
    case 'needs_account':
      return 'login';
    case 'membership_expired':
      return 'renew';
    case 'limit_reached':
    case 'needs_membership':
      return 'membership';
  }
}

/** Primary action on the inline notice. Same labels as the dialog. */
export function membershipGateNoticeActionKey(
  reason: AccessDenialReason,
  membership: PurchaseLabelMembership
): string {
  return membershipGateConfirmLabelKey(reason, membership);
}

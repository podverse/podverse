import { describe, expect, it } from 'vitest';

import type { AccessDenialReason, MembershipTier } from '@podverse/helpers';

import {
  followLimitDialogCopy,
  membershipGateConfirmDestination,
  membershipGateConfirmLabelKey,
  membershipGateConfirmTestID,
  membershipGateConfirmVariant,
  type MembershipGateFeatureContext,
  membershipGateMessageKeys,
  membershipGateNoticeActionKey,
  stripMailTags,
} from './membershipGateCopy';

const REASONS: AccessDenialReason[] = [
  'limit_reached',
  'membership_expired',
  'needs_account',
  'needs_membership',
];

const FEATURE_CONTEXTS: MembershipGateFeatureContext[] = ['generic', 'directory_add_by_rss'];

const signedOut = { isLoggedIn: false, tier: null };
const nullTier = { isLoggedIn: true, tier: null };
const trial: { isLoggedIn: true; tier: MembershipTier } = { isLoggedIn: true, tier: 'trial' };
const premium: { isLoggedIn: true; tier: MembershipTier } = { isLoggedIn: true, tier: 'premium' };

describe('followLimitDialogCopy', () => {
  it('asks for the follow-limit sentence and no renew action', () => {
    expect(followLimitDialogCopy(500)).toEqual({
      bodyKey: 'membership.follow_limit_reached',
      bodyValues: { limit: 500 },
      titleKey: 'membership.gate.title_limit',
    });
  });
});

describe('membershipGateMessageKeys', () => {
  it('uses one expired dialog for trial, premium, and a null tier', () => {
    for (const featureContext of FEATURE_CONTEXTS) {
      expect(membershipGateMessageKeys('membership_expired', featureContext)).toEqual({
        bodyKey: 'membership.membership_expired',
        titleKey: 'membership.gate.settings_row_title',
      });
    }

    for (const membership of [signedOut, nullTier, trial, premium]) {
      expect(membershipGateConfirmLabelKey('membership_expired', membership)).toBe(
        'membership.extend_my_membership'
      );
      expect(membershipGateConfirmLabelKey('membership_expired', membership)).not.toBe(
        'membership.buy_membership'
      );
      expect(membershipGateNoticeActionKey('membership_expired', membership)).toBe(
        'membership.extend_my_membership'
      );
      expect(membershipGateConfirmDestination('membership_expired')).toBe('renew');
      expect(membershipGateConfirmVariant('membership_expired', membership)).toBe('success');
    }
  });

  it('uses the upgrade dialog for needs_membership', () => {
    expect(membershipGateMessageKeys('needs_membership', 'generic')).toEqual({
      bodyKey: 'membership.feature_premium_only_explanation',
      titleKey: 'membership.premium_required',
    });

    for (const membership of [trial, premium]) {
      expect(membershipGateConfirmLabelKey('needs_membership', membership)).toBe(
        'membership.cta_upgrade_text'
      );
      expect(membershipGateNoticeActionKey('needs_membership', membership)).toBe(
        'membership.cta_upgrade_text'
      );
      expect(membershipGateConfirmDestination('needs_membership')).toBe('membership');
      expect(membershipGateConfirmVariant('needs_membership', membership)).toBe('success');
    }
  });

  it('uses the directory sentence only as the needs_membership body', () => {
    const generic = membershipGateMessageKeys('needs_membership', 'generic');
    const directory = membershipGateMessageKeys('needs_membership', 'directory_add_by_rss');
    expect(directory.titleKey).toBe(generic.titleKey);
    expect(directory.bodyKey).toBe('membership.directory_add_by_rss_trial_blocked');
    expect(membershipGateConfirmLabelKey('needs_membership', trial)).toBe(
      membershipGateConfirmLabelKey('needs_membership', premium)
    );
    expect(membershipGateConfirmLabelKey('needs_membership', trial)).toBe(
      'membership.cta_upgrade_text'
    );
    expect(membershipGateConfirmDestination('needs_membership')).toBe('membership');
  });

  it('gives each denial its own generic title and body', () => {
    const titles = REASONS.map((reason) => membershipGateMessageKeys(reason).titleKey);
    const bodies = REASONS.map((reason) => membershipGateMessageKeys(reason).bodyKey);
    expect(new Set(titles).size).toBe(REASONS.length);
    expect(new Set(bodies).size).toBe(REASONS.length);

    for (const reason of REASONS) {
      const genericKeys = membershipGateMessageKeys(reason, 'generic');
      const directoryKeys = membershipGateMessageKeys(reason, 'directory_add_by_rss');
      expect(directoryKeys.titleKey).toBe(genericKeys.titleKey);
      if (reason === 'needs_membership') {
        expect(directoryKeys.bodyKey).toBe('membership.directory_add_by_rss_trial_blocked');
      } else {
        expect(directoryKeys.bodyKey).toBe(genericKeys.bodyKey);
      }
    }
  });
});

describe('stripMailTags', () => {
  it('removes the mail markers and leaves the address', () => {
    expect(stripMailTags('email <mail>person@example.com</mail> please')).toBe(
      'email person@example.com please'
    );
    expect(stripMailTags('no markers')).toBe('no markers');
  });
});

describe('membershipGateConfirmDestination', () => {
  it('sends each denial to its screen', () => {
    expect(membershipGateConfirmDestination('needs_account')).toBe('login');
    expect(membershipGateConfirmDestination('limit_reached')).toBe('membership');
    expect(membershipGateConfirmDestination('membership_expired')).toBe('renew');
    expect(membershipGateConfirmDestination('needs_membership')).toBe('membership');
  });
});

describe('membershipGateConfirmLabelKey', () => {
  it('uses login only for needs_account', () => {
    expect(membershipGateConfirmLabelKey('needs_account', signedOut)).toBe('authentication.login');
    expect(membershipGateConfirmLabelKey('needs_account', premium)).toBe('authentication.login');
  });

  it('keeps the purchase label on limit_reached', () => {
    expect(membershipGateConfirmLabelKey('limit_reached', signedOut)).toBe(
      'authentication.sign_up'
    );
    expect(membershipGateConfirmLabelKey('limit_reached', premium)).toBe(
      'membership.extend_my_membership'
    );
    expect(membershipGateConfirmLabelKey('limit_reached', trial)).toBe('membership.buy_membership');
  });
});

describe('membershipGateConfirmVariant', () => {
  it('uses primary for Login and Sign Up, and success for the membership confirms', () => {
    expect(membershipGateConfirmVariant('needs_account', signedOut)).toBe('primary');
    expect(membershipGateConfirmVariant('needs_account', premium)).toBe('primary');
    expect(membershipGateConfirmVariant('limit_reached', signedOut)).toBe('primary');
    expect(membershipGateConfirmVariant('limit_reached', premium)).toBe('success');
    expect(membershipGateConfirmVariant('membership_expired', premium)).toBe('success');
    expect(membershipGateConfirmVariant('membership_expired', trial)).toBe('success');
    expect(membershipGateConfirmVariant('membership_expired', nullTier)).toBe('success');
    expect(membershipGateConfirmVariant('needs_membership', premium)).toBe('success');
    expect(membershipGateConfirmVariant('needs_membership', trial)).toBe('success');
  });
});

describe('membershipGateConfirmTestID', () => {
  it('uses the login test id only for needs_account', () => {
    expect(membershipGateConfirmTestID('needs_account')).toBe('premium-gate-login');
    expect(membershipGateConfirmTestID('needs_membership')).toBe('premium-gate-renew');
    expect(membershipGateConfirmTestID('membership_expired')).toBe('premium-gate-renew');
    expect(membershipGateConfirmTestID('limit_reached')).toBe('premium-gate-renew');
  });
});

describe('membershipGateNoticeActionKey', () => {
  it('uses the same labels as the dialog', () => {
    expect(membershipGateNoticeActionKey('needs_account', signedOut)).toBe('authentication.login');
    expect(membershipGateNoticeActionKey('membership_expired', premium)).toBe(
      'membership.extend_my_membership'
    );
    expect(membershipGateNoticeActionKey('membership_expired', trial)).toBe(
      'membership.extend_my_membership'
    );
    expect(membershipGateNoticeActionKey('needs_membership', trial)).toBe(
      'membership.cta_upgrade_text'
    );
    expect(membershipGateNoticeActionKey('limit_reached', premium)).toBe(
      'membership.extend_my_membership'
    );
    expect(membershipGateNoticeActionKey('limit_reached', signedOut)).toBe(
      'authentication.sign_up'
    );
  });
});

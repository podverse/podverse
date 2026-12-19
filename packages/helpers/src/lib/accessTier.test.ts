import { describe, expect, it } from 'vitest';

import type { GatedFeature } from './accessTier.js';
import {
  accessTierFromMembership,
  accessTierSatisfies,
  evaluateFeatureAccess,
  FEATURE_REQUIRED_TIER,
} from './accessTier.js';
import type { MembershipState } from './accountMembership.js';

const ANONYMOUS: MembershipState = {
  isLoggedIn: false,
  isMember: false,
  isExpired: false,
  tier: null,
  expiresAt: null,
};

const ACCOUNT: MembershipState = {
  isLoggedIn: true,
  isMember: false,
  isExpired: false,
  tier: null,
  expiresAt: null,
};

const MEMBER: MembershipState = {
  isLoggedIn: true,
  isMember: true,
  isExpired: false,
  tier: 'premium',
  expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
};

const LAPSED: MembershipState = {
  isLoggedIn: true,
  isMember: false,
  isExpired: true,
  tier: 'premium',
  expiresAt: new Date(Date.now() - 86_400_000).toISOString(),
};

describe('accessTierFromMembership', () => {
  it('maps the four account states onto three tiers', () => {
    expect(accessTierFromMembership(ANONYMOUS)).toBe('anonymous');
    expect(accessTierFromMembership(ACCOUNT)).toBe('account');
    expect(accessTierFromMembership(MEMBER)).toBe('membership');
  });

  it('treats a lapsed member as account tier, not a fourth state', () => {
    expect(accessTierFromMembership(LAPSED)).toBe('account');
  });
});

describe('accessTierSatisfies', () => {
  it('is satisfied by an equal or higher tier', () => {
    expect(accessTierSatisfies('membership', 'anonymous')).toBe(true);
    expect(accessTierSatisfies('account', 'account')).toBe(true);
    expect(accessTierSatisfies('anonymous', 'anonymous')).toBe(true);
  });

  it('is not satisfied by a lower tier', () => {
    expect(accessTierSatisfies('anonymous', 'account')).toBe(false);
    expect(accessTierSatisfies('account', 'membership')).toBe(false);
  });
});

const ANONYMOUS_FEATURES: GatedFeature[] = [
  'add_by_rss_view',
  'downloads',
  'auto_download',
  'offline_playback',
  'queue_history_local',
  'seen_state_local',
  'subscribe_local',
  'subscription_list',
  'unsubscribe',
];

const MEMBERSHIP_FEATURES: GatedFeature[] = [
  'add_by_rss_add',
  'add_by_rss_refresh',
  'auto_download_push',
  'clip_authoring',
  'directory_add_by_rss',
  'notifications',
  'queue_history_sync',
];

const ACCOUNT_FEATURES: GatedFeature[] = [
  'seen_state_sync',
  'subscribe_sync',
  'follow_person',
  'follow_playlist',
  'follow_account',
  'boost',
];

describe('evaluateFeatureAccess', () => {
  it('allows every anonymous-tier capability with no account at all', () => {
    for (const feature of ANONYMOUS_FEATURES) {
      expect(evaluateFeatureAccess(feature, ANONYMOUS)).toEqual({ allowed: true });
    }
  });

  it('never gates unsubscribing, in any state', () => {
    for (const membership of [ANONYMOUS, ACCOUNT, MEMBER, LAPSED]) {
      expect(evaluateFeatureAccess('unsubscribe', membership).allowed).toBe(true);
    }
  });

  it('tells a signed-out user to sign in rather than to buy a membership', () => {
    for (const feature of MEMBERSHIP_FEATURES) {
      expect(evaluateFeatureAccess(feature, ANONYMOUS)).toEqual({
        allowed: false,
        reason: 'needs_account',
        requiredTier: 'membership',
      });
    }
  });

  it('distinguishes never-had-a-membership from lapsed', () => {
    expect(evaluateFeatureAccess('add_by_rss_add', ACCOUNT)).toEqual({
      allowed: false,
      reason: 'needs_membership',
      requiredTier: 'membership',
    });

    expect(evaluateFeatureAccess('add_by_rss_add', LAPSED)).toEqual({
      allowed: false,
      reason: 'membership_expired',
      requiredTier: 'membership',
    });
  });

  it('gates clip authoring by account and active membership', () => {
    expect(evaluateFeatureAccess('clip_authoring', ANONYMOUS)).toEqual({
      allowed: false,
      reason: 'needs_account',
      requiredTier: 'membership',
    });
    expect(evaluateFeatureAccess('clip_authoring', LAPSED)).toEqual({
      allowed: false,
      reason: 'membership_expired',
      requiredTier: 'membership',
    });
  });

  it('allows every membership-tier capability to a valid member', () => {
    for (const feature of MEMBERSHIP_FEATURES) {
      expect(evaluateFeatureAccess(feature, MEMBER)).toEqual({ allowed: true });
    }
  });

  it('gates seen sync, synced subscribe, and follows at account tier, so signing in is enough', () => {
    for (const feature of ACCOUNT_FEATURES) {
      expect(evaluateFeatureAccess(feature, ANONYMOUS)).toEqual({
        allowed: false,
        reason: 'needs_account',
        requiredTier: 'account',
      });
      expect(evaluateFeatureAccess(feature, ACCOUNT)).toEqual({ allowed: true });
      expect(evaluateFeatureAccess(feature, LAPSED)).toEqual({ allowed: true });
      expect(evaluateFeatureAccess(feature, MEMBER)).toEqual({ allowed: true });
    }
  });

  it('keeps cross-device listening behind an active membership', () => {
    expect(evaluateFeatureAccess('queue_history_sync', LAPSED)).toEqual({
      allowed: false,
      reason: 'membership_expired',
      requiredTier: 'membership',
    });
    expect(evaluateFeatureAccess('queue_history_sync', ACCOUNT)).toEqual({
      allowed: false,
      reason: 'needs_membership',
      requiredTier: 'membership',
    });
    expect(evaluateFeatureAccess('queue_history_sync', MEMBER)).toEqual({ allowed: true });
  });

  it('keeps directory add by RSS at membership as the client floor', () => {
    expect(MEMBERSHIP_FEATURES).toContain('directory_add_by_rss');
    expect(evaluateFeatureAccess('directory_add_by_rss', LAPSED).allowed).toBe(false);
    expect(evaluateFeatureAccess('directory_add_by_rss', MEMBER)).toEqual({ allowed: true });
  });

  it('never gives a signed-in account a stricter answer than a signed-out user', () => {
    for (const feature of [...ANONYMOUS_FEATURES, ...ACCOUNT_FEATURES, ...MEMBERSHIP_FEATURES]) {
      if (evaluateFeatureAccess(feature, ANONYMOUS).allowed) {
        expect(evaluateFeatureAccess(feature, ACCOUNT).allowed).toBe(true);
        expect(evaluateFeatureAccess(feature, LAPSED).allowed).toBe(true);
      }
    }
  });

  it('gates boost at account tier, so any signed-in account can boost', () => {
    expect(evaluateFeatureAccess('boost', ANONYMOUS)).toEqual({
      allowed: false,
      reason: 'needs_account',
      requiredTier: 'account',
    });
    expect(evaluateFeatureAccess('boost', ACCOUNT).allowed).toBe(true);
    expect(evaluateFeatureAccess('boost', LAPSED).allowed).toBe(true);
    expect(evaluateFeatureAccess('boost', MEMBER).allowed).toBe(true);
    expect(FEATURE_REQUIRED_TIER.boost).toBe('account');
  });

  it('leaves a lapsed member a working app', () => {
    for (const feature of ANONYMOUS_FEATURES) {
      expect(evaluateFeatureAccess(feature, LAPSED).allowed).toBe(true);
    }
    expect(evaluateFeatureAccess('add_by_rss_view', LAPSED).allowed).toBe(true);
    expect(evaluateFeatureAccess('add_by_rss_refresh', LAPSED).allowed).toBe(false);
    expect(evaluateFeatureAccess('add_by_rss_add', LAPSED).allowed).toBe(false);
  });

  it('classifies every declared feature, so a new one cannot land untested', () => {
    const declared: string[] = Object.keys(FEATURE_REQUIRED_TIER).sort();
    const covered: string[] = [
      ...ANONYMOUS_FEATURES,
      ...MEMBERSHIP_FEATURES,
      ...ACCOUNT_FEATURES,
    ].sort();

    expect(covered).toEqual(declared);
  });
});

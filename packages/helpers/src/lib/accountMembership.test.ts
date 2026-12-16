import { describe, expect, it, vi } from 'vitest';

import type { DTOAccount, DTOAccountMembershipStatus } from '../dtos/index.js';
import type { MembershipState } from './accountMembership.js';
import {
  AccountMembershipEnum,
  deriveMembershipState,
  getMembershipExpiryDismissalKey,
  getMembershipExpiryNotice,
  hasValidMembership,
  isMembershipExpiredAt,
  isMembershipExpiredNoticeDismissed,
  MEMBERSHIP_EXPIRED_REMINDER_INTERVAL_MS,
  MEMBERSHIP_EXPIRY_WARNING_DAYS,
  membershipExpiredDismissalStoredValue,
  membershipPurchaseAction,
  membershipPurchaseMessageKey,
} from './accountMembership.js';
import { ONE_DAY_MS } from './timeConstants.js';

describe('isMembershipExpiredAt', () => {
  it('returns false for null and undefined', () => {
    expect(isMembershipExpiredAt(null)).toBe(false);
    expect(isMembershipExpiredAt(undefined)).toBe(false);
  });

  it('returns true when the expiry is strictly before now', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-01T12:00:00.000Z'));
    expect(isMembershipExpiredAt('2026-05-01T12:00:00.000Z')).toBe(true);
    vi.useRealTimers();
  });

  it('returns false when the expiry is at or after now', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-01T12:00:00.000Z'));
    expect(isMembershipExpiredAt('2026-06-01T12:00:00.000Z')).toBe(false);
    expect(isMembershipExpiredAt('2026-07-01T12:00:00.000Z')).toBe(false);
    vi.useRealTimers();
  });

  it('aligns with hasValidMembership for a status object', () => {
    const past = '2020-01-01T00:00:00.000Z';
    const future = '2099-01-01T00:00:00.000Z';
    expect(isMembershipExpiredAt(past)).toBe(!hasValidMembership({ membership_expires_at: past }));
    expect(isMembershipExpiredAt(future)).toBe(
      !hasValidMembership({ membership_expires_at: future })
    );
  });
});

const FUTURE = new Date(Date.now() + 86_400_000).toISOString();
const PAST = new Date(Date.now() - 86_400_000).toISOString();

const makeStatus = (
  overrides: Partial<DTOAccountMembershipStatus>
): DTOAccountMembershipStatus => ({
  id: 1,
  account_id: 1,
  account_membership_id: AccountMembershipEnum.Premium,
  membership_expires_at: null,
  billing_cadence: null,
  last_extension_idempotency_key: null,
  allow_directory_add_by_rss: null,
  max_add_by_rss_feeds: null,
  max_manual_refreshes_per_hour: null,
  track_stats: null,
  allow_notifications: null,
  ...overrides,
});

const makeAccount = (status?: DTOAccountMembershipStatus): DTOAccount => ({
  id: 1,
  id_text: 'acct-1',
  verified: true,
  ...(status !== undefined ? { account_membership_status: status } : {}),
});

describe('deriveMembershipState', () => {
  it('returns the logged-out state for a null account', () => {
    expect(deriveMembershipState(null)).toEqual({
      isLoggedIn: false,
      isMember: false,
      isExpired: false,
      tier: null,
      expiresAt: null,
    });
  });

  it('reports a valid premium membership', () => {
    const state = deriveMembershipState(
      makeAccount(
        makeStatus({
          account_membership_id: AccountMembershipEnum.Premium,
          membership_expires_at: FUTURE,
        })
      )
    );

    expect(state).toEqual({
      isLoggedIn: true,
      isMember: true,
      isExpired: false,
      tier: 'premium',
      expiresAt: FUTURE,
    });
  });

  it('reports an expired premium membership', () => {
    const state = deriveMembershipState(
      makeAccount(
        makeStatus({
          account_membership_id: AccountMembershipEnum.Premium,
          membership_expires_at: PAST,
        })
      )
    );

    expect(state.isLoggedIn).toBe(true);
    expect(state.isMember).toBe(false);
    expect(state.isExpired).toBe(true);
    expect(state.tier).toBe('premium');
    expect(state.expiresAt).toBe(PAST);
  });

  it('reports a valid trial membership', () => {
    const state = deriveMembershipState(
      makeAccount(
        makeStatus({
          account_membership_id: AccountMembershipEnum.Trial,
          membership_expires_at: FUTURE,
        })
      )
    );

    expect(state.isMember).toBe(true);
    expect(state.isExpired).toBe(false);
    expect(state.tier).toBe('trial');
  });

  it('treats a null expiry as not-a-member and not-expired', () => {
    const state = deriveMembershipState(
      makeAccount(
        makeStatus({
          account_membership_id: AccountMembershipEnum.Trial,
          membership_expires_at: null,
        })
      )
    );

    expect(state.isMember).toBe(false);
    expect(state.isExpired).toBe(false);
    expect(state.tier).toBe('trial');
    expect(state.expiresAt).toBeNull();
  });

  it('handles a logged-in account with no membership status', () => {
    const state = deriveMembershipState(makeAccount());

    expect(state).toEqual({
      isLoggedIn: true,
      isMember: false,
      isExpired: false,
      tier: null,
      expiresAt: null,
    });
  });

  it('reads the tier from a populated account_membership.id (web SSR shape)', () => {
    const state = deriveMembershipState({
      account_membership_status: {
        account_membership: { id: AccountMembershipEnum.Premium },
        membership_expires_at: FUTURE,
      },
    });

    expect(state.tier).toBe('premium');
    expect(state.isMember).toBe(true);
    expect(state.expiresAt).toBe(FUTURE);
  });
});

describe('membershipPurchaseAction', () => {
  const state = (tier: MembershipState['tier'], isExpired: boolean): MembershipState => ({
    isLoggedIn: true,
    isMember: !isExpired && tier !== null,
    isExpired,
    tier,
    expiresAt: isExpired ? PAST : FUTURE,
  });

  it('is sign-up when signed out', () => {
    expect(
      membershipPurchaseAction({
        isLoggedIn: false,
        isMember: false,
        isExpired: false,
        tier: null,
        expiresAt: null,
      })
    ).toBe('sign_up');
    expect(membershipPurchaseMessageKey('sign_up')).toBe('gate.sign_up');
  });

  it('is extend for premium, including an expired premium membership', () => {
    expect(membershipPurchaseAction(state('premium', false))).toBe('extend');
    expect(membershipPurchaseAction(state('premium', true))).toBe('extend');
    expect(membershipPurchaseMessageKey('extend')).toBe('extend_my_membership');
  });

  it('is buy for trial, an expired trial, and a signed-in account with no tier', () => {
    expect(membershipPurchaseAction(state('trial', false))).toBe('buy');
    expect(membershipPurchaseAction(state('trial', true))).toBe('buy');
    expect(membershipPurchaseAction(state(null, true))).toBe('buy');
    expect(membershipPurchaseMessageKey('buy')).toBe('buy_membership');
  });
});

describe('getMembershipExpiryNotice', () => {
  const NOW = new Date('2026-06-01T12:00:00.000Z');

  const member = (expiresAt: string | null): MembershipState => ({
    isLoggedIn: true,
    isMember: true,
    isExpired: false,
    tier: 'premium',
    expiresAt,
  });

  it('says nothing for a signed-out user', () => {
    const state: MembershipState = {
      isLoggedIn: false,
      isMember: false,
      isExpired: false,
      tier: null,
      expiresAt: null,
    };

    expect(getMembershipExpiryNotice(state, NOW)).toEqual({ status: 'none', daysRemaining: null });
  });

  it('says nothing when there is no expiry to count down to', () => {
    expect(getMembershipExpiryNotice(member(null), NOW)).toEqual({
      status: 'none',
      daysRemaining: null,
    });
  });

  it('stays quiet outside the warning window but still reports the days', () => {
    const notice = getMembershipExpiryNotice(member('2026-07-15T12:00:00.000Z'), NOW);

    expect(notice.status).toBe('none');
    expect(notice.daysRemaining).toBe(44);
  });

  it('warns inside the window', () => {
    expect(getMembershipExpiryNotice(member('2026-06-08T12:00:00.000Z'), NOW)).toEqual({
      status: 'expiring_soon',
      daysRemaining: 7,
    });
  });

  it('warns on the boundary day rather than one day late', () => {
    const boundary = new Date(NOW.getTime() + MEMBERSHIP_EXPIRY_WARNING_DAYS * 24 * 60 * 60 * 1000);

    expect(getMembershipExpiryNotice(member(boundary.toISOString()), NOW)).toEqual({
      status: 'expiring_soon',
      daysRemaining: MEMBERSHIP_EXPIRY_WARNING_DAYS,
    });
  });

  it('reports expired once the moment has passed, not expiring_soon', () => {
    expect(getMembershipExpiryNotice(member('2026-05-31T12:00:00.000Z'), NOW)).toEqual({
      status: 'expired',
      daysRemaining: 0,
    });
  });

  it('treats an unparseable expiry as no notice rather than throwing', () => {
    expect(getMembershipExpiryNotice(member('not-a-date'), NOW)).toEqual({
      status: 'none',
      daysRemaining: null,
    });
  });
});

describe('getMembershipExpiryDismissalKey', () => {
  it('returns null for none and expired notices', () => {
    expect(
      getMembershipExpiryDismissalKey(
        { status: 'none', daysRemaining: null },
        '2026-06-08T00:00:00.000Z'
      )
    ).toBeNull();
    expect(
      getMembershipExpiryDismissalKey(
        { status: 'expired', daysRemaining: 0 },
        '2026-06-08T00:00:00.000Z'
      )
    ).toBeNull();
  });

  it('returns an expiry-scoped key for expiring notices', () => {
    expect(
      getMembershipExpiryDismissalKey(
        { status: 'expiring_soon', daysRemaining: 3 },
        '2026-06-08T00:00:00.000Z'
      )
    ).toBe('expiring_soon:2026-06-08T00:00:00.000Z');
  });

  it('returns null when the expiring notice has no expiry timestamp', () => {
    expect(
      getMembershipExpiryDismissalKey({ status: 'expiring_soon', daysRemaining: 3 }, null)
    ).toBeNull();
  });

  it('returns null when the expiring notice has an invalid expiry timestamp', () => {
    expect(
      getMembershipExpiryDismissalKey({ status: 'expiring_soon', daysRemaining: 3 }, 'not-a-date')
    ).toBeNull();
  });
});

describe('isMembershipExpiredNoticeDismissed', () => {
  const now = new Date('2026-06-08T12:00:00.000Z');

  it('stores the dismiss instant after the expired prefix', () => {
    expect(membershipExpiredDismissalStoredValue(now)).toBe('expired:2026-06-08T12:00:00.000Z');
  });

  it('stays dismissed from that instant until just before the week ends', () => {
    const stored = membershipExpiredDismissalStoredValue(now);

    expect(isMembershipExpiredNoticeDismissed(stored, now)).toBe(true);
    expect(
      isMembershipExpiredNoticeDismissed(
        stored,
        new Date(now.getTime() + MEMBERSHIP_EXPIRED_REMINDER_INTERVAL_MS - 1)
      )
    ).toBe(true);
  });

  it('is back at the end of the week and eight days later', () => {
    const stored = membershipExpiredDismissalStoredValue(now);

    expect(
      isMembershipExpiredNoticeDismissed(
        stored,
        new Date(now.getTime() + MEMBERSHIP_EXPIRED_REMINDER_INTERVAL_MS)
      )
    ).toBe(false);
    expect(
      isMembershipExpiredNoticeDismissed(stored, new Date(now.getTime() + 8 * ONE_DAY_MS))
    ).toBe(false);
  });

  it('ignores a dismiss instant in the future', () => {
    const stored = membershipExpiredDismissalStoredValue(new Date(now.getTime() + 60 * 1000));

    expect(isMembershipExpiredNoticeDismissed(stored, now)).toBe(false);
  });

  it('ignores an expiring-soon key, an empty value, and a bad date', () => {
    expect(isMembershipExpiredNoticeDismissed('expiring_soon:2026-06-08T00:00:00.000Z', now)).toBe(
      false
    );
    expect(isMembershipExpiredNoticeDismissed(null, now)).toBe(false);
    expect(isMembershipExpiredNoticeDismissed('', now)).toBe(false);
    expect(isMembershipExpiredNoticeDismissed('expired:not-a-date', now)).toBe(false);
  });
});

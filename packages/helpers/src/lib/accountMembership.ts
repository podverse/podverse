import { ONE_DAY_MS } from './timeConstants.js';

export enum AccountMembershipEnum {
  Trial = 1,
  Premium = 2,
}

type MembershipStatusLike =
  | {
      membership_expires_at?: Date | string | null;
    }
  | null
  | undefined;

/**
 * Checks if a membership status is valid and not expired.
 * A membership is valid if:
 * - The membership status exists
 * - membership_expires_at is not null
 * - membership_expires_at is in the future (>= current date)
 *
 * @param membershipStatus - The membership status object (can be null/undefined)
 * @returns true if the membership is valid and not expired, false otherwise
 */
export function hasValidMembership(membershipStatus: MembershipStatusLike): boolean {
  if (!membershipStatus || !membershipStatus.membership_expires_at) {
    return false;
  }

  const expirationDate =
    typeof membershipStatus.membership_expires_at === 'string'
      ? new Date(membershipStatus.membership_expires_at)
      : membershipStatus.membership_expires_at;

  return expirationDate >= new Date();
}

type MembershipExpiresAtInput = Date | string | null | undefined;

/**
 * True when `membership_expires_at` is set and strictly before the current instant.
 * Null/undefined means "no expiry timestamp" (not treated as expired).
 */
export function isMembershipExpiredAt(membershipExpiresAt: MembershipExpiresAtInput): boolean {
  if (membershipExpiresAt === null || membershipExpiresAt === undefined) {
    return false;
  }

  return !hasValidMembership({ membership_expires_at: membershipExpiresAt });
}

/**
 * How long before expiry the user starts being told, in days. Every surface derives this on demand
 * from the account snapshot it already holds, so warning the user costs a date comparison. See the
 * rule `no-membership-expiry-notifications`.
 */
export const MEMBERSHIP_EXPIRY_WARNING_DAYS = 14;

/** How long an expired-notice dismissal stays hidden, measured from the dismiss instant. */
export const MEMBERSHIP_EXPIRED_REMINDER_INTERVAL_MS = 7 * ONE_DAY_MS;

export type MembershipExpiryStatus = 'none' | 'expiring_soon' | 'expired';

export interface MembershipExpiryNotice {
  status: MembershipExpiryStatus;
  /** Whole days until expiry, rounded up. Null when there is no expiry to count down to. */
  daysRemaining: number | null;
}

const NO_EXPIRY_NOTICE: MembershipExpiryNotice = { status: 'none', daysRemaining: null };

/**
 * Classifies a membership as expired, expiring soon, or neither, from the snapshot the caller
 * already holds. Shared so web and mobile use one window rather than each picking a number.
 */
export function getMembershipExpiryNotice(
  membership: MembershipState,
  now: Date = new Date()
): MembershipExpiryNotice {
  if (!membership.isLoggedIn || membership.expiresAt === null) {
    return NO_EXPIRY_NOTICE;
  }

  const expiresAt = new Date(membership.expiresAt);
  if (Number.isNaN(expiresAt.getTime())) {
    return NO_EXPIRY_NOTICE;
  }

  const remainingMs = expiresAt.getTime() - now.getTime();
  if (remainingMs <= 0) {
    return { status: 'expired', daysRemaining: 0 };
  }

  const daysRemaining = Math.ceil(remainingMs / ONE_DAY_MS);
  if (daysRemaining > MEMBERSHIP_EXPIRY_WARNING_DAYS) {
    return { status: 'none', daysRemaining };
  }

  return { status: 'expiring_soon', daysRemaining };
}

const MEMBERSHIP_EXPIRED_DISMISSAL_PREFIX = 'expired:';

/** Stored form of an expired-notice dismissal: `expired:<dismissedAt>`. */
export function membershipExpiredDismissalStoredValue(dismissedAt: Date): string {
  return `${MEMBERSHIP_EXPIRED_DISMISSAL_PREFIX}${dismissedAt.toISOString()}`;
}

/**
 * True while `stored` is an expired dismissal whose instant is inside the past week.
 * A future instant, a bad date, and any other string are not a dismissal. The notice is
 * back when the elapsed time is exactly the interval.
 */
export function isMembershipExpiredNoticeDismissed(
  stored: string | null | undefined,
  now: Date
): boolean {
  if (typeof stored !== 'string' || !stored.startsWith(MEMBERSHIP_EXPIRED_DISMISSAL_PREFIX)) {
    return false;
  }

  const dismissedAt = new Date(stored.slice(MEMBERSHIP_EXPIRED_DISMISSAL_PREFIX.length));
  if (Number.isNaN(dismissedAt.getTime())) {
    return false;
  }

  const elapsed = now.getTime() - dismissedAt.getTime();
  return elapsed >= 0 && elapsed < MEMBERSHIP_EXPIRED_REMINDER_INTERVAL_MS;
}

/**
 * Equality key for an expiring-soon dismissal, or null for `none` and for `expired`.
 * An expired dismissal is `membershipExpiredDismissalStoredValue`, checked with
 * `isMembershipExpiredNoticeDismissed`, and stored in the same string field.
 */
export function getMembershipExpiryDismissalKey(
  notice: MembershipExpiryNotice,
  expiresAt: string | null
): string | null {
  if (notice.status !== 'expiring_soon') {
    return null;
  }
  const normalized = expiresAt?.trim() ?? '';
  if (normalized === '') {
    return null;
  }
  if (Number.isNaN(new Date(normalized).getTime())) {
    return null;
  }
  return `expiring_soon:${normalized}`;
}

export type MembershipTier = 'trial' | 'premium';

/** Normalized membership snapshot shared by every JS client surface (web + mobile/tablet RN). */
export interface MembershipState {
  isLoggedIn: boolean;
  isMember: boolean;
  isExpired: boolean;
  tier: MembershipTier | null;
  expiresAt: string | null;
}

// Permissive input: the DTO exposes `account_membership_id`; some SSR/populated payloads expose the
// membership id under `account_membership.id`. Accept both without a type assertion.
type MembershipStatusInput =
  | {
      account_membership_id?: number;
      account_membership?: { id?: number };
      membership_expires_at?: Date | string | null;
    }
  | null
  | undefined;

type AccountLike = { account_membership_status?: MembershipStatusInput } | null | undefined;

function tierFromMembershipId(membershipId: number | undefined): MembershipTier | null {
  if (membershipId === AccountMembershipEnum.Premium) {
    return 'premium';
  }
  if (membershipId === AccountMembershipEnum.Trial) {
    return 'trial';
  }
  return null;
}

/**
 * Pure derivation of the current user's membership state from the `/auth/me` account snapshot.
 * Shared by web and mobile so the surfaces cannot drift. Purchase labels use
 * `membershipPurchaseAction`. `isExpired` drives expiry copy and does not choose that label.
 */
export function deriveMembershipState(account: AccountLike): MembershipState {
  if (account === null || account === undefined) {
    return {
      isLoggedIn: false,
      isMember: false,
      isExpired: false,
      tier: null,
      expiresAt: null,
    };
  }

  const status = account.account_membership_status ?? null;
  const membershipId = status?.account_membership_id ?? status?.account_membership?.id;
  const rawExpiresAt = status?.membership_expires_at ?? null;

  return {
    isLoggedIn: true,
    isMember: hasValidMembership(status),
    isExpired: isMembershipExpiredAt(rawExpiresAt),
    tier: tierFromMembershipId(membershipId),
    expiresAt: typeof rawExpiresAt === 'string' ? rawExpiresAt : null,
  };
}

export type MembershipPurchaseAction = 'sign_up' | 'buy' | 'extend';

/** Catalog key under the `membership` namespace. */
export type MembershipPurchaseMessageKey =
  'buy_membership' | 'extend_my_membership' | 'gate.sign_up';

/**
 * Which purchase label an account gets. Premium, including an expired Premium membership, is
 * extend. Any other signed-in tier is buy. Signed out is sign-up. Expiry does not change the
 * result: `tier` stays `premium` after the membership expires. An account-required gate stays
 * Login and does not call this.
 */
export function membershipPurchaseAction(
  membership: Pick<MembershipState, 'isLoggedIn' | 'tier'>
): MembershipPurchaseAction {
  if (!membership.isLoggedIn) {
    return 'sign_up';
  }
  if (membership.tier === 'premium') {
    return 'extend';
  }
  return 'buy';
}

export function membershipPurchaseMessageKey(
  action: MembershipPurchaseAction
): MembershipPurchaseMessageKey {
  switch (action) {
    case 'sign_up':
      return 'gate.sign_up';
    case 'buy':
      return 'buy_membership';
    case 'extend':
      return 'extend_my_membership';
  }
}

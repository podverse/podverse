import { describe, expect, it } from 'vitest';

import { AccountMembershipEnum } from '@podverse/helpers';

import { addByRssServerRefreshAllowed } from './refreshAccess';

const futureExpiry = '2099-01-01T00:00:00.000Z';
const pastExpiry = '2000-01-01T00:00:00.000Z';

describe('addByRssServerRefreshAllowed', () => {
  it('allows a signed-in account with a valid membership', () => {
    expect(
      addByRssServerRefreshAllowed({
        account_membership_status: {
          account_membership_id: AccountMembershipEnum.Trial,
          membership_expires_at: futureExpiry,
        },
      })
    ).toBe(true);
  });

  it('refuses a signed-in account whose membership has ended', () => {
    expect(
      addByRssServerRefreshAllowed({
        account_membership_status: {
          account_membership_id: AccountMembershipEnum.Premium,
          membership_expires_at: pastExpiry,
        },
      })
    ).toBe(false);
  });

  it('refuses a signed-in account with no membership', () => {
    expect(addByRssServerRefreshAllowed({ account_membership_status: null })).toBe(false);
  });

  it('refuses a signed-out caller', () => {
    expect(addByRssServerRefreshAllowed(null)).toBe(false);
  });
});

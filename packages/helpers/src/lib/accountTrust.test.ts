import { describe, expect, it } from 'vitest';

import { AccountMembershipEnum } from './accountMembership.js';
import {
  DEFAULT_MAX_FOLLOWS,
  membershipCountsTowardPopularity,
  membershipStoresListens,
  resolveAccountEntitlements,
} from './accountTrust.js';
import { ADD_BY_RSS_FEED_LIMIT_UNLIMITED } from './addByRSS/feedLimitTier.js';

describe('resolveAccountEntitlements Add by RSS limit', () => {
  it('gives Trial and Premium the same default and lets an override win on either tier', () => {
    expect(resolveAccountEntitlements(AccountMembershipEnum.Trial, null).maxAddByRSSFeeds).toBe(
      100
    );
    expect(resolveAccountEntitlements(AccountMembershipEnum.Premium, null).maxAddByRSSFeeds).toBe(
      100
    );
    expect(
      resolveAccountEntitlements(AccountMembershipEnum.Trial, { max_add_by_rss_feeds: 7 })
        .maxAddByRSSFeeds
    ).toBe(7);
    expect(
      resolveAccountEntitlements(AccountMembershipEnum.Premium, { max_add_by_rss_feeds: 7 })
        .maxAddByRSSFeeds
    ).toBe(7);
  });

  it('resolves unlimited to the numeric default so a count comparison stays a real cap', () => {
    expect(
      resolveAccountEntitlements(AccountMembershipEnum.Trial, {
        max_add_by_rss_feeds: ADD_BY_RSS_FEED_LIMIT_UNLIMITED,
      }).maxAddByRSSFeeds
    ).toBe(100);
    expect(
      resolveAccountEntitlements(AccountMembershipEnum.Premium, {
        max_add_by_rss_feeds: ADD_BY_RSS_FEED_LIMIT_UNLIMITED,
      }).maxAddByRSSFeeds
    ).toBe(100);
  });
});

describe('shared account caps', () => {
  it('keeps the follow cap at 500 when max_follows is empty', () => {
    expect(DEFAULT_MAX_FOLLOWS).toBe(500);
  });

  it('allows directory Add by RSS only for Premium', () => {
    expect(
      resolveAccountEntitlements(AccountMembershipEnum.Trial, null).allowDirectoryAddByRSS
    ).toBe(false);
    expect(
      resolveAccountEntitlements(AccountMembershipEnum.Premium, null).allowDirectoryAddByRSS
    ).toBe(true);
  });
});

describe('listen storage and popularity', () => {
  it('stores a Trial listen for that listener and never counts it toward popularity, including when trackStats is on, and counts a Premium listen only while trackStats is on', () => {
    const rows = [
      {
        membershipId: AccountMembershipEnum.Trial,
        trackStats: false,
        stores: true,
        counts: false,
      },
      {
        membershipId: AccountMembershipEnum.Trial,
        trackStats: true,
        stores: true,
        counts: false,
      },
      {
        membershipId: AccountMembershipEnum.Premium,
        trackStats: false,
        stores: false,
        counts: false,
      },
      {
        membershipId: AccountMembershipEnum.Premium,
        trackStats: true,
        stores: true,
        counts: true,
      },
    ] as const;

    for (const row of rows) {
      expect(membershipStoresListens(row.membershipId, row.trackStats)).toBe(row.stores);
      expect(membershipCountsTowardPopularity(row.membershipId, row.trackStats)).toBe(row.counts);
    }
  });
});

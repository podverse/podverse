import { config } from '@api/config/index.js';
import type { Server } from 'http';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ProductMembershipCapDefaults } from '@podverse/helpers';
import {
  AccountMembershipEnum,
  addByRssFeedLimitReachedMessage,
  MAX_BULK_FOLLOW_CHANNELS,
  MAX_BULK_UNFOLLOW_FEEDS,
} from '@podverse/helpers';
import type { ORMContext } from '@podverse/orm';
import { AddByRssFeedLimitReachedError, BillingPriceCatalogService } from '@podverse/orm';

import {
  authHeaders,
  getBaseApiUrl,
  startTestApp,
  stopTestApp,
  TEST_USER_ACCOUNT_ID_TEXT,
  withMutedExpectedErrorLogs,
} from './helpers/index.js';

const TEST_EMAIL = 'follows-test@example.com';
const TEST_USER_ID = 1;
const TEST_ACCOUNT_ID_TEXT = 'follows-test-user';

/** A channel id the bulk mock treats as deleted, so `not_found` is reachable in tests. */
const MISSING_CHANNEL_ID_TEXT = 'channel-that-no-longer-exists';

/** Follow state backing the stateful bulk mock; reset between bulk tests. */
const bulkFollowedChannelIdTexts = new Set<string>();

const {
  followAccountMock,
  followChannelsBulkMock,
  unfollowAccountMock,
  followChannelMock,
  unfollowChannelMock,
  unfollowChannelsBulkMock,
  followPlaylistMock,
  unfollowPlaylistMock,
  followPersonMock,
  notificationPersonEnableMock,
  addOrUpdateRSSChannelMock,
  getFollowedAddByRSSChannelsMock,
  removeRSSChannelMock,
  removeRSSChannelsBulkMock,
  getAccountByIdTextMock,
  getAccountMock,
  getManyPublicMock,
  notificationChannelGetByAccountAndChannelMock,
  notificationChannelGetAllByAccountMock,
  notificationChannelCreateMock,
  notificationChannelDeleteMock,
  notificationChannelBulkEnableMock,
  notificationChannelBulkDisableMock,
  notificationChannelTypeCreateMock,
  notificationChannelTypeDeleteMock,
  notificationChannelTypeBulkSetMock,
  notificationListPaginatedMock,
  notificationCountForAccountMock,
  notificationCountUnreadMock,
  settingsNotificationGetByAccountIdMock,
  statsPopularityGetManyMock,
  statsPopularityGetManyByAccountsAndCountMock,
  followingAccountGetAllWithCountMock,
  hasFollowedAddByRSSChannelMock,
  getFollowedAddByRSSChannelCountMock,
  getFollowedChannelsMock,
} = vi.hoisted(() => ({
  followAccountMock: vi.fn(async () => {}),
  unfollowAccountMock: vi.fn(async () => {}),
  followChannelMock: vi.fn(async () => ({ channel_id: 1 })),
  // Stateful on purpose: idempotency is the point of the bulk endpoint, so the mock has to remember
  // what it already followed for a repeat submission to be a meaningful assertion.
  followChannelsBulkMock: vi.fn(async (_accountId: number, channelIdTexts: string[]) => {
    const followed = bulkFollowedChannelIdTexts;
    return channelIdTexts.map((channel_id_text) => {
      if (channel_id_text === MISSING_CHANNEL_ID_TEXT) {
        return { channel_id_text, outcome: 'not_found' as const };
      }
      if (followed.has(channel_id_text)) {
        return { channel_id_text, outcome: 'already_following' as const };
      }
      followed.add(channel_id_text);
      return { channel_id_text, outcome: 'followed' as const };
    });
  }),
  unfollowChannelMock: vi.fn(async () => {}),
  unfollowChannelsBulkMock: vi.fn(async () => {}),
  followPlaylistMock: vi.fn(async () => {}),
  unfollowPlaylistMock: vi.fn(async () => {}),
  followPersonMock: vi.fn(async () => {}),
  notificationPersonEnableMock: vi.fn(async () => {}),
  addOrUpdateRSSChannelMock: vi.fn(async () => {}),
  getFollowedAddByRSSChannelsMock: vi.fn(async () => []),
  removeRSSChannelMock: vi.fn(async () => {}),
  removeRSSChannelsBulkMock: vi.fn(async () => {}),
  getAccountByIdTextMock: vi.fn(async () => ({
    id: TEST_USER_ID,
    account_credentials: { email: TEST_EMAIL },
    account_membership_status: {
      membership_expires_at: new Date(Date.now() + 86400000 * 365),
      account_membership: { id: AccountMembershipEnum.Premium },
    },
    sharable_status: { id: 1 },
  })),
  getAccountMock: vi.fn(async () => ({
    id: TEST_USER_ID,
    id_text: TEST_USER_ACCOUNT_ID_TEXT,
    account_credentials: { email: TEST_EMAIL },
    account_membership_status: {
      membership_expires_at: new Date(Date.now() + 86400000 * 365),
      account_membership: { id: AccountMembershipEnum.Premium },
    },
    sharable_status: { id: 1 },
  })),
  getManyPublicMock: vi.fn(async () => []),
  notificationChannelGetByAccountAndChannelMock: vi.fn(async () => ({
    id: 1,
    channel_id_text: 'test-channel',
  })),
  notificationChannelGetAllByAccountMock: vi.fn(async () => []),
  notificationChannelCreateMock: vi.fn(async () => ({
    id: 1,
    channel_id_text: 'test-channel',
  })),
  notificationChannelDeleteMock: vi.fn(async () => {}),
  notificationChannelBulkEnableMock: vi.fn(async () => ({ created: 2 })),
  notificationChannelBulkDisableMock: vi.fn(async () => ({ deleted: 3 })),
  notificationChannelTypeCreateMock: vi.fn(async () => ({
    id: 1,
    channel_id_text: 'test-channel',
    type: 'new-item',
  })),
  notificationChannelTypeDeleteMock: vi.fn(async () => {}),
  notificationChannelTypeBulkSetMock: vi.fn(async () => ({ updated: 4 })),
  notificationListPaginatedMock: vi.fn(async () => []),
  notificationCountForAccountMock: vi.fn(async () => 0),
  notificationCountUnreadMock: vi.fn(async () => 0),
  settingsNotificationGetByAccountIdMock: vi.fn(async () => ({
    id: 1,
    account_settings_id: 1,
    auto_enable_on_subscribe: false,
  })),
  statsPopularityGetManyMock: vi.fn(async () => []),
  statsPopularityGetManyByAccountsAndCountMock: vi.fn(async () => []),
  followingAccountGetAllWithCountMock: vi.fn(async () => ({ results: [], count: 0 })),
  hasFollowedAddByRSSChannelMock: vi.fn(async () => false),
  getFollowedAddByRSSChannelCountMock: vi.fn(async () => 0),
  getFollowedChannelsMock: vi.fn(async () => []),
}));

vi.mock('@podverse/orm', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@podverse/orm')>();

  class MockCategoryService {
    async setCategoryCache(): Promise<void> {}
  }

  class MockAccountService {
    get = getAccountMock;
    getByIdText = getAccountByIdTextMock;
    getManyPublic = getManyPublicMock;
  }

  class MockAccountFollowingAccountService {
    followAccount = followAccountMock;
    unfollowAccount = unfollowAccountMock;
    _getAllWithCount = followingAccountGetAllWithCountMock;
    async getFollowedAccountsPrivate(): Promise<Array<{ following_account?: { id: number } }>> {
      return [];
    }
  }

  class MockAccountFollowingChannelService {
    followChannel = followChannelMock;
    followChannelsBulk = followChannelsBulkMock;
    unfollowChannel = unfollowChannelMock;
    unfollowChannelsBulk = unfollowChannelsBulkMock;
    getFollowedChannels = getFollowedChannelsMock;
  }

  class MockAccountFollowingPlaylistService {
    followPlaylist = followPlaylistMock;
    unfollowPlaylist = unfollowPlaylistMock;
  }

  class MockAccountFollowingPersonService {
    followPerson = followPersonMock;
  }

  class MockAccountNotificationPersonService {
    enable = notificationPersonEnableMock;
  }

  class MockAccountFollowingAddByRSSChannelService {
    addOrUpdateRSSChannel = addOrUpdateRSSChannelMock;
    getFollowedAddByRSSChannels = getFollowedAddByRSSChannelsMock;
    removeRSSChannel = removeRSSChannelMock;
    removeRSSChannelsBulk = removeRSSChannelsBulkMock;
    hasFollowedAddByRSSChannel = hasFollowedAddByRSSChannelMock;
    getFollowedAddByRSSChannelCount = getFollowedAddByRSSChannelCountMock;
  }

  class MockAccountNotificationChannelService {
    getByAccountIdAndChannelIdText = notificationChannelGetByAccountAndChannelMock;
    getAllByAccountId = notificationChannelGetAllByAccountMock;
    create = notificationChannelCreateMock;
    delete = notificationChannelDeleteMock;
    enableForAllFollowedChannels = notificationChannelBulkEnableMock;
    disableAll = notificationChannelBulkDisableMock;
  }

  class MockAccountNotificationChannelTypeService {
    create = notificationChannelTypeCreateMock;
    delete = notificationChannelTypeDeleteMock;
    setTypeForAllChannels = notificationChannelTypeBulkSetMock;
  }

  class MockAccountNotificationService {
    listPaginatedForAccount = notificationListPaginatedMock;
    countForAccount = notificationCountForAccountMock;
    countUnread = notificationCountUnreadMock;
    // The account event stream hub calls these on the same service.
    async listForAccountAfterId() {
      return [];
    }
    async getManyByIdsForAccount() {
      return [];
    }
    async getMaxIdForAccount() {
      return null;
    }
  }

  class MockAccountSettingsNotificationService {
    getByAccountId = settingsNotificationGetByAccountIdMock;
  }

  class MockStatsPopularityAccountService {
    getMany = statsPopularityGetManyMock;
    getManyByAccountsAndCount = statsPopularityGetManyByAccountsAndCountMock;
  }

  return {
    ...actual,
    CategoryService: MockCategoryService,
    AccountService: MockAccountService,
    AccountFollowingAccountService: MockAccountFollowingAccountService,
    AccountFollowingChannelService: MockAccountFollowingChannelService,
    AccountFollowingPlaylistService: MockAccountFollowingPlaylistService,
    AccountFollowingPersonService: MockAccountFollowingPersonService,
    AccountFollowingAddByRSSChannelService: MockAccountFollowingAddByRSSChannelService,
    AccountNotificationChannelService: MockAccountNotificationChannelService,
    AccountNotificationPersonService: MockAccountNotificationPersonService,
    AccountNotificationChannelTypeService: MockAccountNotificationChannelTypeService,
    AccountNotificationService: MockAccountNotificationService,
    AccountSettingsNotificationService: MockAccountSettingsNotificationService,
    StatsPopularityAccountService: MockStatsPopularityAccountService,
  };
});

let accountBase: string;

const capDefaults: ProductMembershipCapDefaults = {
  maxAddByRSSFeeds: 1000,
  premiumAllowDirectoryAddByRSS: true,
  premiumAllowNotifications: true,
  premiumMaxManualRefreshesPerHour: 1000,
  premiumTrackStats: true,
  trialAllowDirectoryAddByRSS: true,
  trialAllowNotifications: true,
  trialMaxManualRefreshesPerHour: 1000,
  trialTrackStats: true,
};

/**
 * Runs `send` while every account load sees an expired Premium membership. The session gate and
 * the follow's own Taste Profile and notification checks each load the account, so a one-shot
 * value would let the later loads see a valid membership.
 */
async function withExpiredMembership<T>(send: () => Promise<T>): Promise<T> {
  getAccountMock.mockImplementation(async () => ({
    id: TEST_USER_ID,
    id_text: TEST_USER_ACCOUNT_ID_TEXT,
    account_credentials: { email: TEST_EMAIL },
    account_membership_status: {
      membership_expires_at: new Date(Date.now() - 86400000),
      account_membership: { id: AccountMembershipEnum.Premium },
    },
    sharable_status: { id: 1 },
  }));
  try {
    return await send();
  } finally {
    getAccountMock.mockReset();
  }
}

describe('account follows and notification routes', () => {
  let server: Server | undefined;
  let ormContext: ORMContext | undefined;
  let app: import('express').Express;

  beforeAll(async () => {
    const result = await startTestApp();
    app = result.app;
    server = result.server;
    ormContext = result.ormContext;
    accountBase = (await getBaseApiUrl()) + '/account';
  }, 30000);

  afterAll(async () => {
    await stopTestApp(server, ormContext);
  });

  // ─── Follow/Unfollow Account ────────────────────────────────────────

  describe('POST /follow/account', () => {
    it('returns 201 when following an account with valid auth', async () => {
      const res = await request(app)
        .post(`${accountBase}/follow/account`)
        .set(authHeaders(TEST_USER_ID))
        .send({ following_account_id_text: 'some-user' });

      expect(res.status).toBe(201);
      expect(res.body.message).toBe('Successfully followed account');
      expect(followAccountMock).toHaveBeenCalledWith(TEST_USER_ID, {
        following_account_id_text: 'some-user',
      });
    });

    it('returns 201 for a session whose membership has expired', async () => {
      followAccountMock.mockClear();

      const res = await withExpiredMembership(async () =>
        request(app)
          .post(`${accountBase}/follow/account`)
          .set(authHeaders(TEST_USER_ID))
          .send({ following_account_id_text: 'some-user' })
      );

      expect(res.status).toBe(201);
      expect(res.body.code).not.toBe('membership_expired');
      expect(followAccountMock).toHaveBeenCalledWith(TEST_USER_ID, {
        following_account_id_text: 'some-user',
      });
    });

    it('returns 401 without auth', async () => {
      const res = await request(app)
        .post(`${accountBase}/follow/account`)
        .send({ following_account_id_text: 'some-user' });

      expect(res.status).toBe(401);
    });
  });

  describe('POST /unfollow/account', () => {
    it('returns 204 when unfollowing an account with valid auth', async () => {
      const res = await request(app)
        .post(`${accountBase}/unfollow/account`)
        .set(authHeaders(TEST_USER_ID))
        .send({ following_account_id_text: 'some-user' });

      expect(res.status).toBe(204);
      expect(unfollowAccountMock).toHaveBeenCalledWith(TEST_USER_ID, {
        following_account_id_text: 'some-user',
      });
    });

    it('returns 401 without auth', async () => {
      const res = await request(app)
        .post(`${accountBase}/unfollow/account`)
        .send({ following_account_id_text: 'some-user' });

      expect(res.status).toBe(401);
    });
  });

  // ─── Follow/Unfollow Channel ────────────────────────────────────────

  describe('POST /follow/channel', () => {
    it('returns 201 when following a channel with valid auth', async () => {
      const res = await request(app)
        .post(`${accountBase}/follow/channel`)
        .set(authHeaders(TEST_USER_ID))
        .send({ channel_id_text: 'some-channel' });

      expect(res.status).toBe(201);
      expect(res.body.message).toBe('Successfully followed channel');
      expect(followChannelMock).toHaveBeenCalledWith(TEST_USER_ID, 'some-channel');
    });

    it('returns 201 for a session whose membership has expired', async () => {
      followChannelMock.mockClear();

      const res = await withExpiredMembership(async () =>
        request(app)
          .post(`${accountBase}/follow/channel`)
          .set(authHeaders(TEST_USER_ID))
          .send({ channel_id_text: 'some-channel' })
      );

      expect(res.status).toBe(201);
      expect(res.body.code).not.toBe('membership_expired');
      expect(followChannelMock).toHaveBeenCalledWith(TEST_USER_ID, 'some-channel');
    });

    it('returns 401 without auth', async () => {
      const res = await request(app)
        .post(`${accountBase}/follow/channel`)
        .send({ channel_id_text: 'some-channel' });

      expect(res.status).toBe(401);
    });
  });

  // ─── Follow Person ──────────────────────────────────────────────────

  describe('POST /follow/person', () => {
    beforeEach(() => {
      followPersonMock.mockClear();
    });

    it('returns 201 when following a person with valid auth', async () => {
      const res = await request(app)
        .post(`${accountBase}/follow/person`)
        .set(authHeaders(TEST_USER_ID))
        .send({ person_id_text: 'some-person' });

      expect(res.status).toBe(201);
      expect(res.body.message).toBe('Successfully followed person');
      expect(followPersonMock).toHaveBeenCalledWith(TEST_USER_ID, 'some-person');
    });

    it('returns 201 for a session whose membership has expired', async () => {
      const res = await withExpiredMembership(async () =>
        request(app)
          .post(`${accountBase}/follow/person`)
          .set(authHeaders(TEST_USER_ID))
          .send({ person_id_text: 'some-person' })
      );

      expect(res.status).toBe(201);
      expect(res.body.code).not.toBe('membership_expired');
      expect(followPersonMock).toHaveBeenCalledWith(TEST_USER_ID, 'some-person');
    });

    it('returns 401 without auth', async () => {
      const res = await request(app)
        .post(`${accountBase}/follow/person`)
        .send({ person_id_text: 'some-person' });

      expect(res.status).toBe(401);
    });
  });

  describe('POST /follow/channel/bulk', () => {
    beforeEach(() => {
      bulkFollowedChannelIdTexts.clear();
      followChannelsBulkMock.mockClear();
    });

    it('reports an outcome for every requested channel', async () => {
      const res = await request(app)
        .post(`${accountBase}/follow/channel/bulk`)
        .set(authHeaders(TEST_USER_ID))
        .send({ channel_id_texts: ['channel-a', 'channel-b', MISSING_CHANNEL_ID_TEXT] });

      expect(res.status).toBe(200);
      expect(res.body.results).toEqual([
        { channel_id_text: 'channel-a', outcome: 'followed' },
        { channel_id_text: 'channel-b', outcome: 'followed' },
        { channel_id_text: MISSING_CHANNEL_ID_TEXT, outcome: 'not_found' },
      ]);
      expect(res.body.totals).toEqual({
        requested: 3,
        followed: 2,
        already_following: 0,
        not_found: 1,
        follow_limit: 0,
      });
    });

    it('is idempotent: resubmitting the same list follows nothing new', async () => {
      const payload = { channel_id_texts: ['channel-a', 'channel-b'] };

      const first = await request(app)
        .post(`${accountBase}/follow/channel/bulk`)
        .set(authHeaders(TEST_USER_ID))
        .send(payload);
      expect(first.body.totals.followed).toBe(2);

      const second = await request(app)
        .post(`${accountBase}/follow/channel/bulk`)
        .set(authHeaders(TEST_USER_ID))
        .send(payload);

      expect(second.status).toBe(200);
      expect(second.body.totals).toEqual({
        requested: 2,
        followed: 0,
        already_following: 2,
        not_found: 0,
        follow_limit: 0,
      });
    });

    it('follows only the new channels when a resubmission adds one', async () => {
      await request(app)
        .post(`${accountBase}/follow/channel/bulk`)
        .set(authHeaders(TEST_USER_ID))
        .send({ channel_id_texts: ['channel-a'] });

      const res = await request(app)
        .post(`${accountBase}/follow/channel/bulk`)
        .set(authHeaders(TEST_USER_ID))
        .send({ channel_id_texts: ['channel-a', 'channel-b'] });

      expect(res.body.totals.followed).toBe(1);
      expect(res.body.totals.already_following).toBe(1);
    });

    it('rejects an empty list rather than reporting a successful no-op', async () => {
      const res = await request(app)
        .post(`${accountBase}/follow/channel/bulk`)
        .set(authHeaders(TEST_USER_ID))
        .send({ channel_id_texts: [] });

      expect(res.status).toBe(400);
      expect(followChannelsBulkMock).not.toHaveBeenCalled();
    });

    it('rejects a list over the cap', async () => {
      const res = await request(app)
        .post(`${accountBase}/follow/channel/bulk`)
        .set(authHeaders(TEST_USER_ID))
        .send({
          channel_id_texts: Array.from(
            { length: MAX_BULK_FOLLOW_CHANNELS + 1 },
            (_unused, index) => `channel-${index}`
          ),
        });

      expect(res.status).toBe(400);
      expect(followChannelsBulkMock).not.toHaveBeenCalled();
    });

    it('returns 401 without auth', async () => {
      const res = await request(app)
        .post(`${accountBase}/follow/channel/bulk`)
        .send({ channel_id_texts: ['channel-a'] });

      expect(res.status).toBe(401);
    });

    it('returns 200 for a session whose membership has expired, matching single follow', async () => {
      const res = await withExpiredMembership(async () =>
        request(app)
          .post(`${accountBase}/follow/channel/bulk`)
          .set(authHeaders(TEST_USER_ID))
          .send({ channel_id_texts: ['channel-a'] })
      );

      expect(res.status).toBe(200);
      expect(res.body.code).not.toBe('membership_expired');
      expect(followChannelsBulkMock).toHaveBeenCalledWith(TEST_USER_ID, ['channel-a']);
    });
  });

  // ─── Auto-enable notifications on follow ────────────────────────────

  describe('auto_enable_on_subscribe', () => {
    beforeAll(() => {
      vi.spyOn(
        BillingPriceCatalogService.prototype,
        'resolveProductMembershipCapDefaults'
      ).mockResolvedValue(capDefaults);
    });

    afterAll(() => {
      vi.mocked(
        BillingPriceCatalogService.prototype.resolveProductMembershipCapDefaults
      ).mockRestore();
    });

    beforeEach(() => {
      bulkFollowedChannelIdTexts.clear();
      followChannelsBulkMock.mockClear();
      notificationChannelCreateMock.mockClear();
      notificationPersonEnableMock.mockClear();
      notificationChannelGetByAccountAndChannelMock.mockClear();
      notificationChannelGetByAccountAndChannelMock.mockResolvedValue({
        id: 1,
        channel_id_text: 'test-channel',
      });
      settingsNotificationGetByAccountIdMock.mockResolvedValue({
        id: 1,
        account_settings_id: 1,
        auto_enable_on_subscribe: false,
      });
    });

    const enableAutoEnableOnSubscribe = () => {
      settingsNotificationGetByAccountIdMock.mockResolvedValue({
        id: 1,
        account_settings_id: 1,
        auto_enable_on_subscribe: true,
      });
    };

    it('creates no notification channel when the flag is off', async () => {
      const res = await request(app)
        .post(`${accountBase}/follow/channel`)
        .set(authHeaders(TEST_USER_ID))
        .send({ channel_id_text: 'some-channel' });

      expect(res.status).toBe(201);
      expect(notificationChannelCreateMock).not.toHaveBeenCalled();
    });

    it('creates the notification channel when the flag is on and none exists', async () => {
      enableAutoEnableOnSubscribe();
      notificationChannelGetByAccountAndChannelMock.mockResolvedValueOnce(null);

      const res = await request(app)
        .post(`${accountBase}/follow/channel`)
        .set(authHeaders(TEST_USER_ID))
        .send({ channel_id_text: 'some-channel' });

      expect(res.status).toBe(201);
      expect(notificationChannelCreateMock).toHaveBeenCalledWith(TEST_USER_ID, 'some-channel');
    });

    it('leaves an existing notification channel alone when the flag is on', async () => {
      enableAutoEnableOnSubscribe();
      notificationChannelGetByAccountAndChannelMock.mockResolvedValueOnce({
        id: 1,
        channel_id_text: 'some-channel',
      });

      const res = await request(app)
        .post(`${accountBase}/follow/channel`)
        .set(authHeaders(TEST_USER_ID))
        .send({ channel_id_text: 'some-channel' });

      expect(res.status).toBe(201);
      expect(notificationChannelCreateMock).not.toHaveBeenCalled();
    });

    it('still reports a successful follow when the notification channel cannot be created', async () => {
      enableAutoEnableOnSubscribe();
      notificationChannelGetByAccountAndChannelMock.mockResolvedValueOnce(null);
      notificationChannelCreateMock.mockRejectedValueOnce(new Error('notification write failed'));

      const res = await withMutedExpectedErrorLogs(async () =>
        request(app)
          .post(`${accountBase}/follow/channel`)
          .set(authHeaders(TEST_USER_ID))
          .send({ channel_id_text: 'some-channel' })
      );

      expect(res.status).toBe(201);
      expect(res.body.message).toBe('Successfully followed channel');
      expect(followChannelMock).toHaveBeenCalledWith(TEST_USER_ID, 'some-channel');
    });

    it('creates no notification channels in a bulk follow when the flag is off', async () => {
      const res = await request(app)
        .post(`${accountBase}/follow/channel/bulk`)
        .set(authHeaders(TEST_USER_ID))
        .send({ channel_id_texts: ['channel-a', 'channel-b'] });

      expect(res.status).toBe(200);
      expect(notificationChannelCreateMock).not.toHaveBeenCalled();
    });

    it('creates a notification channel for each newly followed channel in a bulk follow', async () => {
      enableAutoEnableOnSubscribe();
      notificationChannelGetByAccountAndChannelMock.mockResolvedValue(null);

      const res = await request(app)
        .post(`${accountBase}/follow/channel/bulk`)
        .set(authHeaders(TEST_USER_ID))
        .send({ channel_id_texts: ['channel-a', 'channel-b', MISSING_CHANNEL_ID_TEXT] });

      expect(res.status).toBe(200);
      expect(notificationChannelCreateMock.mock.calls).toEqual([
        [TEST_USER_ID, 'channel-a'],
        [TEST_USER_ID, 'channel-b'],
      ]);
    });

    it('skips already-followed channels on a bulk resubmission', async () => {
      enableAutoEnableOnSubscribe();
      notificationChannelGetByAccountAndChannelMock.mockResolvedValue(null);

      await request(app)
        .post(`${accountBase}/follow/channel/bulk`)
        .set(authHeaders(TEST_USER_ID))
        .send({ channel_id_texts: ['channel-a'] });
      notificationChannelCreateMock.mockClear();

      const res = await request(app)
        .post(`${accountBase}/follow/channel/bulk`)
        .set(authHeaders(TEST_USER_ID))
        .send({ channel_id_texts: ['channel-a', 'channel-b'] });

      expect(res.status).toBe(200);
      expect(notificationChannelCreateMock.mock.calls).toEqual([[TEST_USER_ID, 'channel-b']]);
    });

    it('enables person notifications when the flag is on', async () => {
      enableAutoEnableOnSubscribe();

      const res = await request(app)
        .post(`${accountBase}/follow/person`)
        .set(authHeaders(TEST_USER_ID))
        .send({ person_id_text: 'some-person' });

      expect(res.status).toBe(201);
      expect(notificationPersonEnableMock).toHaveBeenCalledWith(TEST_USER_ID, 'some-person');
    });

    it('creates no notification channel when the flag is on and the membership has expired', async () => {
      enableAutoEnableOnSubscribe();
      notificationChannelGetByAccountAndChannelMock.mockResolvedValue(null);

      const res = await withExpiredMembership(async () =>
        request(app)
          .post(`${accountBase}/follow/channel`)
          .set(authHeaders(TEST_USER_ID))
          .send({ channel_id_text: 'some-channel' })
      );

      expect(res.status).toBe(201);
      expect(notificationChannelCreateMock).not.toHaveBeenCalled();
    });

    it('creates no notification channels in a bulk follow when the flag is on and the membership has expired', async () => {
      enableAutoEnableOnSubscribe();
      notificationChannelGetByAccountAndChannelMock.mockResolvedValue(null);

      const res = await withExpiredMembership(async () =>
        request(app)
          .post(`${accountBase}/follow/channel/bulk`)
          .set(authHeaders(TEST_USER_ID))
          .send({ channel_id_texts: ['channel-a', 'channel-b'] })
      );

      expect(res.status).toBe(200);
      expect(res.body.totals.followed).toBe(2);
      expect(notificationChannelCreateMock).not.toHaveBeenCalled();
    });

    it('enables no person notifications when the flag is on and the membership has expired', async () => {
      enableAutoEnableOnSubscribe();

      const res = await withExpiredMembership(async () =>
        request(app)
          .post(`${accountBase}/follow/person`)
          .set(authHeaders(TEST_USER_ID))
          .send({ person_id_text: 'some-person' })
      );

      expect(res.status).toBe(201);
      expect(notificationPersonEnableMock).not.toHaveBeenCalled();
    });
  });

  describe('POST /unfollow/channel', () => {
    it('returns 204 when unfollowing a channel with valid auth', async () => {
      const res = await request(app)
        .post(`${accountBase}/unfollow/channel`)
        .set(authHeaders(TEST_USER_ID))
        .send({ channel_id_text: 'some-channel' });

      expect(res.status).toBe(204);
      expect(unfollowChannelMock).toHaveBeenCalledWith(TEST_USER_ID, 'some-channel');
    });

    it('returns 401 without auth', async () => {
      const res = await request(app)
        .post(`${accountBase}/unfollow/channel`)
        .send({ channel_id_text: 'some-channel' });

      expect(res.status).toBe(401);
    });
  });

  describe('POST /unfollow/bulk', () => {
    beforeEach(() => {
      unfollowChannelsBulkMock.mockClear();
      removeRSSChannelsBulkMock.mockClear();
    });

    it('returns 204 and ends both kinds of follow', async () => {
      const res = await request(app)
        .post(`${accountBase}/unfollow/bulk`)
        .set(authHeaders(TEST_USER_ID))
        .send({
          channel_id_texts: ['a', 'b'],
          add_by_rss_feed_urls: ['https://alice:secret@example.com/album.xml'],
        });

      expect(res.status).toBe(204);
      expect(unfollowChannelsBulkMock).toHaveBeenCalledWith(TEST_USER_ID, ['a', 'b']);
      expect(removeRSSChannelsBulkMock).toHaveBeenCalledWith(TEST_USER_ID, [
        'https://example.com/album.xml',
      ]);
      expect(unfollowChannelsBulkMock.mock.invocationCallOrder[0]).toBeLessThan(
        removeRSSChannelsBulkMock.mock.invocationCallOrder[0]
      );
    });

    it('returns 204 for Add by RSS urls alone and does not touch directory follows', async () => {
      const res = await request(app)
        .post(`${accountBase}/unfollow/bulk`)
        .set(authHeaders(TEST_USER_ID))
        .send({ add_by_rss_feed_urls: ['https://example.com/album.xml'] });

      expect(res.status).toBe(204);
      expect(unfollowChannelsBulkMock).not.toHaveBeenCalled();
      expect(removeRSSChannelsBulkMock).toHaveBeenCalledWith(TEST_USER_ID, [
        'https://example.com/album.xml',
      ]);
    });

    it('returns 400 when neither list is provided', async () => {
      const res = await request(app)
        .post(`${accountBase}/unfollow/bulk`)
        .set(authHeaders(TEST_USER_ID))
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.message).toBe('Provide channel_id_texts or add_by_rss_feed_urls.');
      expect(unfollowChannelsBulkMock).not.toHaveBeenCalled();
      expect(removeRSSChannelsBulkMock).not.toHaveBeenCalled();
    });

    it('returns 400 when the two lists together exceed the cap', async () => {
      const res = await request(app)
        .post(`${accountBase}/unfollow/bulk`)
        .set(authHeaders(TEST_USER_ID))
        .send({
          channel_id_texts: Array.from({ length: 600 }, (_unused, index) => `channel-${index}`),
          add_by_rss_feed_urls: Array.from(
            { length: 401 },
            (_unused, index) => `https://example.com/feed-${index}.xml`
          ),
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toBe(`At most ${MAX_BULK_UNFOLLOW_FEEDS} feeds per request.`);
      expect(unfollowChannelsBulkMock).not.toHaveBeenCalled();
      expect(removeRSSChannelsBulkMock).not.toHaveBeenCalled();
    });

    it('returns 400 when a feed url is not http(s)', async () => {
      const res = await request(app)
        .post(`${accountBase}/unfollow/bulk`)
        .set(authHeaders(TEST_USER_ID))
        .send({ add_by_rss_feed_urls: ['ftp://example.com/album.xml'] });

      expect(res.status).toBe(400);
      expect(unfollowChannelsBulkMock).not.toHaveBeenCalled();
      expect(removeRSSChannelsBulkMock).not.toHaveBeenCalled();
    });

    it('returns 401 without auth', async () => {
      const res = await request(app)
        .post(`${accountBase}/unfollow/bulk`)
        .send({ channel_id_texts: ['a'] });

      expect(res.status).toBe(401);
      expect(unfollowChannelsBulkMock).not.toHaveBeenCalled();
      expect(removeRSSChannelsBulkMock).not.toHaveBeenCalled();
    });
  });

  // ─── Follow/Unfollow Playlist ───────────────────────────────────────

  describe('POST /follow/playlist', () => {
    it('returns 201 when following a playlist with valid auth', async () => {
      const res = await request(app)
        .post(`${accountBase}/follow/playlist`)
        .set(authHeaders(TEST_USER_ID))
        .send({ playlist_id_text: 'some-playlist' });

      expect(res.status).toBe(201);
      expect(res.body.message).toBe('Successfully followed playlist');
      expect(followPlaylistMock).toHaveBeenCalledWith(TEST_USER_ID, 'some-playlist');
    });

    it('returns 201 for a session whose membership has expired', async () => {
      followPlaylistMock.mockClear();

      const res = await withExpiredMembership(async () =>
        request(app)
          .post(`${accountBase}/follow/playlist`)
          .set(authHeaders(TEST_USER_ID))
          .send({ playlist_id_text: 'some-playlist' })
      );

      expect(res.status).toBe(201);
      expect(res.body.code).not.toBe('membership_expired');
      expect(followPlaylistMock).toHaveBeenCalledWith(TEST_USER_ID, 'some-playlist');
    });

    it('returns 401 without auth', async () => {
      const res = await request(app)
        .post(`${accountBase}/follow/playlist`)
        .send({ playlist_id_text: 'some-playlist' });

      expect(res.status).toBe(401);
    });
  });

  describe('POST /unfollow/playlist', () => {
    it('returns 204 when unfollowing a playlist with valid auth', async () => {
      const res = await request(app)
        .post(`${accountBase}/unfollow/playlist`)
        .set(authHeaders(TEST_USER_ID))
        .send({ playlist_id_text: 'some-playlist' });

      expect(res.status).toBe(204);
      expect(unfollowPlaylistMock).toHaveBeenCalledWith(TEST_USER_ID, 'some-playlist');
    });

    it('returns 401 without auth', async () => {
      const res = await request(app)
        .post(`${accountBase}/unfollow/playlist`)
        .send({ playlist_id_text: 'some-playlist' });

      expect(res.status).toBe(401);
    });
  });

  // ─── Follow/Unfollow Add-by-RSS Channel ─────────────────────────────

  describe('POST /follow/add-by-rss-channel', () => {
    beforeEach(() => {
      addOrUpdateRSSChannelMock.mockClear();
    });

    it('returns 201 when adding an RSS channel with valid auth', async () => {
      const res = await request(app)
        .post(`${accountBase}/follow/add-by-rss-channel`)
        .set(authHeaders(TEST_USER_ID))
        .send({ feed_url: 'https://example.com/feed.xml' });

      expect(res.status).toBe(201);
      expect(res.body.message).toBe('RSS channel added/updated successfully');
      expect(addOrUpdateRSSChannelMock).toHaveBeenCalledWith(
        TEST_USER_ID,
        expect.objectContaining({ feed_url: 'https://example.com/feed.xml' })
      );
    });

    it('returns 403 membership_expired for an expired session and does not save the feed', async () => {
      addOrUpdateRSSChannelMock.mockClear();

      const res = await withMutedExpectedErrorLogs(() =>
        withExpiredMembership(() =>
          request(app)
            .post(`${accountBase}/follow/add-by-rss-channel`)
            .set(authHeaders(TEST_USER_ID))
            .send({ feed_url: 'https://example.com/feed.xml' })
        )
      );

      expect(res.status).toBe(403);
      expect(res.body.message).toBe('Your membership has expired. Renew to use this feature.');
      expect(res.body.code).toBe('membership_expired');
      expect(res.body.i18nKey).toBe('membership.membership_expired');
      expect(res.body.renewPath).toBe('/membership/renew');
      expect(addOrUpdateRSSChannelMock).not.toHaveBeenCalled();
    });

    it('drops basic_auth fields so no credential reaches storage', async () => {
      const res = await request(app)
        .post(`${accountBase}/follow/add-by-rss-channel`)
        .set(authHeaders(TEST_USER_ID))
        .send({
          feed_url: 'https://example.com/private.xml',
          basic_auth_username: 'alice',
          basic_auth_password: 'follow-secret',
        });

      expect(res.status).toBe(201);
      expect(addOrUpdateRSSChannelMock).toHaveBeenCalledWith(TEST_USER_ID, {
        feed_url: 'https://example.com/private.xml',
        title: undefined,
        image_url: undefined,
      });
    });

    it('strips userinfo from feed_url and flags the feed as requiring credentials', async () => {
      const res = await request(app)
        .post(`${accountBase}/follow/add-by-rss-channel`)
        .set(authHeaders(TEST_USER_ID))
        .send({ feed_url: 'https://alice:follow-secret@example.com/private.xml' });

      expect(res.status).toBe(201);
      expect(addOrUpdateRSSChannelMock).toHaveBeenCalledWith(TEST_USER_ID, {
        feed_url: 'https://example.com/private.xml',
        title: undefined,
        image_url: undefined,
        requires_credentials: true,
      });
      expect(JSON.stringify(res.body)).not.toContain('follow-secret');
    });

    it('stores an explicit requires_credentials flag', async () => {
      const res = await request(app)
        .post(`${accountBase}/follow/add-by-rss-channel`)
        .set(authHeaders(TEST_USER_ID))
        .send({ feed_url: 'https://example.com/private.xml', requires_credentials: true });

      expect(res.status).toBe(201);
      expect(addOrUpdateRSSChannelMock).toHaveBeenCalledWith(
        TEST_USER_ID,
        expect.objectContaining({ requires_credentials: true })
      );
    });

    it('returns 403 with the limit and no renew path when the account is at its Add by RSS limit', async () => {
      addOrUpdateRSSChannelMock.mockRejectedValueOnce(new AddByRssFeedLimitReachedError(100));

      const res = await request(app)
        .post(`${accountBase}/follow/add-by-rss-channel`)
        .set(authHeaders(TEST_USER_ID))
        .send({ feed_url: 'https://example.com/at-the-limit.xml' });

      expect(res.status).toBe(403);
      expect(res.body).toEqual({
        message: addByRssFeedLimitReachedMessage(100, config.terms.contactEmail),
        code: 'add_by_rss_feed_limit_reached',
        i18nKey: 'membership.add_by_rss_feed_limit_reached',
        limit: 100,
      });
      expect(addOrUpdateRSSChannelMock).toHaveBeenCalledWith(TEST_USER_ID, {
        feed_url: 'https://example.com/at-the-limit.xml',
        title: undefined,
        image_url: undefined,
      });
    });

    it('returns 401 without auth', async () => {
      const res = await request(app)
        .post(`${accountBase}/follow/add-by-rss-channel`)
        .send({ feed_url: 'https://example.com/feed.xml' });

      expect(res.status).toBe(401);
    });
  });

  describe('GET /add-by-rss/feed-limit', () => {
    beforeAll(() => {
      vi.spyOn(
        BillingPriceCatalogService.prototype,
        'resolveProductMembershipCapDefaults'
      ).mockResolvedValue(capDefaults);
    });

    afterAll(() => {
      vi.mocked(
        BillingPriceCatalogService.prototype.resolveProductMembershipCapDefaults
      ).mockRestore();
    });

    it("returns 200 with the account's resolved limit", async () => {
      const res = await request(app)
        .get(`${accountBase}/add-by-rss/feed-limit`)
        .set(authHeaders(TEST_USER_ID));

      expect(res.status).toBe(200);
      expect(res.body.data.maxAddByRSSFeeds).toBe(capDefaults.maxAddByRSSFeeds);

      const accountWithOverride = {
        id: TEST_USER_ID,
        id_text: TEST_USER_ACCOUNT_ID_TEXT,
        account_credentials: { email: TEST_EMAIL },
        account_membership_status: {
          membership_expires_at: new Date(Date.now() + 86400000 * 365),
          account_membership: { id: AccountMembershipEnum.Premium },
          max_add_by_rss_feeds: 17,
        },
        sharable_status: { id: 1 },
      };
      getAccountMock.mockResolvedValueOnce(accountWithOverride);

      const overrideRes = await request(app)
        .get(`${accountBase}/add-by-rss/feed-limit`)
        .set(authHeaders(TEST_USER_ID));

      expect(overrideRes.status).toBe(200);
      expect(overrideRes.body.data.maxAddByRSSFeeds).toBe(17);
    });

    it('returns 401 without auth', async () => {
      const res = await request(app).get(`${accountBase}/add-by-rss/feed-limit`);

      expect(res.status).toBe(401);
    });
  });

  describe('GET /follow/add-by-rss-channel/:account_id_text', () => {
    it('returns 200 with channels when authenticated as the owner', async () => {
      getAccountByIdTextMock.mockResolvedValueOnce({ id: TEST_USER_ID });
      getFollowedAddByRSSChannelsMock.mockResolvedValueOnce([
        { feed_url: 'https://example.com/feed.xml' },
      ]);

      const res = await request(app)
        .get(`${accountBase}/follow/add-by-rss-channel/${TEST_ACCOUNT_ID_TEXT}`)
        .set(authHeaders(TEST_USER_ID));

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });

    it('returns 401 without auth', async () => {
      const res = await request(app).get(
        `${accountBase}/follow/add-by-rss-channel/${TEST_ACCOUNT_ID_TEXT}`
      );

      expect(res.status).toBe(401);
    });
  });

  describe('POST /unfollow/add-by-rss-channel', () => {
    it('returns 204 when removing an RSS channel with valid auth', async () => {
      const res = await request(app)
        .post(`${accountBase}/unfollow/add-by-rss-channel`)
        .set(authHeaders(TEST_USER_ID))
        .send({ feed_url: 'https://example.com/feed.xml' });

      expect(res.status).toBe(204);
      expect(removeRSSChannelMock).toHaveBeenCalledWith(
        TEST_USER_ID,
        'https://example.com/feed.xml'
      );
    });

    it('returns 204 for a session whose membership has expired', async () => {
      removeRSSChannelMock.mockClear();

      const res = await withExpiredMembership(() =>
        request(app)
          .post(`${accountBase}/unfollow/add-by-rss-channel`)
          .set(authHeaders(TEST_USER_ID))
          .send({ feed_url: 'https://example.com/feed.xml' })
      );

      expect(res.status).toBe(204);
      expect(res.body.code).not.toBe('membership_expired');
      expect(removeRSSChannelMock).toHaveBeenCalledWith(
        TEST_USER_ID,
        'https://example.com/feed.xml'
      );
    });

    it('returns 401 without auth', async () => {
      const res = await request(app)
        .post(`${accountBase}/unfollow/add-by-rss-channel`)
        .send({ feed_url: 'https://example.com/feed.xml' });

      expect(res.status).toBe(401);
    });
  });

  // ─── Notification Channels ──────────────────────────────────────────

  describe('GET /notification/channels', () => {
    it('returns 200 with array of notification channels', async () => {
      notificationChannelGetAllByAccountMock.mockResolvedValueOnce([
        { id: 1, channel_id_text: 'ch-1' },
      ]);

      const res = await request(app)
        .get(`${accountBase}/notification/channels`)
        .set(authHeaders(TEST_USER_ID));

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });

    it('returns 401 without auth', async () => {
      const res = await request(app).get(`${accountBase}/notification/channels`);

      expect(res.status).toBe(401);
    });
  });

  describe('GET /notification/channel/:channel_id_text', () => {
    it('returns 200 with notification channel when found', async () => {
      notificationChannelGetByAccountAndChannelMock.mockResolvedValueOnce({
        id: 1,
        channel_id_text: 'test-channel',
      });

      const res = await request(app)
        .get(`${accountBase}/notification/channel/test-channel`)
        .set(authHeaders(TEST_USER_ID));

      expect(res.status).toBe(200);
    });

    it('returns 404 when notification channel not found', async () => {
      notificationChannelGetByAccountAndChannelMock.mockResolvedValueOnce(null);

      const res = await request(app)
        .get(`${accountBase}/notification/channel/nonexistent`)
        .set(authHeaders(TEST_USER_ID));

      expect(res.status).toBe(404);
      expect(res.body.message).toBe('Notification channel not found');
    });

    it('returns 401 without auth', async () => {
      const res = await request(app).get(`${accountBase}/notification/channel/test-channel`);

      expect(res.status).toBe(401);
    });
  });

  describe('POST /notification/channel', () => {
    it('returns 201 when creating a notification channel', async () => {
      notificationChannelCreateMock.mockResolvedValueOnce({
        id: 1,
        channel_id_text: 'new-channel',
      });

      const res = await request(app)
        .post(`${accountBase}/notification/channel`)
        .set(authHeaders(TEST_USER_ID))
        .send({ channel_id_text: 'new-channel' });

      expect(res.status).toBe(201);
      expect(notificationChannelCreateMock).toHaveBeenCalledWith(TEST_USER_ID, 'new-channel');
    });

    it('returns 401 without auth', async () => {
      const res = await request(app)
        .post(`${accountBase}/notification/channel`)
        .send({ channel_id_text: 'new-channel' });

      expect(res.status).toBe(401);
    });
  });

  describe('DELETE /notification/channel/:channel_id_text', () => {
    it('returns 204 when deleting a notification channel', async () => {
      const res = await request(app)
        .delete(`${accountBase}/notification/channel/test-channel`)
        .set(authHeaders(TEST_USER_ID));

      expect(res.status).toBe(204);
      expect(notificationChannelDeleteMock).toHaveBeenCalledWith(TEST_USER_ID, 'test-channel');
    });

    it('returns 401 without auth', async () => {
      const res = await request(app).delete(`${accountBase}/notification/channel/test-channel`);

      expect(res.status).toBe(401);
    });
  });

  // ─── Notification Channel Types ─────────────────────────────────────

  describe('POST /notification/channel/type', () => {
    it('returns 201 when creating a notification channel type', async () => {
      notificationChannelTypeCreateMock.mockResolvedValueOnce({
        id: 1,
        channel_id_text: 'test-channel',
        type: 'new-item',
      });

      const res = await request(app)
        .post(`${accountBase}/notification/channel/type`)
        .set(authHeaders(TEST_USER_ID))
        .send({ channel_id_text: 'test-channel', type: 'new-item' });

      expect(res.status).toBe(201);
      expect(notificationChannelTypeCreateMock).toHaveBeenCalledWith(
        TEST_USER_ID,
        'test-channel',
        'new-item'
      );
    });

    it('returns 401 without auth', async () => {
      const res = await request(app)
        .post(`${accountBase}/notification/channel/type`)
        .send({ channel_id_text: 'test-channel', type: 'new-item' });

      expect(res.status).toBe(401);
      expect(res.body.message).toBe('Unauthorized');
    });

    it('returns 403 when auth is valid but membership is expired', async () => {
      getAccountMock.mockResolvedValueOnce({
        id: TEST_USER_ID,
        id_text: TEST_USER_ACCOUNT_ID_TEXT,
        account_credentials: { email: TEST_EMAIL },
        account_membership_status: {
          membership_expires_at: new Date(Date.now() - 86400000),
        },
        sharable_status: { id: 1 },
      });

      const res = await withMutedExpectedErrorLogs(async () =>
        request(app)
          .post(`${accountBase}/notification/channel/type`)
          .set(authHeaders(TEST_USER_ID))
          .send({ channel_id_text: 'test-channel', type: 'new-item' })
      );

      expect(res.status).toBe(403);
      expect(res.body.message).toBe('Your membership has expired. Renew to use this feature.');
      expect(res.body.code).toBe('membership_expired');
      // Contract consumed by web + mobile via the shared parseMembershipGateError parser.
      expect(res.body.i18nKey).toBe('membership.membership_expired');
      expect(res.body.renewPath).toBe('/membership/renew');
    });
  });

  describe('GET /notifications', () => {
    it('returns 200 for an expired session', async () => {
      notificationListPaginatedMock.mockClear();

      const res = await withExpiredMembership(() =>
        request(app)
          .get(`${accountBase}/notifications?page=1&limit=20`)
          .set(authHeaders(TEST_USER_ID))
      );

      expect(res.status).toBe(200);
      expect(res.body.code).not.toBe('membership_expired');
      expect(Array.isArray(res.body.data?.items)).toBe(true);
      expect(notificationListPaginatedMock).toHaveBeenCalledWith(TEST_USER_ID, {
        limit: 20,
        offset: 0,
      });
    });
  });

  describe('DELETE /notification/channel/:channel_id_text/type/:type', () => {
    it('returns 204 when deleting a notification channel type', async () => {
      const res = await request(app)
        .delete(`${accountBase}/notification/channel/test-channel/type/new-item`)
        .set(authHeaders(TEST_USER_ID));

      expect(res.status).toBe(204);
      expect(notificationChannelTypeDeleteMock).toHaveBeenCalledWith(
        TEST_USER_ID,
        'test-channel',
        'new-item'
      );
    });

    it('returns 401 without auth', async () => {
      const res = await request(app).delete(
        `${accountBase}/notification/channel/test-channel/type/new-item`
      );

      expect(res.status).toBe(401);
    });
  });

  describe('POST /notification/channels/bulk-enable', () => {
    it('returns 200 with created count', async () => {
      notificationChannelBulkEnableMock.mockResolvedValueOnce({ created: 2 });

      const res = await request(app)
        .post(`${accountBase}/notification/channels/bulk-enable`)
        .set(authHeaders(TEST_USER_ID));

      expect(res.status).toBe(200);
      expect(res.body.created).toBe(2);
      expect(notificationChannelBulkEnableMock).toHaveBeenCalledWith(TEST_USER_ID);
    });

    it('returns 401 without auth', async () => {
      const res = await request(app).post(`${accountBase}/notification/channels/bulk-enable`);
      expect(res.status).toBe(401);
    });
  });

  describe('POST /notification/channels/bulk-disable', () => {
    it('returns 200 with deleted count', async () => {
      notificationChannelBulkDisableMock.mockResolvedValueOnce({ deleted: 3 });

      const res = await request(app)
        .post(`${accountBase}/notification/channels/bulk-disable`)
        .set(authHeaders(TEST_USER_ID));

      expect(res.status).toBe(200);
      expect(res.body.deleted).toBe(3);
      expect(notificationChannelBulkDisableMock).toHaveBeenCalledWith(TEST_USER_ID);
    });
  });

  describe('POST /notification/channels/bulk-type', () => {
    it('returns 200 with updated count', async () => {
      notificationChannelTypeBulkSetMock.mockResolvedValueOnce({ updated: 4 });

      const res = await request(app)
        .post(`${accountBase}/notification/channels/bulk-type`)
        .set(authHeaders(TEST_USER_ID))
        .send({ type: 'new-item', enabled: true });

      expect(res.status).toBe(200);
      expect(res.body.updated).toBe(4);
      expect(notificationChannelTypeBulkSetMock).toHaveBeenCalledWith(
        TEST_USER_ID,
        'new-item',
        true
      );
    });

    it('returns 400 when type is missing', async () => {
      const res = await request(app)
        .post(`${accountBase}/notification/channels/bulk-type`)
        .set(authHeaders(TEST_USER_ID))
        .send({ enabled: true });

      expect(res.status).toBe(400);
    });
  });

  // ─── Account Browse (Public) ────────────────────────────────────────

  describe('GET /recent', () => {
    it('returns 200 with public recent accounts', async () => {
      getManyPublicMock.mockResolvedValueOnce([]);

      const res = await request(app).get(`${accountBase}/recent?page=1`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('data');
      expect(res.body).toHaveProperty('meta');
    });
  });

  describe('GET /top', () => {
    it('returns 200 with public top accounts', async () => {
      statsPopularityGetManyMock.mockResolvedValueOnce([]);

      const res = await request(app).get(`${accountBase}/top?page=1&range=day`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('data');
      expect(res.body).toHaveProperty('meta');
    });

    it('passes the all-time count field when the range is all-time', async () => {
      statsPopularityGetManyMock.mockResolvedValueOnce([]);

      const res = await request(app).get(`${accountBase}/top?page=1&range=all-time`);

      expect(res.status).toBe(200);
      const lastCall = statsPopularityGetManyMock.mock.calls.at(-1);
      expect(lastCall?.[1]).toBe('global');
      expect(lastCall?.[2]).toBe('all_time_count');
    });
  });

  // ─── Account Browse (Authenticated) ─────────────────────────────────

  describe('GET /subscribed/az', () => {
    it('returns 200 with subscribed accounts sorted A-Z', async () => {
      getAccountMock.mockResolvedValueOnce({
        id: TEST_USER_ID,
        id_text: TEST_USER_ACCOUNT_ID_TEXT,
        account_credentials: { email: TEST_EMAIL },
        account_membership_status: {
          membership_expires_at: new Date(Date.now() + 86400000 * 365),
        },
      });
      followingAccountGetAllWithCountMock.mockResolvedValueOnce({ results: [], count: 0 });

      const res = await request(app)
        .get(`${accountBase}/subscribed/az?page=1`)
        .set(authHeaders(TEST_USER_ID));

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('data');
      expect(res.body).toHaveProperty('meta');
    });

    it('returns 401 without auth', async () => {
      const res = await request(app).get(`${accountBase}/subscribed/az?page=1`);

      expect(res.status).toBe(401);
    });
  });

  describe('GET /subscribed/recent', () => {
    it('returns 200 with recently subscribed accounts', async () => {
      getAccountMock.mockResolvedValueOnce({
        id: TEST_USER_ID,
        id_text: TEST_USER_ACCOUNT_ID_TEXT,
        account_credentials: { email: TEST_EMAIL },
        account_membership_status: {
          membership_expires_at: new Date(Date.now() + 86400000 * 365),
        },
      });
      followingAccountGetAllWithCountMock.mockResolvedValueOnce({ results: [], count: 0 });

      const res = await request(app)
        .get(`${accountBase}/subscribed/recent?page=1`)
        .set(authHeaders(TEST_USER_ID));

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('data');
    });

    it('returns 401 without auth', async () => {
      const res = await request(app).get(`${accountBase}/subscribed/recent?page=1`);

      expect(res.status).toBe(401);
    });
  });

  describe('GET /subscribed/top', () => {
    it('returns 200 with top subscribed accounts', async () => {
      statsPopularityGetManyByAccountsAndCountMock.mockResolvedValueOnce([]);

      const res = await request(app)
        .get(`${accountBase}/subscribed/top?page=1&range=day`)
        .set(authHeaders(TEST_USER_ID));

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('data');
    });

    it('returns 401 without auth', async () => {
      const res = await request(app).get(`${accountBase}/subscribed/top?page=1&range=day`);

      expect(res.status).toBe(401);
    });
  });

  // ─── Add-by-RSS Chapters/Transcript ─────────────────────────────────

  describe('POST /add-by-rss/chapters-transcript', () => {
    it('returns 400 when neither chaptersFeedUrl nor transcriptUrl is provided', async () => {
      const res = await request(app)
        .post(`${accountBase}/add-by-rss/chapters-transcript`)
        .set(authHeaders(TEST_USER_ID))
        .send({ itemIdText: 'item-1' });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('chaptersFeedUrl');
    });

    it('returns 401 without auth', async () => {
      const res = await request(app)
        .post(`${accountBase}/add-by-rss/chapters-transcript`)
        .send({ itemIdText: 'item-1', chaptersFeedUrl: 'https://example.com/chapters.json' });

      expect(res.status).toBe(401);
    });
  });

  // ─── Add-by-RSS Parse ───────────────────────────────────────────────

  describe('POST /add-by-rss/parse', () => {
    it('returns 401 without auth', async () => {
      const res = await request(app)
        .post(`${accountBase}/add-by-rss/parse`)
        .send({ feed_url: 'https://example.com/feed.xml' });

      expect(res.status).toBe(401);
    });
  });

  describe('POST /add-by-rss/parse/all', () => {
    it('returns 401 without auth', async () => {
      const res = await request(app).post(`${accountBase}/add-by-rss/parse/all`).send({});

      expect(res.status).toBe(401);
    });
  });

  describe('GET /add-by-rss/parse/status/:request_id', () => {
    it('returns 401 without auth', async () => {
      const res = await request(app).get(`${accountBase}/add-by-rss/parse/status/some-request-id`);

      expect(res.status).toBe(401);
    });
  });

  describe('GET /opml/export', () => {
    it('returns 200 with OPML payload when authenticated', async () => {
      getFollowedChannelsMock.mockResolvedValueOnce([
        {
          channel: {
            title: 'Directory Feed',
            feed: {
              url: 'https://example.com/directory.xml',
            },
          },
        },
      ]);
      getFollowedAddByRSSChannelsMock.mockResolvedValueOnce([
        {
          feed_url: 'https://example.com/add-by-rss.xml',
          title: 'Add by RSS Feed',
        },
      ]);

      const res = await request(app)
        .get(`${accountBase}/opml/export`)
        .set(authHeaders(TEST_USER_ID));

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('text/x-opml');
      expect(res.headers['content-disposition']).toContain('podverse-opml-export-');
      expect(res.headers['content-disposition']).toContain('.opml');
      expect(res.text).toContain('<opml version="2.0">');
      expect(res.text).toContain('xmlUrl="https://example.com/directory.xml"');
      expect(res.text).toContain('xmlUrl="https://example.com/add-by-rss.xml"');
    });

    it('returns 401 without auth', async () => {
      const res = await request(app).get(`${accountBase}/opml/export`);
      expect(res.status).toBe(401);
    });
  });
});

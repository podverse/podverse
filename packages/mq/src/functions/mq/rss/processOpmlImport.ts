import type { ActiveMQArtemisService } from '@queue/services/activeMQArtemis/index.js';
import type { MQOpmlImportFeed } from '@queue/types/mq.js';

import {
  AccountMembershipEnum,
  type AccountTrustEntitlements,
  ADD_BY_RSS_DISABLED_MESSAGE,
  addByRssFeedLimitReachedMessage,
  buildOpmlImportHourlyKey,
  type CacheGetJson,
  type CacheSetJson,
  emptyOpmlImportTotals,
  followLimitReachedMessage,
  getOpmlImportHourBucket,
  getOpmlImportRetryAfterSeconds,
  hasValidMembership,
  incrementOpmlImportTotals,
  isPlainObject,
  MQ_QUEUES,
  OnDemandParserEventType,
  type OpmlImportCacheEntry,
  type OpmlImportFeedOutcome,
  type OpmlImportPerFeedResult,
  type ProductMembershipCapDefaults,
  resolveAccountEntitlements,
  setOpmlImportCacheEntry,
} from '@podverse/helpers';
import {
  AccountFollowingAddByRSSChannelService,
  AccountFollowingChannelService,
  AccountPendingFollowingChannelService,
  AccountService,
  AddByRssFeedLimitReachedError,
  BillingPriceCatalogService,
  catalogAllowlistTableAdmits,
  FeedService,
  findBlockedFeed,
  FollowLimitReachedError,
} from '@podverse/orm';

import { mqRSSAdd } from './add.js';
import { mqAddByRSSAdd } from './addByRSS.js';

export type ProcessOpmlImportJobParams = {
  accountId: number;
  requestId: string;
  feeds: MQOpmlImportFeed[];
  maxFeedsPerHour: number;
  cacheGetJson: CacheGetJson;
  cacheSetJson: CacheSetJson;
  activeMQArtemisService: ActiveMQArtemisService;
  podcastGetByFeedUrl: (
    feedUrl: string
  ) => Promise<{ podcast_index_id?: number | null; feedId?: number | null } | null>;
  /** When false, skip MQ enqueues (E2E fixtures / sync API path). Default true. */
  enqueueDownstreamJobs?: boolean;
  /** Contact address in the feed-limit sentence. Empty uses the support wording. */
  contactEmail?: string;
  /** When false, a new Add by RSS feed is saved even at the tier. Fixture stacks use this. */
  enforceAddByRssLimit?: boolean;
  /** When false, a feed that would be saved as Add by RSS is reported failed and nothing is saved. Default true. */
  addByRSSEnabled?: boolean;
  /** When set, an unstored feed whose Podcast Index id is not listed is treated as unindexed. */
  catalogPodcastIndexIdAllowlist?: readonly number[] | null;
  /**
   * When false, an account with a valid membership may send an indexed feed to the directory-add
   * job without `allowDirectoryAddByRSS`. Fixture stacks use this. Default true.
   */
  enforceDirectoryAddCapability?: boolean;
};

type HourlyCounter = { count: number };

const isHourlyCounter = (value: unknown): value is HourlyCounter =>
  isPlainObject(value) && typeof value.count === 'number';

type OpmlImportAccountAccess = {
  hasValidMembership: boolean;
  allowDirectoryAddByRSS: boolean;
};

const membershipTierDefaults = (
  membershipId: AccountMembershipEnum,
  capDefaults: ProductMembershipCapDefaults
): AccountTrustEntitlements => {
  if (membershipId === AccountMembershipEnum.Premium) {
    return {
      allowDirectoryAddByRSS: capDefaults.premiumAllowDirectoryAddByRSS,
      maxAddByRSSFeeds: capDefaults.maxAddByRSSFeeds,
      maxManualRefreshesPerHour: capDefaults.premiumMaxManualRefreshesPerHour,
      trackStats: capDefaults.premiumTrackStats,
      allowNotifications: capDefaults.premiumAllowNotifications,
    };
  }
  return {
    allowDirectoryAddByRSS: capDefaults.trialAllowDirectoryAddByRSS,
    maxAddByRSSFeeds: capDefaults.maxAddByRSSFeeds,
    maxManualRefreshesPerHour: capDefaults.trialMaxManualRefreshesPerHour,
    trackStats: capDefaults.trialTrackStats,
    allowNotifications: capDefaults.trialAllowNotifications,
  };
};

/**
 * Reads membership from the account row, never from the queue message. Stored overrides apply
 * only to a valid membership.
 */
const loadAccountAccess = async (accountId: number): Promise<OpmlImportAccountAccess> => {
  const account = await new AccountService().get(accountId, {
    relations: { account_membership_status: { account_membership: true } },
  });
  const status = account?.account_membership_status;
  if (status === undefined || status === null || !hasValidMembership(status)) {
    return { hasValidMembership: false, allowDirectoryAddByRSS: false };
  }

  const membershipId =
    status.account_membership?.id === AccountMembershipEnum.Premium
      ? AccountMembershipEnum.Premium
      : AccountMembershipEnum.Trial;
  const capDefaults = await new BillingPriceCatalogService().resolveProductMembershipCapDefaults();
  const entitlements = resolveAccountEntitlements(
    membershipId,
    {
      allow_directory_add_by_rss: status.allow_directory_add_by_rss,
      max_add_by_rss_feeds: status.max_add_by_rss_feeds,
      max_manual_refreshes_per_hour: status.max_manual_refreshes_per_hour,
      track_stats: status.track_stats,
      allow_notifications: status.allow_notifications,
    },
    membershipTierDefaults(membershipId, capDefaults)
  );
  return { hasValidMembership: true, allowDirectoryAddByRSS: entitlements.allowDirectoryAddByRSS };
};

const getHourlyCount = async (
  cacheGetJson: CacheGetJson,
  accountId: number,
  nowMs: number
): Promise<number> => {
  const key = buildOpmlImportHourlyKey(accountId, getOpmlImportHourBucket(nowMs));
  const entry = await cacheGetJson(key);
  return isHourlyCounter(entry) ? entry.count : 0;
};

const incrementHourlyCount = async (
  cacheGetJson: CacheGetJson,
  cacheSetJson: CacheSetJson,
  accountId: number,
  nowMs: number
): Promise<void> => {
  const key = buildOpmlImportHourlyKey(accountId, getOpmlImportHourBucket(nowMs));
  const entry = await cacheGetJson(key);
  const count = (isHourlyCounter(entry) ? entry.count : 0) + 1;
  await cacheSetJson(key, { count }, 3600);
};

const persistEntry = async (
  cacheSetJson: CacheSetJson,
  entry: OpmlImportCacheEntry
): Promise<void> => {
  await setOpmlImportCacheEntry(cacheSetJson, {
    ...entry,
    updatedAt: new Date().toISOString(),
  });
};

export const processOpmlImportJob = async (
  params: ProcessOpmlImportJobParams
): Promise<OpmlImportCacheEntry> => {
  const {
    accountId,
    requestId,
    feeds,
    maxFeedsPerHour,
    cacheGetJson,
    cacheSetJson,
    activeMQArtemisService,
    podcastGetByFeedUrl,
  } = params;
  const enqueueDownstreamJobs = params.enqueueDownstreamJobs !== false;
  const contactEmail = params.contactEmail ?? '';
  const enforceAddByRssLimit = params.enforceAddByRssLimit !== false;
  const addByRSSEnabled = params.addByRSSEnabled !== false;
  const catalogPodcastIndexIdAllowlist = params.catalogPodcastIndexIdAllowlist ?? null;
  const enforceDirectoryAddCapability = params.enforceDirectoryAddCapability !== false;

  const feedService = new FeedService();
  const followingChannelService = new AccountFollowingChannelService();
  const followingAddByRSSChannelService = new AccountFollowingAddByRSSChannelService();
  const pendingFollowingChannelService = new AccountPendingFollowingChannelService();

  let entry: OpmlImportCacheEntry = {
    requestId,
    accountId,
    status: 'processing',
    totals: emptyOpmlImportTotals(feeds.length),
    results: [],
    updatedAt: new Date().toISOString(),
  };
  await persistEntry(cacheSetJson, entry);

  const accountAccess = await loadAccountAccess(accountId);
  const mayAddToDirectory =
    accountAccess.hasValidMembership &&
    (!enforceDirectoryAddCapability || accountAccess.allowDirectoryAddByRSS);

  const nowMs = Date.now();
  let remainingBudget = Math.max(
    0,
    maxFeedsPerHour - (await getHourlyCount(cacheGetJson, accountId, nowMs))
  );
  let rateLimitedInfo = entry.rateLimited;
  let reachedAddByRssLimit: number | null = null;
  let reachedFollowLimit: number | null = null;

  for (const feed of feeds) {
    let outcome: OpmlImportFeedOutcome;
    let error: string | undefined;
    let feedLimit: number | undefined;

    try {
      const blockedByUrl = await findBlockedFeed({ url: feed.feedUrl });
      if (blockedByUrl !== null) {
        outcome = 'blocked';
      } else {
        const existingFeed = await feedService.getByUrl({ url: feed.feedUrl });
        if (existingFeed?.channel?.id_text) {
          const alreadyFollowed = await followingChannelService.hasFollowedChannel(
            accountId,
            existingFeed.channel.id_text
          );
          if (alreadyFollowed) {
            outcome = 'already_subscribed';
          } else if (reachedFollowLimit !== null) {
            outcome = 'follow_limit';
            feedLimit = reachedFollowLimit;
            error = followLimitReachedMessage(reachedFollowLimit);
          } else {
            await followingChannelService.followChannel(accountId, existingFeed.channel.id_text);
            outcome = 'subscribed';
          }
        } else {
          const alreadyAddByRss = await followingAddByRSSChannelService.hasFollowedAddByRSSChannel(
            accountId,
            feed.feedUrl
          );
          if (alreadyAddByRss) {
            outcome = 'already_subscribed';
          } else if (remainingBudget <= 0) {
            outcome = 'rate_limited';
            rateLimitedInfo = {
              limit: maxFeedsPerHour,
              retryAfterSeconds: getOpmlImportRetryAfterSeconds(nowMs),
            };
          } else {
            const piFeed = await podcastGetByFeedUrl(feed.feedUrl);
            const podcastIndexId =
              typeof piFeed?.podcast_index_id === 'number'
                ? piFeed.podcast_index_id
                : typeof piFeed?.feedId === 'number'
                  ? piFeed.feedId
                  : null;
            const allowlist = catalogPodcastIndexIdAllowlist ?? null;
            const listedInEnv =
              allowlist === null || (podcastIndexId !== null && allowlist.includes(podcastIndexId));
            const listedInTable =
              podcastIndexId !== null && allowlist !== null && !listedInEnv
                ? await catalogAllowlistTableAdmits([podcastIndexId])
                : false;
            const indexedPodcastIndexId =
              podcastIndexId !== null && (listedInEnv || listedInTable) ? podcastIndexId : null;

            if (indexedPodcastIndexId !== null) {
              const blockedByIndex = await findBlockedFeed({
                url: feed.feedUrl,
                podcastIndexId: indexedPodcastIndexId,
              });
              if (blockedByIndex !== null) {
                outcome = 'blocked';
              } else if (!mayAddToDirectory) {
                outcome = 'failed';
              } else {
                await pendingFollowingChannelService.addPendingFollow(accountId, {
                  podcast_index_id: indexedPodcastIndexId,
                  feed_url: feed.feedUrl,
                });
                if (enqueueDownstreamJobs) {
                  await mqRSSAdd(
                    activeMQArtemisService,
                    {
                      ...MQ_QUEUES['rss-on-demand'],
                      feedUrl: feed.feedUrl,
                      podcast_index_id: indexedPodcastIndexId,
                      closeAfterSend: false,
                    },
                    {
                      forceParse: false,
                      onDemandParserEvent: {
                        accountId,
                        remoteParentPodcastIndexId: null,
                        type: OnDemandParserEventType.ADD,
                      },
                    }
                  );
                }
                outcome = 'enqueued_indexed';
                remainingBudget -= 1;
                await incrementHourlyCount(cacheGetJson, cacheSetJson, accountId, nowMs);
              }
            } else if (!addByRSSEnabled) {
              outcome = 'failed';
              error = ADD_BY_RSS_DISABLED_MESSAGE;
            } else if (!accountAccess.hasValidMembership) {
              outcome = 'failed';
            } else if (reachedAddByRssLimit !== null) {
              outcome = 'feed_limit_reached';
              feedLimit = reachedAddByRssLimit;
              error = addByRssFeedLimitReachedMessage(reachedAddByRssLimit, contactEmail);
            } else {
              const addByRssBody = {
                feed_url: feed.feedUrl,
                title: feed.title ?? null,
              };
              if (enforceAddByRssLimit) {
                await followingAddByRSSChannelService.addOrUpdateRSSChannel(
                  accountId,
                  addByRssBody
                );
              } else {
                await followingAddByRSSChannelService.addOrUpdateRSSChannel(
                  accountId,
                  addByRssBody,
                  { enforceLimit: false }
                );
              }
              if (enqueueDownstreamJobs) {
                await mqAddByRSSAdd(activeMQArtemisService, {
                  ...MQ_QUEUES['add-by-rss-on-demand'],
                  accountId,
                  feedUrl: feed.feedUrl,
                  requestId: `${requestId}:${feed.feedUrl}`,
                  closeAfterSend: false,
                });
              }
              outcome = 'added_by_rss';
              remainingBudget -= 1;
              await incrementHourlyCount(cacheGetJson, cacheSetJson, accountId, nowMs);
            }
          }
        }
      }
    } catch (feedError) {
      if (feedError instanceof AddByRssFeedLimitReachedError) {
        outcome = 'feed_limit_reached';
        feedLimit = feedError.limit;
        reachedAddByRssLimit = feedError.limit;
        error = addByRssFeedLimitReachedMessage(feedError.limit, contactEmail);
      } else if (feedError instanceof FollowLimitReachedError) {
        outcome = 'follow_limit';
        feedLimit = feedError.limit;
        reachedFollowLimit = feedError.limit;
        error = followLimitReachedMessage(feedError.limit);
      } else {
        outcome = 'failed';
        error = feedError instanceof Error ? feedError.message : String(feedError);
      }
    }

    const result: OpmlImportPerFeedResult = {
      feedUrl: feed.feedUrl,
      outcome,
      ...(feed.title !== undefined ? { title: feed.title } : {}),
      ...(error !== undefined ? { error } : {}),
      ...(feedLimit !== undefined ? { limit: feedLimit } : {}),
    };
    entry = {
      ...entry,
      status: 'processing',
      totals: incrementOpmlImportTotals(entry.totals, outcome),
      results: [...entry.results, result],
      ...(rateLimitedInfo !== undefined ? { rateLimited: rateLimitedInfo } : {}),
    };
    await persistEntry(cacheSetJson, entry);
  }

  entry = {
    ...entry,
    status: 'completed',
    ...(rateLimitedInfo !== undefined ? { rateLimited: rateLimitedInfo } : {}),
  };
  await persistEntry(cacheSetJson, entry);
  return entry;
};

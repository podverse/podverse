import { config } from '@parser/config/index.js';
import { getParserConfig, getPodcastIndexService } from '@parser/context.js';
import { loggerService } from '@parser/factories/loggerService.js';
import { timerManager } from '@parser/factories/timerManager.js';
// import { handleNewItemsNotifications, handleNewLiveItemsNotifications } from '@parser/lib/notifications.js';
import { handleParsedChannel } from '@parser/lib/rss/channel/channel.js';
import { handleParsedChannelSeasons } from '@parser/lib/rss/channel/channelSeason.js';
import type { DescriptionIngestContext } from '@parser/lib/rss/descriptionIngestContext.js';
import { createDescriptionIngestContext } from '@parser/lib/rss/descriptionIngestContext.js';
import {
  handleGetRSSFeed,
  handleParsedFeed,
  handleRequestRSSFeed,
} from '@parser/lib/rss/feed/feed.js';
import { fetchRssBodyWithTruncationRetry } from '@parser/lib/rss/feed/fetchRssWithTruncationRetry.js';
import {
  recordFeedParseFailure,
  wasFeedParseFailureRecorded,
} from '@parser/lib/rss/feed/recordFeedParseFailure.js';
import type { HandleParsedItemsResult } from '@parser/lib/rss/item/item.js';
import { handleParsedItems } from '@parser/lib/rss/item/item.js';
import type { HandleParsedLiveItemsResult } from '@parser/lib/rss/liveItem/liveItem.js';
import { handleParsedLiveItems } from '@parser/lib/rss/liveItem/liveItem.js';
import { handleAllRemoteItemsFeedParsing } from '@parser/lib/rss/remoteItemParser.js';
import {
  deleteRemoteStubsForParsedFeed,
  resolveRemoteItemStubsForChannel,
} from '@parser/lib/rss/remoteItemStubs.js';
import type { FeedObject } from 'podverse-partytime/core';
import { parseFeed } from 'podverse-partytime/core';

import type { FeedParseFailureReason, ImageShrinkHint } from '@podverse/helpers';
import {
  AccountNotificationTypeEnum,
  automaticParseBypassesTruncationWait,
  DEFAULT_HTTP_TIMEOUT_MS,
  getOnDemandParserEventDateRange,
  ON_DEMAND_ADD_PARSER_LIMIT,
  ON_DEMAND_REFRESH_PARSER_LIMIT,
  OnDemandParserEventType,
  resolveParserMaxFeedBodyBytes,
  sleep,
  truncationBackoffRemainingMs,
} from '@podverse/helpers';
import { canonicalHttpOrHttpsUrl } from '@podverse/helpers-validation';
import type { Channel, Feed, FeedPolicy, Item } from '@podverse/orm';
import {
  AccountFollowingChannelService,
  AccountPendingFollowingChannelService,
  AccountService,
  ChannelSeasonService,
  ChannelService,
  checkIfSpamFeed,
  DEFAULT_SPAM_FEED_ITEM_THRESHOLDS,
  FeedConditionSourceEnum,
  FeedConditionTypeKeyEnum,
  FeedLifecycleStateKeyEnum,
  FeedLogService,
  FeedPolicyService,
  FeedService,
  flushDirectoryFilterPending,
  ItemService,
  OnDemandParserEventService,
  resolveSpamFeedItemThresholds,
  shouldAttemptFeedParseFromLifecycleAndPolicy,
} from '@podverse/orm';
import {
  compatChannelImageDtos,
  compatItemImageDtos,
  itemImagesNotOnChannel,
} from '@podverse/parser-mapping';

// import { firebaseAccessTokenServiceFactory } from '@parser/factories/firebaseAccessTokenService.js';
// import { NotificationsServiceFactory } from '@parser/factories/notificationsService.js';
import { _request } from '../_request.js';
import { handleNewItemAutoDownloadPushes } from '../notifications/handleNewItemAutoDownloadPushes.js';
import {
  getMessageTypeFromMedium,
  handleNewItemNotifications,
} from '../notifications/handleNewItemNotifications.js';
import { handleNewLiveItemNotifications } from '../notifications/handleNewLiveItemNotifications.js';
import { handleNewRemoteItemNotifications } from '../notifications/handleNewRemoteItemNotifications.js';
import { handlePersonAppearanceNotifications } from '../notifications/handlePersonAppearanceNotifications.js';
import { newRemoteItemsFromParsedChannel } from '../notifications/remoteAlbumNotification.js';
import {
  FeedIsParsingError,
  FeedNoChangesSinceLastParsedError,
  FeedNotAFeedError,
  FeedNotInCatalogError,
} from './errors.js';
import {
  classifyFeedParseFailure,
  isMaxResponseSizeError,
  readFeedParseHttpStatus,
} from './feed/classifyFeedParseFailure.js';
import { getParsedFeedMd5Hash } from './hash/parsedFeed.js';
import { createParsedItemStableKeySet } from './itemStableKey.js';
import { installPartytimeResponseBodyLogFilter } from './partytimeLogFilter.js';
import { resolveAllowInsecureHttpMetaboost } from './partytimeMetaBoostOptions.js';

/*
  A directory feed is saved when it has a podcast_index_id and the catalog settings allow a new
  row. A feed that is already stored keeps refreshing. Add by RSS feeds are not saved here.
*/

export const getAndParseRSSFeed = async (url: string, maxFeedBodyBytes: number) => {
  installPartytimeResponseBodyLogFilter();
  const data = await fetchRssBodyWithTruncationRetry({
    url,
    maxFeedBodyBytes,
    request: async (feedUrl, maxBytes) => {
      const response = await _request(feedUrl, {
        maxResponseBytes: maxBytes,
      });
      return response.data as string;
    },
    sleep,
    onRetry: (attempt, delayMs) => {
      loggerService.info(
        `Feed download cut off: url=${url} attempt=${attempt} retry_in_ms=${delayMs}`
      );
    },
  });
  const bodyBytes = Buffer.byteLength(data, 'utf8');
  const parsedFeed = parseFeed(data, {
    allowMissingGuid: true,
    allowInsecureHTTPMetaboost: resolveAllowInsecureHttpMetaboost(),
    maxFeedBodyBytes,
  });

  if (!parsedFeed) {
    if (bodyBytes > maxFeedBodyBytes) {
      throw new Error(
        `getAndParseRSSFeed: response body exceeds max (${bodyBytes} > ${maxFeedBodyBytes}) for ${url}`
      );
    }
    throw new FeedNotAFeedError();
  }

  return parsedFeed;
};

export type ParseRSSOnDemandParserEvent = {
  accountId: number | null;
  remoteParentPodcastIndexId: number | null;
  type: OnDemandParserEventType | null;
};

export type ParseRSSFeedAndSaveToDatabaseOptions = {
  forceParse: boolean; // If true, will parse fully without checking for changes.
  onDemandParserEvent: ParseRSSOnDemandParserEvent;
  /**
   * When set, new-episode notifications and auto-download pushes omit items whose
   * pub_date is missing or earlier than this instant.
   */
  suppressNewItemSideEffectsPublishedBeforeMs?: number;
  /**
   * A listed Podcast Index id that was merged into this feed's id. Lets the catalog allowlist
   * admit the surviving show.
   */
  catalogAllowlistSourcePodcastIndexId?: number;
};

export type ParseRSSFeedAndSaveToDatabaseResult = {
  remoteItemsToParse: {
    url: string;
    podcast_index_id: number;
    options: ParseRSSFeedAndSaveToDatabaseOptions;
  }[];
  imageHints: ImageShrinkHint[];
};

// Handle request delay for specific domains to avoid rate limiting
async function handleRateLimitRequestDelay(url: string) {
  const delayConfig = [
    { regex: /^https?:\/\/(www\.)?wavlake\.com/, delay: DEFAULT_HTTP_TIMEOUT_MS },
  ];

  for (const { regex, delay } of delayConfig) {
    if (regex.test(url)) {
      await sleep(delay);
      break;
    }
  }
}

async function resolvePendingChannelFollows({
  channelIdText,
  feedUrl,
  podcastIndexId,
}: {
  channelIdText: string | null | undefined;
  feedUrl: string;
  podcastIndexId: number;
}): Promise<void> {
  if (!channelIdText) {
    return;
  }

  if (
    typeof AccountPendingFollowingChannelService !== 'function' ||
    typeof AccountFollowingChannelService !== 'function'
  ) {
    return;
  }

  try {
    const accountPendingFollowingChannelService = new AccountPendingFollowingChannelService();
    const accountFollowingChannelService = new AccountFollowingChannelService();
    const pendingFollows = await accountPendingFollowingChannelService.getPendingFollowsForChannel({
      podcast_index_id: podcastIndexId,
      feed_url: feedUrl,
    });

    for (const pendingFollow of pendingFollows) {
      try {
        await accountFollowingChannelService.followChannel(pendingFollow.account_id, channelIdText);
        await accountPendingFollowingChannelService.removePendingFollow(pendingFollow.id);
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        loggerService.warn(
          `resolvePendingChannelFollows: failed pending_follow_id=${pendingFollow.id} account_id=${pendingFollow.account_id} channel_id_text=${channelIdText} reason=${reason}`
        );
      }
    }
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    loggerService.warn(
      `resolvePendingChannelFollows: lookup failed for podcast_index_id=${podcastIndexId} feed_url=${feedUrl} reason=${reason}`
    );
  }
}

const FEED_PARSE_FAILURE_DETAIL_REASONS = new Set<FeedParseFailureReason>([
  'db_value_out_of_range',
  'db_error',
  'parse_error',
  'response_truncated',
  'unknown',
]);

function feedParseFailureDetail(error: unknown): string {
  let message = '';
  if (error instanceof Error) {
    message = error.message;
  } else if (typeof error === 'string') {
    message = error;
  }
  const firstLine = message.split(/\r?\n/, 1)[0] ?? '';
  return firstLine.replace(/<[^>]*>/g, '').slice(0, 200);
}

function logFeedParseFailure(
  feed: Feed | null,
  podcastIndexId: number,
  error: unknown,
  reason: FeedParseFailureReason,
  statusCode: number | null
): void {
  const feedId = feed === null ? 'none' : String(feed.id);
  const httpStatus = statusCode === null ? 'none' : String(statusCode);
  let line = `Feed parse failed: feed_id=${feedId} podcast_index_id=${podcastIndexId} reason=${reason} http_status=${httpStatus}`;
  if (FEED_PARSE_FAILURE_DETAIL_REASONS.has(reason)) {
    const detail = feedParseFailureDetail(error);
    if (detail.length > 0) {
      line = `${line} ${detail}`;
    }
  }
  loggerService.warn(line);
  if (
    FEED_PARSE_FAILURE_DETAIL_REASONS.has(reason) &&
    error instanceof Error &&
    typeof error.stack === 'string' &&
    error.stack.length > 0
  ) {
    loggerService.debug(error.stack);
  }
}

function assertLifecycleAndPolicyAllowParse(feed: Feed, feedPolicy: FeedPolicy | null): void {
  const lifecycleKey =
    feed.feed_lifecycle_state?.feed_lifecycle_state_type?.state_key ??
    FeedLifecycleStateKeyEnum.Active;

  if (
    !shouldAttemptFeedParseFromLifecycleAndPolicy({
      lifecycleStateKey: lifecycleKey,
      feedPolicy,
    })
  ) {
    throw new Error(
      `parseRSSFeedAndSaveToDatabase: feed lifecycle/policy blocks parse for ${feed.id} ${feed.podcast_index_id} ${feed.url}`
    );
  }
}

export const parseRSSFeedAndSaveToDatabase = async (
  url: string,
  podcast_index_id: number,
  options: ParseRSSFeedAndSaveToDatabaseOptions
): Promise<ParseRSSFeedAndSaveToDatabaseResult> => {
  const { onDemandParserEvent, catalogAllowlistSourcePodcastIndexId } = options;
  const onDemandParserEventService = new OnDemandParserEventService();

  if (onDemandParserEvent) {
    const { accountId, type } = onDemandParserEvent;
    if (accountId && type) {
      if (type === OnDemandParserEventType.ADD) {
        const count = await onDemandParserEventService.getCountByAccountIdAndTypeSince(
          accountId,
          OnDemandParserEventType.ADD,
          getOnDemandParserEventDateRange()
        );
        if (count >= ON_DEMAND_ADD_PARSER_LIMIT) {
          throw new Error('Monthly on-demand add feed parser limit reached');
        }
      } else if (type === OnDemandParserEventType.REFRESH) {
        const count = await onDemandParserEventService.getCountByAccountIdAndTypeSince(
          accountId,
          OnDemandParserEventType.REFRESH,
          getOnDemandParserEventDateRange()
        );
        if (count >= ON_DEMAND_REFRESH_PARSER_LIMIT) {
          throw new Error('Monthly on-demand refresh feed parser limit reached');
        }
      }
    }
  }

  const feedService = new FeedService();
  const feedPolicyService = new FeedPolicyService();
  const channelService = new ChannelService();
  let feed = null;
  let channel = null;
  let parsingLockAcquired = false;

  const timerFullRunLabel = `parseRSSFeedAndSaveToDatabase ${url} ${podcast_index_id}`;
  timerManager.start(timerFullRunLabel);

  let parsedFeed: FeedObject | null = null;
  let descriptionContext: DescriptionIngestContext | null = null;
  const imageHints: ImageShrinkHint[] = [];
  let parseSucceeded = false;
  let parseSkippedNoChanges = false;

  try {
    if (!url || !podcast_index_id) {
      throw new Error(
        `parseRSSFeedAndSaveToDatabase: url or podcast_index_id is missing for ${url} ${podcast_index_id}`
      );
    }

    const canonicalUrl = canonicalHttpOrHttpsUrl(url);
    if (canonicalUrl === null) {
      throw new Error(`parseRSSFeedAndSaveToDatabase: invalid feed URL: ${url}`);
    }
    url = canonicalUrl;

    await handleRateLimitRequestDelay(url);

    loggerService.info(
      `parseRSSFeedAndSaveToDatabase url: ${url} podcast_index_id: ${podcast_index_id}`
    );
    feed = await handleGetRSSFeed(url, podcast_index_id, {
      catalogAllowlistSourcePodcastIndexId,
    });
    const policyBeforeFetch = await feedPolicyService.recomputePolicy(feed.id);
    assertLifecycleAndPolicyAllowParse(feed, policyBeforeFetch);

    if (
      !automaticParseBypassesTruncationWait({
        forceParse: options.forceParse,
        onDemandAccountId: options.onDemandParserEvent.accountId,
      })
    ) {
      const feedLog = feed.feed_log;
      const waitMs = truncationBackoffRemainingMs({
        reason: feedLog?.last_parse_failure_reason ?? null,
        lastFailedAt: feedLog?.last_failed_parse_time ?? null,
        consecutiveFailures: feedLog?.consecutive_truncation_failures ?? 0,
        now: new Date(),
      });
      if (waitMs > 0) {
        loggerService.info(
          `Feed parse waiting: feed_id=${feed.id} podcast_index_id=${podcast_index_id} wait_ms=${waitMs}`
        );
        return { remoteItemsToParse: [], imageHints: [] };
      }
    }

    channel = await channelService.getByFeedId(feed.id);
    if (channel && !channel.title) {
      try {
        const podcastIndexService = getPodcastIndexService();
        const podcastIndexById = await podcastIndexService.podcastGetById(podcast_index_id);
        const piTitle = podcastIndexById?.feed?.title;
        if (typeof piTitle === 'string' && piTitle.trim()) {
          channel = await channelService.update(channel.id, {
            title: piTitle.trim(),
            sortable_title: piTitle.trim(),
            medium_id: channel.medium_id,
          });
        }
      } catch {
        // Best-effort PI metadata enrichment for minimally persisted channels.
      }
    }

    parsingLockAcquired = await feedService.tryStartParsing(feed.id);
    if (!parsingLockAcquired) {
      throw new FeedIsParsingError(feed.id);
    }

    if (feed.url !== url) {
      feed = await feedService.update(feed.id, { url });
    }

    const defaultMaxFeedBodyBytes = resolveParserMaxFeedBodyBytes(
      process.env.PARSER_MAX_FEED_BODY_BYTES
    );
    const maxFeedBodyBytes = feed.max_response_body_bytes_override ?? defaultMaxFeedBodyBytes;

    parsedFeed = await handleRequestRSSFeed(feed, maxFeedBodyBytes);
    await feedPolicyService.setCondition({
      feedId: feed.id,
      conditionKey: FeedConditionTypeKeyEnum.OversizedDetected,
      isActive: false,
      source: FeedConditionSourceEnum.Auto,
      note: null,
    });
    feed = await handleParsedFeed(parsedFeed, feed, options);
    descriptionContext = createDescriptionIngestContext(feed.description_length_tier_override);

    const parserRuntimeSettings = getParserConfig().parser;
    const spamThresholds = parserRuntimeSettings
      ? {
          defaultLimit: parserRuntimeSettings.spamFeedItemThresholdDefault,
          spamPermittedLimit: parserRuntimeSettings.spamFeedItemThresholdSpamPermitted,
        }
      : DEFAULT_SPAM_FEED_ITEM_THRESHOLDS;
    const effectiveSpamThresholds = resolveSpamFeedItemThresholds(
      spamThresholds,
      feed.spam_item_limit_override
    );

    const activeConditionKeysBeforeSpamCheck = await feedPolicyService.getActiveConditionKeys(
      feed.id
    );

    if (checkIfSpamFeed(parsedFeed, activeConditionKeysBeforeSpamCheck, effectiveSpamThresholds)) {
      await feedPolicyService.setCondition({
        feedId: feed.id,
        conditionKey: FeedConditionTypeKeyEnum.SpamDetected,
        isActive: true,
        source: FeedConditionSourceEnum.Auto,
        note: 'Parser detected item/live-item count above configured spam threshold',
      });
      await feedService.refreshFeedPolicy(feed.id);
      throw new Error(
        `parseRSSFeedAndSaveToDatabase: feed is spam ${feed.id} ${feed.podcast_index_id} ${feed.url}`
      );
    }
    await feedPolicyService.setCondition({
      feedId: feed.id,
      conditionKey: FeedConditionTypeKeyEnum.SpamDetected,
      isActive: false,
      source: FeedConditionSourceEnum.Auto,
      note: null,
    });
    const policyAfterFetch = await feedService.refreshFeedPolicy(feed.id);
    assertLifecycleAndPolicyAllowParse(feed, policyAfterFetch);

    channel = await channelService.getOrCreateByFeed(feed);

    await handleParsedChannelSeasons(parsedFeed, channel);
    const channelSeasonService = new ChannelSeasonService();
    const channelSeasonIndex = await channelSeasonService.getChannelSeasonIndex(channel);

    const parsedChannelResult = await handleParsedChannel(
      parsedFeed,
      channel,
      channelSeasonIndex,
      descriptionContext
    );
    const newRemoteItems = newRemoteItemsFromParsedChannel(parsedChannelResult);
    await resolvePendingChannelFollows({
      channelIdText: channel.id_text,
      feedUrl: feed.url,
      podcastIndexId: feed.podcast_index_id,
    });

    const hintCreatedAt = new Date().toISOString();
    const channelImageDtos = compatChannelImageDtos(parsedFeed);
    const channelImageUrls = new Set(
      channelImageDtos.map((image) => image.url).filter((url) => url.length > 0)
    );
    for (const image of channelImageDtos) {
      if (image.url) {
        imageHints.push({
          url: image.url,
          entityType: 'channel',
          hintCreatedAt,
        });
      }
    }

    loggerService.info(`item count: ${parsedFeed.items.length}`);

    const parsedItemStableKeys = createParsedItemStableKeySet(parsedFeed.items);

    const newItemIdentifiers: HandleParsedItemsResult = await handleParsedItems(
      parsedFeed.items,
      channel,
      channelSeasonIndex,
      descriptionContext,
      channelImageUrls
    );
    for (const item of parsedFeed.items) {
      const itemImageDtos = itemImagesNotOnChannel(compatItemImageDtos(item), channelImageUrls);
      for (const image of itemImageDtos) {
        if (image.url) {
          imageHints.push({
            url: image.url,
            entityType: 'item',
            hintCreatedAt,
          });
        }
      }
    }
    let newLiveItemIdentifiers: HandleParsedLiveItemsResult = {
      pendingItemGuids: [],
      liveItemGuids: [],
    };

    // When the feed has no podcast:liveItem, partytime omits podcastLiveItems. Reconcile stored
    // live items for a channel that has carried them.
    if (parsedFeed.podcastLiveItems || channel.may_have_live_items === true) {
      newLiveItemIdentifiers = await handleParsedLiveItems(
        parsedFeed.podcastLiveItems ?? [],
        channel,
        channelSeasonIndex,
        descriptionContext,
        parsedItemStableKeys,
        newItemIdentifiers.updatedItemIds,
        channelImageUrls
      );
    }

    // Livestream notifications run before new-content and auto-download pushes so a live
    // start is not delayed by those sends.
    if (
      newLiveItemIdentifiers.pendingItemGuids.length > 0 ||
      newLiveItemIdentifiers.liveItemGuids.length > 0
    ) {
      await handleNewLiveItemNotifications(channel, newLiveItemIdentifiers);
      if (newLiveItemIdentifiers.pendingItemGuids.length > 0) {
        await handlePersonAppearanceNotifications({
          channel,
          coveringType: AccountNotificationTypeEnum.LivestreamScheduled,
          itemGuidEnclosureUrls: [],
          itemGuids: newLiveItemIdentifiers.pendingItemGuids,
          linkMessageType: 'livestream-scheduled',
        });
      }
      if (newLiveItemIdentifiers.liveItemGuids.length > 0) {
        await handlePersonAppearanceNotifications({
          channel,
          coveringType: AccountNotificationTypeEnum.LivestreamStarting,
          itemGuidEnclosureUrls: [],
          itemGuids: newLiveItemIdentifiers.liveItemGuids,
          linkMessageType: 'livestream-started',
        });
      }
    }

    // A channel with no stored episodes treats every item as new. New-episode
    // notifications and auto-download wait until a later parse.
    if (channel !== null && newItemIdentifiers.hadStoredItems) {
      const sideEffectIdentifiers = await filterNewItemSideEffectsPublishedBefore(
        channel,
        newItemIdentifiers,
        options.suppressNewItemSideEffectsPublishedBeforeMs
      );
      if (
        sideEffectIdentifiers.newItemGuids.length > 0 ||
        sideEffectIdentifiers.newItemGuidEnclosureUrls.length > 0
      ) {
        await handleNewItemNotifications(channel, sideEffectIdentifiers);
        await handlePersonAppearanceNotifications({
          channel,
          coveringType: AccountNotificationTypeEnum.NewItem,
          itemGuidEnclosureUrls: sideEffectIdentifiers.newItemGuidEnclosureUrls,
          itemGuids: sideEffectIdentifiers.newItemGuids,
          linkMessageType: getMessageTypeFromMedium(channel.medium_id),
        });
        await handleNewItemAutoDownloadPushes(channel, sideEffectIdentifiers);
      }
    }

    if (newRemoteItems.length > 0) {
      await handleNewRemoteItemNotifications(channel, newRemoteItems);
    }

    await deleteRemoteStubsForParsedFeed(feed, channel.id);

    const feedLogService = new FeedLogService();
    await feedLogService.update(feed, {
      last_finished_parse_time: new Date(),
      last_parse_failure_reason: null,
      consecutive_truncation_failures: 0,
    });
    parseSucceeded = true;
  } catch (error) {
    if (feed?.id && isMaxResponseSizeError(error)) {
      await feedPolicyService.setCondition({
        feedId: feed.id,
        conditionKey: FeedConditionTypeKeyEnum.OversizedDetected,
        isActive: true,
        source: FeedConditionSourceEnum.Auto,
        note: 'Outbound response exceeded configured max response bytes',
      });
      await feedService.refreshFeedPolicy(feed.id);
    }

    if (error instanceof FeedIsParsingError) {
      // Lock loser must be a pure no-op: no parse writes, no feed-log writes, no on-demand event row.
      loggerService.warn(`Feed ${feed?.id} is already parsing.`);
      // return so the is_parsing flag is not reset
      return { remoteItemsToParse: [], imageHints };
    } else if (error instanceof FeedNotInCatalogError) {
      loggerService.info(error.message);
      return { remoteItemsToParse: [], imageHints };
    } else if (error instanceof FeedNoChangesSinceLastParsedError) {
      parseSkippedNoChanges = true;
      loggerService.warn(`Feed ${feed?.id} has no changes since last parsed.`);
    } else {
      const reason = classifyFeedParseFailure(error);
      const statusCode = readFeedParseHttpStatus(error);
      if (feed && !wasFeedParseFailureRecorded(error)) {
        const feedLogService = new FeedLogService();
        await recordFeedParseFailure(feed, feedLogService, {
          ...(typeof statusCode === 'number' ? { last_http_status: statusCode } : {}),
          last_parse_failure_reason: reason,
        });
      }
      logFeedParseFailure(feed, podcast_index_id, error, reason, statusCode);
    }
  } finally {
    loggerService.info(
      `Finished parsing channel: ${channel?.id} ${channel?.id_text} feed: ${feed?.id} url: ${url} podcast_index_id: ${podcast_index_id}`
    );
    timerManager.endAll();
    if (feed && parsingLockAcquired) {
      const feedUpdateDto: {
        is_parsing: null;
        last_parsed_file_hash?: string;
        description_truncated_count?: number;
        description_longest_source_length?: number | null;
        description_truncated_at?: Date;
      } = {
        is_parsing: null,
      };
      if (parseSucceeded && parsedFeed) {
        feedUpdateDto.last_parsed_file_hash = getParsedFeedMd5Hash(parsedFeed);
        if (descriptionContext) {
          const { truncatedCount, longestSourceLength } = descriptionContext.stats;
          feedUpdateDto.description_truncated_count = truncatedCount;
          feedUpdateDto.description_longest_source_length =
            longestSourceLength > 0 ? longestSourceLength : null;
          if (truncatedCount > 0) {
            feedUpdateDto.description_truncated_at = new Date();
          }
        }
      }
      await feedService.update(feed.id, feedUpdateDto);
    }

    if (parsingLockAcquired && onDemandParserEvent) {
      const { accountId, remoteParentPodcastIndexId, type } = onDemandParserEvent;
      if (accountId && type) {
        const accountService = new AccountService();
        const account = await accountService.get(accountId);
        if (account) {
          await onDemandParserEventService.create({
            account,
            podcastIndexId: podcast_index_id,
            remoteParentPodcastIndexId: remoteParentPodcastIndexId,
            type,
          });
        }
      }
    }

    // Publishes notes recorded for this feed, including when the parse stops early.
    if (typeof feed?.id === 'number') {
      await flushDirectoryFilterPending();
    }
  }

  if (config.parser?.addRemoteItemsToMQ) {
    if (channel) {
      const remoteItems = await handleAllRemoteItemsFeedParsing(channel, {
        accountId: onDemandParserEvent?.accountId || null,
        remoteParentPodcastIndexId: podcast_index_id,
      });
      return { remoteItemsToParse: remoteItems, imageHints };
    }
  } else if (channel && (parseSucceeded || parseSkippedNoChanges)) {
    // Runs after the feed's parsing lock is released, so a parse that hit "no changes" still
    // re-asks the index provider about references it did not know last time.
    await resolveRemoteItemStubsForChannel(channel);
  }

  return { remoteItemsToParse: [], imageHints };
};

/**
 * Keep identifiers whose pub_date is at or after cutoffMs.
 * A missing pub_date is dropped. When cutoffMs is omitted, the lists are unchanged.
 */
async function filterNewItemSideEffectsPublishedBefore(
  channel: Channel,
  identifiers: HandleParsedItemsResult,
  cutoffMs: number | undefined
): Promise<HandleParsedItemsResult> {
  if (cutoffMs === undefined) {
    return identifiers;
  }

  const itemService = new ItemService();
  const guidItems =
    identifiers.newItemGuids.length > 0
      ? await itemService.getManyByGuid(channel, identifiers.newItemGuids)
      : [];
  const enclosureItems =
    identifiers.newItemGuidEnclosureUrls.length > 0
      ? await itemService.getManyByGuidEnclosureUrl(channel, identifiers.newItemGuidEnclosureUrls)
      : [];

  return {
    hadStoredItems: identifiers.hadStoredItems,
    newItemGuids: identifiers.newItemGuids.filter((guid) =>
      pubDateIsOnOrAfterCutoff(pubDateForItemKey(guidItems, 'guid', guid), cutoffMs)
    ),
    newItemGuidEnclosureUrls: identifiers.newItemGuidEnclosureUrls.filter((url) =>
      pubDateIsOnOrAfterCutoff(
        pubDateForItemKey(enclosureItems, 'guid_enclosure_url', url),
        cutoffMs
      )
    ),
    updatedItemIds: identifiers.updatedItemIds,
  };
}

function pubDateForItemKey(
  items: readonly Item[],
  key: 'guid' | 'guid_enclosure_url',
  value: string
): Date | string | null | undefined {
  const match = items.find((item) => item[key] === value);
  return match === undefined ? null : match.pub_date;
}

function pubDateIsOnOrAfterCutoff(
  pubDate: Date | string | null | undefined,
  cutoffMs: number
): boolean {
  if (pubDate === null || pubDate === undefined) {
    return false;
  }
  const ms = pubDate instanceof Date ? pubDate.getTime() : Date.parse(pubDate);
  return Number.isFinite(ms) && ms >= cutoffMs;
}

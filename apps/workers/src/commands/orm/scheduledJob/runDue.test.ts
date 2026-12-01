import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { FeedParseFailureReason } from '@podverse/helpers';
import { PARSER_MAX_FEED_BODY_BYTES_MAX } from '@podverse/helpers';

const {
  campaignGetByIdTextMock,
  campaignMarkSendingMock,
  campaignMarkSentMock,
  claimDueBatchMock,
  dispatchAdminNotificationCampaignMock,
  applyDirectoryFilterNotesMock,
  feedGetMock,
  feedGetByPodcastIndexIdMock,
  feedLogUpdateMock,
  feedRefreshPolicyMock,
  feedUpdateMock,
  getIndexProviderMock,
  listDuePendingBatchMock,
  loggerErrorMock,
  loggerInfoMock,
  loggerWarnMock,
  markCancelledMock,
  markCompletedMock,
  markFailedMock,
  parseAdminNotificationSendPayloadMock,
  parsePodcastIndexFeedDirectlyMock,
  podcastGetByIdMock,
  readFeedLastParseOutcomeMock,
  recheckRemoteChannelStubMock,
  setConditionMock,
  releaseStaleRunningBeforeMock,
  repointRemoteChannelStubMock,
  requeueWithBackoffMock,
  shouldAttemptFeedParseMock,
} = vi.hoisted(() => ({
  campaignGetByIdTextMock: vi.fn(),
  campaignMarkSendingMock: vi.fn(),
  campaignMarkSentMock: vi.fn(),
  claimDueBatchMock: vi.fn(),
  dispatchAdminNotificationCampaignMock: vi.fn(),
  applyDirectoryFilterNotesMock: vi.fn(),
  feedGetMock: vi.fn(),
  feedGetByPodcastIndexIdMock: vi.fn(),
  feedLogUpdateMock: vi.fn(),
  feedRefreshPolicyMock: vi.fn(),
  feedUpdateMock: vi.fn(),
  getIndexProviderMock: vi.fn(),
  listDuePendingBatchMock: vi.fn(),
  loggerErrorMock: vi.fn(),
  loggerInfoMock: vi.fn(),
  loggerWarnMock: vi.fn(),
  markCancelledMock: vi.fn(),
  markCompletedMock: vi.fn(),
  markFailedMock: vi.fn(),
  parseAdminNotificationSendPayloadMock: vi.fn(),
  parsePodcastIndexFeedDirectlyMock: vi.fn(),
  podcastGetByIdMock: vi.fn(),
  readFeedLastParseOutcomeMock: vi.fn(),
  recheckRemoteChannelStubMock: vi.fn(),
  setConditionMock: vi.fn(),
  releaseStaleRunningBeforeMock: vi.fn(),
  repointRemoteChannelStubMock: vi.fn(),
  requeueWithBackoffMock: vi.fn(),
  shouldAttemptFeedParseMock: vi.fn(),
}));

vi.mock('@workers/commands/parser/rss/parseFeed.js', () => ({
  parsePodcastIndexFeedDirectly: parsePodcastIndexFeedDirectlyMock,
}));

vi.mock('@workers/config/index.js', () => ({
  getPodcastIndexConfig: () => ({ rateLimitDelay: 333 }),
}));

vi.mock('@workers/factories/indexProvider.js', () => ({
  getIndexProvider: getIndexProviderMock,
}));

vi.mock('@workers/factories/podcastIndexService.js', () => ({
  getPodcastIndexService: () => ({ podcastGetById: podcastGetByIdMock }),
}));

vi.mock('@workers/factories/logger.js', () => ({
  getLogger: () => ({
    error: loggerErrorMock,
    info: loggerInfoMock,
    warn: loggerWarnMock,
  }),
}));

vi.mock('@workers/lib/remoteStubs/remoteStubActions.js', () => ({
  recheckRemoteChannelStub: recheckRemoteChannelStubMock,
  repointRemoteChannelStub: repointRemoteChannelStubMock,
}));

vi.mock('@podverse/directory-filter-index', () => ({
  applyDirectoryFilterNotes: applyDirectoryFilterNotesMock,
}));

vi.mock('@podverse/orm', async () => {
  const { isPermanentFeedParseFailure } = await import('@podverse/helpers');

  class MockScheduledJobService {
    claimDueBatch = claimDueBatchMock;
    listDuePendingBatch = listDuePendingBatchMock;
    markCancelled = markCancelledMock;
    markCompleted = markCompletedMock;
    markFailed = markFailedMock;
    releaseStaleRunningBefore = releaseStaleRunningBeforeMock;
    requeueWithBackoff = requeueWithBackoffMock;
  }

  class MockAdminNotificationCampaignService {
    getByIdText = campaignGetByIdTextMock;
    markSending = campaignMarkSendingMock;
    markSent = campaignMarkSentMock;
  }

  class MockFeedService {
    get = feedGetMock;
    getByPodcastIndexId = feedGetByPodcastIndexIdMock;
    refreshFeedPolicy = feedRefreshPolicyMock;
    update = feedUpdateMock;
  }

  class MockFeedPolicyService {
    setCondition = setConditionMock;
  }

  class MockFeedLogService {
    update = feedLogUpdateMock;
  }

  const permanentMaxAttempts = 2;
  function decideMigrationFeedRetry(
    attempts: number,
    reason: FeedParseFailureReason | null
  ): { action: 'fail'; reason: string } | { action: 'retry'; message: string } {
    if (
      reason !== null &&
      isPermanentFeedParseFailure(reason) &&
      attempts >= permanentMaxAttempts
    ) {
      return { action: 'fail', reason };
    }
    return {
      action: 'retry',
      message: `Migration feed parse failed: reason=${reason ?? 'unknown'}`,
    };
  }

  return {
    ADMIN_NOTIFICATION_SEND_JOB_TYPE: 'admin-notification-send',
    DIRECTORY_FILTER_SYNC_JOB_TYPE: 'directory-filter-sync',
    AdminNotificationCampaignService: MockAdminNotificationCampaignService,
    FEED_FORCE_REPARSE_JOB_TYPE: 'feed-force-reparse',
    FeedConditionSourceEnum: { Auto: 'auto' },
    FeedConditionTypeKeyEnum: { OversizedDetected: 'oversized_detected' },
    FeedLifecycleStateKeyEnum: { Active: 'active' },
    FeedLogService: MockFeedLogService,
    FeedPolicyReasonEnum: { OversizedDetected: 'oversized_detected' },
    FeedPolicyService: MockFeedPolicyService,
    FeedService: MockFeedService,
    decideMigrationFeedRetry,
    REMOTE_STUB_PROMOTE_JOB_TYPE: 'remote-stub-promote',
    REMOTE_STUB_RECHECK_JOB_TYPE: 'remote-stub-recheck',
    REMOTE_STUB_REPOINT_JOB_TYPE: 'remote-stub-repoint',
    ScheduledJobService: MockScheduledJobService,
    dispatchAdminNotificationCampaign: dispatchAdminNotificationCampaignMock,
    parseAdminNotificationSendPayload: parseAdminNotificationSendPayloadMock,
    parseFeedForceReparsePayload: (payload: { feedId?: unknown }) =>
      typeof payload.feedId === 'number'
        ? { feedId: payload.feedId, reason: 'description_tier_change' }
        : null,
    parseRemoteStubPromotePayload: (payload: {
      indexProvider?: unknown;
      providerFeedId?: unknown;
    }) =>
      payload.indexProvider === 'podcast_index' && typeof payload.providerFeedId === 'string'
        ? { indexProvider: payload.indexProvider, providerFeedId: payload.providerFeedId.trim() }
        : null,
    parseRemoteStubRecheckPayload: (payload: { remoteChannelStubId?: unknown }) =>
      typeof payload.remoteChannelStubId === 'number'
        ? { remoteChannelStubId: payload.remoteChannelStubId }
        : null,
    parseRemoteStubRepointPayload: (payload: {
      remoteChannelStubId?: unknown;
      targetProviderFeedId?: unknown;
    }) =>
      typeof payload.remoteChannelStubId === 'number' &&
      typeof payload.targetProviderFeedId === 'string' &&
      payload.targetProviderFeedId.trim() !== ''
        ? {
            remoteChannelStubId: payload.remoteChannelStubId,
            targetProviderFeedId: payload.targetProviderFeedId.trim(),
          }
        : null,
    shouldAttemptFeedParseFromLifecycleAndPolicy: shouldAttemptFeedParseMock,
    V4_MIGRATION_FEED_RETRY_JOB_TYPE: 'v4-migration-feed-retry',
    getV4MigrationFeedRetryBackoffMs: (attempts: number) => {
      const hours = [1, 6, 24, 24, 24];
      const index = Math.max(attempts, 1) - 1;
      return (hours[index] ?? 24) * 60 * 60 * 1000;
    },
    parseV4MigrationFeedRetryPayload: (payload: { feedId?: unknown }) =>
      typeof payload.feedId === 'number' ? { feedId: payload.feedId, schedule: 'standard' } : null,
    readFeedLastParseOutcome: readFeedLastParseOutcomeMock,
  };
});

import { scheduledJobsRunDue } from './runDue.js';

const reparseJob = {
  attempts: 1,
  created_at: new Date('2026-10-01T12:00:00.000Z'),
  dedupe_key: 'feed-force-reparse:55',
  id: 31,
  job_type: 'feed-force-reparse',
  max_attempts: 5,
  payload: { feedId: 55, reason: 'description_tier_change' },
};

const migrationRetryJob = {
  attempts: 1,
  created_at: new Date('2026-10-01T12:00:00.000Z'),
  dedupe_key: 'v4-migration-feed-retry:56',
  id: 32,
  job_type: 'v4-migration-feed-retry',
  max_attempts: 6,
  payload: { feedId: 56 },
};

const migrationFeed: {
  id: number;
  podcast_index_id: number;
  max_response_body_bytes_override: number | null;
  feed_lifecycle_state: {
    feed_lifecycle_state_type: { state_key: string };
  } | null;
  feed_policy: { primary_block_reason: string | null } | null;
} = {
  id: 56,
  podcast_index_id: 9056,
  max_response_body_bytes_override: null,
  feed_lifecycle_state: null,
  feed_policy: null,
};

const HOUR_MS = 60 * 60 * 1000;

const campaignJob = {
  attempts: 1,
  dedupe_key: 'admin-notification:campaign:abc',
  id: 18,
  job_type: 'admin-notification-send',
  max_attempts: 5,
  payload: { campaignIdText: 'abc' },
};

const recheckJob = {
  attempts: 1,
  created_at: new Date('2026-10-01T12:00:00.000Z'),
  dedupe_key: 'remote-stub-recheck:77',
  id: 41,
  job_type: 'remote-stub-recheck',
  max_attempts: 5,
  payload: { remoteChannelStubId: 77 },
};

const repointJob = {
  attempts: 1,
  created_at: new Date('2026-10-01T12:00:00.000Z'),
  dedupe_key: 'remote-stub-repoint:78',
  id: 42,
  job_type: 'remote-stub-repoint',
  max_attempts: 5,
  payload: { remoteChannelStubId: 78, targetProviderFeedId: '9002' },
};

const promoteJob = {
  attempts: 1,
  created_at: new Date('2026-10-01T12:00:00.000Z'),
  dedupe_key: 'remote-stub-promote:podcast_index:9055',
  id: 43,
  job_type: 'remote-stub-promote',
  max_attempts: 5,
  payload: { indexProvider: 'podcast_index', providerFeedId: '9055' },
};

describe('scheduledJobsRunDue', () => {
  beforeEach(() => {
    campaignGetByIdTextMock.mockReset();
    campaignMarkSendingMock.mockReset();
    campaignMarkSentMock.mockReset();
    claimDueBatchMock.mockReset();
    dispatchAdminNotificationCampaignMock.mockReset();
    applyDirectoryFilterNotesMock.mockReset();
    feedGetByPodcastIndexIdMock.mockReset();
    getIndexProviderMock.mockReset();
    listDuePendingBatchMock.mockReset();
    loggerErrorMock.mockReset();
    loggerInfoMock.mockReset();
    loggerWarnMock.mockReset();
    markCancelledMock.mockReset();
    markCompletedMock.mockReset();
    markFailedMock.mockReset();
    parseAdminNotificationSendPayloadMock.mockReset();
    recheckRemoteChannelStubMock.mockReset();
    releaseStaleRunningBeforeMock.mockReset();
    repointRemoteChannelStubMock.mockReset();
    requeueWithBackoffMock.mockReset();
    shouldAttemptFeedParseMock.mockReset();
    parsePodcastIndexFeedDirectlyMock.mockReset();
    podcastGetByIdMock.mockReset();
    readFeedLastParseOutcomeMock.mockReset();
    feedLogUpdateMock.mockReset();
    feedRefreshPolicyMock.mockReset();
    feedUpdateMock.mockReset();
    setConditionMock.mockReset();

    releaseStaleRunningBeforeMock.mockResolvedValue(0);
    claimDueBatchMock.mockResolvedValue([]);
    parseAdminNotificationSendPayloadMock.mockReturnValue({ campaignIdText: 'abc' });
    getIndexProviderMock.mockReturnValue({ id: 'podcast_index' });
    recheckRemoteChannelStubMock.mockResolvedValue('refreshed');
    repointRemoteChannelStubMock.mockResolvedValue('repointed');
    feedGetByPodcastIndexIdMock.mockResolvedValue(null);
    shouldAttemptFeedParseMock.mockReturnValue(true);
    parsePodcastIndexFeedDirectlyMock.mockResolvedValue(undefined);
    applyDirectoryFilterNotesMock.mockResolvedValue('ok');
  });

  it('runs dry-run listing without claiming jobs', async () => {
    listDuePendingBatchMock.mockResolvedValue([
      {
        attempts: 0,
        id: 9,
        job_type: 'admin-notification-send',
        max_attempts: 5,
        run_after: new Date('2026-03-01T00:00:00.000Z'),
      },
    ]);

    await scheduledJobsRunDue({ 'dry-run': '', _: [] });

    expect(listDuePendingBatchMock).toHaveBeenCalledTimes(1);
    expect(claimDueBatchMock).not.toHaveBeenCalled();
  });

  it('cancels rather than retries when the handler reports the work is moot', async () => {
    claimDueBatchMock.mockResolvedValue([campaignJob]);
    campaignGetByIdTextMock.mockResolvedValue(null);

    await scheduledJobsRunDue({ _: [] });

    expect(markCancelledMock).toHaveBeenCalledWith(18, 'Notification campaign not found');
    expect(dispatchAdminNotificationCampaignMock).not.toHaveBeenCalled();
    expect(markCompletedMock).not.toHaveBeenCalled();
    expect(requeueWithBackoffMock).not.toHaveBeenCalled();
  });

  it('marks completed after the handler succeeds', async () => {
    claimDueBatchMock.mockResolvedValue([campaignJob]);
    campaignGetByIdTextMock.mockResolvedValue({ id: 3 });

    await scheduledJobsRunDue({ _: [] });

    expect(dispatchAdminNotificationCampaignMock).toHaveBeenCalledTimes(1);
    expect(markCompletedMock).toHaveBeenCalledWith(18);
    expect(markCancelledMock).not.toHaveBeenCalled();
  });

  it('fails a job whose type has no registered handler', async () => {
    claimDueBatchMock.mockResolvedValue([
      {
        attempts: 0,
        dedupe_key: 'unrecognized:account:7',
        id: 21,
        job_type: 'not-a-real-job-type',
        max_attempts: 5,
        payload: {},
      },
    ]);

    await scheduledJobsRunDue({ _: [] });

    expect(markFailedMock).toHaveBeenCalledWith(
      21,
      'No handler registered for job_type=not-a-real-job-type'
    );
  });

  it('requeues with backoff when the handler throws and attempts remain', async () => {
    claimDueBatchMock.mockResolvedValue([campaignJob]);
    campaignGetByIdTextMock.mockRejectedValue(new Error('database unavailable'));

    await scheduledJobsRunDue({ _: [] });

    expect(requeueWithBackoffMock).toHaveBeenCalledWith(18, 'database unavailable', 10 * 60 * 1000);
    expect(markFailedMock).not.toHaveBeenCalled();
  });

  describe('feed-force-reparse', () => {
    beforeEach(() => {
      feedGetMock.mockReset();
      parsePodcastIndexFeedDirectlyMock.mockReset();
      shouldAttemptFeedParseMock.mockReset();
      claimDueBatchMock.mockResolvedValue([reparseJob]);
      shouldAttemptFeedParseMock.mockReturnValue(true);
      parsePodcastIndexFeedDirectlyMock.mockResolvedValue(undefined);
    });

    it('cancels when the feed no longer exists', async () => {
      feedGetMock.mockResolvedValue(null);

      await scheduledJobsRunDue({ _: [] });

      expect(markCancelledMock).toHaveBeenCalledWith(31, 'Feed not found');
      expect(parsePodcastIndexFeedDirectlyMock).not.toHaveBeenCalled();
    });

    it('cancels when the feed may not be parsed', async () => {
      feedGetMock.mockResolvedValue({
        id: 55,
        podcast_index_id: 9055,
        feed_lifecycle_state: { feed_lifecycle_state_type: { state_key: 'merged' } },
        feed_policy: null,
      });
      shouldAttemptFeedParseMock.mockReturnValue(false);

      await scheduledJobsRunDue({ _: [] });

      expect(markCancelledMock).toHaveBeenCalledWith(
        31,
        'Feed may not be parsed (lifecycle=merged)'
      );
      expect(parsePodcastIndexFeedDirectlyMock).not.toHaveBeenCalled();
    });

    it('force parses and suppresses notifications for items older than the job', async () => {
      feedGetMock.mockResolvedValue({
        id: 55,
        podcast_index_id: 9055,
        feed_lifecycle_state: null,
        feed_policy: null,
      });

      await scheduledJobsRunDue({ _: [] });

      expect(parsePodcastIndexFeedDirectlyMock).toHaveBeenCalledWith(9055, true, {
        enqueueFollowUpWork: true,
        suppressNewItemSideEffectsPublishedBeforeMs: reparseJob.created_at.getTime(),
      });
      expect(markCompletedMock).toHaveBeenCalledWith(31);
    });
  });

  describe('v4-migration-feed-retry', () => {
    const beforeJob = new Date('2026-10-01T11:00:00.000Z');
    const afterJob = new Date('2026-10-01T13:00:00.000Z');

    const openOutcome = {
      lastFinishedParseTime: null,
      lastParseFailureReason: null,
    };

    beforeEach(() => {
      feedGetMock.mockReset();
      readFeedLastParseOutcomeMock.mockReset();
      podcastGetByIdMock.mockReset();
      feedLogUpdateMock.mockReset();
      claimDueBatchMock.mockResolvedValue([migrationRetryJob]);
      feedGetMock.mockResolvedValue(migrationFeed);
      readFeedLastParseOutcomeMock.mockResolvedValue(openOutcome);
      podcastGetByIdMock.mockResolvedValue({ feed: { url: 'https://feeds.example/show.xml' } });
      feedLogUpdateMock.mockResolvedValue({});
      feedUpdateMock.mockImplementation(async () => ({
        ...migrationFeed,
        max_response_body_bytes_override: PARSER_MAX_FEED_BODY_BYTES_MAX,
      }));
      feedRefreshPolicyMock.mockResolvedValue({ primary_block_reason: null });
      setConditionMock.mockResolvedValue({});
    });

    it('completes without parsing when an ordinary parse already finished after the job', async () => {
      readFeedLastParseOutcomeMock.mockResolvedValue({
        lastFinishedParseTime: afterJob,
        lastParseFailureReason: null,
      });

      await scheduledJobsRunDue({ _: [] });

      expect(parsePodcastIndexFeedDirectlyMock).not.toHaveBeenCalled();
      expect(podcastGetByIdMock).not.toHaveBeenCalled();
      expect(markCompletedMock).toHaveBeenCalledWith(32);
    });

    it('force parses and completes when the parse finishes', async () => {
      readFeedLastParseOutcomeMock
        .mockResolvedValueOnce({
          lastFinishedParseTime: beforeJob,
          lastParseFailureReason: null,
        })
        .mockResolvedValueOnce({
          lastFinishedParseTime: afterJob,
          lastParseFailureReason: null,
        });

      await scheduledJobsRunDue({ _: [] });

      expect(parsePodcastIndexFeedDirectlyMock).toHaveBeenCalledWith(9056, true, {
        enqueueFollowUpWork: true,
        suppressNewItemSideEffectsPublishedBeforeMs: migrationRetryJob.created_at.getTime(),
      });
      expect(markCompletedMock).toHaveBeenCalledWith(32);
    });

    it('requeues on the migration ladder when the parse records a failure', async () => {
      claimDueBatchMock.mockResolvedValue([{ ...migrationRetryJob, attempts: 2 }]);
      readFeedLastParseOutcomeMock.mockResolvedValue({
        lastFinishedParseTime: null,
        lastParseFailureReason: 'timeout',
      });

      await scheduledJobsRunDue({ _: [] });

      expect(parsePodcastIndexFeedDirectlyMock).toHaveBeenCalledTimes(1);
      expect(requeueWithBackoffMock).toHaveBeenCalledWith(
        32,
        'Migration feed parse failed: reason=timeout',
        6 * HOUR_MS
      );
      expect(markCompletedMock).not.toHaveBeenCalled();
    });

    it('retries a permanent failure on the first attempt and fails it on the second', async () => {
      readFeedLastParseOutcomeMock.mockResolvedValue({
        lastFinishedParseTime: null,
        lastParseFailureReason: 'http_404',
      });

      await scheduledJobsRunDue({ _: [] });

      expect(requeueWithBackoffMock).toHaveBeenCalledWith(
        32,
        'Migration feed parse failed: reason=http_404',
        HOUR_MS
      );
      expect(markFailedMock).not.toHaveBeenCalled();

      requeueWithBackoffMock.mockClear();
      claimDueBatchMock.mockResolvedValue([{ ...migrationRetryJob, attempts: 2 }]);

      await scheduledJobsRunDue({ _: [] });

      expect(markFailedMock).toHaveBeenCalledWith(32, 'http_404');
      expect(requeueWithBackoffMock).not.toHaveBeenCalled();
    });

    it('fails without parsing when the Podcast Index feed has no url', async () => {
      podcastGetByIdMock.mockResolvedValue(null);

      await scheduledJobsRunDue({ _: [] });

      expect(parsePodcastIndexFeedDirectlyMock).not.toHaveBeenCalled();
      expect(feedLogUpdateMock).toHaveBeenCalledWith(
        migrationFeed,
        expect.objectContaining({
          last_parse_failure_reason: 'no_feed_url',
          last_failed_parse_time: expect.any(Date),
        })
      );
      expect(markFailedMock).toHaveBeenCalledWith(32, 'no_feed_url');
      expect(requeueWithBackoffMock).not.toHaveBeenCalled();
    });

    it('requeues once with the parse error when the parse itself throws', async () => {
      parsePodcastIndexFeedDirectlyMock.mockRejectedValue(new Error('parser blew up'));

      await scheduledJobsRunDue({ _: [] });

      expect(readFeedLastParseOutcomeMock).toHaveBeenCalledTimes(1);
      expect(requeueWithBackoffMock).toHaveBeenCalledTimes(1);
      expect(requeueWithBackoffMock).toHaveBeenCalledWith(32, 'parser blew up', HOUR_MS);
    });

    it('keeps the five-minute base backoff for other job types in the same batch', async () => {
      claimDueBatchMock.mockResolvedValue([migrationRetryJob, campaignJob]);
      campaignGetByIdTextMock.mockRejectedValue(new Error('database unavailable'));

      await scheduledJobsRunDue({ _: [] });

      expect(requeueWithBackoffMock).toHaveBeenCalledWith(
        32,
        'Migration feed parse failed: reason=unknown',
        HOUR_MS
      );
      expect(requeueWithBackoffMock).toHaveBeenCalledWith(
        18,
        'database unavailable',
        10 * 60 * 1000
      );
    });

    it('marks failed after the sixth attempt', async () => {
      claimDueBatchMock.mockResolvedValue([{ ...migrationRetryJob, attempts: 6 }]);

      await scheduledJobsRunDue({ _: [] });

      expect(markFailedMock).toHaveBeenCalledWith(
        32,
        'Migration feed parse failed: reason=unknown'
      );
      expect(requeueWithBackoffMock).not.toHaveBeenCalled();
    });

    it('cancels when the feed no longer exists', async () => {
      feedGetMock.mockResolvedValue(null);

      await scheduledJobsRunDue({ _: [] });

      expect(markCancelledMock).toHaveBeenCalledWith(32, 'Feed not found');
      expect(parsePodcastIndexFeedDirectlyMock).not.toHaveBeenCalled();
    });

    it('cancels when the feed may not be parsed', async () => {
      feedGetMock.mockResolvedValue({
        ...migrationFeed,
        feed_lifecycle_state: { feed_lifecycle_state_type: { state_key: 'merged' } },
      });
      shouldAttemptFeedParseMock.mockReturnValue(false);

      await scheduledJobsRunDue({ _: [] });

      expect(markCancelledMock).toHaveBeenCalledWith(
        32,
        'Feed may not be parsed (lifecycle=merged)'
      );
      expect(feedUpdateMock).not.toHaveBeenCalled();
      expect(parsePodcastIndexFeedDirectlyMock).not.toHaveBeenCalled();
    });

    it('raises the body limit once and parses when the last failure is body_too_large', async () => {
      readFeedLastParseOutcomeMock
        .mockResolvedValueOnce({
          lastFinishedParseTime: beforeJob,
          lastParseFailureReason: 'body_too_large',
        })
        .mockResolvedValueOnce({
          lastFinishedParseTime: afterJob,
          lastParseFailureReason: null,
        });

      await scheduledJobsRunDue({ _: [] });

      expect(feedUpdateMock).toHaveBeenCalledWith(56, {
        max_response_body_bytes_override: PARSER_MAX_FEED_BODY_BYTES_MAX,
      });
      expect(setConditionMock).toHaveBeenCalledWith({
        feedId: 56,
        conditionKey: 'oversized_detected',
        isActive: false,
        source: 'auto',
        note: 'v4 migration raised body limit',
      });
      expect(feedRefreshPolicyMock).toHaveBeenCalledWith(56);
      expect(parsePodcastIndexFeedDirectlyMock).toHaveBeenCalledWith(9056, true, {
        enqueueFollowUpWork: true,
        suppressNewItemSideEffectsPublishedBeforeMs: migrationRetryJob.created_at.getTime(),
      });
      expect(markCompletedMock).toHaveBeenCalledWith(32);
    });

    it('fails with body_too_large when the override is already at the maximum', async () => {
      feedGetMock.mockResolvedValue({
        ...migrationFeed,
        max_response_body_bytes_override: PARSER_MAX_FEED_BODY_BYTES_MAX,
        feed_policy: { primary_block_reason: 'oversized_detected' },
      });
      readFeedLastParseOutcomeMock.mockResolvedValue({
        lastFinishedParseTime: null,
        lastParseFailureReason: null,
      });

      await scheduledJobsRunDue({ _: [] });

      expect(markFailedMock).toHaveBeenCalledWith(32, 'body_too_large');
      expect(feedUpdateMock).not.toHaveBeenCalled();
      expect(parsePodcastIndexFeedDirectlyMock).not.toHaveBeenCalled();
    });

    it('still cancels a blocked feed after raising the body limit', async () => {
      feedGetMock.mockResolvedValue({
        ...migrationFeed,
        feed_policy: { primary_block_reason: 'oversized_detected' },
      });
      feedUpdateMock.mockResolvedValue({
        ...migrationFeed,
        max_response_body_bytes_override: PARSER_MAX_FEED_BODY_BYTES_MAX,
        feed_lifecycle_state: { feed_lifecycle_state_type: { state_key: 'merged' } },
      });
      shouldAttemptFeedParseMock.mockReturnValue(false);

      await scheduledJobsRunDue({ _: [] });

      expect(feedUpdateMock).toHaveBeenCalledTimes(1);
      expect(setConditionMock).toHaveBeenCalledTimes(1);
      expect(markCancelledMock).toHaveBeenCalledWith(
        32,
        'Feed may not be parsed (lifecycle=merged)'
      );
      expect(parsePodcastIndexFeedDirectlyMock).not.toHaveBeenCalled();
    });
  });

  describe('remote-stub jobs', () => {
    it('dispatches each remote-stub job type to its handler', async () => {
      claimDueBatchMock.mockResolvedValue([recheckJob, repointJob, promoteJob]);

      await scheduledJobsRunDue({ _: [] });

      expect(recheckRemoteChannelStubMock).toHaveBeenCalledWith({ id: 'podcast_index' }, 77, {
        rateLimitDelayMs: 333,
      });
      expect(repointRemoteChannelStubMock).toHaveBeenCalledWith(
        { id: 'podcast_index' },
        78,
        '9002'
      );
      expect(parsePodcastIndexFeedDirectlyMock).toHaveBeenCalledWith(9055, true, {
        enqueueFollowUpWork: true,
        suppressNewItemSideEffectsPublishedBeforeMs: promoteJob.created_at.getTime(),
      });
    });

    it('cancels recheck when the remote stub is missing', async () => {
      claimDueBatchMock.mockResolvedValue([recheckJob]);
      recheckRemoteChannelStubMock.mockResolvedValue('missing');

      await scheduledJobsRunDue({ _: [] });

      expect(markCancelledMock).toHaveBeenCalledWith(41, 'Remote stub not found');
      expect(requeueWithBackoffMock).not.toHaveBeenCalled();
    });

    it('requeues recheck when the index provider is unavailable', async () => {
      claimDueBatchMock.mockResolvedValue([recheckJob]);
      recheckRemoteChannelStubMock.mockResolvedValue('unavailable');

      await scheduledJobsRunDue({ _: [] });

      expect(requeueWithBackoffMock).toHaveBeenCalledWith(
        41,
        'Index provider unavailable',
        10 * 60 * 1000
      );
      expect(markCancelledMock).not.toHaveBeenCalledWith(41, expect.any(String));
    });

    it('cancels repoint when the target provider feed is not found', async () => {
      claimDueBatchMock.mockResolvedValue([repointJob]);
      repointRemoteChannelStubMock.mockResolvedValue('target_not_found');

      await scheduledJobsRunDue({ _: [] });

      expect(markCancelledMock).toHaveBeenCalledWith(42, 'Target provider feed not found');
      expect(markCompletedMock).not.toHaveBeenCalledWith(42);
    });

    it('promotes by force parsing and suppresses side effects older than job creation', async () => {
      claimDueBatchMock.mockResolvedValue([promoteJob]);

      await scheduledJobsRunDue({ _: [] });

      expect(parsePodcastIndexFeedDirectlyMock).toHaveBeenCalledWith(9055, true, {
        enqueueFollowUpWork: true,
        suppressNewItemSideEffectsPublishedBeforeMs: promoteJob.created_at.getTime(),
      });
      expect(markCompletedMock).toHaveBeenCalledWith(43);
    });

    it('cancels promote when feed lifecycle and policy block parsing', async () => {
      claimDueBatchMock.mockResolvedValue([promoteJob]);
      feedGetByPodcastIndexIdMock.mockResolvedValue({
        id: 55,
        podcast_index_id: 9055,
        feed_lifecycle_state: { feed_lifecycle_state_type: { state_key: 'merged' } },
        feed_policy: null,
      });
      shouldAttemptFeedParseMock.mockReturnValue(false);

      await scheduledJobsRunDue({ _: [] });

      expect(markCancelledMock).toHaveBeenCalledWith(
        43,
        'Feed may not be parsed (lifecycle=merged)'
      );
      expect(parsePodcastIndexFeedDirectlyMock).not.toHaveBeenCalled();
    });

    it('cancels promote when provider feed id is not a positive Podcast Index id', async () => {
      claimDueBatchMock.mockResolvedValue([
        {
          ...promoteJob,
          payload: { indexProvider: 'podcast_index', providerFeedId: 'abc' },
        },
      ]);

      await scheduledJobsRunDue({ _: [] });

      expect(markCancelledMock).toHaveBeenCalledWith(43, 'Invalid Podcast Index feed id');
      expect(parsePodcastIndexFeedDirectlyMock).not.toHaveBeenCalled();
    });
  });

  it('completes a directory-filter-sync job when apply returns ok', async () => {
    claimDueBatchMock.mockResolvedValue([
      {
        attempts: 1,
        created_at: new Date('2026-10-01T12:00:00.000Z'),
        dedupe_key: 'directory-filter:clip:abc',
        id: 77,
        job_type: 'directory-filter-sync',
        max_attempts: 5,
        payload: { kind: 'clip', id: 'abc', op: 'delete', wait: true },
      },
    ]);

    await scheduledJobsRunDue({ _: [] });

    expect(applyDirectoryFilterNotesMock).toHaveBeenCalledWith([
      { kind: 'clip', id: 'abc', op: 'delete', wait: true },
    ]);
    expect(markCompletedMock).toHaveBeenCalledWith(77);
    expect(requeueWithBackoffMock).not.toHaveBeenCalled();
  });

  it('requeues a directory-filter-sync job when apply is unavailable', async () => {
    applyDirectoryFilterNotesMock.mockResolvedValue('retry');
    claimDueBatchMock.mockResolvedValue([
      {
        attempts: 1,
        created_at: new Date('2026-10-01T12:00:00.000Z'),
        dedupe_key: 'directory-filter:clip:abc',
        id: 77,
        job_type: 'directory-filter-sync',
        max_attempts: 5,
        payload: { kind: 'clip', id: 'abc', op: 'sync', wait: false },
      },
    ]);

    await scheduledJobsRunDue({ _: [] });

    expect(requeueWithBackoffMock).toHaveBeenCalledWith(77, 'unavailable', expect.any(Number));
    expect(markCompletedMock).not.toHaveBeenCalled();
    expect(markFailedMock).not.toHaveBeenCalled();
  });

  it('fails a directory-filter-sync job with an unknown kind and does not requeue it', async () => {
    claimDueBatchMock.mockResolvedValue([
      {
        attempts: 1,
        created_at: new Date('2026-10-01T12:00:00.000Z'),
        dedupe_key: 'directory-filter:nope:abc',
        id: 78,
        job_type: 'directory-filter-sync',
        max_attempts: 5,
        payload: { kind: 'nope', id: 'abc', op: 'sync', wait: false },
      },
    ]);

    await scheduledJobsRunDue({ _: [] });

    expect(applyDirectoryFilterNotesMock).not.toHaveBeenCalled();
    expect(markFailedMock).toHaveBeenCalledWith(78, 'Invalid directory-filter-sync payload');
    expect(requeueWithBackoffMock).not.toHaveBeenCalled();
  });
});

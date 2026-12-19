import { and, eq, inArray } from 'drizzle-orm';

import { toAddByRSSResourceType } from '@podverse/parser-mapping';

import type { AutoDownloadCandidateStatus } from '../../downloads/autoDownloadPlanner';
import type {
  AutoDownloadChannelKind,
  AutoDownloadChannelOverride,
  AutoDownloadPreferredFormat,
  ResolvedAutoDownloadSettings,
} from '../../downloads/autoDownloadSettings';
import {
  EMPTY_AUTO_DOWNLOAD_OVERRIDE,
  resolveAutoDownloadSettings,
} from '../../downloads/autoDownloadSettings';
import { readAutoDownloadGlobals } from '../../prefs/downloadPrefs';
import { getDb, initializeDatabase, schema } from '../db';
import {
  isSubscriptionChannelKind,
  subscriptionChannelKindFromResourceType,
} from './subscriptionsMerge';

/**
 * Device-local auto-download settings and candidate ledger. Screens and the evaluate job read
 * through here; the server registration mirror is a separate sync job.
 */

export type ChannelAutoDownloadSource = 'directory' | 'add_by_rss';

export type ChannelAutoDownloadRecord = {
  allowCellular: boolean;
  channelIdText: string;
  channelKind: AutoDownloadChannelKind;
  enabled: boolean;
  enabledAtMs: number | null;
  override: AutoDownloadChannelOverride;
  resolved: ResolvedAutoDownloadSettings;
  source: ChannelAutoDownloadSource;
  updatedAtMs: number;
};

const intToBool = (value: number | null): boolean | null => {
  if (value === null) {
    return null;
  }
  return value === 1;
};

const boolToInt = (value: boolean | null): number | null => {
  if (value === null) {
    return null;
  }
  return value ? 1 : 0;
};

const formatFromStored = (value: string | null): AutoDownloadPreferredFormat | null => {
  if (value === 'audio' || value === 'video') {
    return value;
  }
  return null;
};

const overrideFromRow = (
  row: typeof schema.channelAutoDownload.$inferSelect | undefined
): AutoDownloadChannelOverride => {
  if (row === undefined) {
    return EMPTY_AUTO_DOWNLOAD_OVERRIDE;
  }
  return {
    enabled: intToBool(row.enabled),
    allowCellular: intToBool(row.allowCellular),
    preferredFormat: formatFromStored(row.preferredFormat),
    allowAudio: intToBool(row.allowAudio),
    allowVideo: intToBool(row.allowVideo),
    backfillCount: row.backfillCount,
    downloadAlbumOnSubscribe: intToBool(row.downloadAlbumOnSubscribe),
  };
};

const kindFromDirectory = (kind: string): AutoDownloadChannelKind => {
  if (isSubscriptionChannelKind(kind)) {
    return kind;
  }
  return 'podcasts';
};

type FollowedChannel = {
  channelIdText: string;
  channelKind: AutoDownloadChannelKind;
  source: ChannelAutoDownloadSource;
};

const listFollowedChannels = async (): Promise<FollowedChannel[]> => {
  await initializeDatabase();
  const [directory, feeds] = await Promise.all([
    getDb().select().from(schema.subscribedChannel),
    getDb()
      .select({
        feedUrl: schema.addByRssFeed.feedUrl,
        resourceType: schema.addByRssFeed.resourceType,
      })
      .from(schema.addByRssFeed)
      .where(eq(schema.addByRssFeed.followed, 1)),
  ]);
  const followed: FollowedChannel[] = directory.map((row) => ({
    channelIdText: row.idText,
    channelKind: kindFromDirectory(row.kind),
    source: 'directory',
  }));
  for (const feed of feeds) {
    followed.push({
      channelIdText: feed.feedUrl,
      channelKind: subscriptionChannelKindFromResourceType(
        toAddByRSSResourceType(feed.resourceType)
      ),
      source: 'add_by_rss',
    });
  }
  return followed;
};

const toRecord = async (
  followed: FollowedChannel,
  row: typeof schema.channelAutoDownload.$inferSelect | undefined
): Promise<ChannelAutoDownloadRecord> => {
  const globals = await readAutoDownloadGlobals();
  const override = overrideFromRow(row);
  const resolved = resolveAutoDownloadSettings(globals, override, followed.channelKind);
  return {
    allowCellular: resolved.allowCellular,
    channelIdText: followed.channelIdText,
    channelKind: followed.channelKind,
    enabled: resolved.enabled,
    enabledAtMs: row?.enabledAt ?? null,
    override,
    resolved,
    source: row?.source === 'add_by_rss' ? 'add_by_rss' : followed.source,
    updatedAtMs: row?.updatedAt ?? 0,
  };
};

const loadRow = async (
  channelIdText: string
): Promise<typeof schema.channelAutoDownload.$inferSelect | undefined> => {
  const rows = await getDb()
    .select()
    .from(schema.channelAutoDownload)
    .where(eq(schema.channelAutoDownload.channelIdText, channelIdText))
    .limit(1);
  return rows[0];
};

export const autoDownloadRepository = {
  listResolved: async (): Promise<ChannelAutoDownloadRecord[]> => {
    const followed = await listFollowedChannels();
    const rows = await getDb().select().from(schema.channelAutoDownload);
    const byId = new Map(rows.map((row) => [row.channelIdText, row]));
    const records: ChannelAutoDownloadRecord[] = [];
    for (const channel of followed) {
      records.push(await toRecord(channel, byId.get(channel.channelIdText)));
    }
    return records;
  },

  listEnabled: async (): Promise<ChannelAutoDownloadRecord[]> => {
    const records = await autoDownloadRepository.listResolved();
    return records.filter((row) => row.enabled);
  },

  listAll: async (): Promise<ChannelAutoDownloadRecord[]> => {
    return autoDownloadRepository.listResolved();
  },

  getByChannelIdText: async (channelIdText: string): Promise<ChannelAutoDownloadRecord | null> => {
    await initializeDatabase();
    const followed = (await listFollowedChannels()).find(
      (channel) => channel.channelIdText === channelIdText
    );
    const row = await loadRow(channelIdText);
    if (followed === undefined && row === undefined) {
      return null;
    }
    const channel: FollowedChannel = followed ?? {
      channelIdText,
      channelKind: 'podcasts',
      source: row?.source === 'add_by_rss' ? 'add_by_rss' : 'directory',
    };
    return toRecord(channel, row);
  },

  /**
   * Write override columns for one channel. Null keeps inherit. Turning the effective value on
   * stamps `enabled_at` when it was previously off or missing.
   */
  upsertOverride: async (params: {
    channelIdText: string;
    source: ChannelAutoDownloadSource;
    channelKind: AutoDownloadChannelKind;
    override: AutoDownloadChannelOverride;
  }): Promise<ChannelAutoDownloadRecord> => {
    await initializeDatabase();
    const now = Date.now();
    const existing = await autoDownloadRepository.getByChannelIdText(params.channelIdText);
    const globals = await readAutoDownloadGlobals();
    const nextResolved = resolveAutoDownloadSettings(globals, params.override, params.channelKind);
    let enabledAt: number | null = existing?.enabledAtMs ?? null;
    if (nextResolved.enabled && (existing === null || !existing.enabled)) {
      enabledAt = now;
    }

    await getDb()
      .insert(schema.channelAutoDownload)
      .values({
        allowCellular: boolToInt(params.override.allowCellular),
        allowAudio: boolToInt(params.override.allowAudio),
        allowVideo: boolToInt(params.override.allowVideo),
        backfillCount: params.override.backfillCount,
        channelIdText: params.channelIdText,
        downloadAlbumOnSubscribe: boolToInt(params.override.downloadAlbumOnSubscribe),
        enabled: boolToInt(params.override.enabled),
        enabledAt,
        preferredFormat: params.override.preferredFormat,
        source: params.source,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: schema.channelAutoDownload.channelIdText,
        set: {
          allowCellular: boolToInt(params.override.allowCellular),
          allowAudio: boolToInt(params.override.allowAudio),
          allowVideo: boolToInt(params.override.allowVideo),
          backfillCount: params.override.backfillCount,
          downloadAlbumOnSubscribe: boolToInt(params.override.downloadAlbumOnSubscribe),
          enabled: boolToInt(params.override.enabled),
          enabledAt,
          preferredFormat: params.override.preferredFormat,
          source: params.source,
          updatedAt: now,
        },
      });

    const next = await autoDownloadRepository.getByChannelIdText(params.channelIdText);
    if (next === null) {
      throw new Error('channel_auto_download upsert did not persist');
    }
    return next;
  },

  /** Stamp a watermark when a newly followed channel inherits auto download on. */
  seedFromGlobalDefaults: async (params: {
    channelIdText: string;
    source: ChannelAutoDownloadSource;
    channelKind: AutoDownloadChannelKind;
  }): Promise<ChannelAutoDownloadRecord | null> => {
    const record = await autoDownloadRepository.upsertOverride({
      channelIdText: params.channelIdText,
      channelKind: params.channelKind,
      override: EMPTY_AUTO_DOWNLOAD_OVERRIDE,
      source: params.source,
    });
    return record.enabled ? record : record;
  },

  stampEnabledAtForNewlyEnabled: async (
    previouslyEnabledIds: ReadonlySet<string>
  ): Promise<string[]> => {
    const records = await autoDownloadRepository.listResolved();
    const stamped: string[] = [];
    const now = Date.now();
    for (const record of records) {
      if (!record.enabled || previouslyEnabledIds.has(record.channelIdText)) {
        continue;
      }
      await getDb()
        .insert(schema.channelAutoDownload)
        .values({
          channelIdText: record.channelIdText,
          enabledAt: now,
          source: record.source,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: schema.channelAutoDownload.channelIdText,
          set: { enabledAt: now, updatedAt: now },
        });
      stamped.push(record.channelIdText);
    }
    return stamped;
  },

  removeChannel: async (channelIdText: string): Promise<void> => {
    await initializeDatabase();
    await getDb()
      .delete(schema.channelAutoDownload)
      .where(eq(schema.channelAutoDownload.channelIdText, channelIdText));
    await getDb()
      .delete(schema.autoDownloadCandidate)
      .where(eq(schema.autoDownloadCandidate.channelIdText, channelIdText));
  },

  getCandidateStatuses: async (
    itemIdTexts: readonly string[]
  ): Promise<Map<string, AutoDownloadCandidateStatus>> => {
    await initializeDatabase();
    const map = new Map<string, AutoDownloadCandidateStatus>();
    if (itemIdTexts.length === 0) {
      return map;
    }
    const rows = await getDb()
      .select()
      .from(schema.autoDownloadCandidate)
      .where(inArray(schema.autoDownloadCandidate.itemIdText, [...itemIdTexts]));
    for (const row of rows) {
      if (
        row.status === 'pending' ||
        row.status === 'enqueued' ||
        row.status === 'skipped_ineligible' ||
        row.status === 'skipped_over_cap' ||
        row.status === 'user_removed'
      ) {
        map.set(row.itemIdText, row.status);
      }
    }
    return map;
  },

  listPendingItemIdTexts: async (): Promise<string[]> => {
    await initializeDatabase();
    const rows = await getDb()
      .select({ itemIdText: schema.autoDownloadCandidate.itemIdText })
      .from(schema.autoDownloadCandidate)
      .where(eq(schema.autoDownloadCandidate.status, 'pending'));
    return rows.map((row) => row.itemIdText);
  },

  setCandidateStatus: async (params: {
    channelIdText: string;
    itemIdText: string;
    status: AutoDownloadCandidateStatus;
  }): Promise<void> => {
    await initializeDatabase();
    const now = Date.now();
    await getDb()
      .insert(schema.autoDownloadCandidate)
      .values({
        channelIdText: params.channelIdText,
        itemIdText: params.itemIdText,
        status: params.status,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: schema.autoDownloadCandidate.itemIdText,
        set: {
          channelIdText: params.channelIdText,
          status: params.status,
          updatedAt: now,
        },
      });
  },

  markUserRemoved: async (itemIdText: string): Promise<void> => {
    await initializeDatabase();
    const now = Date.now();
    const existing = await getDb()
      .select()
      .from(schema.autoDownloadCandidate)
      .where(eq(schema.autoDownloadCandidate.itemIdText, itemIdText))
      .limit(1);
    const row = existing[0];
    if (row === undefined) {
      await getDb().insert(schema.autoDownloadCandidate).values({
        channelIdText: '',
        itemIdText,
        status: 'user_removed',
        updatedAt: now,
      });
      return;
    }
    await getDb()
      .update(schema.autoDownloadCandidate)
      .set({ status: 'user_removed', updatedAt: now })
      .where(
        and(
          eq(schema.autoDownloadCandidate.itemIdText, itemIdText),
          eq(schema.autoDownloadCandidate.status, row.status)
        )
      );
  },
};

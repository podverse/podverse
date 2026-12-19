import NetInfo from '@react-native-community/netinfo';

import type { DTOItem } from '@podverse/helpers/dto';

import { addByRssCredentialStore } from '../data/repositories/addByRssCredentialStore';
import { addByRssRepository } from '../data/repositories/addByRssRepository';
import { autoDownloadRepository } from '../data/repositories/autoDownloadRepository';
import { channelItemsRepository } from '../data/repositories/channelItemsRepository';
import { shouldSkipAddByRssAutoDownload } from '../lib/addByRss/credentials';
import { addByRssDownloadItem } from '../lib/addByRss/downloadItem';
import { readAutoDownloadCatchUpLimit } from '../prefs/downloadPrefs';
import { isOfflineModeEnabled } from '../prefs/offlineMode';
import type { AutoDownloadChannelSettings, AutoDownloadPlanMode } from './autoDownloadPlanner';
import { autoDownloadNetworkFromNetInfoType, planAutoDownloads } from './autoDownloadPlanner';
import { channelDownloadFormatStore } from './channelDownloadFormatStore';
import { downloadManager } from './downloadManager';

/**
 * Run one auto-download evaluate pass: load enabled channels, gather recent items (and optional
 * push ids), plan, persist ledger, enqueue through downloadManager.
 */

export type AutoDownloadEvaluateOptions = {
  /**
   * `catch_up` applies the global newest-N limit. `incremental` does not.
   * `retry_pending` only retries rows already waiting on Wi‑Fi.
   * `backfill` ignores the watermark for one channel.
   */
  mode?: AutoDownloadPlanMode;
  pushItemIdTexts?: ReadonlySet<string>;
  /** Limit channel-item scan to these channels (silent push or one refreshed channel). */
  channelIdTexts?: readonly string[];
};

const loadItemsForChannels = async (channelIdTexts: readonly string[]): Promise<DTOItem[]> => {
  const byId = new Map<string, DTOItem>();

  for (const channelIdText of channelIdTexts) {
    const settings = await autoDownloadRepository.getByChannelIdText(channelIdText);
    if (settings?.source === 'add_by_rss') {
      const feed = await addByRssRepository.getFeedByUrl(channelIdText);
      const credentials = await addByRssCredentialStore.getForCurrentAccount(channelIdText);
      if (feed !== null && shouldSkipAddByRssAutoDownload(feed, credentials !== null)) {
        continue;
      }
      const mapped = await addByRssRepository.getMappedFeedByUrl(channelIdText);
      if (mapped === null) {
        continue;
      }
      mapped.items.forEach((itemBundle, index) => {
        const dto = addByRssDownloadItem(channelIdText, itemBundle, index);
        if (dto !== null) {
          byId.set(dto.id_text, dto);
        }
      });
      continue;
    }

    const page = await channelItemsRepository.listByChannel(channelIdText, { sort: 'recent' });
    const newest = page.slice(0, 50);
    for (const item of newest) {
      byId.set(item.id_text, item);
    }
  }

  return [...byId.values()];
};

export const runAutoDownloadEvaluate = async (
  options: AutoDownloadEvaluateOptions = {}
): Promise<{ enqueued: number; pending: number; skipped: number }> => {
  const transfersAllowed = !isOfflineModeEnabled();

  const enabled = await autoDownloadRepository.listEnabled();
  const filterChannels = options.channelIdTexts;
  const channels = filterChannels
    ? enabled.filter((row) => filterChannels.includes(row.channelIdText))
    : enabled;

  if (channels.length === 0) {
    return { enqueued: 0, pending: 0, skipped: 0 };
  }

  const channelsByIdText = new Map<string, AutoDownloadChannelSettings>();
  for (const row of channels) {
    channelsByIdText.set(row.channelIdText, {
      allowCellular: row.resolved.allowCellular,
      backfillCount: row.resolved.backfillCount,
      channelIdText: row.channelIdText,
      channelKind: row.channelKind,
      downloadAlbumOnSubscribe: row.resolved.downloadAlbumOnSubscribe,
      enabled: row.enabled,
      enabledAtMs: row.enabledAtMs ?? 0,
      format: {
        preferred: row.resolved.preferredFormat,
      },
      rememberedFormat: channelDownloadFormatStore.get(row.channelIdText),
    });
  }

  const pushIds = options.pushItemIdTexts ?? new Set<string>();
  const items = await loadItemsForChannels(channels.map((row) => row.channelIdText));

  const existingStatuses = await autoDownloadRepository.getCandidateStatuses(
    items.map((item) => item.id_text)
  );

  const netState = await NetInfo.fetch();
  const network = autoDownloadNetworkFromNetInfoType(netState.type, netState.isConnected);

  const mode = options.mode ?? 'incremental';
  const catchUpLimit = mode === 'catch_up' ? await readAutoDownloadCatchUpLimit() : undefined;

  const actions = planAutoDownloads({
    channelsByIdText,
    ...(catchUpLimit !== undefined ? { catchUpLimit } : {}),
    existingStatuses,
    items,
    mode,
    network,
    pushItemIdTexts: pushIds,
    transfersAllowed,
  });

  let enqueued = 0;
  let pending = 0;
  let skipped = 0;

  for (const action of actions) {
    if (action.kind === 'skip_already_decided' || action.kind === 'skip_before_watermark') {
      skipped += 1;
      continue;
    }

    if (action.kind === 'skip_over_cap') {
      await autoDownloadRepository.setCandidateStatus({
        channelIdText: action.channelIdText,
        itemIdText: action.itemIdText,
        status: 'skipped_over_cap',
      });
      skipped += 1;
      continue;
    }

    if (action.kind === 'skip_ineligible') {
      await autoDownloadRepository.setCandidateStatus({
        channelIdText: action.channelIdText,
        itemIdText: action.itemIdText,
        status: 'skipped_ineligible',
      });
      skipped += 1;
      continue;
    }

    if (action.kind === 'pending_network') {
      await autoDownloadRepository.setCandidateStatus({
        channelIdText: action.channelIdText,
        itemIdText: action.itemIdText,
        status: 'pending',
      });
      pending += 1;
      continue;
    }

    const item = items.find((candidate) => candidate.id_text === action.itemIdText);
    if (item === undefined) {
      skipped += 1;
      continue;
    }

    const channel = channelsByIdText.get(action.channelIdText);
    const result = await downloadManager.enqueue(item, null, channel?.format ?? null);
    if (result.ok) {
      await autoDownloadRepository.setCandidateStatus({
        channelIdText: action.channelIdText,
        itemIdText: action.itemIdText,
        status: 'enqueued',
      });
      enqueued += 1;
    } else {
      await autoDownloadRepository.setCandidateStatus({
        channelIdText: action.channelIdText,
        itemIdText: action.itemIdText,
        status: 'skipped_ineligible',
      });
      skipped += 1;
    }
  }

  return { enqueued, pending, skipped };
};

export const runAutoDownloadBackfill = async (channelIdText: string): Promise<void> => {
  const record = await autoDownloadRepository.getByChannelIdText(channelIdText);
  if (record === null || !record.enabled) {
    return;
  }
  if (record.channelKind === 'podcasts' && !record.resolved.backfillEnabled) {
    return;
  }
  if (record.channelKind === 'albums' && !record.resolved.downloadAlbumOnSubscribe) {
    return;
  }
  await runAutoDownloadEvaluate({
    channelIdTexts: [channelIdText],
    mode: 'backfill',
  });
};

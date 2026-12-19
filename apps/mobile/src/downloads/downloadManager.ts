import * as FileSystem from 'expo-file-system/legacy';

import { primaryListArtworkUrl } from '@podverse/helpers';
import type { DTOItem } from '@podverse/helpers/dto';
import type { EnclosureSelectedParams } from '@podverse/helpers/item/itemEnclosure';

import {
  channelItemsRepository,
  downloadsRepository,
  playableItemRepository,
} from '../data/repositories';
import { autoDownloadRepository } from '../data/repositories/autoDownloadRepository';
import { pinDownloadedItemDescription } from '../lib/content/itemDescriptionAccess';
import { resolveE2eMediaUrl } from '../lib/e2e/resolveE2eMediaUrl';
import { isEffectivelyOffline, subscribeConnectivity } from '../net/connectivity';
import { addByRssRequestHeaderAuth } from '../playback/addByRssMediaAuth';
import {
  isDownloadQuotaUnlimited,
  readChosenDownloadFolderTreeUri,
  readDownloadAutoDeleteOnDeviceLowEnabled,
  readDownloadAutoDeleteOnLimitEnabled,
  readDownloadQuotaBytes,
} from '../prefs/downloadPrefs';
import { isOfflineModeEnabled, subscribeOfflineMode } from '../prefs/offlineMode';
import { channelDownloadFormatStore } from './channelDownloadFormatStore';
import { safCreateMimeType } from './chosenDownloadFolder';
import { copyCompletedDownloadToChosenFolder } from './chosenDownloadFolderWrite';
import { mergeDownloadChannelIdentity, usableDownloadChannelText } from './downloadChannelIdentity';
import type {
  DownloadFormatPreference,
  DownloadIneligibleReason,
  DownloadSourceSelection,
} from './downloadEligibility';
import { isItemDownloadable } from './downloadEligibility';
import { downloadFormatChannelIdText } from './downloadFormatChannel';
import { downloadKindFromItem } from './downloadKind';
import {
  DEVICE_LOW_FREE_BYTES,
  selectAutoDeleteVictims,
  selectVictimsToFreeBytes,
} from './downloadQuota';
import {
  buildDownloadFileName,
  buildDownloadFilePath,
  DOWNLOADS_SUBDIRECTORY,
  hashEnclosureUri,
  resolveStoredDownloadFilePath,
  toStoredDownloadFileName,
} from './downloadStorage';
import { downloadStore } from './downloadStore';
import {
  contentTypeHeaderValue,
  INVALID_DOWNLOAD_RESPONSE_REASON,
  validateDownloadTransfer,
} from './downloadTransferValidation';
import type { DownloadPatch, DownloadRecord } from './downloadTypes';
import { DOWNLOAD_MAX_CONCURRENCY } from './downloadTypes';
import { selectDownloadsToCancelAll } from './inProgressDownloadCount';

/** Resolved URL for a stored download path: a private file name or a document URI. */
const absoluteDownloadPath = (storedPath: string): string | null => {
  const baseDirectory = FileSystem.documentDirectory;
  if (baseDirectory === null) {
    return null;
  }
  return resolveStoredDownloadFilePath(storedPath, baseDirectory);
};

/**
 * Download runner. Owns Expo FileSystem transfers, a capped concurrent queue
 * (`DOWNLOAD_MAX_CONCURRENCY`), pause/resume, and duplicate-tap de-dupe.
 *
 * **State reaches memory before disk.** `downloadStore` is what the UI renders, and every mutation
 * lands there synchronously so a tapped control changes in the same frame; the SQLite write follows
 * and is the durable record. Screens observe `downloadStore`, never Expo FileSystem, and never poll
 * SQLite on a progress tick.
 *
 * Livestreams, HLS playlists, non-http(s) URIs, and obvious non-media documents are rejected by
 * `isItemDownloadable` before any row is created — this module only ever transfers progressive
 * files (see src/downloads/README.md). A finished transfer
 * is stored as `complete` only after `validateDownloadTransfer` accepts the status, file size, and
 * content type. A rejected payload is deleted and the row stays `failed` (`invalid_response`).
 */

export type EnqueueResult = { ok: true } | { ok: false; reason: DownloadIneligibleReason };

/** Last auto-delete result, surfaced as a manage-storage banner. `at` lets a subscriber
 * show each event once without a consume/reset race. */
export type AutoDeleteNotice = { count: number; at: number };

/**
 * How often byte counts reach SQLite, per transfer. They exist only so an interrupted download can
 * resume near where it stopped, so losing the last few seconds of them costs a few seconds of
 * re-fetch — far cheaper than a database write per chunk. A transfer also flushes on pause and on
 * failure, which are the moments the number actually gets read.
 */
const PROGRESS_PERSIST_INTERVAL_MS = 4000;

const inFlight = new Map<string, FileSystem.DownloadResumable>();
/** Item ids whose transfers are actively running (status downloading). */
const activeTransfers = new Set<string>();
/** When each transfer last wrote its byte counts through to SQLite. */
const lastProgressPersistAt = new Map<string, number>();
let pumpRunning = false;
let autoDeleteNotice: AutoDeleteNotice | null = null;
/** When true, Pause all is active until Resume all or an individual resume. */
let pauseAllActive = false;
/**
 * Set while the app is effectively offline. Holds the pump rather than letting it start transfers
 * that cannot succeed, and stays separate from `pauseAllActive` so the Pause all control keeps
 * reflecting only what the user pressed.
 */
let networkPauseActive = false;
/**
 * Items the network paused, so a restore resumes exactly those and nothing else. A download the
 * user paused stays paused: connectivity returning is not permission to restart work somebody
 * deliberately stopped. Not persisted — after a cold start nothing is in flight.
 */
const networkPausedItemIdTexts = new Set<string>();
let hydratePromise: Promise<void> | null = null;

const ensureHydrated = (): Promise<void> => {
  if (hydratePromise === null) {
    hydratePromise = downloadsRepository
      .list()
      .then(async (rows) => {
        const filled = await downloadsRepository.backfillMissingChannelTitles();
        downloadStore.hydrate(filled > 0 ? await downloadsRepository.list() : rows);
      })
      .catch((error: unknown) => {
        hydratePromise = null;
        throw error;
      });
  }
  return hydratePromise;
};

/**
 * Apply a state change to memory first, then write it through. The returned promise resolves once
 * the durable write settles; callers that only sequence UI state need not await it, and a failed
 * bookkeeping write never surfaces as an error the user can act on.
 */
const applyChange = (itemIdText: string, patch: DownloadPatch): Promise<void> => {
  downloadStore.applyChange(itemIdText, patch);
  return downloadsRepository.patch(itemIdText, patch).catch((error: unknown) => {
    if (__DEV__) {
      console.warn('[downloads] could not persist download change', error);
    }
  });
};

/** Write the live byte counts through, at most once per `PROGRESS_PERSIST_INTERVAL_MS` per item. */
const persistProgress = (itemIdText: string, force: boolean): void => {
  const record = downloadStore.get(itemIdText);
  if (record === null) {
    return;
  }
  const now = Date.now();
  if (!force && now - (lastProgressPersistAt.get(itemIdText) ?? 0) < PROGRESS_PERSIST_INTERVAL_MS) {
    return;
  }
  lastProgressPersistAt.set(itemIdText, now);
  void downloadsRepository
    .patchProgress(itemIdText, {
      byteSize: record.byteSize,
      bytesDownloaded: record.bytesDownloaded,
    })
    .catch(() => {
      // Resume bytes are an optimization; a failed write only costs re-fetching them.
    });
};

const artworkFromItem = (item: DTOItem): string | null =>
  primaryListArtworkUrl(item.item_images, item.channel?.channel_images);

const channelFromItem = (
  item: DTOItem
): { channelIdText: string | null; channelTitle: string | null } => {
  const channel = item.channel;
  if (channel === undefined || channel === null) {
    return { channelIdText: null, channelTitle: null };
  }
  return {
    channelIdText: usableDownloadChannelText(channel.id_text),
    channelTitle: usableDownloadChannelText(channel.title),
  };
};

const titleFromSiblingDownloads = (channelIdText: string): string | null => {
  for (const row of downloadStore.getAll()) {
    if (row.channelIdText === channelIdText) {
      const title = usableDownloadChannelText(row.channelTitle);
      if (title !== null) {
        return title;
      }
    }
  }
  return null;
};

/**
 * Episode list payloads often omit the nested channel, or send an id with no title. The stored
 * window, a sibling download, and the local subscription row still know the show's name.
 */
const resolveChannelForEnqueue = async (
  item: DTOItem
): Promise<{ channelIdText: string | null; channelTitle: string | null }> => {
  const fromItem = channelFromItem(item);
  let storedChannelId: string | null = fromItem.channelIdText;
  if (storedChannelId === null) {
    try {
      storedChannelId = await channelItemsRepository.getChannelIdForItem(item.id_text);
    } catch {
      storedChannelId = null;
    }
  }

  const siblingTitle = storedChannelId !== null ? titleFromSiblingDownloads(storedChannelId) : null;
  const merged = mergeDownloadChannelIdentity([
    fromItem,
    { channelIdText: storedChannelId, channelTitle: siblingTitle },
  ]);
  if (merged.channelIdText === null || merged.channelTitle !== null) {
    return merged;
  }

  try {
    const storedTitle = await downloadsRepository.findStoredChannelTitle(merged.channelIdText);
    return { channelIdText: merged.channelIdText, channelTitle: storedTitle };
  } catch {
    return merged;
  }
};

const ensureDownloadsDirectory = async (baseDirectory: string): Promise<void> => {
  const directory = `${baseDirectory}${DOWNLOADS_SUBDIRECTORY}`;
  const info = await FileSystem.getInfoAsync(directory);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(directory, { intermediates: true });
  }
};

/** Drop a download from memory and from the runner's bookkeeping. Returns the record that was held. */
const forgetDownload = (itemIdText: string): DownloadRecord | null => {
  const record = downloadStore.get(itemIdText);
  downloadStore.deleteRecord(itemIdText);
  lastProgressPersistAt.delete(itemIdText);
  activeTransfers.delete(itemIdText);
  return record;
};

/** Bytes on disk for a finished transfer. Missing, directory, or unreadable paths count as empty. */
const readDownloadedByteSize = async (uri: string): Promise<number> => {
  if (uri === '') {
    return 0;
  }
  try {
    const info = await FileSystem.getInfoAsync(uri);
    if (!info.exists || info.isDirectory) {
      return 0;
    }
    return info.size;
  } catch {
    return 0;
  }
};

/**
 * The host refused an add-by-RSS enclosure (401 / 403) that was requested without the feed's
 * credentials, because they may not go to that URL or this platform's download path cannot scope
 * them.
 */
const CREDENTIALS_WITHHELD_REASON = 'credentials_withheld';

/**
 * Feed URL of an add-by-RSS download. Those rows use the feed URL as their channel id; directory
 * channel ids are never URLs.
 */
const addByRssFeedUrlForDownload = (record: DownloadRecord): string | null => {
  const channelIdText = record.channelIdText?.trim() ?? '';
  return /^https?:\/\//i.test(channelIdText) ? channelIdText : null;
};

/**
 * Keep a finished download's show notes on the device. Add-by-RSS notes live only in the feed
 * payload, so those rows have nothing to pin.
 */
const pinShowNotesForDownload = (itemIdText: string): void => {
  const record = downloadStore.get(itemIdText);
  if (record === null || addByRssFeedUrlForDownload(record) !== null) {
    return;
  }
  void pinDownloadedItemDescription(itemIdText);
};

/** Drop a rejected payload so a retry fetches the enclosure again instead of resuming it. */
const rejectInvalidTransfer = async (
  itemIdText: string,
  fileUri: string,
  errorReason: string = INVALID_DOWNLOAD_RESPONSE_REASON
): Promise<void> => {
  if (fileUri !== '') {
    try {
      await FileSystem.deleteAsync(fileUri, { idempotent: true });
    } catch {
      // Best-effort file cleanup.
    }
  }
  lastProgressPersistAt.delete(itemIdText);
  await applyChange(itemIdText, {
    byteSize: null,
    bytesDownloaded: 0,
    errorReason,
    filePath: null,
    status: 'failed',
  });
};

/** Delete the file (best-effort) and the durable row for a download already dropped from memory. */
const eraseDownload = async (record: DownloadRecord | null, itemIdText: string): Promise<void> => {
  if (record !== null && record.filePath !== null) {
    try {
      const absolute = absoluteDownloadPath(record.filePath);
      if (absolute !== null) {
        await FileSystem.deleteAsync(absolute, { idempotent: true });
      }
    } catch {
      // Best-effort file cleanup.
    }
  }
  await downloadsRepository.remove(itemIdText);
};

const completedDownloads = (): DownloadRecord[] =>
  downloadStore.getAll().filter((record) => record.status === 'complete');

const maybeAutoDelete = async (justCompletedItemIdText: string): Promise<void> => {
  const [onLimit, onDeviceLow, quotaBytes] = await Promise.all([
    readDownloadAutoDeleteOnLimitEnabled(),
    readDownloadAutoDeleteOnDeviceLowEnabled(),
    readDownloadQuotaBytes(),
  ]);

  const completed = completedDownloads();
  const victimIds = new Set<string>();

  if (onLimit && !isDownloadQuotaUnlimited(quotaBytes)) {
    for (const id of selectAutoDeleteVictims(completed, quotaBytes, justCompletedItemIdText)) {
      victimIds.add(id);
    }
  }

  if (onDeviceLow) {
    try {
      const free = await FileSystem.getFreeDiskStorageAsync();
      if (free < DEVICE_LOW_FREE_BYTES) {
        const need = DEVICE_LOW_FREE_BYTES - free;
        for (const id of selectVictimsToFreeBytes(completed, need, justCompletedItemIdText)) {
          victimIds.add(id);
        }
      }
    } catch {
      // Disk APIs can fail on some simulators; skip device-low eviction for this pass.
    }
  }

  if (victimIds.size === 0) {
    return;
  }

  const evicted: { itemIdText: string; record: DownloadRecord | null }[] = [];
  downloadStore.batch(() => {
    for (const victimId of victimIds) {
      evicted.push({ itemIdText: victimId, record: forgetDownload(victimId) });
    }
    autoDeleteNotice = { at: Date.now(), count: victimIds.size };
    downloadStore.notify();
  });

  for (const victim of evicted) {
    await eraseDownload(victim.record, victim.itemIdText);
  }
};

const runTransfer = async (itemIdText: string): Promise<void> => {
  const record = downloadStore.get(itemIdText);
  if (record === null || record.status === 'paused' || record.status === 'failed') {
    activeTransfers.delete(itemIdText);
    return;
  }

  const baseDirectory = FileSystem.documentDirectory;
  if (baseDirectory === null) {
    activeTransfers.delete(itemIdText);
    void applyChange(itemIdText, { errorReason: 'no_storage', status: 'failed' });
    return;
  }

  if (record.status !== 'downloading') {
    void applyChange(itemIdText, { errorReason: null, status: 'downloading' });
  }

  const fileName = buildDownloadFileName(itemIdText, record.fileExtension);
  const filePath = buildDownloadFilePath(baseDirectory, fileName);
  const sourceUrl = resolveE2eMediaUrl(record.enclosureUri);
  const credentialAuth = await addByRssRequestHeaderAuth(
    addByRssFeedUrlForDownload(record),
    sourceUrl
  );
  // The credential read yields; a pause or failure that landed meanwhile has no resumable to stop.
  const afterAuth = downloadStore.get(itemIdText);
  if (afterAuth === null || afterAuth.status === 'paused' || afterAuth.status === 'failed') {
    activeTransfers.delete(itemIdText);
    return;
  }
  const downloadOptions =
    credentialAuth.headers === null ? {} : { headers: credentialAuth.headers };

  let resumable = inFlight.get(itemIdText);
  if (resumable === undefined) {
    resumable = FileSystem.createDownloadResumable(
      sourceUrl,
      filePath,
      downloadOptions,
      (progress) => {
        // Memory only. Repaint cadence belongs to `downloadStore`, and the durable write is
        // throttled — this callback fires many times a second on the same thread as touch handling.
        downloadStore.applyProgress(itemIdText, {
          byteSize:
            progress.totalBytesExpectedToWrite > 0 ? progress.totalBytesExpectedToWrite : null,
          bytesDownloaded: progress.totalBytesWritten,
        });
        persistProgress(itemIdText, false);
      }
    );
    inFlight.set(itemIdText, resumable);
  }

  try {
    await ensureDownloadsDirectory(baseDirectory);
    const shouldResume = record.bytesDownloaded > 0 && inFlight.has(itemIdText);
    const result = shouldResume ? await resumable.resumeAsync() : await resumable.downloadAsync();
    inFlight.delete(itemIdText);
    activeTransfers.delete(itemIdText);

    if (result === undefined) {
      return;
    }

    const current = downloadStore.get(itemIdText);
    if (current === null || current.status === 'paused') {
      return;
    }

    const byteSize = await readDownloadedByteSize(result.uri);
    const afterRead = downloadStore.get(itemIdText);
    if (afterRead === null || afterRead.status === 'paused') {
      return;
    }

    const validation = validateDownloadTransfer({
      byteSize,
      contentTypes: [result.mimeType, contentTypeHeaderValue(result.headers)],
      status:
        typeof result.status === 'number' && Number.isFinite(result.status) ? result.status : null,
    });
    if (!validation.ok) {
      const refused = result.status === 401 || result.status === 403;
      const withheld = credentialAuth.state.startsWith('withheld_');
      await rejectInvalidTransfer(
        itemIdText,
        result.uri,
        refused && withheld ? CREDENTIALS_WITHHELD_REASON : INVALID_DOWNLOAD_RESPONSE_REASON
      );
      return;
    }

    lastProgressPersistAt.delete(itemIdText);
    let storedPath = toStoredDownloadFileName(result.uri);
    const treeUri = await readChosenDownloadFolderTreeUri();
    if (treeUri !== null) {
      const documentUri = await copyCompletedDownloadToChosenFolder({
        fileName,
        mimeType: safCreateMimeType(record.fileExtension, record.enclosureMime),
        sourceByteSize: byteSize,
        sourceUri: result.uri,
        treeUri,
      });
      if (documentUri !== null) {
        storedPath = documentUri;
      } else if (__DEV__) {
        console.warn('[downloads] chosen folder copy failed');
      }
    }
    await applyChange(itemIdText, {
      dismissedFromList: false,
      // A private file stores its file name. A chosen-folder file stores the document URI.
      filePath: storedPath,
      status: 'complete',
    });
    pinShowNotesForDownload(itemIdText);
    if (storedPath.startsWith('content://')) {
      try {
        await FileSystem.deleteAsync(result.uri, { idempotent: true });
      } catch {
        // The row points at the document. A leftover private file is not on the row.
      }
    }
    await maybeAutoDelete(itemIdText);
  } catch {
    inFlight.delete(itemIdText);
    activeTransfers.delete(itemIdText);
    const current = downloadStore.get(itemIdText);
    if (current !== null && current.status === 'downloading') {
      persistProgress(itemIdText, true);
      void applyChange(itemIdText, { errorReason: 'transfer_failed', status: 'failed' });
    }
  }
};

/** Oldest queued job first, so taps are honored in the order they were made. */
const nextQueuedDownload = (): DownloadRecord | null => {
  let next: DownloadRecord | null = null;
  for (const record of downloadStore.getAll()) {
    if (record.status !== 'queued') {
      continue;
    }
    if (next === null || record.createdAt < next.createdAt) {
      next = record;
    }
  }
  return next;
};

const pumpQueue = (): void => {
  if (pumpRunning || pauseAllActive || networkPauseActive) {
    return;
  }
  pumpRunning = true;
  try {
    while (
      !pauseAllActive &&
      !networkPauseActive &&
      activeTransfers.size < DOWNLOAD_MAX_CONCURRENCY
    ) {
      const next = nextQueuedDownload();
      if (next === null) {
        break;
      }
      // Claim the slot and flip the status before starting, both synchronously, so the next
      // iteration respects the concurrency cap and cannot pick the same row twice.
      activeTransfers.add(next.itemIdText);
      void applyChange(next.itemIdText, { errorReason: null, status: 'downloading' });
      void runTransfer(next.itemIdText).finally(() => {
        pumpQueue();
      });
    }
  } finally {
    pumpRunning = false;
  }
};

/**
 * Stop transfers because the network cannot carry them.
 *
 * Membership changes only — no per-byte work, and the whole set lands in one batch so a
 * forty-row list repaints once rather than forty times.
 */
const pauseForNetwork = async (): Promise<void> => {
  if (networkPauseActive) {
    return;
  }
  networkPauseActive = true;
  await ensureHydrated();

  const affected = downloadStore
    .getAll()
    .filter((record) => record.status === 'downloading' || record.status === 'queued');
  if (affected.length === 0) {
    return;
  }

  downloadStore.batch(() => {
    for (const record of affected) {
      networkPausedItemIdTexts.add(record.itemIdText);
      downloadStore.applyChange(record.itemIdText, { status: 'paused' });
    }
    downloadStore.notify();
  });

  // `affected` holds the records as they were before the batch, which is what still says which of
  // them had a live transfer to stop.
  for (const record of affected) {
    if (record.status === 'downloading') {
      activeTransfers.delete(record.itemIdText);
      persistProgress(record.itemIdText, true);
      const resumable = inFlight.get(record.itemIdText);
      if (resumable !== undefined) {
        try {
          await resumable.pauseAsync();
        } catch {
          // Best-effort.
        }
      }
    }
    await downloadsRepository.patch(record.itemIdText, { status: 'paused' });
  }
};

/**
 * Pick the transfers back up once the network can carry them again.
 *
 * Only the rows `pauseForNetwork` stopped, and only while Pause all is off — a user who paused
 * everything before losing signal still means it after getting signal back.
 */
const resumeAfterNetwork = async (): Promise<void> => {
  networkPauseActive = false;

  if (networkPausedItemIdTexts.size === 0) {
    pumpQueue();
    return;
  }

  await ensureHydrated();
  const resuming = downloadStore
    .getAll()
    .filter(
      (record) => record.status === 'paused' && networkPausedItemIdTexts.has(record.itemIdText)
    );
  networkPausedItemIdTexts.clear();

  if (resuming.length === 0 || pauseAllActive) {
    pumpQueue();
    return;
  }

  downloadStore.batch(() => {
    for (const record of resuming) {
      downloadStore.applyChange(record.itemIdText, { status: 'queued' });
    }
    downloadStore.notify();
  });

  // Persist before pumping: the pump writes `downloading` for the rows it claims, and a trailing
  // `queued` write would overwrite it.
  for (const record of resuming) {
    await downloadsRepository.patch(record.itemIdText, { status: 'queued' });
  }

  pumpQueue();
};

export const downloadManager = {
  /**
   * Load the in-memory mirror from SQLite. Idempotent and shared, so every mounting hook may call
   * it; rejects only when the first read fails, and a later call retries.
   */
  hydrate: (): Promise<void> => ensureHydrated(),

  /**
   * After a cold start, rows left `downloading` have no live Expo resumable. Mark them queued so
   * the pump can resume, or failed when the file is already complete on disk.
   */
  reconcileInterruptedDownloads: async (): Promise<void> => {
    await ensureHydrated();
    const interrupted = downloadStore.getAll().filter((record) => record.status === 'downloading');
    for (const record of interrupted) {
      if (record.filePath !== null) {
        try {
          const absolute = absoluteDownloadPath(record.filePath);
          if (absolute !== null) {
            const info = await FileSystem.getInfoAsync(absolute);
            if (info.exists && !info.isDirectory && (info.size ?? 0) > 0) {
              await applyChange(record.itemIdText, {
                byteSize: info.size ?? record.byteSize,
                bytesDownloaded: info.size ?? record.bytesDownloaded,
                status: 'complete',
              });
              pinShowNotesForDownload(record.itemIdText);
              continue;
            }
          }
        } catch {
          // Fall through to re-queue.
        }
      }
      await applyChange(record.itemIdText, { status: 'queued' });
    }
    if (!pauseAllActive) {
      pumpQueue();
    }
  },

  /** Discard the mirror and read it again from SQLite (error retry, pull-to-refresh). */
  reload: async (): Promise<void> => {
    hydratePromise = null;
    await ensureHydrated();
  },

  /**
   * Enqueue an item for offline download. Rejects ineligible items (livestream, HLS, non-http(s),
   * non-media, or no enclosure) without creating a row, and de-dupes an item that is already
   * queued, downloading, paused, or complete so duplicate taps do not spawn extra jobs.
   */
  enqueue: async (
    item: DTOItem,
    explicitSelectedParams?: EnclosureSelectedParams | null,
    format?: DownloadFormatPreference | null
  ): Promise<EnqueueResult> => {
    if (isOfflineModeEnabled()) {
      return { ok: false, reason: 'offline_mode' };
    }

    const channelIdText = downloadFormatChannelIdText(item);
    const remembered =
      format === undefined || format === null || channelIdText === null
        ? null
        : channelDownloadFormatStore.get(channelIdText);
    const eligibility = isItemDownloadable(item, explicitSelectedParams, format, remembered);
    if (!eligibility.ok) {
      return { ok: false, reason: eligibility.reason };
    }

    await ensureHydrated();

    const existing = downloadStore.get(item.id_text);
    if (
      existing !== null &&
      (existing.status === 'queued' ||
        existing.status === 'downloading' ||
        existing.status === 'paused' ||
        existing.status === 'complete')
    ) {
      return { ok: true };
    }

    const now = Date.now();
    const channel = await resolveChannelForEnqueue(item);
    const record: DownloadRecord = {
      artworkUrl: artworkFromItem(item),
      byteSize: null,
      bytesDownloaded: 0,
      channelIdText: channel.channelIdText,
      channelTitle: channel.channelTitle,
      createdAt: now,
      dismissedFromList: false,
      enclosureMime: eligibility.source.mime,
      enclosureUri: eligibility.source.uri,
      enclosureUrlHash: hashEnclosureUri(eligibility.source.uri),
      errorReason: null,
      fileExtension: eligibility.source.fileExtension,
      filePath: null,
      itemIdText: item.id_text,
      kind: downloadKindFromItem(item),
      mediaType: eligibility.source.mediaType,
      status: pauseAllActive ? 'paused' : 'queued',
      title: item.title ?? null,
      updatedAt: now,
    };

    // The control has to change on this tap. Waiting for SQLite and the native-cache projection
    // first is what makes a second and third tap feel like the app stopped responding.
    downloadStore.put(record);
    if (channel.channelIdText !== null && channel.channelTitle !== null) {
      void downloadsRepository
        .attachChannelToDownloads({
          channelIdText: channel.channelIdText,
          channelTitle: channel.channelTitle,
        })
        .catch(() => {
          // The new row already carries the title; sibling backfill is best-effort.
        });
    }
    void downloadsRepository.upsert(record).catch((error: unknown) => {
      if (__DEV__) {
        console.warn('[downloads] could not persist enqueued download', error);
      }
    });
    // The download row keeps display scalars only. The whole item is what lets the phone adopt
    // this episode in full after the car plays it, even once the channel's stored window moves on.
    void playableItemRepository.put('download', item).catch(() => undefined);

    if (!pauseAllActive) {
      pumpQueue();
    }
    return { ok: true };
  },

  /**
   * Record a media file already inside `downloads/` as a finished download of `item` (the v4
   * download carryover). Returns `adopted` and writes nothing when that episode is already
   * complete for this same file. Returns `exists` and writes nothing when the episode already
   * has a queued, downloading, paused, or complete row for another file; the caller deletes its
   * own file. Returns `ineligible` when neither the item nor `fallbackSource` names a progressive
   * source.
   */
  adoptCompletedFile: async (input: {
    item: DTOItem;
    fileName: string;
    byteSize: number | null;
    fileExtension: string | null;
    channel: { channelIdText: string | null; channelTitle: string | null };
    fallbackArtworkUrl: string | null;
    fallbackSource: DownloadSourceSelection | null;
  }): Promise<'adopted' | 'exists' | 'ineligible'> => {
    await ensureHydrated();

    const existing = downloadStore.get(input.item.id_text);
    if (
      existing !== null &&
      (existing.status === 'queued' ||
        existing.status === 'downloading' ||
        existing.status === 'paused' ||
        existing.status === 'complete')
    ) {
      if (existing.status === 'complete' && existing.filePath === input.fileName) {
        return 'adopted';
      }
      return 'exists';
    }

    const eligibility = isItemDownloadable(input.item);
    const source = eligibility.ok ? eligibility.source : input.fallbackSource;
    if (source === null) {
      return 'ineligible';
    }

    const byteSize =
      input.byteSize ?? (await readDownloadedByteSize(absoluteDownloadPath(input.fileName) ?? ''));
    const channel = mergeDownloadChannelIdentity([input.channel, channelFromItem(input.item)]);
    const now = Date.now();
    const record: DownloadRecord = {
      artworkUrl: artworkFromItem(input.item) ?? input.fallbackArtworkUrl,
      byteSize,
      bytesDownloaded: byteSize,
      channelIdText: channel.channelIdText,
      channelTitle: channel.channelTitle,
      createdAt: now,
      dismissedFromList: false,
      enclosureMime: source.mime,
      enclosureUri: source.uri,
      enclosureUrlHash: hashEnclosureUri(source.uri),
      errorReason: null,
      fileExtension: input.fileExtension ?? source.fileExtension,
      filePath: input.fileName,
      itemIdText: input.item.id_text,
      kind: downloadKindFromItem(input.item),
      mediaType: source.mediaType,
      status: 'complete',
      title: input.item.title ?? null,
      updatedAt: now,
    };

    await playableItemRepository.put('download', input.item);
    await downloadsRepository.upsert(record);
    downloadStore.put(record);
    if (channel.channelIdText !== null && channel.channelTitle !== null) {
      try {
        await downloadsRepository.attachChannelToDownloads({
          channelIdText: channel.channelIdText,
          channelTitle: channel.channelTitle,
        });
      } catch {
        // The new row already carries the title; sibling backfill is best-effort.
      }
    }
    pinShowNotesForDownload(input.item.id_text);
    return 'adopted';
  },

  getAutoDeleteNotice: (): AutoDeleteNotice | null => autoDeleteNotice,

  isPauseAllActive: (): boolean => pauseAllActive,

  /**
   * Pause one job. Active transfers use Expo pauseAsync; queued jobs flip to paused so the pump
   * will not start them.
   */
  pause: async (itemIdText: string): Promise<void> => {
    await ensureHydrated();
    // A deliberate pause takes the row off the network's list, so a restore leaves it alone.
    networkPausedItemIdTexts.delete(itemIdText);
    const record = downloadStore.get(itemIdText);
    if (record === null) {
      return;
    }
    if (record.status === 'downloading') {
      activeTransfers.delete(itemIdText);
      void applyChange(itemIdText, { status: 'paused' });
      persistProgress(itemIdText, true);
      const resumable = inFlight.get(itemIdText);
      if (resumable !== undefined) {
        try {
          await resumable.pauseAsync();
        } catch {
          // Best-effort pause.
        }
      }
      pumpQueue();
      return;
    }
    if (record.status === 'queued') {
      void applyChange(itemIdText, { status: 'paused' });
    }
  },

  /** Resume one paused job. Clears the Pause-all master state. */
  resume: async (itemIdText: string): Promise<void> => {
    await ensureHydrated();
    networkPausedItemIdTexts.delete(itemIdText);
    const record = downloadStore.get(itemIdText);
    if (record === null || record.status !== 'paused') {
      return;
    }
    pauseAllActive = false;
    void applyChange(itemIdText, { status: 'queued' });
    pumpQueue();
  },

  /** Pause every in-flight transfer and hold remaining queued jobs as paused. */
  pauseAll: async (): Promise<void> => {
    await ensureHydrated();
    pauseAllActive = true;
    // The user now owns every pause in the list, including any the network made first.
    networkPausedItemIdTexts.clear();
    const affected = downloadStore
      .getAll()
      .filter((record) => record.status === 'downloading' || record.status === 'queued');

    // One notification for the whole set — a ten-job list must not re-render ten times.
    downloadStore.batch(() => {
      for (const record of affected) {
        downloadStore.applyChange(record.itemIdText, { status: 'paused' });
      }
      downloadStore.notify();
    });

    // `affected` holds the records as they were before the batch, which is what still says which
    // of them had a live transfer to stop.
    for (const record of affected) {
      if (record.status === 'downloading') {
        activeTransfers.delete(record.itemIdText);
        persistProgress(record.itemIdText, true);
        const resumable = inFlight.get(record.itemIdText);
        if (resumable !== undefined) {
          try {
            await resumable.pauseAsync();
          } catch {
            // Best-effort.
          }
        }
      }
      await downloadsRepository.patch(record.itemIdText, { status: 'paused' });
    }
  },

  /** Unpause every paused job and restart the pump. */
  resumeAll: async (): Promise<void> => {
    await ensureHydrated();
    pauseAllActive = false;
    networkPausedItemIdTexts.clear();
    const paused = downloadStore.getAll().filter((record) => record.status === 'paused');

    downloadStore.batch(() => {
      for (const record of paused) {
        downloadStore.applyChange(record.itemIdText, { status: 'queued' });
      }
      downloadStore.notify();
    });

    // Persist before pumping: the pump writes `downloading` for the rows it claims, and a trailing
    // `queued` write would overwrite it.
    for (const record of paused) {
      await downloadsRepository.patch(record.itemIdText, { status: 'queued' });
    }

    pumpQueue();
  },

  /** Re-queue a failed download. */
  retry: async (itemIdText: string): Promise<void> => {
    await ensureHydrated();
    const record = downloadStore.get(itemIdText);
    if (record === null || record.status !== 'failed') {
      return;
    }
    const patch: DownloadPatch = {
      errorReason: null,
      status: pauseAllActive ? 'paused' : 'queued',
    };
    // A leftover byte count would resume a transfer whose file was deleted.
    if (
      record.errorReason === INVALID_DOWNLOAD_RESPONSE_REASON ||
      record.errorReason === CREDENTIALS_WITHHELD_REASON
    ) {
      patch.byteSize = null;
      patch.bytesDownloaded = 0;
    }
    void applyChange(itemIdText, patch);
    if (!pauseAllActive) {
      pumpQueue();
    }
  },

  /**
   * A `complete` row whose file has gone from disk (cache clear, OS eviction). Flipping it to
   * failed is what makes the episode screen offer a re-download.
   */
  markFileMissing: async (itemIdText: string): Promise<void> => {
    await ensureHydrated();
    if (downloadStore.get(itemIdText) === null) {
      return;
    }
    await applyChange(itemIdText, {
      errorReason: 'file_missing',
      filePath: null,
      status: 'failed',
    });
  },

  /**
   * Cancel every queued, downloading, and paused job. Completed and failed rows stay.
   */
  cancelAll: async (): Promise<void> => {
    await ensureHydrated();
    pauseAllActive = false;
    const affected = selectDownloadsToCancelAll(downloadStore.getAll());
    downloadStore.batch(() => {
      for (const record of affected) {
        downloadStore.deleteRecord(record.itemIdText);
      }
      downloadStore.notify();
    });

    for (const record of affected) {
      networkPausedItemIdTexts.delete(record.itemIdText);
      lastProgressPersistAt.delete(record.itemIdText);
      activeTransfers.delete(record.itemIdText);
      const resumable = inFlight.get(record.itemIdText);
      inFlight.delete(record.itemIdText);
      if (resumable !== undefined) {
        try {
          await resumable.cancelAsync();
        } catch {
          // Best-effort cancel; the row and file still go below.
        }
      }
      await eraseDownload(record, record.itemIdText);
      void autoDownloadRepository.markUserRemoved(record.itemIdText).catch(() => {
        // Ledger update is best-effort; missing rows are fine.
      });
    }

    pumpQueue();
  },

  /**
   * Cancel an in-progress or queued download and remove its row (and any partial/complete file).
   * A completed download can be removed from the library through the same operation.
   */
  remove: async (itemIdText: string): Promise<void> => {
    await ensureHydrated();
    networkPausedItemIdTexts.delete(itemIdText);
    const resumable = inFlight.get(itemIdText);
    inFlight.delete(itemIdText);
    const record = forgetDownload(itemIdText);

    if (resumable !== undefined) {
      try {
        await resumable.cancelAsync();
      } catch {
        // Best-effort cancel; the row and file still go below.
      }
    }

    await eraseDownload(record, itemIdText);
    void autoDownloadRepository.markUserRemoved(itemIdText).catch(() => {
      // Ledger update is best-effort; missing rows are fine.
    });
    pumpQueue();
  },

  /**
   * Delete every download (Settings "delete all"): cancel any in-flight transfers, remove all
   * files and rows. The repository projects an empty native-cache index.
   */
  removeAll: async (): Promise<void> => {
    await ensureHydrated();
    pauseAllActive = false;
    networkPausedItemIdTexts.clear();
    const all = [...downloadStore.getAll()];
    downloadStore.clear();
    lastProgressPersistAt.clear();
    activeTransfers.clear();

    for (const [itemIdText, resumable] of inFlight) {
      inFlight.delete(itemIdText);
      try {
        await resumable.cancelAsync();
      } catch {
        // Best-effort cancel.
      }
    }

    for (const record of all) {
      if (record.filePath !== null) {
        try {
          const absolute = absoluteDownloadPath(record.filePath);
          if (absolute !== null) {
            await FileSystem.deleteAsync(absolute, { idempotent: true });
          }
        } catch {
          // Best-effort file cleanup.
        }
      }
    }

    await downloadsRepository.clear();
  },

  /**
   * Delete every download that belongs to one channel — completed rows and any still in flight.
   */
  removeAllForChannel: async (channelIdText: string): Promise<void> => {
    await ensureHydrated();
    const itemIdTexts = new Set<string>();
    for (const record of downloadStore.getAll()) {
      if (record.channelIdText === channelIdText) {
        itemIdTexts.add(record.itemIdText);
      }
    }
    for (const record of await downloadsRepository.listCompleteByChannel(channelIdText)) {
      itemIdTexts.add(record.itemIdText);
    }
    for (const itemIdText of itemIdTexts) {
      await downloadManager.remove(itemIdText);
    }
  },
};

/**
 * Hold transfers whenever the app cannot use the network, and pick them up when it can again.
 *
 * Both causes land here: the user's Offline Mode switch and a network that stopped working. An
 * interrupted transfer resumes from its byte count, so pausing costs a few seconds of re-fetch
 * where letting it run costs the whole file and a `failed` row the user has to notice and retry.
 */
const syncTransfersWithOfflineState = (): void => {
  if (isEffectivelyOffline()) {
    void pauseForNetwork();
    return;
  }
  void resumeAfterNetwork();
};

void subscribeOfflineMode(syncTransfersWithOfflineState);
void subscribeConnectivity(syncTransfersWithOfflineState);

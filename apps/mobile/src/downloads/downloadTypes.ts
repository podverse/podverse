/**
 * Shared contract for offline downloads. Pure types only — no React Native / Expo imports so this
 * module stays unit-testable in the node vitest project (see vitest.config.ts). The download job
 * runner, repository, and screens share these types.
 */

/**
 * Download job lifecycle. Forward transitions:
 *   queued → downloading → complete
 *   downloading ↔ paused
 *   queued → paused (held by Pause all / per-row pause)
 *   paused → queued | downloading (resume)
 *   downloading → failed   (transient/error; retryable back to queued)
 *   queued|downloading|paused → cancelled  (user cancel / remove)
 *   failed|cancelled → queued        (retry)
 * Up to DOWNLOAD_MAX_CONCURRENCY jobs may be `downloading` at once; the rest wait `queued`.
 */
export const DOWNLOAD_STATUSES = [
  'queued',
  'downloading',
  'paused',
  'complete',
  'failed',
  'cancelled',
] as const;

export type DownloadStatus = (typeof DOWNLOAD_STATUSES)[number];

export const isDownloadStatus = (value: string): value is DownloadStatus =>
  (DOWNLOAD_STATUSES as readonly string[]).includes(value);

/** Progressive media modality of the downloaded file (HLS/livestream never reach here). */
export type DownloadMediaType = 'audio' | 'video';

export const isDownloadMediaType = (value: string): value is DownloadMediaType =>
  value === 'audio' || value === 'video';

/** Podcast vs music bucket for the Downloads Completed chips. */
export type DownloadKind = 'podcast' | 'music';

export const isDownloadKind = (value: string): value is DownloadKind =>
  value === 'podcast' || value === 'music';

/**
 * The download index row (source of truth for the phone Downloads library). Mirrors the SQLite
 * `downloads` table; `filePath` / `byteSize` populate as the transfer progresses. Never holds a
 * livestream or HLS playlist entry — eligibility is gated before a row is created.
 */
export interface DownloadRecord {
  /** Stable local key — the item's `id_text`. */
  itemIdText: string;
  /** Resolved progressive enclosure URI being fetched (never an HLS playlist). */
  enclosureUri: string;
  /** Deterministic hash of `enclosureUri` for de-dupe / stable on-disk naming. */
  enclosureUrlHash: string;
  /** Enclosure MIME (`audio/mpeg`, `video/mp4`, …) when the feed provided one. */
  enclosureMime: string | null;
  mediaType: DownloadMediaType;
  /** Podcast episode or music track. Stamped at enqueue from the channel medium. */
  kind: DownloadKind;
  /** Lowercase progressive extension (`mp3`, `m4a`, `mp4`, …) when derivable. */
  fileExtension: string | null;
  /** Absolute on-disk path once the file exists; `null` while queued/downloading. */
  filePath: string | null;
  /** Total bytes when known (Content-Length / enclosure length). */
  byteSize: number | null;
  /** Bytes written so far (drives progress UI). */
  bytesDownloaded: number;
  status: DownloadStatus;
  title: string | null;
  artworkUrl: string | null;
  /** Channel identity persisted at enqueue so unsubscribed items still name their show. */
  channelIdText: string | null;
  channelTitle: string | null;
  dismissedFromList: boolean;
  /** Short machine reason for the last failure (surfaced for retry UX). */
  errorReason: string | null;
  createdAt: number;
  updatedAt: number;
}

/** Fields callers may patch as a download progresses (id + immutable columns excluded). */
export type DownloadPatch = Partial<
  Pick<
    DownloadRecord,
    | 'status'
    | 'filePath'
    | 'byteSize'
    | 'bytesDownloaded'
    | 'errorReason'
    | 'title'
    | 'artworkUrl'
    | 'enclosureUri'
    | 'enclosureMime'
    | 'fileExtension'
    | 'channelIdText'
    | 'channelTitle'
    | 'dismissedFromList'
  >
>;

/** Progress event emitted by the download runner and consumed by screens. */
export interface DownloadProgressEvent {
  itemIdText: string;
  status: DownloadStatus;
  bytesDownloaded: number;
  byteSize: number | null;
  /** 0..1 when `byteSize` is known, else `null` (indeterminate). */
  fraction: number | null;
}

/** Simultaneous Expo FileSystem transfers the runner will keep in flight. */
export const DOWNLOAD_MAX_CONCURRENCY = 5;

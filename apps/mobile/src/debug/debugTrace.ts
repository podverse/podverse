import { redactNwcSecretText } from '@podverse/v4v-btc-ln';

import { redactUrlCredentials } from '../data/repositories/syncEventLog';

/**
 * Rules for the temporary debug trace: how long a recording lasts, how much text it may keep,
 * and the lines a support report is allowed to contain.
 *
 * Pure so the clock, the ring, and the redaction can be tested in node. SQLite and the
 * recording session live next to this file.
 */

export const DEBUG_TRACE_DURATION_MS = 5 * 60 * 1000;
export const DEBUG_TRACE_MAX_EVENTS = 1000;
export const DEBUG_TRACE_MAX_BYTES = 512 * 1024;
export const DEBUG_TRACE_MAX_LINE_CHARS = 300;
export const DEBUG_TRACE_FLUSH_INTERVAL_MS = 2000;
export const DEBUG_TRACE_EXPIRES_AT_KEY = 'debug.trace.expiresAt';

export type DebugTraceCategory = 'api' | 'playback' | 'session' | 'sync';

export type DebugTraceDraft = {
  category: DebugTraceCategory;
  message: string;
  occurredAt: string;
};

export type DebugTraceExportLine = {
  category: string;
  message: string;
  occurredAt: string;
};

export type DebugTraceDeviceField = {
  key: string;
  value: string;
};

/** Recording is on only while the stored end time is still ahead of the clock. */
export const isDebugTraceRecording = (expiresAt: number | null, now: number): boolean => {
  return expiresAt !== null && now < expiresAt;
};

export const debugTraceUtf8Bytes = (value: string): number => {
  let bytes = 0;
  for (const char of value) {
    const code = char.codePointAt(0) ?? 0;
    if (code <= 0x7f) {
      bytes += 1;
    } else if (code <= 0x7ff) {
      bytes += 2;
    } else if (code <= 0xffff) {
      bytes += 3;
    } else {
      bytes += 4;
    }
  }
  return bytes;
};

export const clampDebugTraceMessage = (message: string): string => {
  const chars = Array.from(message);
  if (chars.length <= DEBUG_TRACE_MAX_LINE_CHARS) {
    return message;
  }
  return chars.slice(0, DEBUG_TRACE_MAX_LINE_CHARS).join('');
};

/**
 * Strips URL userinfo, query strings, and fragments on absolute URLs and on paths, then replaces
 * wallet secrets in what remains. A trace line has no field for a header, a cookie, or a body.
 */
export const redactDebugTraceText = (value: string): string => {
  const withoutUserinfo = redactUrlCredentials(value).replace(
    /([a-z][a-z0-9+.-]*:\/\/)[^/?#@\s]*@/gi,
    '$1'
  );
  const withoutQuery = withoutUserinfo
    .replace(/([a-z][a-z0-9+.-]*:\/\/[^\s?#]*)[?#][^\s]*/gi, '$1')
    .replace(/(^|\s)(\/[^\s?#]*)[?#][^\s]*/g, '$1$2');
  return redactNwcSecretText(withoutQuery);
};

export const formatDebugTraceApiLine = (event: {
  durationMs: number;
  method: string;
  path: string;
  status: number | null;
}): string => {
  const status = event.status === null ? 'none' : String(event.status);
  const duration = Number.isFinite(event.durationMs)
    ? Math.max(0, Math.round(event.durationMs))
    : 0;
  return clampDebugTraceMessage(
    redactDebugTraceText(`${event.method} ${event.path} ${status} ${duration}ms`)
  );
};

export const formatDebugTraceSyncLine = (
  phase: 'failed' | 'finished' | 'started',
  kind: string,
  errorCode?: string
): string => {
  const raw = phase === 'failed' ? `failed ${kind} ${errorCode ?? 'unknown'}` : `${phase} ${kind}`;
  return clampDebugTraceMessage(redactDebugTraceText(raw));
};

export const formatDebugTracePlaybackLine = (state: string, itemId: string | null): string => {
  const suffix = itemId !== null && itemId.length > 0 ? ` item=${itemId}` : '';
  return clampDebugTraceMessage(redactDebugTraceText(`${state}${suffix}`));
};

/** `m:ss` for the time left in the recording. Ceil so the last partial second still shows. */
export const formatDebugTraceRemaining = (expiresAt: number, now: number): string => {
  const remainingMs = expiresAt - now;
  const totalSeconds = remainingMs <= 0 ? 0 : Math.ceil(remainingMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const padded = seconds < 10 ? `0${seconds}` : String(seconds);
  return `${minutes}:${padded}`;
};

/**
 * Drops the oldest lines until both the count and the byte total fit.
 * `oldestFirst` is oldest at index 0. A single line bigger than the byte cap is dropped too.
 */
export const trimDebugTraceLines = <T extends { bytes: number }>(
  oldestFirst: readonly T[],
  maxEvents: number = DEBUG_TRACE_MAX_EVENTS,
  maxBytes: number = DEBUG_TRACE_MAX_BYTES
): T[] => {
  let start = 0;
  let count = oldestFirst.length;
  let bytes = 0;
  for (const line of oldestFirst) {
    bytes += line.bytes;
  }
  while (start < oldestFirst.length && (count > maxEvents || bytes > maxBytes)) {
    const dropped = oldestFirst[start];
    if (dropped === undefined) {
      break;
    }
    bytes -= dropped.bytes;
    count -= 1;
    start += 1;
  }
  return oldestFirst.slice(start);
};

/**
 * Plain text for the whole trace, newest first, with the same device block the error log uses.
 * Timestamps stay ISO. Category keys stay the stored English words.
 */
export const formatDebugTraceExport = (
  linesNewestFirst: readonly DebugTraceExportLine[],
  device: readonly DebugTraceDeviceField[] = []
): string => {
  const lines = [`Debug Trace (${linesNewestFirst.length})`];
  if (device.length > 0) {
    lines.push('', 'Device', ...device.map(({ key, value }) => `${key}: ${value}`));
  }
  for (const line of linesNewestFirst) {
    lines.push(`${line.occurredAt}  ${line.category}  ${line.message}`);
  }
  return lines.join('\n');
};

import { describe, expect, it } from 'vitest';

import {
  clampDebugTraceMessage,
  DEBUG_TRACE_DURATION_MS,
  DEBUG_TRACE_MAX_BYTES,
  DEBUG_TRACE_MAX_EVENTS,
  DEBUG_TRACE_MAX_LINE_CHARS,
  formatDebugTraceApiLine,
  formatDebugTraceExport,
  formatDebugTracePlaybackLine,
  formatDebugTraceRemaining,
  formatDebugTraceSyncLine,
  isDebugTraceRecording,
  redactDebugTraceText,
  trimDebugTraceLines,
} from './debugTrace';

describe('debug trace clock', () => {
  it('records for five minutes and stops when the clock reaches the end', () => {
    const now = 1_700_000_000_000;
    const expiresAt = now + DEBUG_TRACE_DURATION_MS;

    expect(DEBUG_TRACE_DURATION_MS).toBe(5 * 60 * 1000);
    expect(isDebugTraceRecording(expiresAt, now)).toBe(true);
    expect(isDebugTraceRecording(expiresAt, expiresAt - 1)).toBe(true);
    expect(isDebugTraceRecording(expiresAt, expiresAt)).toBe(false);
    expect(isDebugTraceRecording(null, now)).toBe(false);
    expect(formatDebugTraceRemaining(expiresAt, now)).toBe('5:00');
    expect(formatDebugTraceRemaining(expiresAt, now + 1000)).toBe('4:59');
    expect(formatDebugTraceRemaining(expiresAt, expiresAt - 1)).toBe('0:01');
    expect(formatDebugTraceRemaining(expiresAt, expiresAt)).toBe('0:00');
  });
});

describe('debug trace ring', () => {
  it('drops the oldest lines past the count cap', () => {
    const lines = Array.from({ length: 5 }, (_, index) => ({ bytes: 1, id: index }));

    expect(trimDebugTraceLines(lines, 3, 100).map((line) => line.id)).toEqual([2, 3, 4]);
    expect(DEBUG_TRACE_MAX_EVENTS).toBe(1000);
  });

  it('drops the oldest lines past the byte cap', () => {
    const lines = [
      { bytes: 100, id: 1 },
      { bytes: 100, id: 2 },
      { bytes: 100, id: 3 },
    ];

    expect(trimDebugTraceLines(lines, 100, 150).map((line) => line.id)).toEqual([3]);
    expect(DEBUG_TRACE_MAX_BYTES).toBe(512 * 1024);
  });

  it('clamps a line to 300 characters', () => {
    expect(clampDebugTraceMessage('a'.repeat(DEBUG_TRACE_MAX_LINE_CHARS + 1))).toHaveLength(
      DEBUG_TRACE_MAX_LINE_CHARS
    );
  });
});

describe('debug trace redaction', () => {
  it('strips userinfo, query strings, and fragments', () => {
    expect(redactDebugTraceText('https://user:secret@cdn.example/a.mp3?token=abc#part')).toBe(
      'https://cdn.example/a.mp3'
    );
    expect(redactDebugTraceText('GET /v1/item?auth=secret#frag')).toBe('GET /v1/item');
    expect(
      redactDebugTraceText('playing https://user:pw@cdn.example/ep.mp3?token=1 item=abc')
    ).toBe('playing https://cdn.example/ep.mp3 item=abc');
  });

  it('removes a wallet connection string whole, pubkey included', () => {
    const pubkeyHex = 'a'.repeat(64);
    const secretHex = 'b'.repeat(64);
    const line = redactDebugTraceText(
      `connect nostr+walletconnect://${pubkeyHex}?secret=${secretHex} failed`
    );
    expect(line).not.toContain('nostr+walletconnect://');
    expect(line).not.toContain(pubkeyHex);
    expect(line).not.toContain(secretHex);
    expect(redactDebugTraceText('Could not connect')).toBe('Could not connect');
  });

  it('records method, path, status, and duration, and never a query token', () => {
    expect(
      formatDebugTraceApiLine({
        durationMs: 12.4,
        method: 'GET',
        path: '/v1/item?Authorization=secret',
        status: 200,
      })
    ).toBe('GET /v1/item 200 12ms');
    expect(
      formatDebugTraceApiLine({
        durationMs: Number.NaN,
        method: 'POST',
        path: '/v1/auth',
        status: null,
      })
    ).toBe('POST /v1/auth none 0ms');
  });

  it('keeps sync and playback lines to the fields that belong there', () => {
    expect(formatDebugTraceSyncLine('failed', 'playback-replay', 'http_500')).toBe(
      'failed playback-replay http_500'
    );
    expect(formatDebugTraceSyncLine('started', 'account-refresh')).toBe('started account-refresh');
    expect(formatDebugTracePlaybackLine('playing', 'item-1')).toBe('playing item=item-1');
    expect(formatDebugTracePlaybackLine('paused', null)).toBe('paused');
  });
});

describe('debug trace export', () => {
  it('writes newest-first lines and the device block', () => {
    expect(
      formatDebugTraceExport(
        [
          {
            category: 'session',
            message: 'started',
            occurredAt: '2026-01-01T00:00:00.000Z',
          },
        ],
        [{ key: 'os', value: 'ios' }]
      )
    ).toBe('Debug Trace (1)\n\nDevice\nos: ios\n2026-01-01T00:00:00.000Z  session  started');
  });
});

import { describe, expect, it } from 'vitest';

import { DEBUG_TRACE_DURATION_MS, DEBUG_TRACE_FLUSH_INTERVAL_MS } from './debugTrace';
import type { DebugTraceStore, DebugTraceStoredLine } from './debugTraceSession';
import { createDebugTraceController } from './debugTraceSession';

type Harness = {
  advance: (ms: number) => void;
  controller: ReturnType<typeof createDebugTraceController>;
  inserts: () => number;
  releaseHold: () => void;
  rows: () => DebugTraceStoredLine[];
  scheduled: () => Array<{ kind: 'interval' | 'timeout'; ms: number }>;
  setGeneration: (generation: number) => void;
  setHoldMessage: (message: string | null) => void;
  waitUntilHeld: () => Promise<void>;
};

const createHarness = (): Harness => {
  let now = 1_000_000;
  let generation = 1;
  let nextId = 1;
  let insertCount = 0;
  let holdMessage: string | null = null;
  let releaseHold: () => void = () => undefined;
  let signalHeld: () => void = () => undefined;
  const rows: DebugTraceStoredLine[] = [];
  const scheduled: Array<{ kind: 'interval' | 'timeout'; ms: number }> = [];
  let expiresAt: number | null = null;

  const store: DebugTraceStore = {
    clear: async () => {
      rows.splice(0, rows.length);
    },
    deleteIds: async (ids) => {
      const drop = new Set(ids);
      for (let index = rows.length - 1; index >= 0; index -= 1) {
        const row = rows[index];
        if (row !== undefined && drop.has(row.id)) {
          rows.splice(index, 1);
        }
      }
    },
    insert: async (lines) => {
      insertCount += 1;
      if (holdMessage !== null && lines.some((line) => line.message === holdMessage)) {
        signalHeld();
        await new Promise<void>((resolve) => {
          releaseHold = resolve;
        });
      }
      return lines.map((line) => {
        const stored = { ...line, id: nextId };
        nextId += 1;
        rows.push(stored);
        return stored;
      });
    },
    listOldestFirst: async () => rows.map((row) => ({ ...row })),
  };

  const controller = createDebugTraceController({
    expiry: {
      read: async () => expiresAt,
      write: async (value) => {
        expiresAt = value;
      },
    },
    getGeneration: () => generation,
    now: () => now,
    store,
    timers: {
      clearInterval: () => undefined,
      clearTimeout: () => undefined,
      setInterval: (_fn, ms) => {
        scheduled.push({ kind: 'interval', ms });
        return { kind: 'interval' };
      },
      setTimeout: (_fn, ms) => {
        scheduled.push({ kind: 'timeout', ms });
        return { kind: 'timeout' };
      },
    },
  });

  return {
    advance: (ms) => {
      now += ms;
    },
    controller,
    inserts: () => insertCount,
    releaseHold: () => {
      releaseHold();
    },
    rows: () => rows.map((row) => ({ ...row })),
    scheduled: () => [...scheduled],
    setGeneration: (next) => {
      generation = next;
    },
    setHoldMessage: (message) => {
      holdMessage = message;
    },
    waitUntilHeld: () =>
      new Promise<void>((resolve) => {
        signalHeld = resolve;
      }),
  };
};

describe('debug trace session', () => {
  it('does nothing while recording is off', async () => {
    const harness = createHarness();

    harness.controller.note('api', 'GET /secret?token=1', true);
    await harness.controller.flush();

    expect(harness.inserts()).toBe(0);
    expect(harness.rows()).toEqual([]);
    expect(harness.controller.isRecording()).toBe(false);
  });

  it('starts for five minutes, keeps the session line after stop, and ignores later notes', async () => {
    const harness = createHarness();

    await harness.controller.start();

    expect(harness.controller.isRecording()).toBe(true);
    expect(harness.scheduled()).toEqual([
      { kind: 'timeout', ms: DEBUG_TRACE_DURATION_MS },
      { kind: 'interval', ms: DEBUG_TRACE_FLUSH_INTERVAL_MS },
    ]);
    expect(harness.rows().map((row) => row.message)).toEqual(['started']);

    await harness.controller.stop();
    harness.controller.note('api', 'after', true);
    await harness.controller.flush();

    expect(harness.controller.isRecording()).toBe(false);
    expect(harness.rows().map((row) => row.message)).toEqual(['started']);
  });

  it('stops accepting lines when five minutes have passed', async () => {
    const harness = createHarness();

    await harness.controller.start();
    harness.advance(DEBUG_TRACE_DURATION_MS);
    harness.controller.note('sync', 'started account-refresh', true);
    await harness.controller.flush();

    expect(harness.controller.isRecording()).toBe(false);
    expect(harness.rows().map((row) => row.message)).toEqual(['started']);
  });

  it('drops a flush that finishes after the auth session generation advances', async () => {
    const harness = createHarness();
    await harness.controller.start();
    harness.setHoldMessage('late');
    const held = harness.waitUntilHeld();

    harness.controller.note('api', 'late', true);
    const finished = harness.controller.flush();
    await held;
    harness.setGeneration(2);
    const abandoned = harness.controller.abandon();
    harness.releaseHold();
    await abandoned;
    await finished;

    expect(harness.rows()).toEqual([]);
    expect(harness.controller.isRecording()).toBe(false);
  });
});

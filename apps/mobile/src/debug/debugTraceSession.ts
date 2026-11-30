import type { DebugTraceCategory, DebugTraceDraft } from './debugTrace';
import {
  clampDebugTraceMessage,
  DEBUG_TRACE_DURATION_MS,
  DEBUG_TRACE_FLUSH_INTERVAL_MS,
  debugTraceUtf8Bytes,
  isDebugTraceRecording,
  redactDebugTraceText,
  trimDebugTraceLines,
} from './debugTrace';

/**
 * In-memory recording session. The off path returns before it builds a line or touches storage.
 *
 * A flush copies the buffer, then inserts. If the auth session generation (or a clear) moves
 * while that insert is in flight, the inserted ids are deleted so a late write cannot put rows
 * back after sign-out.
 */

export type DebugTraceStoredLine = DebugTraceDraft & {
  id: number;
};

export type DebugTraceStore = {
  clear: () => Promise<void>;
  deleteIds: (ids: readonly number[]) => Promise<void>;
  insert: (lines: readonly DebugTraceDraft[]) => Promise<DebugTraceStoredLine[]>;
  listOldestFirst: () => Promise<DebugTraceStoredLine[]>;
};

export type DebugTraceExpiryStore = {
  read: () => Promise<number | null>;
  write: (expiresAt: number | null) => Promise<void>;
};

export type DebugTraceTimers = {
  clearInterval: (handle: unknown) => void;
  clearTimeout: (handle: unknown) => void;
  setInterval: (fn: () => void, ms: number) => unknown;
  setTimeout: (fn: () => void, ms: number) => unknown;
};

export type DebugTraceSnapshot = {
  expiresAt: number | null;
  recording: boolean;
};

export type DebugTraceListener = (snapshot: DebugTraceSnapshot) => void;

export type DebugTraceController = {
  abandon: () => Promise<void>;
  clearLines: () => Promise<void>;
  flush: () => Promise<void>;
  hydrate: () => Promise<void>;
  isRecording: () => boolean;
  note: (category: DebugTraceCategory, message: string, flushNow?: boolean) => void;
  onBackground: () => void;
  onForeground: () => void;
  snapshot: () => DebugTraceSnapshot;
  start: () => Promise<void>;
  stop: () => Promise<void>;
  subscribe: (listener: DebugTraceListener) => () => void;
};

export type DebugTraceControllerDeps = {
  expiry: DebugTraceExpiryStore;
  getGeneration: () => number;
  now: () => number;
  store: DebugTraceStore;
  timers: DebugTraceTimers;
};

const trimDrafts = (lines: readonly DebugTraceDraft[]): DebugTraceDraft[] => {
  const measured = lines.map((line) => ({
    ...line,
    bytes: debugTraceUtf8Bytes(line.message),
  }));
  return trimDebugTraceLines(measured).map((line) => ({
    category: line.category,
    message: line.message,
    occurredAt: line.occurredAt,
  }));
};

export const createDebugTraceController = (
  deps: DebugTraceControllerDeps
): DebugTraceController => {
  let expiresAt: number | null = null;
  let hydrated = false;
  let epoch = 0;
  let buffer: DebugTraceDraft[] = [];
  let stopTimer: unknown = null;
  let flushTimer: unknown = null;
  let stopSession: () => Promise<void> = async () => undefined;
  let flushTail: Promise<void> = Promise.resolve();
  const listeners = new Set<DebugTraceListener>();

  const snapshot = (): DebugTraceSnapshot => ({
    expiresAt,
    recording: isDebugTraceRecording(expiresAt, deps.now()),
  });

  const publish = (): void => {
    const next = snapshot();
    for (const listener of listeners) {
      listener(next);
    }
  };

  const recordingNow = (): boolean => isDebugTraceRecording(expiresAt, deps.now());

  const clearTimers = (): void => {
    if (stopTimer !== null) {
      deps.timers.clearTimeout(stopTimer);
      stopTimer = null;
    }
    if (flushTimer !== null) {
      deps.timers.clearInterval(flushTimer);
      flushTimer = null;
    }
  };

  const armTimers = (): void => {
    clearTimers();
    if (expiresAt === null) {
      return;
    }
    const delay = Math.max(0, expiresAt - deps.now());
    stopTimer = deps.timers.setTimeout(() => {
      stopTimer = null;
      void stopSession();
    }, delay);
    flushTimer = deps.timers.setInterval(() => {
      void flush();
    }, DEBUG_TRACE_FLUSH_INTERVAL_MS);
  };

  const enforceCap = async (): Promise<void> => {
    const oldest = await deps.store.listOldestFirst();
    const measured = oldest.map((line) => ({
      bytes: debugTraceUtf8Bytes(line.message),
      id: line.id,
    }));
    const kept = trimDebugTraceLines(measured);
    if (kept.length === measured.length) {
      return;
    }
    const keptIds = new Set(kept.map((line) => line.id));
    const dropIds = measured.flatMap((line) => (keptIds.has(line.id) ? [] : [line.id]));
    if (dropIds.length > 0) {
      await deps.store.deleteIds(dropIds);
    }
  };

  const flushOnce = async (): Promise<void> => {
    if (buffer.length === 0) {
      return;
    }
    const generationAtStart = deps.getGeneration();
    const epochAtStart = epoch;
    const lines = buffer;
    buffer = [];
    let stored: DebugTraceStoredLine[];
    try {
      stored = await deps.store.insert(lines);
    } catch {
      if (generationAtStart === deps.getGeneration() && epochAtStart === epoch && recordingNow()) {
        buffer = trimDrafts([...lines, ...buffer]);
      }
      return;
    }
    if (generationAtStart !== deps.getGeneration() || epochAtStart !== epoch) {
      const ids = stored.map((line) => line.id);
      if (ids.length > 0) {
        try {
          await deps.store.deleteIds(ids);
        } catch {
          // The session that owned these lines already ended.
        }
      }
      return;
    }
    try {
      await enforceCap();
    } catch {
      // The next flush trims again.
    }
  };

  const flush = (): Promise<void> => {
    const run = flushTail
      .then(() => flushOnce())
      .then(
        () => undefined,
        () => undefined
      );
    flushTail = run;
    return run;
  };

  const forgetExpired = (): void => {
    if (expiresAt === null && buffer.length === 0) {
      return;
    }
    expiresAt = null;
    clearTimers();
    publish();
    void deps.expiry.write(null).catch(() => undefined);
    void flush();
  };

  const note = (category: DebugTraceCategory, message: string, flushNow = false): void => {
    if (!recordingNow()) {
      forgetExpired();
      return;
    }
    const redacted = clampDebugTraceMessage(redactDebugTraceText(message));
    if (redacted.trim().length === 0) {
      return;
    }
    buffer.push({
      category,
      message: redacted,
      occurredAt: new Date(deps.now()).toISOString(),
    });
    buffer = trimDrafts(buffer);
    if (flushNow) {
      void flush();
    }
  };

  const start = async (): Promise<void> => {
    epoch += 1;
    const generationAtStart = deps.getGeneration();
    const epochAtStart = epoch;
    buffer = [];
    expiresAt = deps.now() + DEBUG_TRACE_DURATION_MS;
    armTimers();
    publish();
    try {
      await deps.store.clear();
    } catch {
      // The cap drops rows that remain from the previous session.
    }
    if (deps.getGeneration() !== generationAtStart || epoch !== epochAtStart) {
      return;
    }
    try {
      await deps.expiry.write(expiresAt);
    } catch {
      // The in-memory clock still stops the session.
    }
    if (!recordingNow() || deps.getGeneration() !== generationAtStart || epoch !== epochAtStart) {
      return;
    }
    note('session', 'started');
    await flush();
  };

  const stop = async (): Promise<void> => {
    expiresAt = null;
    clearTimers();
    publish();
    try {
      await deps.expiry.write(null);
    } catch {
      // Stopping still drops the in-memory clock.
    }
    await flush();
  };
  stopSession = stop;

  const abandon = async (): Promise<void> => {
    epoch += 1;
    buffer = [];
    expiresAt = null;
    clearTimers();
    publish();
    try {
      await deps.expiry.write(null);
    } catch {
      // Sign-out still clears the table.
    }
    try {
      await deps.store.clear();
    } catch {
      // Sign-out continues when the trace table cannot be cleared.
    }
  };

  const clearLines = async (): Promise<void> => {
    epoch += 1;
    buffer = [];
    try {
      await deps.store.clear();
    } catch {
      // The screen reloads and shows whatever remains.
    }
  };

  const hydrate = async (): Promise<void> => {
    if (hydrated) {
      return;
    }
    hydrated = true;
    let stored: number | null;
    try {
      stored = await deps.expiry.read();
    } catch {
      expiresAt = null;
      publish();
      return;
    }
    if (!isDebugTraceRecording(stored, deps.now())) {
      expiresAt = null;
      if (stored !== null) {
        try {
          await deps.expiry.write(null);
        } catch {
          // A stale end time that cannot be removed still fails the clock check.
        }
      }
      publish();
      return;
    }
    expiresAt = stored;
    armTimers();
    publish();
  };

  return {
    abandon,
    clearLines,
    flush,
    hydrate,
    isRecording: recordingNow,
    note,
    onBackground: () => {
      void flush();
    },
    onForeground: () => {
      if (expiresAt !== null && !recordingNow()) {
        void stop();
      }
    },
    snapshot,
    start,
    stop,
    subscribe: (listener) => {
      listeners.add(listener);
      listener(snapshot());
      return () => {
        listeners.delete(listener);
      };
    },
  };
};

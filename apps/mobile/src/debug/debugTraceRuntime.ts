import AsyncStorage from '@react-native-async-storage/async-storage';

import { getAuthSessionGeneration } from '../auth/authRequestWithRefresh';
import { DEBUG_TRACE_EXPIRES_AT_KEY, formatDebugTraceApiLine } from './debugTrace';
import type { DebugTraceApiEvent } from './debugTraceApiHook';
import { setDebugTraceApiListener } from './debugTraceApiHook';
import { debugTraceRepository } from './debugTraceRepository';
import type { DebugTraceStore } from './debugTraceSession';
import { createDebugTraceController } from './debugTraceSession';

const store: DebugTraceStore = {
  clear: () => debugTraceRepository.clear(),
  deleteIds: (ids) => debugTraceRepository.deleteIds(ids),
  insert: (lines) => debugTraceRepository.insert(lines),
  listOldestFirst: () => debugTraceRepository.listOldestFirst(),
};

const readExpiresAt = async (): Promise<number | null> => {
  const raw = await AsyncStorage.getItem(DEBUG_TRACE_EXPIRES_AT_KEY);
  if (raw === null) {
    return null;
  }
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
};

const timeouts = new Map<number, ReturnType<typeof setTimeout>>();
const intervals = new Map<number, ReturnType<typeof setInterval>>();
let nextTimerHandle = 1;

const takeTimerHandle = (): number => {
  const handle = nextTimerHandle;
  nextTimerHandle += 1;
  return handle;
};

export const debugTrace = createDebugTraceController({
  expiry: {
    read: readExpiresAt,
    write: async (expiresAt) => {
      if (expiresAt === null) {
        await AsyncStorage.removeItem(DEBUG_TRACE_EXPIRES_AT_KEY);
        return;
      }
      await AsyncStorage.setItem(DEBUG_TRACE_EXPIRES_AT_KEY, String(expiresAt));
    },
  },
  getGeneration: getAuthSessionGeneration,
  now: () => Date.now(),
  store,
  timers: {
    clearInterval: (handle) => {
      if (typeof handle !== 'number') {
        return;
      }
      const timer = intervals.get(handle);
      if (timer === undefined) {
        return;
      }
      clearInterval(timer);
      intervals.delete(handle);
    },
    clearTimeout: (handle) => {
      if (typeof handle !== 'number') {
        return;
      }
      const timer = timeouts.get(handle);
      if (timer === undefined) {
        return;
      }
      clearTimeout(timer);
      timeouts.delete(handle);
    },
    setInterval: (fn, ms) => {
      const handle = takeTimerHandle();
      intervals.set(handle, setInterval(fn, ms));
      return handle;
    },
    setTimeout: (fn, ms) => {
      const handle = takeTimerHandle();
      timeouts.set(handle, setTimeout(fn, ms));
      return handle;
    },
  },
});

const noteApi = (event: DebugTraceApiEvent): void => {
  if (!debugTrace.isRecording()) {
    return;
  }
  const failed = event.status === null || event.status < 200 || event.status >= 300;
  debugTrace.note('api', formatDebugTraceApiLine(event), failed);
};

setDebugTraceApiListener(noteApi);

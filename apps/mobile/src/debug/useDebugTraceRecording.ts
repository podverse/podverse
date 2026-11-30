import { useEffect, useState } from 'react';

import { debugTrace } from './debugTraceRuntime';
import type { DebugTraceSnapshot } from './debugTraceSession';

export const useDebugTraceRecording = (): {
  expiresAt: number | null;
  now: number;
  recording: boolean;
  start: () => Promise<void>;
  stop: () => Promise<void>;
} => {
  const [snapshot, setSnapshot] = useState<DebugTraceSnapshot>(() => debugTrace.snapshot());
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => debugTrace.subscribe(setSnapshot), []);

  useEffect(() => {
    if (!snapshot.recording) {
      return;
    }
    setNow(Date.now());
    const id = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => {
      clearInterval(id);
    };
  }, [snapshot.expiresAt, snapshot.recording]);

  return {
    expiresAt: snapshot.expiresAt,
    now,
    recording: snapshot.recording,
    start: () => debugTrace.start(),
    stop: () => debugTrace.stop(),
  };
};

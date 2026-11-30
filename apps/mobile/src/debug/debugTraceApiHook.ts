/**
 * Settled-request hook the API service can call without importing the trace store.
 * The recording session installs the listener when it loads.
 */

export type DebugTraceApiEvent = {
  durationMs: number;
  method: string;
  path: string;
  status: number | null;
};

type DebugTraceApiListener = (event: DebugTraceApiEvent) => void;

let listener: DebugTraceApiListener | null = null;

export const setDebugTraceApiListener = (next: DebugTraceApiListener | null): void => {
  listener = next;
};

export const notifyDebugTraceApi = (event: DebugTraceApiEvent): void => {
  listener?.(event);
};

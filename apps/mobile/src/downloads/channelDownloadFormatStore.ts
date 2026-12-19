import type { DownloadFormatIdentity } from './downloadFormat';

/**
 * In-memory copy of `channel_download_format` so a Download tap does not wait on SQLite.
 * Hydrated after migrations and kept in step with repository writes.
 */

type Listener = () => void;

let formats = new Map<string, DownloadFormatIdentity>();
const listeners = new Set<Listener>();

const notify = (): void => {
  for (const listener of listeners) {
    listener();
  }
};

export const channelDownloadFormatStore = {
  clear: (): void => {
    formats = new Map();
    notify();
  },
  get: (channelIdText: string): DownloadFormatIdentity | null => {
    return formats.get(channelIdText) ?? null;
  },
  hydrate: (rows: readonly { channelIdText: string; identity: DownloadFormatIdentity }[]): void => {
    const next = new Map<string, DownloadFormatIdentity>();
    for (const row of rows) {
      next.set(row.channelIdText, row.identity);
    }
    formats = next;
    notify();
  },
  remove: (channelIdText: string): void => {
    if (!formats.has(channelIdText)) {
      return;
    }
    const next = new Map(formats);
    next.delete(channelIdText);
    formats = next;
    notify();
  },
  set: (channelIdText: string, identity: DownloadFormatIdentity): void => {
    const next = new Map(formats);
    next.set(channelIdText, identity);
    formats = next;
    notify();
  },
  subscribe: (listener: Listener): (() => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

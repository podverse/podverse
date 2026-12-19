import { beforeEach, describe, expect, it, vi } from 'vitest';

const hydrate = vi.fn(() => Promise.resolve());
const enqueue = vi.fn((_item: unknown, _selectedParams: unknown) => Promise.resolve({ ok: true }));

vi.mock('../data/db', () => {
  return {
    initializeDatabase: async () => undefined,
  };
});

vi.mock('../data/repositories/channelDownloadFormatRepository', () => {
  return {
    channelDownloadFormatRepository: {
      save: async () => undefined,
    },
  };
});

vi.mock('./downloadManager', () => {
  return {
    downloadManager: {
      enqueue,
      getAutoDeleteNotice: () => null,
      hydrate: () => hydrate(),
      isPauseAllActive: () => false,
      remove: vi.fn(),
    },
  };
});

vi.mock('../prefs/downloadPrefs', () => {
  return {
    isDownloadQuotaUnlimited: () => true,
    readDownloadAutoDeleteOnDeviceLowEnabled: async () => false,
    readDownloadAutoDeleteOnLimitEnabled: async () => false,
    readDownloadQuotaBytes: async () => 0,
    writeDownloadAutoDeleteOnLimitEnabled: async () => undefined,
  };
});

import type { DTOItem, DTOItemEnclosure } from '@podverse/helpers/dto';

import { channelDownloadFormatStore } from './channelDownloadFormatStore';
import { downloadFormatPickerStore } from './downloadFormatPickerStore';
import { downloadStore } from './downloadStore';
import {
  bindItemDownload,
  isDownloadActionDownloadable,
  startDownloadAction,
} from './useDownloads';

const buildEnclosure = (overrides: Partial<DTOItemEnclosure>): DTOItemEnclosure => ({
  id: 0,
  item_id: 0,
  type: 'audio/mpeg',
  length: null,
  bitrate: null,
  height: null,
  language: null,
  title: null,
  rel: null,
  codecs: null,
  item_enclosure_default: false,
  item_enclosure_integrity: null,
  item_enclosure_sources: [],
  ...overrides,
});

const enclosureWithSource = (uri: string, overrides: Partial<DTOItemEnclosure> = {}) =>
  buildEnclosure({
    ...overrides,
    item_enclosure_sources: [
      { id: 0, item_enclosure_id: 0, uri, content_type: overrides.type ?? null },
    ],
  });

const buildItem = (enclosures: DTOItemEnclosure[]): DTOItem => {
  const item: Partial<DTOItem> = {
    id: 1,
    id_text: 'itemABC',
    channel_id: 1,
    item_flag_status_id: 1,
    live_item: null,
    item_enclosures: enclosures,
  };
  // Only the fields exercised by the download tap are populated; cast documents the partial fixture.
  return item as DTOItem;
};

const audioLow = enclosureWithSource('https://x/ep-64.mp3', {
  bitrate: 64000,
  item_enclosure_default: true,
  title: 'Low',
  type: 'audio/mpeg',
});
const audioHigh = enclosureWithSource('https://x/ep-192.mp3', {
  bitrate: 192000,
  title: 'High',
  type: 'audio/mpeg',
});

describe('bindItemDownload', () => {
  beforeEach(() => {
    hydrate.mockClear();
    enqueue.mockClear();
  });

  it('does not hydrate or subscribe when the item id is empty', () => {
    const setRecord = vi.fn();
    const subscribe = vi.spyOn(downloadStore, 'subscribe');

    const cleanup = bindItemDownload('', false, setRecord);

    expect(setRecord).toHaveBeenCalledWith(null);
    expect(hydrate).not.toHaveBeenCalled();
    expect(subscribe).not.toHaveBeenCalled();
    expect(cleanup).toBeUndefined();
    subscribe.mockRestore();
  });

  it('hydrates, subscribes, and unsubscribes for a non-empty item id', () => {
    const setRecord = vi.fn();
    const unsubscribe = vi.fn();
    const subscribe = vi.spyOn(downloadStore, 'subscribe').mockReturnValue(unsubscribe);

    const cleanup = bindItemDownload('abc', false, setRecord);

    expect(hydrate).toHaveBeenCalledTimes(1);
    expect(subscribe).toHaveBeenCalledTimes(1);
    expect(cleanup).toEqual(expect.any(Function));
    cleanup?.();
    expect(unsubscribe).toHaveBeenCalledTimes(1);
    subscribe.mockRestore();
  });
});

describe('useDownloadAction helpers', () => {
  beforeEach(() => {
    enqueue.mockClear();
  });

  it('reports not downloadable when there is no item', () => {
    expect(isDownloadActionDownloadable(undefined)).toBe(false);
  });

  it('does not enqueue when start is called with no item', () => {
    const setNoticeKey = vi.fn();
    startDownloadAction(undefined, setNoticeKey);
    expect(enqueue).not.toHaveBeenCalled();
    expect(setNoticeKey).not.toHaveBeenCalled();
  });
});

describe('startDownloadAction', () => {
  beforeEach(() => {
    enqueue.mockClear();
    channelDownloadFormatStore.clear();
    downloadFormatPickerStore.close();
  });

  it('enqueues the only saveable file without opening the picker', async () => {
    const setNoticeKey = vi.fn();
    startDownloadAction(buildItem([audioLow]), setNoticeKey);

    await vi.waitFor(() => {
      expect(enqueue).toHaveBeenCalledTimes(1);
    });
    expect(downloadFormatPickerStore.get()).toBeNull();
    expect(enqueue.mock.calls[0]?.[1]).toEqual(
      expect.objectContaining({ sourceRowSelected: 0, type: 'audio' })
    );
  });

  it('opens the picker and does not enqueue when several files exist', async () => {
    const setNoticeKey = vi.fn();
    startDownloadAction(buildItem([audioLow, audioHigh]), setNoticeKey);

    await vi.waitFor(() => {
      expect(downloadFormatPickerStore.get()).not.toBeNull();
    });
    expect(enqueue).not.toHaveBeenCalled();
    expect(downloadFormatPickerStore.get()?.formats).toHaveLength(2);
  });
});

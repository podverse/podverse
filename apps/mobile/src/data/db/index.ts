import { eq } from 'drizzle-orm';

import { channelDownloadFormatStore } from '../../downloads/channelDownloadFormatStore';
import type { DownloadFormatIdentity } from '../../downloads/downloadFormat';
import type { DownloadMediaType } from '../../downloads/downloadTypes';
import {
  CHANNEL_ACTION_CHROME_KEY,
  hydrateChannelActionChrome,
  parsePersistedChannelActionChrome,
} from '../../lib/channelActionChrome';
import { hydrateSectionChromeFlagsMemory } from '../../lib/sectionChromeFlags';
import { getDb, getSqlite } from './client';
import { reloadAddByRssArtistIndex } from './readAddByRssArtistIndex';
import { runMigrations } from './runMigrations';
import * as schema from './schema';
import { safeJsonParse } from './serialization';

let initializePromise: Promise<void> | null = null;

const initialize = async (): Promise<void> => {
  const sqlite = getSqlite();
  // WAL improves concurrent read/write behavior for the background sync layer.
  await sqlite.execAsync('PRAGMA journal_mode = WAL;');
  await runMigrations(sqlite);
  await reloadAddByRssArtistIndex();
  const chromeRows = await getDb()
    .select({
      cacheKey: schema.sectionChromeFlags.cacheKey,
      flagsJson: schema.sectionChromeFlags.flagsJson,
    })
    .from(schema.sectionChromeFlags);
  hydrateSectionChromeFlagsMemory(chromeRows);

  const [subscribedRows, actionChromeRows] = await Promise.all([
    getDb().select({ idText: schema.subscribedChannel.idText }).from(schema.subscribedChannel),
    getDb()
      .select({ value: schema.kvMeta.value })
      .from(schema.kvMeta)
      .where(eq(schema.kvMeta.key, CHANNEL_ACTION_CHROME_KEY))
      .limit(1),
  ]);
  const persistedRaw = actionChromeRows[0]?.value;
  hydrateChannelActionChrome({
    persisted: parsePersistedChannelActionChrome(
      persistedRaw === undefined || persistedRaw === null ? null : safeJsonParse(persistedRaw)
    ),
    subscribedIdTexts: subscribedRows.map((row) => row.idText),
  });
  const formatRows = await getDb().select().from(schema.channelDownloadFormat);
  const hydrated: { channelIdText: string; identity: DownloadFormatIdentity }[] = [];
  for (const row of formatRows) {
    const mediaType: DownloadMediaType | null =
      row.mediaType === 'audio' || row.mediaType === 'video' ? row.mediaType : null;
    if (mediaType === null) {
      continue;
    }
    hydrated.push({
      channelIdText: row.channelIdText,
      identity: {
        bitrate: row.bitrate,
        fileExtension: row.fileExtension,
        height: row.height,
        mediaType,
        mime: row.mime,
        title: row.title,
      },
    });
  }
  channelDownloadFormatStore.hydrate(hydrated);
};

/**
 * Open the offline-first database and apply pending migrations. Idempotent: repeated calls (from
 * bootstrap and from repositories) share one in-flight promise, so cold start only migrates once.
 *
 * Call from app bootstrap without blocking render on success; repositories may `await` this before
 * their first query to guarantee the schema exists.
 */
export const initializeDatabase = (): Promise<void> => {
  if (initializePromise === null) {
    initializePromise = initialize();
  }

  return initializePromise;
};

export { getDb, getSqlite } from './client';
export type { AppDatabase } from './client';
export { safeJsonParse } from './serialization';
export {
  isDTOClip,
  isDTOItem,
  isDTOPlaylist,
  isDTOPlaylistResource,
  isDTOQueueList,
  isDTOQueueResource,
  isDTOQueueResourceAbridgedList,
  isDTOQueueResourceList,
} from './jsonGuards';
export * as schema from './schema';

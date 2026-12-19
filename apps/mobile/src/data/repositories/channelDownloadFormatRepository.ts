import { eq } from 'drizzle-orm';

import { channelDownloadFormatStore } from '../../downloads/channelDownloadFormatStore';
import type { DownloadFormatIdentity } from '../../downloads/downloadFormat';
import type { DownloadMediaType } from '../../downloads/downloadTypes';
import { getDb, initializeDatabase, schema } from '../db';

const mediaTypeFromStored = (value: string): DownloadMediaType | null => {
  if (value === 'audio' || value === 'video') {
    return value;
  }
  return null;
};

export const channelDownloadFormatRepository = {
  get: (channelIdText: string): DownloadFormatIdentity | null => {
    return channelDownloadFormatStore.get(channelIdText);
  },

  rehydrate: async (): Promise<void> => {
    await initializeDatabase();
    const rows = await getDb().select().from(schema.channelDownloadFormat);
    const hydrated: { channelIdText: string; identity: DownloadFormatIdentity }[] = [];
    for (const row of rows) {
      const mediaType = mediaTypeFromStored(row.mediaType);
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
  },

  remove: async (channelIdText: string): Promise<void> => {
    await initializeDatabase();
    await getDb()
      .delete(schema.channelDownloadFormat)
      .where(eq(schema.channelDownloadFormat.channelIdText, channelIdText));
    channelDownloadFormatStore.remove(channelIdText);
  },

  save: async (channelIdText: string, identity: DownloadFormatIdentity): Promise<void> => {
    await initializeDatabase();
    const now = Date.now();
    await getDb()
      .insert(schema.channelDownloadFormat)
      .values({
        bitrate: identity.bitrate,
        channelIdText,
        fileExtension: identity.fileExtension,
        height: identity.height,
        mediaType: identity.mediaType,
        mime: identity.mime,
        title: identity.title,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        set: {
          bitrate: identity.bitrate,
          fileExtension: identity.fileExtension,
          height: identity.height,
          mediaType: identity.mediaType,
          mime: identity.mime,
          title: identity.title,
          updatedAt: now,
        },
        target: schema.channelDownloadFormat.channelIdText,
      });
    channelDownloadFormatStore.set(channelIdText, identity);
  },
};

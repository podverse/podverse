import { chunkArray, notificationIconUrl } from '@podverse/helpers';

import type { FirebaseContext } from '../../../factory.js';

type NotificationPayload = {
  fcmToken: string;
  title: string;
  body?: string;
  image?: string; // Item/channel artwork for large preview
  link?: string;
  data?: Record<string, string>;
};

export async function sendFirebaseNotificationBatchWeb(
  ctx: FirebaseContext,
  tokens: string[],
  payload: Omit<NotificationPayload, 'fcmToken'>
) {
  if (!ctx.firebaseMessaging) {
    throw new Error('Firebase Admin is not initialized');
  }

  const chunks = chunkArray(tokens, 500);
  const results: unknown[] = [];

  for (const chunk of chunks) {
    const data: Record<string, string> = {
      title: payload.title,
      body: payload.body || '',
      icon: notificationIconUrl(payload.image, ctx.getWebIconImageUrl()),
      link: payload.link ? ctx.getWebBaseUrlWithPath(payload.link) : ctx.getWebBaseUrl(),
    };

    // Only add image if it has a value (FCM data values must be strings, not undefined)
    if (payload.image) {
      data.image = payload.image;
    }

    // Spread additional data, filtering out undefined values
    if (payload.data) {
      for (const [key, value] of Object.entries(payload.data)) {
        if (value !== undefined && value !== null) {
          data[key] = String(value);
        }
      }
    }

    const multicastMessage = {
      tokens: chunk,
      webpush: {
        headers: { Urgency: 'normal' },
        data,
      },
    };

    const resp = await ctx.firebaseMessaging.sendEachForMulticast(multicastMessage);
    results.push(resp);
  }

  return results;
}

import { chunkArray, notificationIconUrl, stringifyData } from '@podverse/helpers';

import type { FirebaseContext } from '../../../factory.js';

type AndroidPayload = {
  fcmToken: string;
  title: string;
  body?: string;
  channelId?: string;
  image?: string;
  data?: Record<string, unknown>;
};

export async function sendFirebaseNotificationBatchAndroid(
  ctx: FirebaseContext,
  tokens: string[],
  payload: Omit<AndroidPayload, 'fcmToken'>
) {
  if (!ctx.firebaseMessaging) {
    throw new Error('Firebase Admin is not initialized');
  }

  const chunks = chunkArray(tokens, 500);
  const results: unknown[] = [];

  for (const chunk of chunks) {
    const multicastMessage = {
      tokens: chunk,
      android: {
        priority: 'high' as const,
        notification: {
          title: payload.title,
          body: payload.body ?? '',
          channelId: payload.channelId ?? 'default',
          image: notificationIconUrl(payload.image, ctx.getWebIconImageUrl()),
        },
      },
      data: stringifyData(payload.data),
    };

    const resp = await ctx.firebaseMessaging.sendEachForMulticast(multicastMessage);
    results.push(resp);
  }

  return results;
}

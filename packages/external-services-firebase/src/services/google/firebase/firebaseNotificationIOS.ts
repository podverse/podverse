import type { MulticastMessage } from 'firebase-admin/messaging';

import { chunkArray, notificationIconUrl, stringifyData } from '@podverse/helpers';

import type { FirebaseContext } from '../../../factory.js';

type IOSPayload = {
  fcmToken: string;
  title: string;
  body?: string;
  badge?: number;
  sound?: string;
  image?: string;
  data?: Record<string, unknown>;
};

export async function sendFirebaseNotificationBatchIOS(
  ctx: FirebaseContext,
  tokens: string[],
  payload: Omit<IOSPayload, 'fcmToken'>
) {
  if (!ctx.firebaseMessaging) {
    throw new Error('Firebase Admin is not initialized');
  }

  const chunks = chunkArray(tokens, 500);
  const results: unknown[] = [];
  const imageUrl = notificationIconUrl(payload.image, ctx.getWebIconImageUrl());

  for (const chunk of chunks) {
    const multicastMessage: MulticastMessage = {
      tokens: chunk,
      apns: {
        headers: { 'apns-priority': '10' },
        ...(imageUrl !== '' ? { fcmOptions: { imageUrl } } : {}),
        payload: {
          aps: {
            alert: { title: payload.title, body: payload.body },
            badge: payload.badge,
            sound: payload.sound || 'default',
            'mutable-content': 1,
          },
          ...(payload.data || {}),
          image: imageUrl,
        },
      },
      data: stringifyData(payload.data),
    };

    const resp = await ctx.firebaseMessaging.sendEachForMulticast(multicastMessage);
    results.push(resp);
  }

  return results;
}

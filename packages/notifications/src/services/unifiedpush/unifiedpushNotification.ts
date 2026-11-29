import { chunkArray, notificationIconUrl } from '@podverse/helpers';
import { fetchForOutbound } from '@podverse/helpers-requests/outbound-requests';

import type { NotificationsContext } from '../../factory.js';
import type { ProviderSendRow } from '../notifications/pushOutcome.js';
import { providerFailure, providerSuccess } from '../notifications/pushOutcome.js';
import type { UPSubscription } from './unifiedpushHelpers.js';
import { UNIFIED_PUSH_SEND_TIMEOUT_MS } from './unifiedpushHelpers.js';

type UPPayload = {
  title: string;
  body?: string;
  image?: string; // Item/channel artwork for X-Attach
  link?: string;
  data?: Record<string, unknown>;
};

type UPResult = ProviderSendRow;

/**
 * Sends a notification to a Unified Push endpoint.
 *
 * Unified Push is a simple protocol - just POST the notification data to the endpoint.
 * The endpoint is typically a service like ntfy.sh that the user has configured.
 *
 * @see https://unifiedpush.org/spec/android/
 */
export async function sendUPNotificationBatch(
  ctx: NotificationsContext,
  subscriptions: UPSubscription[],
  payload: UPPayload
): Promise<UPResult[]> {
  const chunks = chunkArray(subscriptions, 100);
  const allResults: UPResult[] = [];

  for (const chunk of chunks) {
    const chunkResults = await Promise.allSettled(
      chunk.map(async (subscription) => {
        try {
          // Use ntfy header-based format for proper notification display
          // @see https://docs.ntfy.sh/publish/#publish-as-json
          const headers: Record<string, string> = {
            'Content-Type': 'text/plain',
            'X-Title': payload.title,
            'X-Tags': ctx.config.brandName,
            'X-Click': payload.link ? ctx.getWebBaseUrlWithPath(payload.link) : ctx.getWebBaseUrl(),
            'X-Icon': notificationIconUrl(payload.image, ctx.getWebIconImageUrl()),
          };

          // Add item/channel artwork as image attachment for preview
          if (payload.image) {
            headers['X-Attach'] = payload.image;
          }

          // Add authorization if auth key is provided
          if (subscription.up_auth_key) {
            headers['Authorization'] = `Bearer ${subscription.up_auth_key}`;
          }

          // Message body is sent as plain text
          const messageBody = payload.body || '';

          const response = await fetchForOutbound(subscription.up_endpoint, {
            body: messageBody,
            headers,
            method: 'POST',
            timeoutMs: UNIFIED_PUSH_SEND_TIMEOUT_MS,
          });

          if (!response.ok) {
            return providerFailure(
              subscription.up_endpoint,
              response.status,
              `HTTP ${response.status}`
            );
          }

          return providerSuccess(subscription.up_endpoint);
        } catch (error: unknown) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error';
          return providerFailure(subscription.up_endpoint, null, errorMessage);
        }
      })
    );

    for (const result of chunkResults) {
      if (result.status === 'fulfilled') {
        allResults.push(result.value);
      } else {
        allResults.push(providerFailure('', null, 'Promise rejected'));
      }
    }
  }

  return allResults;
}

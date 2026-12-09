import type { AxiosRequestConfig } from '@podverse/helpers-requests';
import type { OutboundRequestConfig } from '@podverse/helpers-requests/outbound-requests';
import { requestWithUserAgentForOutbound } from '@podverse/helpers-requests/outbound-requests';

import { config } from '../config/index.js';

/**
 * Fetches a third-party URL (feed transcripts and chapters). The URL comes from a feed or a
 * client, so it goes through the outbound guard: public addresses only, redirects re-checked,
 * response size and time capped.
 */
export const _request = async <T>(
  url: string,
  requestConfig?: AxiosRequestConfig & OutboundRequestConfig,
  abort?: {
    controller: AbortController;
    timeoutMs: number;
  }
): Promise<{ status: number; data: T }> => {
  return requestWithUserAgentForOutbound<T>(url, requestConfig, config.userAgent, abort);
};

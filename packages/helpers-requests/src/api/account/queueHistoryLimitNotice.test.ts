import { describe, expect, it, vi } from 'vitest';

import { ApiRequestService } from '../_request.js';
import {
  reqAccountQueueHistoryLimitNoticeAcknowledge,
  reqAccountQueueHistoryLimitNoticeGet,
} from './queueHistoryLimitNotice.js';

const notice = { at_limit: false, limit: 10000, show: false };

const service = (): ApiRequestService => {
  return new ApiRequestService({
    host: 'localhost',
    port: '3000',
    prefix: '/api',
    protocol: 'http',
    version: '/v2',
  });
};

describe('queue history limit notice requests', () => {
  it('sends the session cookie on the read', async () => {
    const api = service();
    const apiRequest = vi.spyOn(api, 'apiRequest').mockResolvedValue(notice);

    await expect(reqAccountQueueHistoryLimitNoticeGet(api)).resolves.toEqual(notice);
    expect(apiRequest).toHaveBeenCalledWith({
      config: { withCredentials: true },
      method: 'GET',
      path: '/account/queue-history-limit-notice',
    });
  });

  it('sends the session cookie on the acknowledgement', async () => {
    const api = service();
    const apiRequest = vi.spyOn(api, 'apiRequest').mockResolvedValue(notice);

    await expect(
      reqAccountQueueHistoryLimitNoticeAcknowledge(api, { limit: 10000 })
    ).resolves.toEqual(notice);
    expect(apiRequest).toHaveBeenCalledWith({
      config: { withCredentials: true },
      data: { limit: 10000 },
      method: 'POST',
      path: '/account/queue-history-limit-notice',
    });
  });
});

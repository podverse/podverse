import type { DTOValueForValueAgreement } from '@podverse/helpers';

import type { ApiRequestService } from '../_request.js';

export async function reqLegalValueForValueAgreement(
  api: ApiRequestService,
  options?: { locale?: string }
): Promise<DTOValueForValueAgreement> {
  const locale = options?.locale?.trim() ?? '';
  return api.apiRequest<DTOValueForValueAgreement>({
    path: '/legal/boosts-agreement',
    method: 'GET',
    config: {
      withCredentials: true,
      ...(locale !== ''
        ? {
            headers: {
              'Accept-Language': locale,
            },
          }
        : {}),
    },
  });
}

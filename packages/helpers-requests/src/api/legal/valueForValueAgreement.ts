import type { DTOValueForValueAgreement } from '@podverse/helpers';

import type { ApiRequestService } from '../_request.js';

export async function reqLegalValueForValueAgreement(
  api: ApiRequestService
): Promise<DTOValueForValueAgreement> {
  return api.apiRequest<DTOValueForValueAgreement>({
    path: '/legal/value-for-value-agreement',
    method: 'GET',
    config: {
      withCredentials: true,
    },
  });
}

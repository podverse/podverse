import type { DTOAccount } from '@podverse/helpers';

import type { ApiRequestService } from '../../_request.js';
import { reqAuthMe } from '../../auth/auth.js';

export async function reqAccountNotificationPersonEnable(
  api: ApiRequestService,
  params: { person_id_text: string }
): Promise<DTOAccount> {
  await api.apiRequest({
    path: '/account/notification/person',
    method: 'POST',
    data: { person_id_text: params.person_id_text },
    config: { withCredentials: true },
  });
  return reqAuthMe(api);
}

export async function reqAccountNotificationPersonDisable(
  api: ApiRequestService,
  params: { person_id_text: string }
): Promise<DTOAccount> {
  await api.apiRequest({
    path: `/account/notification/person/${params.person_id_text}`,
    method: 'DELETE',
    config: { withCredentials: true },
  });
  return reqAuthMe(api);
}

export async function reqAccountNotificationPersonHostedShows(
  api: ApiRequestService,
  params: { person_id_text: string; notify_for_hosted_shows: boolean }
): Promise<DTOAccount> {
  await api.apiRequest({
    path: '/account/notification/person/hosted-shows',
    method: 'POST',
    data: {
      notify_for_hosted_shows: params.notify_for_hosted_shows,
      person_id_text: params.person_id_text,
    },
    config: { withCredentials: true },
  });
  return reqAuthMe(api);
}

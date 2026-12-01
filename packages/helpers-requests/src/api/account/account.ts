import type { AccountCreateResponseCode, DTOAccount } from '@podverse/helpers';

import type { ApiRequestService } from '../_request.js';
import type { ApiListResponse } from '../_response.js';
import type {
  QueryParamsAccountGlobalTop,
  QueryParamsAccountSubscribedTop,
  QueryParamsPage,
  QueryParamsStatsRange,
  QueryParamsSubscribedFullSort,
  QueryParamsSubscribedType,
} from '../queryParams.js';

export async function reqAccountGetManyPublicRecent(
  api: ApiRequestService,
  params: QueryParamsPage & { q?: string }
): Promise<ApiListResponse<DTOAccount>> {
  return api.apiRequest<ApiListResponse<DTOAccount>>({
    path: '/account/recent',
    method: 'GET',
    config: { params },
  });
}

export async function reqAccountGetManySubscribedAZ(
  api: ApiRequestService,
  params: QueryParamsPage
): Promise<ApiListResponse<DTOAccount>> {
  return api.apiRequest<ApiListResponse<DTOAccount>>({
    path: '/account/subscribed/az',
    method: 'GET',
    config: {
      params,
      withCredentials: true,
    },
  });
}

export async function reqAccountGetManySubscribedRecent(
  api: ApiRequestService,
  params: QueryParamsPage
): Promise<ApiListResponse<DTOAccount>> {
  return api.apiRequest<ApiListResponse<DTOAccount>>({
    path: '/account/subscribed/recent',
    method: 'GET',
    config: {
      params,
      withCredentials: true,
    },
  });
}

export async function reqAccountGetByIdText(
  api: ApiRequestService,
  params: { id_text: string }
): Promise<DTOAccount> {
  return api.apiRequest<DTOAccount>({
    path: `/account/${params.id_text}`,
    method: 'GET',
  });
}

export async function reqAccountCreate(
  api: ApiRequestService,
  params: {
    email: string;
    password: string;
    locale: string;
    terms_version: string;
  }
): Promise<{ message: string; code?: AccountCreateResponseCode }> {
  return api.apiRequest<{ message: string; code?: AccountCreateResponseCode }>({
    path: '/account',
    method: 'POST',
    data: params,
  });
}

export async function reqAccountAcceptTerms(
  api: ApiRequestService,
  params: { terms_version: string }
): Promise<{
  data: {
    terms_version: string;
    accepted_at: string;
  };
}> {
  return api.apiRequest({
    path: '/account/accept-terms',
    method: 'POST',
    data: params,
    config: { withCredentials: true },
  });
}

export async function reqAccountSendVerificationEmail(
  api: ApiRequestService,
  params: { email: string }
): Promise<{ message: string }> {
  return api.apiRequest<{ message: string }>({
    path: '/account/send-verification-email',
    method: 'POST',
    data: params,
  });
}

export async function reqAccountVerifyEmail(
  api: ApiRequestService,
  params: { token: string }
): Promise<{ message: string }> {
  return api.apiRequest<{ message: string }>({
    path: '/account/verify-email',
    method: 'POST',
    data: params,
  });
}

export async function reqAccountSendResetPasswordEmail(
  api: ApiRequestService,
  params: { email: string }
): Promise<{ message: string }> {
  return api.apiRequest<{ message: string }>({
    path: '/account/send-reset-password-email',
    method: 'POST',
    data: params,
  });
}

export async function reqAccountResetPassword(
  api: ApiRequestService,
  params: { token: string; password: string }
): Promise<{ message: string }> {
  return api.apiRequest<{ message: string }>({
    path: '/account/reset-password',
    method: 'POST',
    data: params,
  });
}

export async function reqAccountChangePassword(
  api: ApiRequestService,
  params: { current_password: string; new_password: string }
): Promise<{ message: string; revoked_count: number }> {
  return api.apiRequest<{ message: string; revoked_count: number }>({
    path: '/account/change-password',
    method: 'POST',
    data: params,
    config: { withCredentials: true },
  });
}

export async function reqAccountSendChangeEmailAddressEmail(
  api: ApiRequestService,
  params: { new_email: string }
): Promise<{ message: string }> {
  return api.apiRequest<{ message: string }>({
    path: '/account/send-change-email-address-email',
    method: 'POST',
    data: params,
    config: { withCredentials: true },
  });
}

export async function reqAccountChangeEmailAddress(
  api: ApiRequestService,
  params: { token: string }
): Promise<{ message: string }> {
  return api.apiRequest<{ message: string }>({
    path: '/account/verify-email-change',
    method: 'POST',
    data: params,
  });
}

export async function reqAccountUpdate(
  api: ApiRequestService,
  params: {
    display_name: string | null;
    bio: string | null;
    sharable_status: number;
    locale: string;
  }
): Promise<DTOAccount> {
  return api.apiRequest<DTOAccount>({
    path: '/account',
    method: 'PUT',
    data: params,
    config: { withCredentials: true },
  });
}

export async function reqAccountDelete(api: ApiRequestService): Promise<{ message: string }> {
  return api.apiRequest<{ message: string }>({
    path: '/account/delete',
    method: 'DELETE',
    config: { withCredentials: true },
  });
}

export async function reqAccountDownloadData(api: ApiRequestService): Promise<Blob> {
  const result = await api.apiRequest<Blob>({
    path: '/account/download-data',
    method: 'GET',
    config: {
      withCredentials: true,
      responseType: 'blob',
    },
  });

  return result;
}

export async function reqAccountOpmlExport(
  api: ApiRequestService,
  options?: { responseType?: 'blob' | 'text' }
): Promise<Blob | string> {
  return api.apiRequest<Blob | string>({
    path: '/account/opml/export',
    method: 'GET',
    config: {
      withCredentials: true,
      responseType: options?.responseType ?? 'blob',
    },
  });
}

export type ReqAccountOpmlImportResponse = {
  request_id: string;
};

export type OpmlImportStatusResponse = {
  requestId: string;
  accountId: number;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  totals: {
    total: number;
    subscribed: number;
    enqueuedIndexed: number;
    addedByRss: number;
    failed: number;
    skippedExisting: number;
    rateLimited: number;
    blocked: number;
    feedLimitReached: number;
    followLimitReached: number;
  };
  rateLimited?: {
    limit: number;
    retryAfterSeconds: number;
  };
  results: Array<{
    feedUrl: string;
    title?: string;
    outcome:
      | 'subscribed'
      | 'enqueued_indexed'
      | 'added_by_rss'
      | 'already_subscribed'
      | 'rate_limited'
      | 'blocked'
      | 'feed_limit_reached'
      | 'follow_limit'
      | 'failed';
    error?: string;
    limit?: number;
  }>;
  error?: string;
  updatedAt: string;
};

export async function reqAccountOpmlImport(
  api: ApiRequestService,
  params: { opml: string }
): Promise<ReqAccountOpmlImportResponse> {
  return api.apiRequest<ReqAccountOpmlImportResponse>({
    path: '/account/opml/import',
    method: 'POST',
    data: params,
    config: {
      withCredentials: true,
    },
  });
}

export async function reqAccountOpmlImportStatus(
  api: ApiRequestService,
  requestId: string
): Promise<OpmlImportStatusResponse> {
  return api.apiRequest<OpmlImportStatusResponse>({
    path: `/account/opml/import/status/${encodeURIComponent(requestId)}`,
    method: 'GET',
    config: {
      withCredentials: true,
    },
  });
}

export async function reqAccountGetManyPublicTop(
  api: ApiRequestService,
  params: QueryParamsAccountGlobalTop
): Promise<ApiListResponse<DTOAccount>> {
  return api.apiRequest<ApiListResponse<DTOAccount>>({
    path: '/account/top',
    method: 'GET',
    config: {
      params,
    },
  });
}

export async function reqAccountGetManySubscribedTop(
  api: ApiRequestService,
  params: QueryParamsAccountSubscribedTop
): Promise<ApiListResponse<DTOAccount>> {
  return api.apiRequest<ApiListResponse<DTOAccount>>({
    path: '/account/subscribed/top',
    method: 'GET',
    config: {
      params,
      withCredentials: true,
    },
  });
}

export type QueryParamsGetManyProfiles = {
  type: QueryParamsSubscribedType | null;
  sort: QueryParamsSubscribedFullSort | null;
  range: QueryParamsStatsRange | null;
  page: number;
  q?: string;
};

const emptyApiListResponse = {
  data: [],
  meta: {
    page: 1,
    count: 0,
    limit: 50,
  },
} as ApiListResponse<DTOAccount>;

export async function reqAccountGetMany(
  api: ApiRequestService,
  params: QueryParamsGetManyProfiles
): Promise<ApiListResponse<DTOAccount>> {
  const { type, sort, range, page } = params;
  const globalTerm = typeof params.q === 'string' ? { q: params.q } : {};

  if (type === 'global') {
    if (sort === 'top' && range) {
      return reqAccountGetManyPublicTop(api, {
        page,
        range,
        ...globalTerm,
      });
    } else {
      // Recent or default
      return reqAccountGetManyPublicRecent(api, {
        page,
        ...globalTerm,
      });
    }
  } else if (type === 'subscribed') {
    if (sort === 'top' && range) {
      return reqAccountGetManySubscribedTop(api, {
        page,
        range,
      });
    } else if (sort === 'a_z') {
      return reqAccountGetManySubscribedAZ(api, {
        page,
      });
    } else {
      // Recent or default
      return reqAccountGetManySubscribedRecent(api, {
        page,
      });
    }
  }

  return Promise.resolve(emptyApiListResponse);
}

import type { AccountApiKeyCreateBody, QueueExtraParams } from '@podverse/helpers';
import type { AddByRSSRemoteItemLookupRef, AddByRSSRemoteItemRef } from '@podverse/helpers';
import type { DTOAddByRSSMatchFeedRef, DTOAddByRSSMatchResponse } from '@podverse/helpers';
import type { BetweenParams } from '@podverse/helpers';
import type { AddByRssSeenMarkEntry, ChannelSeenMarkEntry } from '@podverse/helpers';
import type { MediaTypePreference } from '@podverse/helpers';
import type { ManagedCopySlug } from '@podverse/helpers';
import type { BillingPlatform } from '@podverse/helpers';
import type { QueryParamsPodcastIndexSearchMedium } from '@podverse/helpers';
import type {
  CreateAccountFCMDeviceParams,
  CreateAccountUPDeviceParams,
  CreateAccountWebPushDeviceParams,
  DeleteAccountFCMDeviceParams,
  DeleteAccountUPDeviceParams,
  DeleteAccountWebPushDeviceParams,
  LiveItemStatus,
  PlaybackCommandSendBody,
  PlaybackStartFailedBody,
  PlaybackStatePublishBody,
  PlaylistResourceIdTextOptions,
  UpdateAccountFCMDeviceParams,
  UpdateAccountUPDeviceParams,
  UpdateAccountWebPushDeviceParams,
} from '@podverse/helpers';
import { isPlainObject } from '@podverse/helpers';
import type { AuthContext, AxiosResponse } from '@podverse/http-request-core';
import { toAuthHeaders } from '@podverse/http-request-core';

import { request, requestWithHeaders } from '../_request.js';
import type { QueryParamsGetManyProfiles } from './account/account.js';
import {
  reqAccountAcceptTerms,
  reqAccountChangeEmailAddress,
  reqAccountChangePassword,
  reqAccountCreate,
  reqAccountDelete,
  reqAccountDownloadData,
  reqAccountGetByIdText,
  reqAccountGetMany,
  reqAccountOpmlExport,
  reqAccountOpmlImport,
  reqAccountOpmlImportStatus,
  reqAccountResetPassword,
  reqAccountSendChangeEmailAddressEmail,
  reqAccountSendResetPasswordEmail,
  reqAccountSendVerificationEmail,
  reqAccountUpdate,
  reqAccountVerifyEmail,
} from './account/account.js';
import {
  reqAccountAddByRSSChaptersTranscript,
  type ReqAccountAddByRSSChaptersTranscriptParams,
} from './account/addByRSSChaptersTranscript.js';
import { reqAccountAddByRSSFeedLimitGet } from './account/addByRSSFeedLimit.js';
import {
  reqAccountAddByRSSRemoteItemLookup,
  reqAccountAddByRSSRemoteItemResolve,
} from './account/addByRSSRemoteItem.js';
import {
  type PutAccountAutoDownloadChannelsParams,
  reqAccountAutoDownloadChannelsPut,
} from './account/autoDownload/autoDownload.js';
import {
  reqAccountChannelSeenList,
  reqAccountChannelSeenListAddByRss,
  reqAccountChannelSeenMark,
  reqAccountChannelSeenMarkAddByRss,
  reqAccountChannelSeenMarkAll,
} from './account/channelSeen.js';
import { reqAccountContentLog } from './account/contentLog.js';
import {
  reqAccountFCMDeviceCreate,
  reqAccountFCMDeviceDelete,
  reqAccountFCMDeviceGetAllForAccount,
  reqAccountFCMDeviceUpdate,
  reqAccountFCMDeviceUpdateLocale,
} from './account/fcm/fcm.js';
import { reqAccountFollowAccount, reqAccountUnfollowAccount } from './account/follow/account.js';
import {
  reqAccountAddByRSSConvertToChannel,
  reqAccountFollowAddByRSSChannel,
  reqAccountGetFollowedAddByRSSChannels,
  reqAccountUnfollowAddByRSSChannel,
} from './account/follow/addByRSSChannel.js';
import {
  reqAccountFollowChannel,
  reqAccountFollowChannelsBulk,
  reqAccountUnfollowChannel,
} from './account/follow/channel.js';
import { reqAccountFollowPerson, reqAccountUnfollowPerson } from './account/follow/person.js';
import { reqAccountFollowPlaylist, reqAccountUnfollowPlaylist } from './account/follow/playlist.js';
import { reqAccountUnfollowBulk } from './account/follow/unfollowBulk.js';
import {
  reqAccountNotificationChannelCreate,
  reqAccountNotificationChannelDelete,
} from './account/notification/channel.js';
import {
  reqAccountNotificationChannelsBulkDisable,
  reqAccountNotificationChannelsBulkEnable,
  reqAccountNotificationChannelsBulkType,
} from './account/notification/channelBulk.js';
import { reqAccountNotificationChannelsGetAll } from './account/notification/channelsList.js';
import {
  reqAccountNotificationChannelTypeCreate,
  reqAccountNotificationChannelTypeDelete,
} from './account/notification/channelType.js';
import type {
  ReqNotificationPreferenceUpdateInput,
  ReqNotificationsListResponse,
  ReqNotificationsMarkReadOneResponse,
} from './account/notification/notifications.js';
import {
  reqNotificationPreferencesGet,
  reqNotificationPreferencesUpdate,
  reqNotificationsList,
  reqNotificationsMarkRead,
  reqNotificationsMarkReadByItem,
  reqNotificationsMarkReadOne,
  reqNotificationsUnreadCount,
} from './account/notification/notifications.js';
import {
  reqAccountNotificationPersonDisable,
  reqAccountNotificationPersonEnable,
  reqAccountNotificationPersonHostedShows,
} from './account/notification/person.js';
import {
  reqAccountPlaybackCheckIn,
  reqAccountPlaybackPublishState,
  reqAccountPlaybackReportStartFailed,
  reqAccountPlaybackSendCommand,
} from './account/playback.js';
import {
  reqAccountQueueHistoryLimitNoticeAcknowledge,
  reqAccountQueueHistoryLimitNoticeGet,
} from './account/queueHistoryLimitNotice.js';
import {
  reqAccountChannelHidden,
  reqAccountChannelHiddenHide,
  reqAccountChannelHiddenUnhide,
  reqAccountRecommendations,
  reqAccountRecommendationsRefresh,
  reqAccountTasteProfile,
  reqAccountTasteProfileHidden,
  reqAccountTasteProfileHide,
  reqAccountTasteProfileSetWeight,
  reqAccountTasteProfileUnhide,
  reqRecommendationsPreview,
} from './account/tasteProfile.js';
import {
  reqAccountUPDeviceCreate,
  reqAccountUPDeviceDelete,
  reqAccountUPDeviceDeleteAll,
  reqAccountUPDeviceGetForAccount,
  reqAccountUPDeviceUpdate,
  reqAccountUPDeviceUpdateLocale,
} from './account/unifiedpush/unifiedpush.js';
import {
  reqAccountWebPushDeviceCreate,
  reqAccountWebPushDeviceDelete,
  reqAccountWebPushDeviceGetAllForAccount,
  reqAccountWebPushDeviceUpdate,
} from './account/webpush/webpush.js';
import {
  reqAccountSettingsListenStatsUpdate,
  reqAccountSettingsLocaleUpdate,
  reqAccountSettingsNotificationTypeCreate,
  reqAccountSettingsNotificationTypeDelete,
  reqAccountSettingsNotificationUpdate,
  reqAccountSettingsPlaybackUpdate,
  reqAccountSettingsValueForValueAgreementUpdate,
} from './accountSettings/accountSettings.js';
import { reqAuthApiKeyCreate, reqAuthApiKeyRevoke, reqAuthApiKeys } from './auth/apiKeys.js';
import type { ReqAuthMobileTokenParams } from './auth/auth.js';
import {
  reqAuthCheckSession,
  reqAuthLogin,
  reqAuthLogout,
  reqAuthMe,
  reqAuthMobileRefresh,
  reqAuthMobileRevoke,
  reqAuthMobileToken,
  reqAuthSecondFactorBackupCodes,
  reqAuthSecondFactorCode,
  reqAuthSecondFactorDisable,
  reqAuthSecondFactorEmail,
  reqAuthSecondFactorEnroll,
  reqAuthSecondFactorEnrollConfirm,
  reqAuthSecondFactorSetup,
  reqAuthSecondFactorSetupConfirm,
  reqAuthSecondFactorStatus,
} from './auth/auth.js';
import {
  reqAuthSessionRevoke,
  reqAuthSessions,
  reqAuthSessionsRevokeOthers,
} from './auth/sessions.js';
import type {
  ReqBillingAppleTransactionParams,
  ReqBillingCheckoutOptionsParams,
  ReqBillingGooglePurchaseParams,
  ReqBillingPayPalCheckoutParams,
  ReqBillingRestorePurchasesParams,
  ReqBillingSimulatePaymentParams,
  ReqBillingStrikeCreateCheckoutParams,
} from './billing/billing.js';
import {
  reqBillingCapturePayPalOrder,
  reqBillingCreatePayPalOrder,
  reqBillingGetCheckoutOptions,
  reqBillingGetStatus,
  reqBillingPostAppleTransaction,
  reqBillingPostGooglePurchase,
  reqBillingRestorePurchases,
  reqBillingSimulatePayment,
  reqBillingStrikeCreateCheckout,
  reqBillingStrikeGetCheckout,
} from './billing/billing.js';
import { reqCategoryGetAll } from './category/category.js';
import {
  reqChannelAddByRSSMatch,
  reqChannelGetByIdOrIdText,
  reqChannelGetByPodcastIndexId,
  reqChannelGetDirectoryMatch,
  reqChannelGetMany,
  reqChannelSearchByTitle,
} from './channel/channel.js';
import type { ReqClipCreateParams } from './clip/clip.js';
import {
  reqClipCreate,
  reqClipDelete,
  reqClipGet,
  reqClipGetManyByChannelPublic,
  reqClipGetManyByItemPublic,
  reqClipGetManyPublic,
  reqClipUpdate,
} from './clip/clip.js';
import { reqPublicClientConfigGet } from './config/publicClientConfig.js';
import { reqEmbedDemoGetShowcase } from './embedDemo/embedDemo.js';
import {
  reqPodcastIndexFeedById,
  reqPodcastIndexSearchPodcasts,
} from './externalServices/podcastIndex/index.js';
import { reqFeedGetByPodcastIndexId } from './feed/feed.js';
import type { IdentityResolveRequest } from './identity/identity.js';
import { reqIdentityResolve } from './identity/identity.js';
import {
  reqItemDescriptionGetByIdOrIdText,
  reqItemGetByIdOrIdText,
  reqItemGetMany,
  reqItemGetManyByChannel,
  reqItemGetManyByChannelBySeason,
  reqItemGetManyByChannelShuffle,
  reqItemGetManyForQueueByPubDate,
  reqItemGetManyForQueueBySeason,
  reqItemParseAndGetChapters,
} from './item/item.js';
import { reqItemChapterGetByIdText } from './itemChapter/itemChapter.js';
import {
  reqItemSoundbiteGet,
  reqItemSoundbiteGetManyByChannelIdText,
  reqItemSoundbiteGetManyByItemIdText,
} from './itemSoundbite/itemSoundbite.js';
import { reqItemTranscriptGet } from './itemTranscript/itemTranscript.js';
import { reqLegacyEpisodeLookup } from './legacy/legacyEpisodeLookup.js';
import { reqLegacyPodcastLookup } from './legacy/legacyPodcastLookup.js';
import { reqLegalValueForValueAgreement } from './legal/boostsAgreement.js';
import { reqLegalTasteProfileAgreement } from './legal/tasteProfileAgreement.js';
import { reqLegalTerms } from './legal/terms.js';
import type { QueryParamsLiveItemUpcoming } from './liveItem/liveItem.js';
import {
  reqLiveItemGetMany,
  reqLiveItemGetManyByChannel,
  reqLiveItemGetManyUpcoming,
} from './liveItem/liveItem.js';
import { reqManagedCopyGet } from './managedCopy/managedCopy.js';
import { reqMembershipComparisonGet, reqMembershipGetPricing } from './membership/membership.js';
import {
  reqMetaboostMbrssV1MintAppAssertion,
  type ReqMetaboostMbrssV1MintAppAssertionParams,
  reqMetaboostMbrssV1MintRateLimitStatus,
} from './metaboost/mbrssV1AppAssertion.js';
import { reqMQRSSAddOnDemand, reqMQRSSRefreshOnDemand } from './mq/mq.js';
import {
  reqAccountPersonRecommendations,
  reqChannelPersonAppearances,
  reqPersonByIdText,
  reqPersonChannels,
  reqPersonItems,
  reqPersonList,
  reqPersonListSubscribed,
} from './person.js';
import type {
  ReqPlaylistCreateParams,
  ReqPlaylistEditParams,
  ReqPlaylistGetAllLikesPrivateParams,
  ReqPlaylistLikesMembershipParams,
  ReqPlaylistPrivateContainsParams,
  ReqPlaylistToggleLikeParams,
} from './playlist/playlist.js';
import {
  reqPlaylistCreate,
  reqPlaylistDelete,
  reqPlaylistEdit,
  reqPlaylistGet,
  reqPlaylistGetAllLikesPrivate,
  reqPlaylistGetMany,
  reqPlaylistLikesMembership,
  reqPlaylistPrivateContains,
  reqPlaylistTagSearch,
  reqPlaylistToggleLike,
} from './playlist/playlist.js';
import {
  reqPlaylistResourceGetAllByPlaylistIdTextPrivate,
  reqPlaylistResourceGetManyByPlaylistIdText,
  reqPlaylistResourceGetManyByShuffle,
  reqPlaylistResourceGetManyForQueueByListPosition,
} from './playlist/playlistResource/playlistResource.js';
import {
  reqPlaylistResourceClipAddBetween,
  reqPlaylistResourceClipAddFirst,
  reqPlaylistResourceClipAddLast,
  reqPlaylistResourceClipDelete,
} from './playlist/playlistResource/playlistResourceClip.js';
import {
  reqPlaylistResourceItemAddBetween,
  reqPlaylistResourceItemAddFirst,
  reqPlaylistResourceItemAddLast,
  reqPlaylistResourceItemDelete,
} from './playlist/playlistResource/playlistResourceItem.js';
import {
  reqPlaylistResourceItemAddByRSSAddBetween,
  reqPlaylistResourceItemAddByRSSAddFirst,
  reqPlaylistResourceItemAddByRSSAddLast,
  reqPlaylistResourceItemAddByRSSDelete,
} from './playlist/playlistResource/playlistResourceItemAddByRSS.js';
import {
  reqPlaylistResourceItemSoundbiteAddBetween,
  reqPlaylistResourceItemSoundbiteAddFirst,
  reqPlaylistResourceItemSoundbiteAddLast,
  reqPlaylistResourceItemSoundbiteDelete,
} from './playlist/playlistResource/playlistResourceItemSoundbite.js';
import { reqPodrollGetForChannel } from './podroll/podroll.js';
import type { QueryParamsProfileContent } from './profile/profile.js';
import {
  reqMyProfileAlbumsAZ,
  reqMyProfileClipsRecent,
  reqMyProfilePlaylistsAZ,
  reqMyProfilePodcastsAZ,
  reqProfileAlbumsAZ,
  reqProfileClipsRecent,
  reqProfilePlaylistsAZ,
  reqProfilePodcastsAZ,
} from './profile/profile.js';
import { reqPublisherFeedGetRemoteItemsForChannel } from './publisherFeed/publisherFeed.js';
import type {
  QueryDirection,
  QueryParamsGetMany,
  QueryParamsGetManyPartial,
  QueryParamsIndividualList,
  QueryParamsIndividualListMusic,
  QueryParamsItemSoundbitesByChannel,
  QueryParamsItemSoundbitesByItem,
  QueryParamsPlaylistResources,
  QueryParamsPlaylists,
  QueryParamsShuffle,
} from './queryParams.js';
import { reqQueueGetAllForAccountPrivate, reqQueueUpdateIsActiveQueue } from './queue/queue.js';
import {
  reqQueueResourcesGetAllByAccountAbridged,
  reqQueueResourcesGetAllUpcomingByQueueIdText,
  reqQueueResourcesGetHistoryByQueueIdTextPaginated,
  reqQueueResourcesGetNowPlayingByQueueIdText,
  reqQueueResourcesPromoteUpcomingToNowPlaying,
} from './queue/queueResource/queueResource.js';
import {
  reqQueueResourceClipAddBetween,
  reqQueueResourceClipAddHistory,
  reqQueueResourceClipAddLast,
  reqQueueResourceClipAddNext,
  reqQueueResourceClipAddNowPlaying,
  reqQueueResourceClipDelete,
} from './queue/queueResource/queueResourceClip.js';
import {
  reqQueueResourceItemAddBetween,
  reqQueueResourceItemAddHistory,
  reqQueueResourceItemAddLast,
  reqQueueResourceItemAddNext,
  reqQueueResourceItemAddNowPlaying,
  reqQueueResourceItemDelete,
} from './queue/queueResource/queueResourceItem.js';
import {
  reqQueueResourceItemAddByRSSAddBetween,
  reqQueueResourceItemAddByRSSAddHistory,
  reqQueueResourceItemAddByRSSAddLast,
  reqQueueResourceItemAddByRSSAddNext,
  reqQueueResourceItemAddByRSSAddNowPlaying,
  reqQueueResourceItemAddByRSSDelete,
} from './queue/queueResource/queueResourceItemAddByRSS.js';
import {
  reqQueueResourceItemSoundbiteAddBetween,
  reqQueueResourceItemSoundbiteAddHistory,
  reqQueueResourceItemSoundbiteAddLast,
  reqQueueResourceItemSoundbiteAddNext,
  reqQueueResourceItemSoundbiteAddNowPlaying,
  reqQueueResourceItemSoundbiteDelete,
} from './queue/queueResource/queueResourceItemSoundbite.js';
import { reqRemoteItemGetForChannel } from './remoteItem/remoteItem.js';
import { shouldSkipApiRequestErrorLog } from './shouldSkipApiRequestErrorLog.js';
import type { StatsListenRequestBody, StatsOpenRequestBody } from './stats/stats.js';
import { reqStatsListen, reqStatsOpen } from './stats/stats.js';

export type {
  AddByRSSChapterResponse,
  ReqAccountAddByRSSChaptersTranscriptParams,
} from './account/addByRSSChaptersTranscript.js';
export type { ReqAccountAddByRSSFeedLimitResponse } from './account/addByRSSFeedLimit.js';
export type {
  AddByRSSRemoteItemLookupRef,
  AddByRSSRemoteItemRef,
  DTOAddByRSSRemoteItemLookupResponse,
  DTOAddByRSSRemoteItemResolveResult,
} from '@podverse/helpers';

export type AbortOpts = { controller: AbortController; timeoutMs: number };

export interface ApiRequestParams {
  path: string;
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  data?: unknown;
  config?: Record<string, unknown>;
  abort?: AbortOpts;
  userAgent?: string;
  jwt?: string;
}

export type ApiRequestSettledEvent = {
  durationMs: number;
  method: string;
  path: string;
  status: number | null;
};

const httpStatusFromUnknown = (error: unknown): number | null => {
  if (typeof error !== 'object' || error === null || !('response' in error)) {
    return null;
  }
  const response = error.response;
  if (typeof response !== 'object' || response === null || !('status' in response)) {
    return null;
  }
  const status = response.status;
  return typeof status === 'number' ? status : null;
};

const responseTypeFromConfig = (config: Record<string, unknown>): string | undefined => {
  const responseType = config.responseType;
  return typeof responseType === 'string' ? responseType : undefined;
};

const stringHeadersFromConfig = (headers: unknown): Record<string, string> => {
  if (typeof headers !== 'object' || headers === null) {
    return {};
  }
  const out: Record<string, string> = {};
  for (const key of Object.keys(headers)) {
    const value = Reflect.get(headers, key);
    if (typeof value === 'string') {
      out[key] = value;
    }
  }
  return out;
};

const messageFromResponseData = (data: unknown): string | undefined => {
  if (!isPlainObject(data)) {
    return undefined;
  }
  return typeof data.message === 'string' ? data.message : undefined;
};

export class ApiRequestService {
  private apiBase: string;
  private authContext?: AuthContext;
  private defaultHeaders?: Record<string, string>;
  private onRequestError?: (error: unknown) => void;
  private onRequestSettled?: (event: ApiRequestSettledEvent) => void;

  constructor(params: {
    protocol: string;
    host: string;
    port?: string | number;
    prefix: string;
    version: string;
    jwt?: string;
    authContext?: AuthContext;
    /**
     * Headers applied to every request from this service (e.g. a mobile client-version header).
     * Per-request `config.headers` and auth headers take precedence over these.
     */
    defaultHeaders?: Record<string, string>;
    /**
     * Called with every error a request from this service throws, before it reaches the caller.
     * The caller still receives the original error; a listener that throws is ignored.
     */
    onRequestError?: (error: unknown) => void;
    /**
     * Called after every request settles, with the method, path, status, and duration.
     * No headers, tokens, or body. A listener that throws is ignored.
     */
    onRequestSettled?: (event: ApiRequestSettledEvent) => void;
  }) {
    const {
      protocol,
      host,
      port,
      prefix,
      version,
      jwt,
      authContext,
      defaultHeaders,
      onRequestError,
      onRequestSettled,
    } = params;
    const portPart = port ? `:${port}` : '';
    this.apiBase = `${protocol}://${host}${portPart}${prefix.replace(/\/$/, '')}${version}`;
    this.authContext =
      authContext ?? (jwt ? { mode: 'cookie', cookieName: 'jwt', token: jwt } : undefined);
    this.defaultHeaders = defaultHeaders;
    this.onRequestError = onRequestError;
    this.onRequestSettled = onRequestSettled;
  }

  private reportRequestError(error: unknown): void {
    try {
      this.onRequestError?.(error);
    } catch {
      // The caller still receives the original request error.
    }
  }

  private reportSettled(event: ApiRequestSettledEvent): void {
    try {
      this.onRequestSettled?.(event);
    } catch {
      // A trace listener cannot change the request result.
    }
  }

  async apiRequest<T>({
    path,
    method = 'GET',
    data,
    config = {},
    abort,
    userAgent,
  }: ApiRequestParams): Promise<T> {
    const startedAt = Date.now();
    let settledStatus: number | null = null;
    // Store responseType for error handling
    const responseType = responseTypeFromConfig(config);

    try {
      const mergedConfig = {
        ...config,
        ...(userAgent ? { userAgent } : {}),
        headers: {
          ...(this.defaultHeaders ?? {}),
          ...stringHeadersFromConfig(config.headers),
          ...toAuthHeaders(this.authContext),
        },
      };

      const options =
        method === 'GET' ? { method, ...mergedConfig } : { method, data, ...mergedConfig };

      const response = await request<T>(`${this.apiBase}${path}`, options, abort);
      settledStatus = response.status;
      return response.data;
    } catch (error: unknown) {
      settledStatus = httpStatusFromUnknown(error);
      // Extract useful debugging information from the error
      const errorInfo: {
        message?: string;
        status?: number;
        url?: string;
        method?: string;
        responseData?: unknown;
      } = {};

      // Type guard for error with response property (AxiosError)
      const isAxiosError = (
        err: unknown
      ): err is {
        response?: { status: number; data?: unknown };
        config?: { url?: string; method?: string; responseType?: string };
        request?: unknown;
        message?: string;
      } => {
        return typeof err === 'object' && err !== null;
      };

      if (isAxiosError(error)) {
        if (error.response) {
          // Axios response error
          errorInfo.status = error.response.status;
          errorInfo.url = error.config?.url ?? `${this.apiBase}${path}`;
          if (error.config?.method) {
            errorInfo.method = error.config.method.toUpperCase();
          }

          // If responseType is 'blob' and we have an error response, convert blob to JSON
          if (responseType === 'blob' && error.response.data instanceof Blob) {
            try {
              const blobText = await error.response.data.text();
              const parsedData = JSON.parse(blobText);
              // Replace the blob with parsed JSON in the error object
              error.response.data = parsedData;
              errorInfo.responseData = parsedData;
            } catch {
              // If parsing fails, keep the blob but log the error
              errorInfo.responseData = error.response.data;
            }
          } else {
            errorInfo.responseData = error.response.data;
          }

          errorInfo.message =
            messageFromResponseData(error.response.data) || error.message || 'Request failed';
        } else if (error.request) {
          // Request was made but no response received
          errorInfo.message = error.message ?? 'No response received from server';
          errorInfo.url = error.config?.url ?? `${this.apiBase}${path}`;
          if (error.config?.method) {
            errorInfo.method = error.config.method.toUpperCase();
          }
        } else {
          // Error setting up the request
          errorInfo.message = error.message || 'Error setting up request';
        }
      } else if (error instanceof Error) {
        errorInfo.message = error.message;
      } else {
        errorInfo.message = 'Unknown error occurred';
      }

      if (!shouldSkipApiRequestErrorLog(errorInfo, path)) {
        console.error('API request error:', {
          ...errorInfo,
          path: `${method} ${path}`,
        });
      }

      this.reportRequestError(error);
      throw error;
    } finally {
      this.reportSettled({
        durationMs: Date.now() - startedAt,
        method,
        path,
        status: settledStatus,
      });
    }
  }

  async apiRequestWithHeaders<T>({
    path,
    method = 'GET',
    data,
    config = {},
    abort,
    userAgent,
  }: ApiRequestParams): Promise<{ status: number; data: T; headers: AxiosResponse<T>['headers'] }> {
    const startedAt = Date.now();
    const report = (status: number | null): void => {
      this.reportSettled({
        durationMs: Date.now() - startedAt,
        method,
        path,
        status,
      });
    };
    // Store responseType for error handling
    const responseType = responseTypeFromConfig(config);

    try {
      const mergedConfig = {
        ...config,
        ...(userAgent ? { userAgent } : {}),
        headers: {
          ...(this.defaultHeaders ?? {}),
          ...stringHeadersFromConfig(config.headers),
          ...toAuthHeaders(this.authContext),
        },
      };

      const options =
        method === 'GET' ? { method, ...mergedConfig } : { method, data, ...mergedConfig };

      return requestWithHeaders<T>(`${this.apiBase}${path}`, options, abort).then(
        (response) => {
          report(response.status);
          return response;
        },
        (error: unknown) => {
          this.reportRequestError(error);
          report(httpStatusFromUnknown(error));
          throw error;
        }
      );
    } catch (error: unknown) {
      report(httpStatusFromUnknown(error));
      // Extract useful debugging information from the error
      const errorInfo: {
        message?: string;
        status?: number;
        url?: string;
        method?: string;
        responseData?: unknown;
      } = {};

      // Type guard for error with response property (AxiosError)
      const isAxiosError = (
        err: unknown
      ): err is {
        response?: { status: number; data?: unknown };
        config?: { url?: string; method?: string; responseType?: string };
        request?: unknown;
        message?: string;
      } => {
        return typeof err === 'object' && err !== null;
      };

      if (isAxiosError(error)) {
        if (error.response) {
          // Axios response error
          errorInfo.status = error.response.status;
          errorInfo.url = error.config?.url ?? `${this.apiBase}${path}`;
          if (error.config?.method) {
            errorInfo.method = error.config.method.toUpperCase();
          }

          // If responseType is 'blob' and we have an error response, convert blob to JSON
          if (responseType === 'blob' && error.response.data instanceof Blob) {
            try {
              const blobText = await error.response.data.text();
              const parsedData = JSON.parse(blobText);
              // Replace the blob with parsed JSON in the error object
              error.response.data = parsedData;
              errorInfo.responseData = parsedData;
            } catch {
              // If parsing fails, keep the blob but log the error
              errorInfo.responseData = error.response.data;
            }
          } else {
            errorInfo.responseData = error.response.data;
          }

          errorInfo.message =
            messageFromResponseData(error.response.data) || error.message || 'Request failed';
        } else if (error.request) {
          // Request was made but no response received
          errorInfo.message = error.message ?? 'No response received from server';
          errorInfo.url = error.config?.url ?? `${this.apiBase}${path}`;
          if (error.config?.method) {
            errorInfo.method = error.config.method.toUpperCase();
          }
        } else {
          // Error setting up the request
          errorInfo.message = error.message || 'Error setting up request';
        }
      } else if (error instanceof Error) {
        errorInfo.message = error.message;
      } else {
        errorInfo.message = 'Unknown error occurred';
      }

      if (!shouldSkipApiRequestErrorLog(errorInfo, path)) {
        console.error('API request error:', {
          ...errorInfo,
          path: `${method} ${path}`,
        });
      }

      this.reportRequestError(error);
      throw error;
    }
  }

  /* ACCOUNT */

  reqAccountGetMany(params: QueryParamsGetManyProfiles) {
    return reqAccountGetMany(this, params);
  }

  reqAccountGetByIdText(params: { id_text: string }) {
    return reqAccountGetByIdText(this, params);
  }

  reqAccountCreate(params: {
    email: string;
    password: string;
    locale: string;
    terms_version: string;
  }) {
    return reqAccountCreate(this, params);
  }

  reqAccountAcceptTerms(params: { terms_version: string }) {
    return reqAccountAcceptTerms(this, params);
  }

  reqAccountSendVerificationEmail(params: { email: string }) {
    return reqAccountSendVerificationEmail(this, params);
  }

  reqAccountVerifyEmail(params: { token: string }) {
    return reqAccountVerifyEmail(this, params);
  }

  reqAccountSendResetPasswordEmail(params: { email: string }) {
    return reqAccountSendResetPasswordEmail(this, params);
  }

  reqAccountResetPassword(params: { token: string; password: string }) {
    return reqAccountResetPassword(this, params);
  }

  reqAccountChangePassword(params: { current_password: string; new_password: string }) {
    return reqAccountChangePassword(this, params);
  }

  reqAccountSendChangeEmailAddressEmail(params: { new_email: string }) {
    return reqAccountSendChangeEmailAddressEmail(this, params);
  }

  reqAccountChangeEmailAddress(params: { token: string }) {
    return reqAccountChangeEmailAddress(this, params);
  }

  reqAccountUpdate(params: {
    display_name: string | null;
    bio: string | null;
    sharable_status: number;
    locale: string;
  }) {
    return reqAccountUpdate(this, params);
  }

  reqAccountDelete() {
    return reqAccountDelete(this);
  }

  reqAccountDownloadData() {
    return reqAccountDownloadData(this);
  }

  reqAccountOpmlExport(options?: { responseType?: 'blob' | 'text' }) {
    return reqAccountOpmlExport(this, options);
  }

  reqAccountOpmlImport(params: { opml: string }) {
    return reqAccountOpmlImport(this, params);
  }

  reqAccountOpmlImportStatus(requestId: string) {
    return reqAccountOpmlImportStatus(this, requestId);
  }

  /* ACCOUNT > FCM DEVICE */

  reqAccountFCMDeviceCreate(params: CreateAccountFCMDeviceParams) {
    return reqAccountFCMDeviceCreate(this, params);
  }

  reqAccountFCMDeviceUpdate(params: UpdateAccountFCMDeviceParams) {
    return reqAccountFCMDeviceUpdate(this, params);
  }

  reqAccountFCMDeviceDelete(params: DeleteAccountFCMDeviceParams) {
    return reqAccountFCMDeviceDelete(this, params);
  }

  reqAccountFCMDeviceGetAllForAccount() {
    return reqAccountFCMDeviceGetAllForAccount(this);
  }

  reqAccountFCMDeviceUpdateLocale(params: { locale: string }) {
    return reqAccountFCMDeviceUpdateLocale(this, params);
  }

  reqAccountAutoDownloadChannelsPut(params: PutAccountAutoDownloadChannelsParams) {
    return reqAccountAutoDownloadChannelsPut(this, params);
  }

  /* ACCOUNT > WEBPUSH DEVICE */

  reqAccountWebPushDeviceCreate(params: CreateAccountWebPushDeviceParams) {
    return reqAccountWebPushDeviceCreate(this, params);
  }

  reqAccountWebPushDeviceUpdate(params: UpdateAccountWebPushDeviceParams) {
    return reqAccountWebPushDeviceUpdate(this, params);
  }

  reqAccountWebPushDeviceDelete(params: DeleteAccountWebPushDeviceParams) {
    return reqAccountWebPushDeviceDelete(this, params);
  }

  reqAccountWebPushDeviceGetAllForAccount() {
    return reqAccountWebPushDeviceGetAllForAccount(this);
  }

  /* ACCOUNT > UNIFIED PUSH DEVICE */

  reqAccountUPDeviceCreate(params: CreateAccountUPDeviceParams) {
    return reqAccountUPDeviceCreate(this, params);
  }

  reqAccountUPDeviceUpdate(params: UpdateAccountUPDeviceParams) {
    return reqAccountUPDeviceUpdate(this, params);
  }

  reqAccountUPDeviceDelete(params: DeleteAccountUPDeviceParams) {
    return reqAccountUPDeviceDelete(this, params);
  }

  reqAccountUPDeviceGetForAccount() {
    return reqAccountUPDeviceGetForAccount(this);
  }

  reqAccountUPDeviceUpdateLocale(params: { locale: string }) {
    return reqAccountUPDeviceUpdateLocale(this, params);
  }

  reqAccountUPDeviceDeleteAll() {
    return reqAccountUPDeviceDeleteAll(this);
  }

  /* ACCOUNT > FOLLOW > CHANNEL */

  reqAccountFollowChannel(params: { channel_id_text: string }) {
    return reqAccountFollowChannel(this, params);
  }

  reqAccountFollowChannelsBulk(params: { channel_id_texts: string[] }) {
    return reqAccountFollowChannelsBulk(this, params);
  }

  reqAccountUnfollowChannel(params: { channel_id_text: string }) {
    return reqAccountUnfollowChannel(this, params);
  }

  reqAccountUnfollowBulk(params: { channel_id_texts?: string[]; add_by_rss_feed_urls?: string[] }) {
    return reqAccountUnfollowBulk(this, params);
  }

  /* ACCOUNT > CHANNEL SEEN */

  reqAccountChannelSeenList(params?: { page?: number }) {
    return reqAccountChannelSeenList(this, params);
  }

  reqAccountChannelSeenListAddByRss(params?: { page?: number }) {
    return reqAccountChannelSeenListAddByRss(this, params);
  }

  reqAccountChannelSeenMark(params: { entries: ChannelSeenMarkEntry[] }) {
    return reqAccountChannelSeenMark(this, params);
  }

  reqAccountChannelSeenMarkAll() {
    return reqAccountChannelSeenMarkAll(this);
  }

  reqAccountChannelSeenMarkAddByRss(params: { entries: AddByRssSeenMarkEntry[] }) {
    return reqAccountChannelSeenMarkAddByRss(this, params);
  }

  /* ACCOUNT > FOLLOW > ADD BY RSS CHANNEL */

  reqAccountFollowAddByRSSChannel(params: {
    feed_url: string;
    title?: string | null;
    image_url?: string | null;
    requires_credentials?: boolean;
  }) {
    return reqAccountFollowAddByRSSChannel(this, params);
  }

  reqAccountAddByRSSConvertToChannel(params: { feed_url: string; feed_guid?: string | null }) {
    return reqAccountAddByRSSConvertToChannel(this, params);
  }

  reqAccountUnfollowAddByRSSChannel(params: { feed_url: string }) {
    return reqAccountUnfollowAddByRSSChannel(this, params);
  }

  reqAccountGetFollowedAddByRSSChannels(params: { account_id_text: string }) {
    return reqAccountGetFollowedAddByRSSChannels(this, params);
  }

  reqAccountAddByRSSChaptersTranscript(params: ReqAccountAddByRSSChaptersTranscriptParams) {
    return reqAccountAddByRSSChaptersTranscript(this, params);
  }

  reqAccountAddByRSSFeedLimitGet() {
    return reqAccountAddByRSSFeedLimitGet(this);
  }

  reqAccountAddByRSSRemoteItemLookup(refs: AddByRSSRemoteItemLookupRef[]) {
    return reqAccountAddByRSSRemoteItemLookup(this, refs);
  }

  reqAccountAddByRSSRemoteItemResolve(ref: AddByRSSRemoteItemRef) {
    return reqAccountAddByRSSRemoteItemResolve(this, ref);
  }

  /* ACCOUNT > FOLLOW > ACCOUNT */

  reqAccountFollowAccount(params: { following_account_id_text: string }) {
    return reqAccountFollowAccount(this, params);
  }

  reqAccountUnfollowAccount(params: { following_account_id_text: string }) {
    return reqAccountUnfollowAccount(this, params);
  }

  /* ACCOUNT > FOLLOW > PLAYLIST */

  reqAccountFollowPlaylist(params: { playlist_id_text: string }) {
    return reqAccountFollowPlaylist(this, params);
  }

  reqAccountFollowPerson(params: { person_id_text: string }) {
    return reqAccountFollowPerson(this, params);
  }

  reqAccountUnfollowPerson(params: { person_id_text: string }) {
    return reqAccountUnfollowPerson(this, params);
  }

  reqAccountUnfollowPlaylist(params: { playlist_id_text: string }) {
    return reqAccountUnfollowPlaylist(this, params);
  }

  /* ACCOUNT > CONTENT LOG */

  reqAccountContentLog(params: { type: 'removed_content' }) {
    return reqAccountContentLog(this, params);
  }

  /* ACCOUNT > PLAYBACK */

  reqAccountQueueHistoryLimitNoticeGet() {
    return reqAccountQueueHistoryLimitNoticeGet(this);
  }

  reqAccountQueueHistoryLimitNoticeAcknowledge(params: { limit: number }) {
    return reqAccountQueueHistoryLimitNoticeAcknowledge(this, params);
  }

  reqAccountPlaybackCheckIn() {
    return reqAccountPlaybackCheckIn(this);
  }

  reqAccountPlaybackPublishState(body: PlaybackStatePublishBody) {
    return reqAccountPlaybackPublishState(this, body);
  }

  reqAccountPlaybackSendCommand(body: PlaybackCommandSendBody) {
    return reqAccountPlaybackSendCommand(this, body);
  }

  reqAccountPlaybackReportStartFailed(params: {
    commandIdText: string;
    body: PlaybackStartFailedBody;
  }) {
    return reqAccountPlaybackReportStartFailed(this, params);
  }

  /* ACCOUNT > TASTE PROFILE */

  reqAccountTasteProfile(params: { page?: number; limit?: number }) {
    return reqAccountTasteProfile(this, params);
  }

  reqAccountTasteProfileHidden(params: { page?: number; limit?: number }) {
    return reqAccountTasteProfileHidden(this, params);
  }

  reqAccountTasteProfileHide(params: { channel_id_text: string }) {
    return reqAccountTasteProfileHide(this, params);
  }

  reqAccountTasteProfileUnhide(params: { channel_id_text: string; add_to_taste_profile: boolean }) {
    return reqAccountTasteProfileUnhide(this, params);
  }

  reqAccountRecommendations(params: { chip: 'podcasts' | 'albums' | 'artists' }) {
    return reqAccountRecommendations(this, params);
  }

  reqAccountRecommendationsRefresh(params: { chip: 'podcasts' | 'albums' | 'artists' | 'people' }) {
    return reqAccountRecommendationsRefresh(this, params);
  }

  reqRecommendationsPreview(params: {
    chip: 'podcasts' | 'albums' | 'artists' | 'people';
    channel_id_texts: string[];
    hidden_channel_id_texts: string[];
  }) {
    return reqRecommendationsPreview(this, params);
  }

  reqAccountPersonRecommendations() {
    return reqAccountPersonRecommendations(this);
  }

  reqPersonList(params: {
    page?: number;
    limit?: number;
    q?: string;
    sort?: 'recent' | 'top';
    range?: 'day' | 'week' | 'month' | 'all-time';
  }) {
    return reqPersonList(this, params);
  }

  reqPersonListSubscribed(params: {
    page?: number;
    limit?: number;
    q?: string;
    sort?: 'recent' | 'top';
    range?: 'day' | 'week' | 'month' | 'all-time';
  }) {
    return reqPersonListSubscribed(this, params);
  }

  reqPersonByIdText(idText: string) {
    return reqPersonByIdText(this, idText);
  }

  reqPersonChannels(
    idText: string,
    params: {
      chip: 'podcasts' | 'albums' | 'artists';
      page?: number;
      limit?: number;
      sort?: 'recent' | 'top';
      range?: 'day' | 'week' | 'month' | 'all-time';
    }
  ) {
    return reqPersonChannels(this, idText, params);
  }

  reqPersonItems(
    idText: string,
    params: {
      chip: 'episodes' | 'tracks' | 'livestreams';
      page?: number;
      limit?: number;
      sort?: 'recent' | 'top';
      range?: 'day' | 'week' | 'month' | 'all-time';
    }
  ) {
    return reqPersonItems(this, idText, params);
  }

  reqChannelPersonAppearances(
    channelIdOrIdText: string,
    params: { page?: number; limit?: number }
  ) {
    return reqChannelPersonAppearances(this, channelIdOrIdText, params);
  }

  reqAccountChannelHidden(params: { page?: number; limit?: number }) {
    return reqAccountChannelHidden(this, params);
  }

  reqAccountChannelHiddenHide(params: { channel_id_text: string }) {
    return reqAccountChannelHiddenHide(this, params);
  }

  reqAccountChannelHiddenUnhide(params: { channel_id_text: string }) {
    return reqAccountChannelHiddenUnhide(this, params);
  }

  reqAccountTasteProfileSetWeight(params: { channel_id_text: string; weight: number }) {
    return reqAccountTasteProfileSetWeight(this, params);
  }

  /* ACCOUNT > NOTIFICATION > CHANNEL */

  reqAccountNotificationChannelCreate(params: { channel_id_text: string }) {
    return reqAccountNotificationChannelCreate(this, params);
  }

  reqAccountNotificationPersonEnable(params: { person_id_text: string }) {
    return reqAccountNotificationPersonEnable(this, params);
  }

  reqAccountNotificationPersonDisable(params: { person_id_text: string }) {
    return reqAccountNotificationPersonDisable(this, params);
  }

  reqAccountNotificationPersonHostedShows(params: {
    person_id_text: string;
    notify_for_hosted_shows: boolean;
  }) {
    return reqAccountNotificationPersonHostedShows(this, params);
  }

  reqAccountNotificationChannelDelete(params: { channel_id_text: string }) {
    return reqAccountNotificationChannelDelete(this, params);
  }

  reqAccountNotificationChannelsBulkEnable() {
    return reqAccountNotificationChannelsBulkEnable(this);
  }

  reqAccountNotificationChannelsBulkDisable() {
    return reqAccountNotificationChannelsBulkDisable(this);
  }

  reqAccountNotificationChannelsBulkType(params: { type: string; enabled: boolean }) {
    return reqAccountNotificationChannelsBulkType(this, params);
  }

  reqAccountNotificationChannelsGetAll() {
    return reqAccountNotificationChannelsGetAll(this);
  }

  /* ACCOUNT > NOTIFICATION > CHANNEL TYPE */

  reqAccountNotificationChannelTypeCreate(params: { channel_id_text: string; type: string }) {
    return reqAccountNotificationChannelTypeCreate(this, params);
  }

  reqAccountNotificationChannelTypeDelete(params: { channel_id_text: string; type: string }) {
    return reqAccountNotificationChannelTypeDelete(this, params);
  }

  reqNotificationsList(params?: {
    page?: number;
    limit?: number;
  }): Promise<ReqNotificationsListResponse> {
    return reqNotificationsList(this, params);
  }

  reqNotificationsUnreadCount(): Promise<{ unread_count: number }> {
    return reqNotificationsUnreadCount(this);
  }

  reqNotificationsMarkRead(): Promise<{ last_read_at: string }> {
    return reqNotificationsMarkRead(this);
  }

  reqNotificationsMarkReadOne(
    notification_id: number
  ): Promise<ReqNotificationsMarkReadOneResponse> {
    return reqNotificationsMarkReadOne(this, notification_id);
  }

  reqNotificationsMarkReadByItem(params: {
    item_id_text: string;
    type: string;
  }): Promise<ReqNotificationsMarkReadOneResponse> {
    return reqNotificationsMarkReadByItem(this, params);
  }

  reqNotificationPreferencesGet() {
    return reqNotificationPreferencesGet(this);
  }

  reqNotificationPreferencesUpdate(params: {
    preferences: ReqNotificationPreferenceUpdateInput[];
  }) {
    return reqNotificationPreferencesUpdate(this, params);
  }

  /* ACCOUNT > SETTINGS > LOCALE */

  reqAccountSettingsLocaleUpdate(params: { locale: string }) {
    return reqAccountSettingsLocaleUpdate(this, params);
  }

  reqAccountSettingsListenStatsUpdate(params: { accepted: boolean }) {
    return reqAccountSettingsListenStatsUpdate(this, params);
  }

  reqAccountSettingsValueForValueAgreementUpdate(params: { accepted: boolean }) {
    return reqAccountSettingsValueForValueAgreementUpdate(this, params);
  }

  reqLegalTasteProfileAgreement() {
    return reqLegalTasteProfileAgreement(this);
  }

  reqLegalValueForValueAgreement(options?: { locale?: string }) {
    return reqLegalValueForValueAgreement(this, options);
  }

  reqLegalTerms(options?: { locale?: string }) {
    return reqLegalTerms(this, options);
  }

  reqManagedCopyGet(slug: ManagedCopySlug, options?: { locale?: string }) {
    return reqManagedCopyGet(this, slug, options);
  }

  reqAccountSettingsPlaybackUpdate(params: { preferred_media_type: MediaTypePreference }) {
    return reqAccountSettingsPlaybackUpdate(this, params);
  }

  /* ACCOUNT > SETTINGS > NOTIFICATIONS */

  reqAccountSettingsNotificationUpdate(params: { auto_enable_on_subscribe: boolean }) {
    return reqAccountSettingsNotificationUpdate(this, params);
  }

  reqAccountSettingsNotificationTypeCreate(params: { type: string }) {
    return reqAccountSettingsNotificationTypeCreate(this, params);
  }

  reqAccountSettingsNotificationTypeDelete(params: { type: string }) {
    return reqAccountSettingsNotificationTypeDelete(this, params);
  }

  /* AUTH */

  reqAuthLogin(params: { email: string; password: string; includeTokenInResponseBody?: boolean }) {
    return reqAuthLogin(this, params);
  }

  reqAuthSecondFactorCode(params: { challengeToken: string; code: string }) {
    return reqAuthSecondFactorCode(this, params);
  }

  reqAuthSecondFactorEmail(params: { challengeToken: string }) {
    return reqAuthSecondFactorEmail(this, params);
  }

  reqAuthSecondFactorSetup(params: { setupToken: string }) {
    return reqAuthSecondFactorSetup(this, params);
  }

  reqAuthSecondFactorSetupConfirm(params: { setupToken: string; code: string }) {
    return reqAuthSecondFactorSetupConfirm(this, params);
  }

  reqAuthSecondFactorStatus() {
    return reqAuthSecondFactorStatus(this);
  }

  reqAuthSecondFactorEnroll() {
    return reqAuthSecondFactorEnroll(this);
  }

  reqAuthSecondFactorEnrollConfirm(params: { code: string }) {
    return reqAuthSecondFactorEnrollConfirm(this, params);
  }

  reqAuthSecondFactorDisable(params: { password: string; code: string }) {
    return reqAuthSecondFactorDisable(this, params);
  }

  reqAuthSecondFactorBackupCodes(params: { code: string }) {
    return reqAuthSecondFactorBackupCodes(this, params);
  }

  reqAuthLogout() {
    return reqAuthLogout(this);
  }

  reqAuthMe() {
    return reqAuthMe(this);
  }

  reqAuthCheckSession() {
    return reqAuthCheckSession(this);
  }

  reqAuthMobileToken(params: ReqAuthMobileTokenParams) {
    return reqAuthMobileToken(this, params);
  }

  reqAuthMobileRefresh(refresh_token: string) {
    return reqAuthMobileRefresh(this, refresh_token);
  }

  reqAuthMobileRevoke(refresh_token: string) {
    return reqAuthMobileRevoke(this, refresh_token);
  }

  reqAuthSessions() {
    return reqAuthSessions(this);
  }

  reqAuthSessionRevoke(sessionIdText: string) {
    return reqAuthSessionRevoke(this, sessionIdText);
  }

  reqAuthSessionsRevokeOthers() {
    return reqAuthSessionsRevokeOthers(this);
  }

  reqAuthApiKeys() {
    return reqAuthApiKeys(this);
  }

  reqAuthApiKeyCreate(body: AccountApiKeyCreateBody) {
    return reqAuthApiKeyCreate(this, body);
  }

  reqAuthApiKeyRevoke(apiKeyIdText: string) {
    return reqAuthApiKeyRevoke(this, apiKeyIdText);
  }

  /* CATEGORY */

  reqCategoryGetAll() {
    return reqCategoryGetAll(this);
  }

  /* CHANNEL */

  reqChannelGetByIdOrIdText(idOrIdText: number | string) {
    return reqChannelGetByIdOrIdText(this, idOrIdText);
  }

  reqChannelGetByPodcastIndexId(podcast_index_id: number | string) {
    return reqChannelGetByPodcastIndexId(this, podcast_index_id);
  }

  reqChannelGetDirectoryMatch(params: { feed_guid: string; feed_url?: string | null }) {
    return reqChannelGetDirectoryMatch(this, params);
  }

  reqChannelAddByRSSMatch(body: {
    feeds: DTOAddByRSSMatchFeedRef[];
  }): Promise<DTOAddByRSSMatchResponse> {
    return reqChannelAddByRSSMatch(this, body);
  }

  reqChannelGetMany(params: QueryParamsGetMany) {
    return reqChannelGetMany(this, params);
  }

  reqChannelSearchByTitle(params: {
    q: string;
    medium: QueryParamsPodcastIndexSearchMedium;
    page: number;
  }) {
    return reqChannelSearchByTitle(this, params);
  }

  /* CLIP */

  reqClipCreate(params: ReqClipCreateParams) {
    return reqClipCreate(this, params);
  }

  reqClipUpdate(clip_id_text: string, params: ReqClipCreateParams) {
    return reqClipUpdate(this, clip_id_text, params);
  }

  reqClipDelete(clip_id_text: string) {
    return reqClipDelete(this, clip_id_text);
  }

  reqClipGet(clip_id_text: string) {
    return reqClipGet(this, clip_id_text);
  }

  reqClipGetManyPublic(params: QueryParamsGetManyPartial) {
    return reqClipGetManyPublic(this, params);
  }

  reqClipGetManyByChannelPublic(params: QueryParamsIndividualList) {
    return reqClipGetManyByChannelPublic(this, params);
  }

  reqClipGetManyByItemPublic(params: QueryParamsIndividualList) {
    return reqClipGetManyByItemPublic(this, params);
  }

  /* EXTERNAL SERVICES > PODCAST INDEX */

  reqPodcastIndexFeedById(podcast_index_id: string) {
    return reqPodcastIndexFeedById(this, podcast_index_id);
  }

  reqPodcastIndexSearchPodcasts(options: {
    q: string;
    medium?: QueryParamsPodcastIndexSearchMedium;
  }) {
    return reqPodcastIndexSearchPodcasts(this, options);
  }

  /* EMBED DEMO */

  reqEmbedDemoGetShowcase() {
    return reqEmbedDemoGetShowcase(this);
  }

  /* FEED */

  reqFeedGetByPodcastIndexId(podcast_index_id: number | string) {
    return reqFeedGetByPodcastIndexId(this, podcast_index_id);
  }

  /* IDENTITY */

  reqIdentityResolve(body: IdentityResolveRequest) {
    return reqIdentityResolve(this, body);
  }

  /* ITEM */

  reqItemGetByIdOrIdText(idOrIdText: string) {
    return reqItemGetByIdOrIdText(this, idOrIdText);
  }

  reqItemDescriptionGetByIdOrIdText(idOrIdText: string) {
    return reqItemDescriptionGetByIdOrIdText(this, idOrIdText);
  }

  reqItemGetMany(params: QueryParamsGetManyPartial) {
    return reqItemGetMany(this, params);
  }

  reqItemGetManyByChannel(params: QueryParamsIndividualList) {
    return reqItemGetManyByChannel(this, params);
  }

  reqItemGetManyByChannelBySeason(params: QueryParamsIndividualListMusic) {
    return reqItemGetManyByChannelBySeason(this, params);
  }

  reqItemGetManyByChannelShuffle(idText: string, params: QueryParamsShuffle) {
    return reqItemGetManyByChannelShuffle(this, idText, params);
  }

  reqItemGetManyForQueueByPubDate(idText: string, direction: QueryDirection) {
    return reqItemGetManyForQueueByPubDate(this, idText, direction);
  }

  reqItemGetManyForQueueBySeason(idText: string, direction: QueryDirection) {
    return reqItemGetManyForQueueBySeason(this, idText, direction);
  }

  /* ITEM CHAPTER */

  reqItemParseAndGetChapters(item_id_text: string) {
    return reqItemParseAndGetChapters(this, item_id_text);
  }

  reqItemChapterGetByIdText(item_chapter_id_text: string) {
    return reqItemChapterGetByIdText(this, item_chapter_id_text);
  }

  /* ITEM SOUNDBITE */

  reqItemSoundbiteGet(item_soundbite_id_text: string) {
    return reqItemSoundbiteGet(this, item_soundbite_id_text);
  }

  reqItemSoundbiteGetManyByChannelIdText(
    channel_id_text: string,
    params: QueryParamsItemSoundbitesByChannel
  ) {
    return reqItemSoundbiteGetManyByChannelIdText(this, channel_id_text, params);
  }

  reqItemSoundbiteGetManyByItemIdText(
    item_id_text: string,
    params: QueryParamsItemSoundbitesByItem
  ) {
    return reqItemSoundbiteGetManyByItemIdText(this, item_id_text, params);
  }

  /* ITEM TRANSCRIPT */

  reqItemTranscriptGet(item_transcript_id_text: string) {
    return reqItemTranscriptGet(this, item_transcript_id_text);
  }

  /* LEGACY */

  reqLegacyPodcastLookup(body: { podcast_ids: string[]; install_id: string | null }) {
    return reqLegacyPodcastLookup(this, body);
  }

  reqLegacyEpisodeLookup(body: {
    episodes: {
      episode_id: string;
      podcast_id: string;
      guid: string | null;
      media_url: string | null;
    }[];
    install_id: string | null;
  }) {
    return reqLegacyEpisodeLookup(this, body);
  }

  /* LIVE ITEM */

  reqLiveItemGetMany(params: QueryParamsGetManyPartial, liveItemType: LiveItemStatus) {
    return reqLiveItemGetMany(this, params, liveItemType);
  }

  reqLiveItemGetManyByChannel(channelIdOrIdText: string) {
    return reqLiveItemGetManyByChannel(this, channelIdOrIdText);
  }

  reqLiveItemGetManyUpcoming(params: QueryParamsLiveItemUpcoming) {
    return reqLiveItemGetManyUpcoming(this, params);
  }

  /* MEMBERSHIP */

  reqMembershipGetPricing() {
    return reqMembershipGetPricing(this);
  }

  reqPublicClientConfigGet(abort?: AbortOpts) {
    return reqPublicClientConfigGet(this, abort);
  }

  reqMembershipComparisonGet(options?: { locale?: string }) {
    return reqMembershipComparisonGet(this, options);
  }

  reqBillingGetCheckoutOptions(params?: ReqBillingCheckoutOptionsParams) {
    return reqBillingGetCheckoutOptions(this, params);
  }

  reqBillingGetStatus(params?: { platform?: BillingPlatform }) {
    return reqBillingGetStatus(this, params);
  }

  reqBillingPostAppleTransaction(params: ReqBillingAppleTransactionParams) {
    return reqBillingPostAppleTransaction(this, params);
  }

  reqBillingPostGooglePurchase(params: ReqBillingGooglePurchaseParams) {
    return reqBillingPostGooglePurchase(this, params);
  }

  reqBillingRestorePurchases(params: ReqBillingRestorePurchasesParams) {
    return reqBillingRestorePurchases(this, params);
  }

  reqBillingCreatePayPalOrder(params: ReqBillingPayPalCheckoutParams) {
    return reqBillingCreatePayPalOrder(this, params);
  }

  reqBillingCapturePayPalOrder(orderId: string) {
    return reqBillingCapturePayPalOrder(this, orderId);
  }

  reqBillingSimulatePayment(params: ReqBillingSimulatePaymentParams) {
    return reqBillingSimulatePayment(this, params);
  }

  reqBillingStrikeCreateCheckout(params: ReqBillingStrikeCreateCheckoutParams) {
    return reqBillingStrikeCreateCheckout(this, params);
  }

  reqBillingStrikeGetCheckout(checkoutId: number) {
    return reqBillingStrikeGetCheckout(this, checkoutId);
  }

  /* METABOOST */

  reqMetaboostMbrssV1MintRateLimitStatus() {
    return reqMetaboostMbrssV1MintRateLimitStatus(this);
  }

  reqMetaboostMbrssV1MintAppAssertion(params: ReqMetaboostMbrssV1MintAppAssertionParams) {
    return reqMetaboostMbrssV1MintAppAssertion(this, params);
  }

  /* MQ */

  reqMQRSSAddOnDemand(params: { url: string; podcast_index_id: number }) {
    return reqMQRSSAddOnDemand(this, params);
  }

  reqMQRSSRefreshOnDemand(params: { url: string; podcast_index_id: number }) {
    return reqMQRSSRefreshOnDemand(this, params);
  }

  /* PLAYLIST */

  reqPlaylistGet(id_text: string) {
    return reqPlaylistGet(this, id_text);
  }

  reqPlaylistGetMany(params: QueryParamsPlaylists) {
    return reqPlaylistGetMany(this, params);
  }

  reqPlaylistTagSearch(q: string) {
    return reqPlaylistTagSearch(this, q);
  }

  reqPlaylistGetAllLikesPrivate(params?: ReqPlaylistGetAllLikesPrivateParams) {
    return reqPlaylistGetAllLikesPrivate(this, params);
  }

  reqPlaylistLikesMembership(params: ReqPlaylistLikesMembershipParams) {
    return reqPlaylistLikesMembership(this, params);
  }

  reqPlaylistPrivateContains(params: ReqPlaylistPrivateContainsParams) {
    return reqPlaylistPrivateContains(this, params);
  }

  reqPlaylistToggleLike(params: ReqPlaylistToggleLikeParams) {
    return reqPlaylistToggleLike(this, params);
  }

  reqPlaylistCreate(params: ReqPlaylistCreateParams) {
    return reqPlaylistCreate(this, params);
  }

  reqPlaylistEdit(params: ReqPlaylistEditParams) {
    return reqPlaylistEdit(this, params);
  }

  reqPlaylistDelete(id_text: string) {
    return reqPlaylistDelete(this, id_text);
  }

  /* PLAYLIST RESOURCE */

  reqPlaylistResourceGetAllByPlaylistIdTextPrivate(playlist_id_text: string) {
    return reqPlaylistResourceGetAllByPlaylistIdTextPrivate(this, playlist_id_text);
  }

  reqPlaylistResourceGetManyByPlaylistIdText(
    playlist_id_text: string,
    params: QueryParamsPlaylistResources
  ) {
    return reqPlaylistResourceGetManyByPlaylistIdText(this, playlist_id_text, params);
  }

  reqPlaylistResourceGetManyForQueueByListPosition(
    playlist_id_text: string,
    idTextOptions: PlaylistResourceIdTextOptions,
    direction: 'forward' | 'backward'
  ) {
    return reqPlaylistResourceGetManyForQueueByListPosition(
      this,
      playlist_id_text,
      idTextOptions,
      direction
    );
  }

  reqPlaylistResourceGetManyByShuffle(playlist_id_text: string, shuffleHash: string, page: number) {
    return reqPlaylistResourceGetManyByShuffle(this, playlist_id_text, shuffleHash, page);
  }

  /* PLAYLIST RESOURCE > CLIP */

  reqPlaylistResourceClipAddFirst(playlist_id_text: string, clip_id_text: string) {
    return reqPlaylistResourceClipAddFirst(this, playlist_id_text, clip_id_text);
  }

  reqPlaylistResourceClipAddBetween(
    playlist_id_text: string,
    clip_id_text: string,
    params: BetweenParams
  ) {
    return reqPlaylistResourceClipAddBetween(this, playlist_id_text, clip_id_text, params);
  }

  reqPlaylistResourceClipAddLast(playlist_id_text: string, clip_id_text: string) {
    return reqPlaylistResourceClipAddLast(this, playlist_id_text, clip_id_text);
  }

  reqPlaylistResourceClipDelete(playlist_id_text: string, clip_id_text: string) {
    return reqPlaylistResourceClipDelete(this, playlist_id_text, clip_id_text);
  }

  /* PLAYLIST RESOURCE > ITEM */

  reqPlaylistResourceItemAddFirst(playlist_id_text: string, item_id_text: string) {
    return reqPlaylistResourceItemAddFirst(this, playlist_id_text, item_id_text);
  }

  reqPlaylistResourceItemAddBetween(
    playlist_id_text: string,
    item_id_text: string,
    params: BetweenParams
  ) {
    return reqPlaylistResourceItemAddBetween(this, playlist_id_text, item_id_text, params);
  }

  reqPlaylistResourceItemAddLast(playlist_id_text: string, item_id_text: string) {
    return reqPlaylistResourceItemAddLast(this, playlist_id_text, item_id_text);
  }

  reqPlaylistResourceItemDelete(playlist_id_text: string, item_id_text: string) {
    return reqPlaylistResourceItemDelete(this, playlist_id_text, item_id_text);
  }

  reqPlaylistResourceItemAddByRSSAddFirst(
    playlist_id_text: string,
    params: { add_by_rss_resource_data: object }
  ) {
    return reqPlaylistResourceItemAddByRSSAddFirst(this, playlist_id_text, params);
  }

  reqPlaylistResourceItemAddByRSSAddLast(
    playlist_id_text: string,
    params: { add_by_rss_resource_data: object }
  ) {
    return reqPlaylistResourceItemAddByRSSAddLast(this, playlist_id_text, params);
  }

  reqPlaylistResourceItemAddByRSSAddBetween(
    playlist_id_text: string,
    params: BetweenParams & { add_by_rss_resource_data: object }
  ) {
    return reqPlaylistResourceItemAddByRSSAddBetween(this, playlist_id_text, params);
  }

  reqPlaylistResourceItemAddByRSSDelete(playlist_id_text: string, add_by_rss_hash_id: string) {
    return reqPlaylistResourceItemAddByRSSDelete(this, playlist_id_text, add_by_rss_hash_id);
  }

  /* PLAYLIST RESOURCE > ITEM SOUNDBITE */

  reqPlaylistResourceItemSoundbiteAddFirst(
    playlist_id_text: string,
    item_soundbite_id_text: string
  ) {
    return reqPlaylistResourceItemSoundbiteAddFirst(this, playlist_id_text, item_soundbite_id_text);
  }

  reqPlaylistResourceItemSoundbiteAddBetween(
    playlist_id_text: string,
    item_soundbite_id_text: string,
    params: BetweenParams
  ) {
    return reqPlaylistResourceItemSoundbiteAddBetween(
      this,
      playlist_id_text,
      item_soundbite_id_text,
      params
    );
  }

  reqPlaylistResourceItemSoundbiteAddLast(
    playlist_id_text: string,
    item_soundbite_id_text: string
  ) {
    return reqPlaylistResourceItemSoundbiteAddLast(this, playlist_id_text, item_soundbite_id_text);
  }

  reqPlaylistResourceItemSoundbiteDelete(playlist_id_text: string, item_soundbite_id_text: string) {
    return reqPlaylistResourceItemSoundbiteDelete(this, playlist_id_text, item_soundbite_id_text);
  }

  /* PODROLL */

  reqPodrollGetForChannel(idOrIdText: string) {
    return reqPodrollGetForChannel(this, idOrIdText);
  }

  /* PUBLISHER FEED */

  reqPublisherFeedGetRemoteItemsForChannel(idOrIdText: string) {
    return reqPublisherFeedGetRemoteItemsForChannel(this, idOrIdText);
  }

  /* REMOTE ITEM */

  reqRemoteItemGetForChannel(idOrIdText: string) {
    return reqRemoteItemGetForChannel(this, idOrIdText);
  }

  /* QUEUE */

  reqQueueGetAllForAccountPrivate() {
    return reqQueueGetAllForAccountPrivate(this);
  }

  reqQueueUpdateIsActiveQueue(queue_id_text: string, is_active_queue: boolean) {
    return reqQueueUpdateIsActiveQueue(this, { queue_id_text, is_active_queue });
  }

  /* QUEUE RESOURCE */

  reqQueueResourcesGetNowPlayingByQueueIdText(queue_id_text: string) {
    return reqQueueResourcesGetNowPlayingByQueueIdText(this, { queue_id_text });
  }

  reqQueueResourcesPromoteUpcomingToNowPlaying(queue_id_text: string) {
    return reqQueueResourcesPromoteUpcomingToNowPlaying(this, { queue_id_text });
  }

  reqQueueResourcesGetAllUpcomingByQueueIdText(queue_id_text: string) {
    return reqQueueResourcesGetAllUpcomingByQueueIdText(this, { queue_id_text });
  }

  reqQueueResourcesGetHistoryByQueueIdTextPaginated(queue_id_text: string, page?: number) {
    return reqQueueResourcesGetHistoryByQueueIdTextPaginated(this, {
      queue_id_text,
      ...(page !== undefined ? { page } : {}),
    });
  }

  reqQueueResourcesGetAllByAccountAbridged() {
    return reqQueueResourcesGetAllByAccountAbridged(this);
  }

  /* QUEUE RESOURCE > CLIP */

  reqQueueResourceClipAddNowPlaying(
    queue_id_text: string,
    clip_id_text: string,
    params?: QueueExtraParams
  ) {
    return reqQueueResourceClipAddNowPlaying(this, queue_id_text, clip_id_text, params);
  }

  reqQueueResourceClipAddNext(queue_id_text: string, clip_id_text: string) {
    return reqQueueResourceClipAddNext(this, queue_id_text, clip_id_text);
  }

  reqQueueResourceClipAddBetween(
    queue_id_text: string,
    clip_id_text: string,
    params: BetweenParams
  ) {
    return reqQueueResourceClipAddBetween(this, queue_id_text, clip_id_text, params);
  }

  reqQueueResourceClipAddLast(queue_id_text: string, clip_id_text: string) {
    return reqQueueResourceClipAddLast(this, queue_id_text, clip_id_text);
  }

  reqQueueResourceClipAddHistory(
    queue_id_text: string,
    clip_id_text: string,
    params?: QueueExtraParams
  ) {
    return reqQueueResourceClipAddHistory(this, queue_id_text, clip_id_text, params);
  }

  reqQueueResourceClipDelete(queue_id_text: string, clip_id_text: string) {
    return reqQueueResourceClipDelete(this, queue_id_text, clip_id_text);
  }

  /* QUEUE RESOURCE > ITEM */

  reqQueueResourceItemAddNowPlaying(
    queue_id_text: string,
    item_id_text: string,
    params?: QueueExtraParams
  ) {
    return reqQueueResourceItemAddNowPlaying(this, queue_id_text, item_id_text, params);
  }

  reqQueueResourceItemAddNext(queue_id_text: string, item_id_text: string) {
    return reqQueueResourceItemAddNext(this, queue_id_text, item_id_text);
  }

  reqQueueResourceItemAddBetween(
    queue_id_text: string,
    item_id_text: string,
    params: BetweenParams
  ) {
    return reqQueueResourceItemAddBetween(this, queue_id_text, item_id_text, params);
  }

  reqQueueResourceItemAddLast(queue_id_text: string, item_id_text: string) {
    return reqQueueResourceItemAddLast(this, queue_id_text, item_id_text);
  }

  reqQueueResourceItemAddHistory(
    queue_id_text: string,
    item_id_text: string,
    params?: QueueExtraParams
  ) {
    return reqQueueResourceItemAddHistory(this, queue_id_text, item_id_text, params);
  }

  reqQueueResourceItemDelete(queue_id_text: string, item_id_text: string) {
    return reqQueueResourceItemDelete(this, queue_id_text, item_id_text);
  }

  /* QUEUE RESOURCE > ITEM ADD BY RSS */

  reqQueueResourceItemAddByRSSAddNowPlaying(
    queue_id_text: string,
    params: QueueExtraParams & { add_by_rss_resource_data: object }
  ) {
    return reqQueueResourceItemAddByRSSAddNowPlaying(this, queue_id_text, params);
  }

  reqQueueResourceItemAddByRSSAddNext(
    queue_id_text: string,
    params: { add_by_rss_resource_data: object }
  ) {
    return reqQueueResourceItemAddByRSSAddNext(this, queue_id_text, params);
  }

  reqQueueResourceItemAddByRSSAddBetween(
    queue_id_text: string,
    params: BetweenParams & { add_by_rss_resource_data: object }
  ) {
    return reqQueueResourceItemAddByRSSAddBetween(this, queue_id_text, params);
  }

  reqQueueResourceItemAddByRSSAddLast(
    queue_id_text: string,
    params: { add_by_rss_resource_data: object }
  ) {
    return reqQueueResourceItemAddByRSSAddLast(this, queue_id_text, params);
  }

  reqQueueResourceItemAddByRSSAddHistory(
    queue_id_text: string,
    params: QueueExtraParams & { add_by_rss_resource_data: object }
  ) {
    return reqQueueResourceItemAddByRSSAddHistory(this, queue_id_text, params);
  }

  reqQueueResourceItemAddByRSSDelete(queue_id_text: string, add_by_rss_hash_id: string) {
    return reqQueueResourceItemAddByRSSDelete(this, queue_id_text, add_by_rss_hash_id);
  }

  /* QUEUE RESOURCE > ITEM SOUNDBITE */

  reqQueueResourceItemSoundbiteAddNowPlaying(
    queue_id_text: string,
    item_soundbite_id_text: string,
    params?: QueueExtraParams
  ) {
    return reqQueueResourceItemSoundbiteAddNowPlaying(
      this,
      queue_id_text,
      item_soundbite_id_text,
      params
    );
  }

  reqQueueResourceItemSoundbiteAddNext(queue_id_text: string, item_soundbite_id_text: string) {
    return reqQueueResourceItemSoundbiteAddNext(this, queue_id_text, item_soundbite_id_text);
  }

  reqQueueResourceItemSoundbiteAddBetween(
    queue_id_text: string,
    item_soundbite_id_text: string,
    params: BetweenParams
  ) {
    return reqQueueResourceItemSoundbiteAddBetween(
      this,
      queue_id_text,
      item_soundbite_id_text,
      params
    );
  }

  reqQueueResourceItemSoundbiteAddLast(queue_id_text: string, item_soundbite_id_text: string) {
    return reqQueueResourceItemSoundbiteAddLast(this, queue_id_text, item_soundbite_id_text);
  }

  reqQueueResourceItemSoundbiteAddHistory(
    queue_id_text: string,
    item_soundbite_id_text: string,
    params?: QueueExtraParams
  ) {
    return reqQueueResourceItemSoundbiteAddHistory(
      this,
      queue_id_text,
      item_soundbite_id_text,
      params
    );
  }

  reqQueueResourceItemSoundbiteDelete(queue_id_text: string, item_soundbite_id_text: string) {
    return reqQueueResourceItemSoundbiteDelete(this, queue_id_text, item_soundbite_id_text);
  }

  /* STATS */

  reqStatsListen(body: StatsListenRequestBody) {
    return reqStatsListen(this, body);
  }

  reqStatsOpen(body: StatsOpenRequestBody) {
    return reqStatsOpen(this, body);
  }

  /* PROFILE CONTENT */

  reqProfilePodcastsAZ(params: QueryParamsProfileContent) {
    return reqProfilePodcastsAZ(this, params);
  }

  reqProfileAlbumsAZ(params: QueryParamsProfileContent) {
    return reqProfileAlbumsAZ(this, params);
  }

  reqProfilePlaylistsAZ(params: QueryParamsProfileContent) {
    return reqProfilePlaylistsAZ(this, params);
  }

  reqProfileClipsRecent(params: QueryParamsProfileContent) {
    return reqProfileClipsRecent(this, params);
  }

  /* MY PROFILE CONTENT */

  reqMyProfilePodcastsAZ(params: { page: number }) {
    return reqMyProfilePodcastsAZ(this, params);
  }

  reqMyProfileAlbumsAZ(params: { page: number }) {
    return reqMyProfileAlbumsAZ(this, params);
  }

  reqMyProfilePlaylistsAZ(params: { page: number }) {
    return reqMyProfilePlaylistsAZ(this, params);
  }

  reqMyProfileClipsRecent(params: { page: number }) {
    return reqMyProfileClipsRecent(this, params);
  }
}

export type ApiRequestServiceMethod = {
  [K in keyof ApiRequestService]: ApiRequestService[K] extends (...args: unknown[]) => unknown
    ? ApiRequestService[K]
    : never;
}[keyof ApiRequestService];

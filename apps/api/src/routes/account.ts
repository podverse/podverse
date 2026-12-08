import { config } from '@api/config/index.js';
import { AccountController } from '@api/controllers/account/account.js';
import { AccountAddByRSSChaptersTranscriptController } from '@api/controllers/account/accountAddByRSSChaptersTranscript.js';
import { AccountAddByRSSConvertController } from '@api/controllers/account/accountAddByRSSConvert.js';
import { AccountAddByRSSParseController } from '@api/controllers/account/accountAddByRSSParse.js';
import {
  AccountAddByRSSRemoteItemController,
  addByRssRemoteItemResolveRateLimit,
} from '@api/controllers/account/accountAddByRSSRemoteItem.js';
import {
  AccountChannelSeenController,
  channelSeenReadRateLimit,
} from '@api/controllers/account/accountChannelSeen.js';
import { AccountContentLogController } from '@api/controllers/account/accountContentLog.js';
import { AccountDeviceAutoDownloadController } from '@api/controllers/account/accountDeviceAutoDownload.js';
import { AccountEventStreamController } from '@api/controllers/account/accountEventStream.js';
import { AccountFCMDeviceController } from '@api/controllers/account/accountFCMDevice.js';
import { AccountFollowingAccountController } from '@api/controllers/account/accountFollowingAccount.js';
import { AccountFollowingAddByRSSChannelController } from '@api/controllers/account/accountFollowingAddByRSSChannel.js';
import { AccountFollowingChannelController } from '@api/controllers/account/accountFollowingChannel.js';
import { AccountFollowingPersonController } from '@api/controllers/account/accountFollowingPerson.js';
import { AccountFollowingPlaylistController } from '@api/controllers/account/accountFollowingPlaylist.js';
import { AccountNotificationController } from '@api/controllers/account/accountNotification.js';
import { AccountNotificationChannelController } from '@api/controllers/account/accountNotificationChannel.js';
import { AccountNotificationChannelTypeController } from '@api/controllers/account/accountNotificationChannelType.js';
import { AccountNotificationPersonController } from '@api/controllers/account/accountNotificationPerson.js';
import { AccountOpmlExportController } from '@api/controllers/account/accountOpmlExport.js';
import { AccountOpmlImportController } from '@api/controllers/account/accountOpmlImport.js';
import { AccountQueueHistoryLimitNoticeController } from '@api/controllers/account/accountQueueHistoryLimitNotice.js';
import { AccountTasteProfileController } from '@api/controllers/account/accountTasteProfile.js';
import { AccountUnfollowBulkController } from '@api/controllers/account/accountUnfollowBulk.js';
import { AccountUPDeviceController } from '@api/controllers/account/accountUPDevice.js';
import { AccountWebPushDeviceController } from '@api/controllers/account/accountWebPushDevice.js';
import { rateLimitAuthEndpoint, rateLimitEndpoint } from '@api/lib/rateLimiter.js';
import { asyncHandler } from '@api/middleware/asyncHandler.js';
import type { NextFunction, Request, Response } from 'express';
import { Router } from 'express';

import {
  ADD_BY_RSS_DISABLED_CODE,
  ADD_BY_RSS_DISABLED_MESSAGE,
  getAccountSignupModeCapabilities,
} from '@podverse/helpers';

const requireEmailFlows = (_req: Request, res: Response, next: NextFunction): void => {
  const mode = config.premium.signupMode;
  const capabilities = getAccountSignupModeCapabilities(mode);
  if (!capabilities.canUseEmailVerificationFlows) {
    res
      .status(403)
      .json({ message: 'Email verification flows are not available in the current mode' });
    return;
  }
  next();
};

const requireAddByRSSEnabled = (_req: Request, res: Response, next: NextFunction): void => {
  if (!config.catalog.addByRSSEnabled) {
    res.status(403).json({
      message: ADD_BY_RSS_DISABLED_MESSAGE,
      code: ADD_BY_RSS_DISABLED_CODE,
    });
    return;
  }
  next();
};

export const accountChangePasswordRateLimit = rateLimitAuthEndpoint({
  ...config.rateLimits.accountChangePassword,
  skipTermsAcceptance: true,
});

export const accountSetPasswordRateLimit = rateLimitEndpoint(config.rateLimits.accountSetPassword);

const router = Router();

router.use(`${config.api.prefix}${config.api.version}/account`, router);

router.get('/recent', asyncHandler(AccountController.getManyPublicRecent));
router.get('/top', asyncHandler(AccountController.getManyPublicTop));
router.get('/subscribed/az', asyncHandler(AccountController.getManySubscribedAZ));
router.get('/subscribed/recent', asyncHandler(AccountController.getManySubscribedRecent));
router.get('/subscribed/top', asyncHandler(AccountController.getManySubscribedTop));

router.post(
  '/',
  rateLimitEndpoint(config.rateLimits.accountCreate),
  asyncHandler(AccountController.create)
);
router.post('/accept-terms', asyncHandler(AccountController.acceptTerms));
router.put('/', asyncHandler(AccountController.update));
router.post(
  '/send-verification-email',
  requireEmailFlows,
  rateLimitEndpoint(config.rateLimits.accountSendVerificationEmail),
  asyncHandler(AccountController.sendVerificationEmail)
);
router.post(
  '/verify-email',
  requireEmailFlows,
  rateLimitEndpoint(config.rateLimits.accountVerifyEmail),
  asyncHandler(AccountController.verifyEmail)
);
router.post(
  '/send-change-email-address-email',
  requireEmailFlows,
  rateLimitEndpoint(config.rateLimits.accountSendChangeEmail),
  asyncHandler(AccountController.sendEmailChangeVerificationEmail)
);
router.post(
  '/verify-email-change',
  requireEmailFlows,
  rateLimitEndpoint(config.rateLimits.accountVerifyEmailChange),
  asyncHandler(AccountController.verifyEmailChange)
);
router.post(
  '/change-password',
  accountChangePasswordRateLimit,
  asyncHandler(AccountController.changePassword)
);
router.post(
  '/send-reset-password-email',
  requireEmailFlows,
  rateLimitEndpoint(config.rateLimits.accountSendResetPasswordEmail),
  asyncHandler(AccountController.sendResetPasswordEmail)
);
router.post(
  '/reset-password',
  requireEmailFlows,
  rateLimitEndpoint(config.rateLimits.accountResetPassword),
  asyncHandler(AccountController.resetPassword)
);
router.post(
  '/set-password',
  accountSetPasswordRateLimit,
  asyncHandler(AccountController.setPassword)
);
router.delete('/delete', asyncHandler(AccountController.delete));
router.get(
  '/download-data',
  rateLimitAuthEndpoint({
    ...config.rateLimits.accountDownloadData,
    skipTermsAcceptance: true,
  }),
  asyncHandler(AccountController.downloadData)
);
router.get(
  '/opml/export',
  rateLimitAuthEndpoint({
    ...config.rateLimits.accountOpmlExport,
    skipTermsAcceptance: true,
    apiKeyAccess: { resource: 'subscriptions', action: 'read' },
  }),
  asyncHandler(AccountOpmlExportController.exportOpml)
);
router.post('/opml/import', asyncHandler(AccountOpmlImportController.enqueueImport));
router.get(
  '/opml/import/status/:request_id',
  asyncHandler(AccountOpmlImportController.getImportStatus)
);

router.put(
  '/auto-download/channels',
  asyncHandler(AccountDeviceAutoDownloadController.putChannels)
);

router.post('/fcm-device/create', asyncHandler(AccountFCMDeviceController.create));
router.put('/fcm-device/update', asyncHandler(AccountFCMDeviceController.update));
router.delete('/fcm-device/delete', asyncHandler(AccountFCMDeviceController.delete));
router.get(
  '/fcm-device/all-for-account',
  asyncHandler(AccountFCMDeviceController.getAllForAccount)
);
router.put(
  '/fcm-device/update-locale',
  asyncHandler(AccountFCMDeviceController.updateLocaleForAccount)
);

router.post('/webpush-device/create', asyncHandler(AccountWebPushDeviceController.create));
router.put('/webpush-device/update', asyncHandler(AccountWebPushDeviceController.update));
router.delete('/webpush-device/delete', asyncHandler(AccountWebPushDeviceController.delete));
router.get(
  '/webpush-device/all-for-account',
  asyncHandler(AccountWebPushDeviceController.getAllForAccount)
);
router.put(
  '/webpush-device/update-locale',
  asyncHandler(AccountWebPushDeviceController.updateLocaleForAccount)
);

router.post('/up-device/create', asyncHandler(AccountUPDeviceController.create));
router.put('/up-device/update', asyncHandler(AccountUPDeviceController.update));
router.delete('/up-device/delete', asyncHandler(AccountUPDeviceController.delete));
router.get('/up-device/for-account', asyncHandler(AccountUPDeviceController.getForAccount));
router.put(
  '/up-device/update-locale',
  asyncHandler(AccountUPDeviceController.updateLocaleForAccount)
);
router.delete('/up-device/delete-all', asyncHandler(AccountUPDeviceController.deleteAllForAccount));

router.post('/follow/account', asyncHandler(AccountFollowingAccountController.followAccount));
router.post('/unfollow/account', asyncHandler(AccountFollowingAccountController.unfollowAccount));

router.post(
  '/follow/add-by-rss-channel',
  requireAddByRSSEnabled,
  asyncHandler(AccountFollowingAddByRSSChannelController.addOrUpdateRSSChannel)
);
router.get(
  '/follow/add-by-rss-channel/:account_id_text',
  asyncHandler(AccountFollowingAddByRSSChannelController.getFollowedAddByRSSChannels)
);
router.post(
  '/unfollow/add-by-rss-channel',
  asyncHandler(AccountFollowingAddByRSSChannelController.removeRSSChannel)
);
router.post(
  '/add-by-rss/chapters-transcript',
  rateLimitEndpoint(config.rateLimits.accountAddByRssChaptersTranscript),
  asyncHandler(AccountAddByRSSChaptersTranscriptController.getChaptersAndTranscript)
);
router.post(
  '/add-by-rss/convert-to-channel',
  rateLimitEndpoint(config.rateLimits.accountAddByRssParseEnqueue),
  asyncHandler(AccountAddByRSSConvertController.convert)
);
router.post(
  '/add-by-rss/parse',
  requireAddByRSSEnabled,
  asyncHandler(AccountAddByRSSParseController.enqueueParse)
);
router.post(
  '/add-by-rss/parse/all',
  requireAddByRSSEnabled,
  asyncHandler(AccountAddByRSSParseController.enqueueParseAll)
);
router.get(
  '/add-by-rss/feed-limit',
  asyncHandler(AccountFollowingAddByRSSChannelController.getAddByRSSFeedLimit)
);
router.get(
  '/add-by-rss/parse/status/:request_id',
  asyncHandler(AccountAddByRSSParseController.getParseStatus)
);
router.post(
  '/add-by-rss/remote-item/lookup',
  asyncHandler(AccountAddByRSSRemoteItemController.lookup)
);
router.post(
  '/add-by-rss/remote-item/resolve',
  addByRssRemoteItemResolveRateLimit,
  asyncHandler(AccountAddByRSSRemoteItemController.resolve)
);

router.post('/follow/channel', asyncHandler(AccountFollowingChannelController.followChannel));
router.post(
  '/follow/channel/bulk',
  asyncHandler(AccountFollowingChannelController.followChannelsBulk)
);
router.post('/unfollow/channel', asyncHandler(AccountFollowingChannelController.unfollowChannel));
router.post('/unfollow/bulk', asyncHandler(AccountUnfollowBulkController.unfollowBulk));

router.get(
  '/channel-seen',
  channelSeenReadRateLimit,
  asyncHandler(AccountChannelSeenController.getChannelSeen)
);
router.get(
  '/channel-seen/add-by-rss',
  channelSeenReadRateLimit,
  asyncHandler(AccountChannelSeenController.getAddByRssSeen)
);
router.post('/channel-seen/mark', asyncHandler(AccountChannelSeenController.markSeen));
router.post('/channel-seen/mark-all', asyncHandler(AccountChannelSeenController.markAllSeen));
router.post(
  '/channel-seen/mark-add-by-rss',
  asyncHandler(AccountChannelSeenController.markAddByRssSeen)
);

router.post('/follow/playlist', asyncHandler(AccountFollowingPlaylistController.followPlaylist));
router.post(
  '/unfollow/playlist',
  asyncHandler(AccountFollowingPlaylistController.unfollowPlaylist)
);
router.post('/follow/person', asyncHandler(AccountFollowingPersonController.followPerson));
router.post('/unfollow/person', asyncHandler(AccountFollowingPersonController.unfollowPerson));

router.get(
  '/notification/channel/:channel_id_text',
  asyncHandler(AccountNotificationChannelController.getByAccountAndChannel)
);
router.get(
  '/notification/channels',
  asyncHandler(AccountNotificationChannelController.getAllByAccount)
);
router.get('/content-log', asyncHandler(AccountContentLogController.list));
router.get('/taste-profile', asyncHandler(AccountTasteProfileController.list));
router.get('/taste-profile/hidden', asyncHandler(AccountTasteProfileController.listHidden));
router.post('/taste-profile/hide', asyncHandler(AccountTasteProfileController.hide));
router.post('/taste-profile/unhide', asyncHandler(AccountTasteProfileController.unhide));
router.get('/recommendations', asyncHandler(AccountTasteProfileController.listRecommendations));
router.post(
  '/recommendations/refresh',
  rateLimitAuthEndpoint({
    ...config.rateLimits.recommendationsRefresh,
    apiKeyAccess: { resource: 'history', action: 'update' },
  }),
  asyncHandler(AccountTasteProfileController.refreshRecommendations)
);
router.get('/channel-hidden', asyncHandler(AccountTasteProfileController.listChannelHidden));
router.post(
  '/channel-hidden/hide',
  asyncHandler(AccountTasteProfileController.hideChannelFromLists)
);
router.post(
  '/channel-hidden/unhide',
  asyncHandler(AccountTasteProfileController.unhideChannelFromLists)
);
router.post('/taste-profile/weight', asyncHandler(AccountTasteProfileController.setWeight));
router.get('/notifications', asyncHandler(AccountNotificationController.getNotifications));
router.get(
  '/notifications/unread-count',
  asyncHandler(AccountNotificationController.getUnreadCount)
);
router.get('/events', asyncHandler(AccountEventStreamController.stream));
router.post('/notifications/mark-read', asyncHandler(AccountNotificationController.markRead));
router.post(
  '/notifications/mark-read-by-item',
  asyncHandler(AccountNotificationController.markReadByItem)
);
router.post(
  '/notifications/:notification_id/mark-read',
  asyncHandler(AccountNotificationController.markReadOne)
);
router.get('/notification-preferences', asyncHandler(AccountNotificationController.getPreferences));
router.put(
  '/notification-preferences',
  asyncHandler(AccountNotificationController.updatePreferences)
);
router.post(
  '/notification/person/hosted-shows',
  asyncHandler(AccountNotificationPersonController.setHostedShows)
);
router.post('/notification/person', asyncHandler(AccountNotificationPersonController.enable));
router.delete(
  '/notification/person/:person_id_text',
  asyncHandler(AccountNotificationPersonController.disable)
);
router.post('/notification/channel', asyncHandler(AccountNotificationChannelController.create));
router.delete(
  '/notification/channel/:channel_id_text',
  asyncHandler(AccountNotificationChannelController.delete)
);
router.post(
  '/notification/channels/bulk-enable',
  asyncHandler(AccountNotificationChannelController.bulkEnable)
);
router.post(
  '/notification/channels/bulk-disable',
  asyncHandler(AccountNotificationChannelController.bulkDisable)
);

router.post(
  '/notification/channel/type',
  asyncHandler(AccountNotificationChannelTypeController.create)
);
router.post(
  '/notification/channels/bulk-type',
  asyncHandler(AccountNotificationChannelTypeController.bulkSetType)
);
router.delete(
  '/notification/channel/:channel_id_text/type/:type',
  asyncHandler(AccountNotificationChannelTypeController.delete)
);

router.get(
  '/queue-history-limit-notice',
  asyncHandler(AccountQueueHistoryLimitNoticeController.get)
);
router.post(
  '/queue-history-limit-notice',
  asyncHandler(AccountQueueHistoryLimitNoticeController.acknowledge)
);

router.get('/:id_text', asyncHandler(AccountController.getByIdText));

export const accountRouter = router;

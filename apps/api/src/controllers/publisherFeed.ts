import { sendMergedInto } from '@api/controllers/helpers/mergedInto.js';
import { attachCanShowBoostAction } from '@api/lib/canShowBoostAction.js';
import { getParamRequired } from '@api/lib/params.js';
import { buildRemoteItemsFinalResult } from '@api/lib/remoteItems.js';
import { idOrIdTextParamSchema, validateParamsObject } from '@api/lib/validation/index.js';
import { attachVerifiedPublishers } from '@api/lib/verifiedPublishers.js';
import type { Request, Response } from 'express';
import Joi from 'joi';

import { ChannelMergeRedirectService, PublisherFeedService } from '@podverse/orm';

export class PublisherFeedController {
  private static mergeRedirects = new ChannelMergeRedirectService();
  private static publisherFeedService = new PublisherFeedService();

  static async getPublisherFeedRemoteItemsForChannel(req: Request, res: Response): Promise<void> {
    validateParamsObject(Joi.object(idOrIdTextParamSchema), req, res, async () => {
      const idOrIdText = getParamRequired(req, 'idOrIdText');
      const merged = await PublisherFeedController.mergeRedirects.channelMove(idOrIdText);
      if (merged) {
        sendMergedInto(res, 'channel', merged.to_id_text);
        return;
      }

      const result =
        await PublisherFeedController.publisherFeedService.getPublisherFeedRemoteItemsForChannel(
          idOrIdText
        );
      await attachVerifiedPublishers({
        channels: result.verifiedAlbums,
        items: result.tracks,
      });
      await attachCanShowBoostAction({
        channels: [result.channel, ...result.verifiedAlbums],
        items: result.tracks,
      });

      const finalRemoteItemsResult = await buildRemoteItemsFinalResult({
        channelsAdded: result.verifiedAlbums,
        channelRefsUnmatched: result.notYetAddedAlbumRefs,
        itemsAdded: result.tracks,
        itemRefsUnmatched: [],
      });

      const finalResult = {
        channel: result.channel,
        ...finalRemoteItemsResult,
      };

      res.json(finalResult);
    });
  }
}

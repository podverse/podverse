import { config } from '@api/config/index.js';
import { podcastIndexService } from '@api/factories/podcastIndexService.js';
import { buildE2eRemoteStubPreviewByIdResponse } from '@api/lib/e2eArtistAlbumsFixture.js';
import { searchFeedDirectory } from '@api/lib/feedDirectories/registry.js';
import { getParamRequired } from '@api/lib/params.js';
import {
  podcastIndexSearchQuerySchema,
  validateParamsObject,
  validateQueryObject,
} from '@api/lib/validation/index.js';
import type { Request, Response } from 'express';
import Joi from 'joi';

import { getDirectoryFilterEngine } from '@podverse/directory-filter-engine';

import {
  readPodcastIndexSearchMedium,
  readRequestQuery,
  readRequiredString,
} from '../helpers/requestFields.js';

export class PodcastIndexController {
  static async podcastById(req: Request, res: Response): Promise<void> {
    const paramsSchema = Joi.object({
      podcast_index_id: Joi.number().integer().required(),
    }).unknown(false);

    validateParamsObject(paramsSchema, req, res, async () => {
      const podcast_index_id_str = getParamRequired(req, 'podcast_index_id');
      const podcast_index_id = parseInt(podcast_index_id_str, 10);
      if (config.e2e.fixturesEnabled) {
        const fixtureResponse = buildE2eRemoteStubPreviewByIdResponse(podcast_index_id);
        if (fixtureResponse !== null) {
          res.json(fixtureResponse);
          return;
        }
      }
      const result = await podcastIndexService.podcastGetById(podcast_index_id);

      if (!result) {
        res.status(500).json({ error: 'Failed to fetch podcast from Podcast Index' });
        return;
      }

      res.json(result);
    });
  }

  static async searchPodcasts(req: Request, res: Response): Promise<void> {
    validateQueryObject(Joi.object(podcastIndexSearchQuerySchema), req, res, async () => {
      const query = readRequestQuery(req);
      const q = readRequiredString(query, 'q');
      const medium = readPodcastIndexSearchMedium(query);
      if (config.e2e.fixturesEnabled && getDirectoryFilterEngine().mode === 'engine') {
        res.status(503).json({ message: 'Directory filter is unavailable' });
        return;
      }
      const results = await searchFeedDirectory('podcast-index', { q, medium });

      if (!results) {
        res.status(500).json({ error: 'Failed to fetch search results from Podcast Index' });
        return;
      }

      res.json(results);
    });
  }
}

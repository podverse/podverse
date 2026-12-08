import { config } from '@api/config/index.js';
import { AccountTasteProfileController } from '@api/controllers/account/accountTasteProfile.js';
import { rateLimitEndpoint } from '@api/lib/rateLimiter.js';
import { asyncHandler } from '@api/middleware/asyncHandler.js';
import { Router } from 'express';

const router = Router();

router.use(`${config.api.prefix}${config.api.version}/recommendations`, router);

router.post(
  '/preview',
  rateLimitEndpoint(config.rateLimits.recommendationsPreview),
  asyncHandler(AccountTasteProfileController.preview)
);

export const recommendationsRouter = router;

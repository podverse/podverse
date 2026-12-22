import { config } from '@api/config/index.js';
import { handleGenericErrorResponse } from '@api/controllers/helpers/error.js';
import { ensureAuthenticated, getAuthenticatedUser } from '@api/lib/auth/index.js';
import { validateBodyObject } from '@api/lib/validation/index.js';
import type { Request, Response } from 'express';
import Joi from 'joi';

import { AccountSettingsValueForValueService } from '@podverse/orm';

import { readRequestBody, readRequiredBoolean } from '../../helpers/requestFields.js';

export class AccountSettingsValueForValueController {
  static async update(req: Request, res: Response): Promise<void> {
    const bodySchema = Joi.object({
      accepted: Joi.boolean().required(),
    });

    validateBodyObject(bodySchema, req, res, async () => {
      ensureAuthenticated(
        req,
        res,
        async () => {
          try {
            const jwtUser = getAuthenticatedUser(req);
            const account_id = jwtUser.id;
            const body = readRequestBody(req);
            const accepted = readRequiredBoolean(body, 'accepted');
            const service = new AccountSettingsValueForValueService();
            const updated = await service.update({
              account_id,
              accepted,
              agreement_version: config.valueForValueAgreement.version,
            });

            res.json({
              data: {
                value_for_value_accepted: updated.value_for_value_accepted,
                value_for_value_agreement_version: updated.value_for_value_agreement_version,
                value_for_value_decided_at:
                  updated.value_for_value_decided_at !== null
                    ? updated.value_for_value_decided_at.toISOString()
                    : null,
              },
            });
          } catch (error) {
            handleGenericErrorResponse(res, error);
            return;
          }
        },
        { skipMembershipStatus: true }
      );
    });
  }
}

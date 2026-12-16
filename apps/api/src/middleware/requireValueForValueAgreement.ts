import { handleGenericErrorResponse } from '@api/controllers/helpers/error.js';
import { ensureAuthenticated, getAuthenticatedUser } from '@api/lib/auth/index.js';
import {
  assertValueForValueAgreementAllowed,
  ValueForValueAgreementRequiredError,
} from '@api/lib/legal/valueForValueAgreement.js';
import type { NextFunction, Request, Response } from 'express';

/**
 * After authentication and site terms. A mint route places this ahead of the rate-limit consume.
 */
export function requireValueForValueAgreement(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  ensureAuthenticated(
    req,
    res,
    async () => {
      try {
        const user = getAuthenticatedUser(req);
        await assertValueForValueAgreementAllowed(user.id);
        next();
      } catch (error) {
        if (error instanceof ValueForValueAgreementRequiredError) {
          res.status(403).json({
            message: error.message,
            code: error.code,
          });
          return;
        }
        handleGenericErrorResponse(res, error);
      }
    },
    { skipMembershipStatus: true }
  );
}

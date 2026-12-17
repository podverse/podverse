import { config } from '@api/config/index.js';
import { handleGenericErrorResponse } from '@api/controllers/helpers/error.js';
import { getAuthenticatedUser, optionalEnsureAuthenticated } from '@api/lib/auth/index.js';
import { loadValueForValueAgreementMarkdown } from '@api/lib/legal/boostsAgreementContent.js';
import type { Request, Response } from 'express';

import type { DTOValueForValueAgreement } from '@podverse/helpers';
import { AccountSettingsLocaleService, getDefaultLocale } from '@podverse/orm';

function getRequestedLocale(req: Request): string {
  const acceptLanguage = req.headers['accept-language'];
  if (typeof acceptLanguage !== 'string') {
    return '';
  }
  return acceptLanguage.split(',')[0]?.trim() ?? '';
}

export class ValueForValueAgreementLegalController {
  static async get(req: Request, res: Response): Promise<void> {
    optionalEnsureAuthenticated(
      req,
      res,
      async () => {
        try {
          let locale = '';
          if (req.user) {
            const jwtUser = getAuthenticatedUser(req);
            const localeService = new AccountSettingsLocaleService();
            const localeSettings = await localeService.getByAccountId(jwtUser.id);
            locale = localeSettings?.locale ?? '';
          }
          if (locale === '') {
            locale = getRequestedLocale(req);
          }
          if (locale === '') {
            try {
              locale = getDefaultLocale();
            } catch {
              locale = 'en-US';
            }
          }
          const markdown = loadValueForValueAgreementMarkdown(locale);
          const response: DTOValueForValueAgreement = {
            version: config.valueForValueAgreement.version,
            markdown,
          };
          res.json(response);
        } catch (error) {
          handleGenericErrorResponse(res, error);
        }
      },
      { skipMembershipStatus: true, skipTermsAcceptance: true }
    );
  }
}

import { config } from '@api/config/index.js';

import { VALUE_FOR_VALUE_AGREEMENT_REQUIRED_CODE } from '@podverse/helpers';
import { AccountSettingsValueForValueService } from '@podverse/orm';

export class ValueForValueAgreementRequiredError extends Error {
  readonly code = VALUE_FOR_VALUE_AGREEMENT_REQUIRED_CODE;

  constructor() {
    super('Value for Value agreement acceptance is required.');
    this.name = 'ValueForValueAgreementRequiredError';
  }
}

export async function assertValueForValueAgreementAllowed(accountId: number): Promise<void> {
  const service = new AccountSettingsValueForValueService();
  const allowed = await service.isAllowed(accountId, config.valueForValueAgreement.version);

  if (!allowed) {
    throw new ValueForValueAgreementRequiredError();
  }
}

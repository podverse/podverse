import { AppDataSourceRead, AppDataSourceReadWrite } from '@orm/db/index.js';
import { AccountSettings } from '@orm/entities/account/accountSettings/accountSettings.js';
import type { Repository } from 'typeorm';

import type { ValueForValueAgreementDecision } from '@podverse/helpers';
import { isValueForValueAgreementAllowed } from '@podverse/helpers';

type UpdateDto = {
  account_id: number;
  accepted: boolean;
  agreement_version: string;
};

export class AccountSettingsValueForValueService {
  protected repositoryRead: Repository<AccountSettings>;

  constructor() {
    this.repositoryRead = AppDataSourceRead.getRepository(AccountSettings);
  }

  async getDecision(accountId: number): Promise<ValueForValueAgreementDecision | null> {
    const accountSettings = await this.repositoryRead.findOne({
      where: { account_id: accountId },
    });

    if (accountSettings === null) {
      return null;
    }

    return {
      value_for_value_accepted: accountSettings.value_for_value_accepted,
      value_for_value_agreement_version: accountSettings.value_for_value_agreement_version,
    };
  }

  async isAllowed(accountId: number, currentVersion: string): Promise<boolean> {
    const decision = await this.getDecision(accountId);
    return isValueForValueAgreementAllowed(decision, currentVersion);
  }

  async update(dto: UpdateDto): Promise<AccountSettings> {
    return AppDataSourceReadWrite.transaction(async (manager) => {
      const repository = manager.getRepository(AccountSettings);
      const accountSettings = await repository.findOne({
        where: { account_id: dto.account_id },
        lock: { mode: 'pessimistic_write' },
      });

      if (accountSettings === null) {
        throw new Error('AccountSettings not found for account');
      }

      accountSettings.value_for_value_accepted = dto.accepted;
      accountSettings.value_for_value_agreement_version = dto.agreement_version;
      accountSettings.value_for_value_decided_at = new Date();
      return repository.save(accountSettings);
    });
  }
}

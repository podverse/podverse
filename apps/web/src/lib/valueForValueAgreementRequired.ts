import type { DTOAccount } from '@podverse/helpers';
import { isValueForValueAgreementRestateRequired } from '@podverse/helpers';

export function isValueForValueAgreementRestateRequiredForAccount(
  account: DTOAccount | null | undefined,
  currentVersion: string
): boolean {
  if (account === null || account === undefined) {
    return false;
  }
  return isValueForValueAgreementRestateRequired(account.account_settings, currentVersion);
}

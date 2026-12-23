import type { NwcConnectFailure } from '@podverse/v4v-btc-ln';
import type { BoostPaymentReconnectReason } from '@podverse/v4v-helpers';

export type NwcMessageTranslator = (key: string) => string;

export const nwcFailureSentence = (failure: NwcConnectFailure, t: NwcMessageTranslator): string => {
  switch (failure) {
    case 'invalid':
      return t('value.nwc.invalid');
    case 'timed_out':
      return t('value.nwc.timed_out');
    case 'unavailable':
      return t('value.nwc.unavailable');
    case 'encryption_unsupported':
      return t('value.nwc.encryption_unsupported');
    case 'failed':
      return t('value.nwc.failed');
    case 'conflict':
      return t('value.nwc.conflict');
    default: {
      const unexpected: never = failure;
      return unexpected;
    }
  }
};

export const nwcReconnectSentence = (
  reason: BoostPaymentReconnectReason,
  t: NwcMessageTranslator
): string => {
  switch (reason) {
    case 'revoked':
      return t('value.nwc.revoked');
    case 'expired':
      return t('value.nwc.expired');
    case 'budget_exhausted':
      return t('value.nwc.budget_exhausted');
    case 'permission_denied':
      return t('value.nwc.permission_denied');
    case 'credential_unreadable':
      return t('value.nwc.credential_unreadable');
    default: {
      const unexpected: never = reason;
      return unexpected;
    }
  }
};

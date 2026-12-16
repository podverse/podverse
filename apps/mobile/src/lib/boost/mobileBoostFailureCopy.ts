import { getErrorCode } from '@podverse/helpers/error';

export type MobileBoostFailureCopy =
  { kind: 'failed' } | { kind: 'invoice_timeout' } | { kind: 'provider_message'; message: string };

const trimmedMessage = (error: Error): string => {
  return error.message.trim();
};

export function mobileBoostFailureCopy(error: unknown): MobileBoostFailureCopy {
  if (
    getErrorCode(error) === 'ERR_CANCELED' ||
    (error instanceof Error &&
      (error.message === 'canceled' || error.message === 'Request aborted'))
  ) {
    return { kind: 'invoice_timeout' };
  }

  if (error instanceof Error) {
    const message = trimmedMessage(error);
    if (message !== '') {
      return { kind: 'provider_message', message };
    }
  }

  return { kind: 'failed' };
}

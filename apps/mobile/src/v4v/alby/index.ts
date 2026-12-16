/**
 * Alby wallet symbols other screens import.
 * Connect resolves in the app. Invoice and keysend payments throw `AlbyProviderError`.
 */
import { getMobileConfig } from '../../config';

export const ALBY_PROVIDER_KEY = 'alby' as const;

export type AlbyAccountSnapshot = {
  balanceSats: number | null;
  lightningAddress: string | null;
};

export type AlbyConnectResult =
  | { status: 'connected'; account: AlbyAccountSnapshot }
  | { status: 'cancelled' }
  | { status: 'not_configured' }
  | { status: 'failed' };

type AlbyProviderErrorKind =
  'not_configured' | 'not_connected' | 'session_ended' | 'rejected' | 'transport';

export class AlbyProviderError extends Error {
  readonly kind: AlbyProviderErrorKind;
  readonly httpStatus: number | null;

  constructor(kind: AlbyProviderErrorKind, httpStatus: number | null, cause?: unknown) {
    super(kind, cause === undefined ? undefined : { cause });
    this.name = 'AlbyProviderError';
    this.kind = kind;
    this.httpStatus = httpStatus;
  }
}

export type AlbyKeysendPayment = {
  amountSats: number;
  destination: string;
  customRecords: Readonly<Record<string, string>>;
};

export type AlbyKeysendPaymentResult = {
  amountSats: number | null;
  destination: string | null;
  feeSats: number | null;
  paymentHash: string | null;
  paymentPreimage: string | null;
  /**
   * Per-payment message. Null when a payment object is present and the wallet sent no error.
   * `unexpected_result` when the element is neither a payment nor an error message.
   */
  errorMessage: string | null;
};

export type AlbyInvoicePaymentResult = {
  amountSats: number;
  destination: string;
  feeSats: number;
  paymentHash: string;
  paymentPreimage: string;
};

export function isAlbyConfigured(): boolean {
  return getMobileConfig().isV4vEnabled;
}

export function getAlbyAccountSnapshot(): AlbyAccountSnapshot | null {
  return null;
}

export function subscribeAlbyConnection(_listener: () => void): () => void {
  return () => undefined;
}

export function loadAlbyConnection(): Promise<void> {
  return Promise.resolve();
}

export function connectAlby(): Promise<AlbyConnectResult> {
  return Promise.resolve({ status: 'failed' });
}

export function disconnectAlby(): Promise<void> {
  return Promise.resolve();
}

export function refreshAlbyAccount(): Promise<AlbyAccountSnapshot | null> {
  return Promise.resolve(null);
}

export async function payAlbyInvoice(_invoice: string): Promise<AlbyInvoicePaymentResult> {
  throw new AlbyProviderError('not_connected', null);
}

export async function sendAlbyKeysends(
  _payments: readonly AlbyKeysendPayment[]
): Promise<readonly AlbyKeysendPaymentResult[]> {
  throw new AlbyProviderError('not_connected', null);
}

export function isAlbyOAuthCallbackPath(_path: string): boolean {
  return false;
}

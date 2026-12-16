import { attachProviderFailure, buildProviderErrorMessage } from '@podverse/v4v-helpers';

import { bolt11InvoiceRefusalMessage, checkBolt11InvoicePayable } from './bolt11Invoice.js';
import type { BoostPaymentProvider } from './boostPaymentProvider.js';
import type { LnurlpDetailsResponse } from './lnurlp.js';
import { fetchLnurlDetails, fetchLnurlInvoice } from './lnurlp.js';
import { sha256Bytes } from './sha256.js';

/** A wallet reported success without a preimage that matches the invoice. */
export const PAYMENT_UNVERIFIED_CODE = 'payment_unverified';

const PAYMENT_UNVERIFIED_MESSAGE = 'The payment could not be verified.';
const PREIMAGE_HEX = /^[0-9a-fA-F]{64}$/;

/**
 * An invoice payment is proven when the wallet returns a preimage. A keysend is only what the
 * wallet reported: the sender chooses that preimage, so it is not proof.
 */
export type LightningPaymentProof =
  { method: 'invoice'; verified: true } | { method: 'keysend'; verified: false };

const paymentUnverifiedError = (): Error => {
  const error = new Error(PAYMENT_UNVERIFIED_MESSAGE);
  Object.defineProperty(error, 'code', {
    value: PAYMENT_UNVERIFIED_CODE,
    enumerable: true,
    writable: false,
  });
  return error;
};

const hexTo32Bytes = (hex: string): Uint8Array | null => {
  if (!PREIMAGE_HEX.test(hex)) {
    return null;
  }
  const bytes = new Uint8Array(32);
  for (let i = 0; i < 32; i += 1) {
    const byte = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    if (!Number.isInteger(byte)) {
      return null;
    }
    bytes[i] = byte;
  }
  return bytes;
};

/** True when both digests are 32 bytes and equal. Does not return on the first differing byte. */
const same32Bytes = (left: Uint8Array, right: Uint8Array): boolean => {
  if (left.length !== 32 || right.length !== 32) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < 32; i += 1) {
    diff |= (left[i] ?? 0) ^ (right[i] ?? 0);
  }
  return diff === 0;
};

/**
 * SHA-256 of the 32 preimage bytes equals the invoice payment hash. The wallet sends those
 * bytes as hex. A missing or malformed preimage does not match.
 */
const invoicePreimageProvesPayment = (preimage: string, paymentHashHex: string): boolean => {
  const preimageBytes = hexTo32Bytes(preimage);
  const paymentHash = hexTo32Bytes(paymentHashHex);
  if (preimageBytes === null || paymentHash === null) {
    return false;
  }
  return same32Bytes(sha256Bytes(preimageBytes), paymentHash);
};

export type SendLnaddressPaymentParams = {
  recipientAddress: string;
  amountMsat: number;
  desc: string | null;
  provider: BoostPaymentProvider;
  /** Called after each failed invoice attempt (1-based) with the error message for that attempt. */
  onAttemptFailed?: (attemptNumber: number, message: string) => void;
};

export type SendKeysendPaymentParams = {
  destination: string;
  amountSats: number;
  customRecords?: Record<string, string>;
  provider: BoostPaymentProvider;
};

export const getLnurlComment = (
  details: LnurlpDetailsResponse,
  desc: string | null
): string | undefined => {
  if (!desc) {
    return undefined;
  }
  if (details.commentAllowed === undefined) {
    return undefined;
  }
  return desc.length <= details.commentAllowed ? desc : undefined;
};

const stepLabelFor = (step: 'details' | 'invoice'): string =>
  step === 'details' ? 'LNURL details' : 'LNURL invoice';

export const sendLnaddressPayment = async ({
  recipientAddress,
  amountMsat,
  desc,
  provider,
  onAttemptFailed,
}: SendLnaddressPaymentParams): Promise<LightningPaymentProof> => {
  const detailsResult = await fetchLnurlDetails({ lnurlOrAddress: recipientAddress });
  if (!detailsResult.ok) {
    const msg = buildProviderErrorMessage(detailsResult.failure, stepLabelFor('details'));
    const err = new Error(msg);
    attachProviderFailure(err, detailsResult.failure);
    throw err;
  }
  const lnurlDetails = detailsResult.data;
  if (amountMsat < lnurlDetails.minSendable || amountMsat > lnurlDetails.maxSendable) {
    throw new Error('Payment amount outside LNURL limits.');
  }
  const comment = getLnurlComment(lnurlDetails, desc);
  const invoiceResult = await fetchLnurlInvoice(
    { lnurlOrAddress: recipientAddress, amountMsat, comment, onAttemptFailed },
    lnurlDetails
  );
  if (!invoiceResult.ok) {
    const msg = buildProviderErrorMessage(invoiceResult.failure, stepLabelFor('invoice'));
    const err = new Error(msg);
    attachProviderFailure(err, invoiceResult.failure);
    throw err;
  }
  const invoice = invoiceResult.data;
  if (!invoice?.pr) {
    throw new Error('Unable to fetch LNURL invoice.');
  }
  const invoiceCheck = checkBolt11InvoicePayable({
    invoice: invoice.pr,
    amountMsat,
    nowMs: Date.now(),
  });
  if (!invoiceCheck.ok) {
    throw new Error(bolt11InvoiceRefusalMessage(invoiceCheck.reason));
  }
  const preimage = await provider.payInvoice(invoice.pr);
  if (!invoicePreimageProvesPayment(preimage, invoiceCheck.paymentHash)) {
    throw paymentUnverifiedError();
  }
  return { method: 'invoice', verified: true };
};

export const sendKeysendPayment = async ({
  destination,
  amountSats,
  customRecords,
  provider,
}: SendKeysendPaymentParams): Promise<LightningPaymentProof> => {
  await provider.keysend({
    destination,
    amountSats,
    customRecords,
  });
  return { method: 'keysend', verified: false };
};

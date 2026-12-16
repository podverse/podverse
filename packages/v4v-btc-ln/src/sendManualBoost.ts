import { sortRecipientsBySplitDescending } from '@podverse/v4v-helpers';

import {
  buildBlip10Metadata,
  buildBlipMessage,
  buildCustomRecords,
  serializeBlip10Metadata,
} from './blip10.js';
import type { BoostPaymentProvider } from './boostPaymentProvider.js';
import type { LightningPaymentProof } from './payments.js';
import { sendKeysendPayment, sendLnaddressPayment } from './payments.js';

const MANUAL_BOOST_ACTION = 'boost';

export type BoostRecipientPaymentMethod = 'lnaddress_invoice' | 'node_keysend';

/**
 * `lightning` + `lnaddress` is an invoice. `lightning` + `node` is keysend.
 * Anything else is unpaid. The value-block method attribute is not an input.
 */
export const boostRecipientPaymentMethod = (
  valueType: string,
  recipientType: string | null
): BoostRecipientPaymentMethod | null => {
  if (valueType !== 'lightning') {
    return null;
  }
  if (recipientType === 'lnaddress') {
    return 'lnaddress_invoice';
  }
  if (recipientType === 'node') {
    return 'node_keysend';
  }
  return null;
};

export type ManualBoostRecipientInput = {
  id: string;
  valueType: string;
  recipientType: string | null;
  address: string;
  name: string | null;
  customKey: string | null;
  customValue: string | null;
  normalizedSplit: number;
  split: number;
  finalAmountSats: number;
};

export type ManualBoostRecipientEvent =
  | { type: 'paying'; id: string }
  | { type: 'attempt_failed'; id: string; attemptNumber: number; message: string }
  | { type: 'success'; id: string }
  | { type: 'failed'; id: string; error: unknown };

export type SendManualBoostParams = {
  provider: BoostPaymentProvider;
  recipients: ManualBoostRecipientInput[];
  /** LNURL comment. Null on the no-MetaBoost path. */
  paymentDescription: string | null;
  message: string;
  senderName: string;
  allowBlipFallback: boolean;
  appName: string;
  feedGuid?: string;
  feedTitle?: string;
  itemGuid?: string;
  itemTitle?: string;
  onRecipientEvent: (event: ManualBoostRecipientEvent) => void;
};

export type SendManualBoostResult = {
  anyRecipientFailed: boolean;
  /**
   * First recipient in input order among finalAmountSats > 0 with the greatest split.
   * Null when every amount is 0.
   */
  largestSplitRecipientId: string | null;
  largestSplitSucceeded: boolean;
  /**
   * How the largest split was paid, when that payment succeeded. An invoice payment matched
   * the preimage to the invoice. A keysend is only what the wallet reported. Null when the
   * largest split did not succeed.
   */
  largestSplitPayment: LightningPaymentProof | null;
  totalMsat: number;
};

/**
 * A boost record may be posted when the largest split was a verified invoice payment or a
 * keysend the wallet reported. An unverified invoice is not a payment.
 */
export const boostPaymentMayBeRecorded = (result: SendManualBoostResult): boolean => {
  if (!result.largestSplitSucceeded) {
    return false;
  }
  const payment = result.largestSplitPayment;
  if (payment === null) {
    return false;
  }
  switch (payment.method) {
    case 'invoice':
      return payment.verified;
    case 'keysend':
      return true;
    default: {
      const unexpected: never = payment;
      return unexpected;
    }
  }
};

const splitKey = (recipient: ManualBoostRecipientInput): number =>
  recipient.normalizedSplit ?? recipient.split;

const findLargestSplitRecipientId = (recipients: ManualBoostRecipientInput[]): string | null => {
  let largest: ManualBoostRecipientInput | null = null;
  for (const recipient of recipients) {
    if (recipient.finalAmountSats <= 0) {
      continue;
    }
    if (largest === null || splitKey(recipient) > splitKey(largest)) {
      largest = recipient;
    }
  }
  return largest === null ? null : largest.id;
};

const sumPositiveFinalAmountSats = (recipients: ManualBoostRecipientInput[]): number =>
  recipients.reduce((sum, recipient) => {
    if (recipient.finalAmountSats <= 0) {
      return sum;
    }
    return sum + recipient.finalAmountSats;
  }, 0);

const buildNodeKeysendCustomRecords = (
  recipient: ManualBoostRecipientInput,
  params: SendManualBoostParams,
  totalMsat: number
): Record<string, string> | undefined => {
  const shouldIncludeBlip = params.paymentDescription !== null || params.allowBlipFallback;
  const blipMessage = buildBlipMessage(
    params.paymentDescription,
    params.allowBlipFallback,
    params.message
  );
  const senderNameForRecord = params.senderName.trim();
  const amountMsat = Math.max(0, Math.round(recipient.finalAmountSats * 1000));
  const blipPayload = shouldIncludeBlip
    ? serializeBlip10Metadata(
        buildBlip10Metadata({
          action: MANUAL_BOOST_ACTION,
          value_msat_total: totalMsat,
          value_msat: amountMsat,
          app_name: params.appName,
          sender_name: senderNameForRecord,
          message: blipMessage,
          guid: params.feedGuid,
          podcast: params.feedTitle,
          episode: params.itemTitle,
          episode_guid: params.itemGuid,
          name: recipient.name ?? undefined,
        })
      )
    : null;
  return buildCustomRecords(blipPayload, recipient.customKey, recipient.customValue);
};

export const sendManualBoost = async (
  params: SendManualBoostParams
): Promise<SendManualBoostResult> => {
  const { provider, recipients, paymentDescription, onRecipientEvent } = params;
  const totalMsat = Math.max(0, Math.round(sumPositiveFinalAmountSats(recipients) * 1000));
  const largestSplitRecipientId = findLargestSplitRecipientId(recipients);
  const orderedRecipients = sortRecipientsBySplitDescending(
    recipients
      .filter((recipient) => recipient.finalAmountSats > 0)
      .map((recipient) => ({
        ...recipient,
        normalized_split: recipient.normalizedSplit,
        split: recipient.split,
      }))
  );

  let anyRecipientFailed = false;
  let largestSplitSucceeded = false;
  let largestSplitPayment: LightningPaymentProof | null = null;

  for (const recipient of orderedRecipients) {
    try {
      const method = boostRecipientPaymentMethod(recipient.valueType, recipient.recipientType);
      let payment: LightningPaymentProof;
      if (method === 'lnaddress_invoice') {
        onRecipientEvent({ type: 'paying', id: recipient.id });
        payment = await sendLnaddressPayment({
          recipientAddress: recipient.address,
          amountMsat: Math.max(0, Math.round(recipient.finalAmountSats * 1000)),
          desc: paymentDescription,
          provider,
          onAttemptFailed: (attemptNumber, attemptMessage) => {
            onRecipientEvent({
              type: 'attempt_failed',
              id: recipient.id,
              attemptNumber,
              message: attemptMessage,
            });
          },
        });
      } else if (method === 'node_keysend') {
        onRecipientEvent({ type: 'paying', id: recipient.id });
        payment = await sendKeysendPayment({
          destination: recipient.address,
          amountSats: Math.max(0, Math.round(recipient.finalAmountSats)),
          customRecords: buildNodeKeysendCustomRecords(recipient, params, totalMsat),
          provider,
        });
      } else {
        throw new Error('Unsupported recipient type.');
      }
      onRecipientEvent({ type: 'success', id: recipient.id });
      if (recipient.id === largestSplitRecipientId) {
        largestSplitSucceeded = true;
        largestSplitPayment = payment;
      }
    } catch (error) {
      anyRecipientFailed = true;
      onRecipientEvent({ type: 'failed', id: recipient.id, error });
    }
  }

  return {
    anyRecipientFailed,
    largestSplitRecipientId,
    largestSplitSucceeded,
    largestSplitPayment,
    totalMsat,
  };
};

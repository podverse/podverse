/**
 * The Lightning payment provider for a connected Nostr Wallet Connect (NIP-47) wallet. It pays only
 * when `sendManualBoost` calls it: `payInvoice` sends `pay_invoice` and returns the preimage
 * from that result, and `keysend` sends `pay_keysend` with the boost records.
 *
 * One client per pay call, closed before the call settles. An overlapping call is refused without
 * reaching the wallet. A wallet error that means the listener must act in the wallet latches the
 * provider, so later recipients fail without asking the wallet again.
 *
 * No `amount` goes on `pay_invoice` and no budget is kept here: the wallet's own spending limit
 * applies. No thrown message, and nothing passed to `onWalletFailure`, carries the secret, the
 * wallet key, the invoice, the preimage, the destination, or an amount.
 */
import { Nip47WalletError, NWCClient } from '@getalby/sdk/nwc';

import type { BoostPaymentCapability, BoostPaymentReconnectReason } from '@podverse/v4v-helpers';

import type { BoostKeysendPayment, BoostPaymentProvider } from './boostPaymentProvider.js';
import { paymentPreimageFromWalletResult } from './boostPaymentProvider.js';
import type { NwcTlvRecord } from './nwcKeysendTlv.js';
import { nwcKeysendTlvRecords } from './nwcKeysendTlv.js';

export type NwcPayClient = {
  payInvoice: (request: { invoice: string }) => Promise<unknown>;
  payKeysend: (request: {
    amount: number;
    pubkey: string;
    tlv_records: NwcTlvRecord[];
  }) => Promise<unknown>;
  close: () => void;
};

export type NwcPaymentConnection = {
  walletPubkey: string;
  secret: string;
  relays: readonly string[];
  capabilities: readonly BoostPaymentCapability[];
};

export type NwcPayClientFactory = (options: {
  relayUrls: string[];
  walletPubkey: string;
  secret: string;
}) => NwcPayClient;

const HEX_64_PATTERN = /^[0-9a-fA-F]{64}$/;
const MSATS_PER_SAT = 1000;

const KEYSEND_UNAVAILABLE_MESSAGE = 'NWC keysend is not available.';
const PAYMENT_FAILED_MESSAGE = 'The wallet could not complete this payment.';

const RECONNECT_MESSAGES: Record<BoostPaymentReconnectReason, string> = {
  revoked: 'The wallet refused this connection.',
  budget_exhausted: 'The wallet spending limit was reached.',
  expired: 'The wallet connection expired.',
  permission_denied: 'The wallet did not allow this payment.',
  credential_unreadable: PAYMENT_FAILED_MESSAGE,
};

const createNwcPayClient: NwcPayClientFactory = (options) => {
  const client = new NWCClient(options);
  return {
    payInvoice: (request) => client.payInvoice(request),
    payKeysend: (request) => client.payKeysend(request),
    close: () => {
      client.close();
    },
  };
};

const closeQuietly = (client: NwcPayClient | null): void => {
  if (client === null) {
    return;
  }
  try {
    client.close();
  } catch {
    // The relay pool may already be closed; the payment outcome stands.
  }
};

const isPositiveMsatAmount = (amountSats: number): boolean =>
  Number.isSafeInteger(amountSats) &&
  amountSats > 0 &&
  Number.isSafeInteger(amountSats * MSATS_PER_SAT);

/**
 * Null, without creating a client, when the wallet key or secret is not 64 hex, there is no relay,
 * or the connection offers neither invoice nor keysend. `onWalletFailure` receives only the NIP-47
 * error code and returns the reconnect reason it applied, or null when the next recipient may pay.
 */
export const createNwcPaymentProvider = (
  connection: NwcPaymentConnection,
  onWalletFailure: (code: string) => BoostPaymentReconnectReason | null,
  createClient: NwcPayClientFactory = createNwcPayClient
): BoostPaymentProvider | null => {
  const { walletPubkey, secret } = connection;
  const relayUrls = [...connection.relays];
  const canPayInvoice = connection.capabilities.includes('invoice');
  const canKeysend = connection.capabilities.includes('keysend');
  if (
    !HEX_64_PATTERN.test(walletPubkey) ||
    !HEX_64_PATTERN.test(secret) ||
    relayUrls.length === 0 ||
    (!canPayInvoice && !canKeysend)
  ) {
    return null;
  }

  let inFlight = false;
  let latchedMessage: string | null = null;

  const messageForWalletError = (code: string): string => {
    let reason: BoostPaymentReconnectReason | null;
    try {
      reason = onWalletFailure(code);
    } catch {
      reason = null;
    }
    if (reason === null) {
      return PAYMENT_FAILED_MESSAGE;
    }
    latchedMessage = RECONNECT_MESSAGES[reason];
    return latchedMessage;
  };

  /** Runs one wallet request on its own client. The caller has already set `inFlight`. */
  const pay = async (request: (client: NwcPayClient) => Promise<unknown>): Promise<unknown> => {
    let client: NwcPayClient | null = null;
    let failure: { error: unknown } | null = null;
    let result: unknown = undefined;
    try {
      client = createClient({ relayUrls: [...relayUrls], walletPubkey, secret });
      result = await request(client);
    } catch (error) {
      failure = { error };
    } finally {
      closeQuietly(client);
      inFlight = false;
    }
    if (failure === null) {
      return result;
    }
    if (failure.error instanceof Nip47WalletError) {
      throw new Error(messageForWalletError(failure.error.code));
    }
    throw new Error(PAYMENT_FAILED_MESSAGE);
  };

  const payInvoice = async (invoice: string): Promise<string> => {
    if (latchedMessage !== null) {
      throw new Error(latchedMessage);
    }
    if (!canPayInvoice || inFlight) {
      throw new Error(PAYMENT_FAILED_MESSAGE);
    }
    inFlight = true;
    const result = await pay((client) => client.payInvoice({ invoice }));
    return paymentPreimageFromWalletResult(result);
  };

  const keysend = async ({
    destination,
    amountSats,
    customRecords,
  }: BoostKeysendPayment): Promise<void> => {
    if (latchedMessage !== null) {
      throw new Error(latchedMessage);
    }
    if (!canKeysend) {
      throw new Error(KEYSEND_UNAVAILABLE_MESSAGE);
    }
    if (inFlight || !isPositiveMsatAmount(amountSats)) {
      throw new Error(PAYMENT_FAILED_MESSAGE);
    }
    if (typeof destination !== 'string' || destination === '') {
      throw new Error(PAYMENT_FAILED_MESSAGE);
    }
    const tlv = nwcKeysendTlvRecords(customRecords);
    if (!tlv.ok) {
      throw new Error(PAYMENT_FAILED_MESSAGE);
    }
    inFlight = true;
    await pay((client) =>
      client.payKeysend({
        amount: amountSats * MSATS_PER_SAT,
        pubkey: destination,
        tlv_records: tlv.records,
      })
    );
  };

  return { payInvoice, keysend };
};

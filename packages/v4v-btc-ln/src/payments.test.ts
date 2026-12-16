import type { MockInstance } from 'vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  TEST_BOLT11_AMOUNT_MSAT,
  TEST_BOLT11_TIMESTAMP_MS,
  TEST_INVOICE,
  TEST_PREIMAGE,
} from './bolt11Invoice.fixture.js';
import type { BoostKeysendPayment, BoostPaymentProvider } from './boostPaymentProvider.js';
import { PAYMENT_UNVERIFIED_CODE, sendKeysendPayment, sendLnaddressPayment } from './payments.js';

const WRONG_PREIMAGE = '22'.repeat(32);

const { request, callbackData } = vi.hoisted(() => {
  const callbackData: { current: unknown } = { current: null };
  const request = vi.fn(async (url: string) => {
    if (url.includes('/.well-known/lnurlp/')) {
      return {
        status: 200,
        data: {
          callback: 'https://ln.example/callback',
          maxSendable: 100000000000,
          minSendable: 1000,
          metadata: '[]',
          tag: 'payRequest',
        },
      };
    }
    return { status: 200, data: callbackData.current };
  });
  return { request, callbackData };
});

vi.mock('@podverse/helpers-requests', async () => ({
  ...(await vi.importActual('@podverse/helpers-requests')),
  request,
}));

const createProvider = (preimage = TEST_PREIMAGE) => {
  const payInvoice = vi.fn(async (_invoice: string) => preimage);
  const keysend = vi.fn(async (_payment: BoostKeysendPayment) => undefined);
  const provider: BoostPaymentProvider = { payInvoice, keysend };
  return { provider, payInvoice, keysend };
};

const errorText = (error: unknown): string => {
  if (!(error instanceof Error)) {
    return String(error);
  }
  const code = 'code' in error ? error.code : '';
  return `${error.message} ${typeof code === 'string' ? code : ''}`;
};

const expectUnverified = async (preimage: string): Promise<void> => {
  const { provider, payInvoice } = createProvider(preimage);
  const error = await pay(TEST_BOLT11_AMOUNT_MSAT, provider).then(
    () => null,
    (caught: unknown) => caught
  );
  expect(payInvoice).toHaveBeenCalledTimes(1);
  expect(error).toBeInstanceOf(Error);
  if (!(error instanceof Error) || !('code' in error)) {
    throw new Error('expected payment_unverified');
  }
  expect(error.code).toBe(PAYMENT_UNVERIFIED_CODE);
  expect(error.message).toBe('The payment could not be verified.');
  const text = errorText(error);
  expect(text).not.toMatch(/\b[0-9a-f]{16,}\b/i);
  if (preimage !== '') {
    expect(text).not.toContain(preimage);
  }
  expect(text).not.toContain(TEST_INVOICE);
  expect(text).not.toContain('lnbc');
};

const pay = (amountMsat: number, provider: BoostPaymentProvider) =>
  sendLnaddressPayment({
    recipientAddress: 'ada@ln.example',
    amountMsat,
    desc: null,
    provider,
  });

describe('sendLnaddressPayment', () => {
  let dateNow: MockInstance<() => number>;

  beforeEach(() => {
    request.mockClear();
    callbackData.current = { pr: TEST_INVOICE, routes: [] };
    dateNow = vi.spyOn(Date, 'now').mockReturnValue(TEST_BOLT11_TIMESTAMP_MS);
  });

  afterEach(() => {
    dateNow.mockRestore();
  });

  it('pays the invoice once when the preimage matches the payment hash', async () => {
    const { provider, payInvoice } = createProvider();

    await expect(pay(TEST_BOLT11_AMOUNT_MSAT, provider)).resolves.toEqual({
      method: 'invoice',
      verified: true,
    });

    expect(payInvoice).toHaveBeenCalledTimes(1);
    expect(payInvoice).toHaveBeenCalledWith(TEST_INVOICE);
  });

  it('accepts the same preimage in uppercase hex', async () => {
    const { provider } = createProvider(TEST_PREIMAGE.toUpperCase());

    await expect(pay(TEST_BOLT11_AMOUNT_MSAT, provider)).resolves.toEqual({
      method: 'invoice',
      verified: true,
    });
  });

  it('rejects a wrong, missing, or malformed preimage without echoing hex', async () => {
    await expectUnverified(WRONG_PREIMAGE);
    await expectUnverified('');
    await expectUnverified('zz');
    await expectUnverified(TEST_PREIMAGE.slice(0, 63));
    await expectUnverified(`0x${TEST_PREIMAGE}`);
  });

  it('does not pay an invoice for a different amount inside the LNURL limits', async () => {
    const { provider, payInvoice } = createProvider();

    await expect(pay(1000, provider)).rejects.toThrow(
      'Lightning invoice amount does not match the payment.'
    );
    expect(payInvoice).not.toHaveBeenCalled();
  });

  it('does not pay an expired invoice', async () => {
    dateNow.mockReturnValue(TEST_BOLT11_TIMESTAMP_MS + 60 * 1000);
    const { provider, payInvoice } = createProvider();

    await expect(pay(TEST_BOLT11_AMOUNT_MSAT, provider)).rejects.toThrow(
      'Lightning invoice has expired.'
    );
    expect(payInvoice).not.toHaveBeenCalled();
  });

  it('does not pay an invoice it cannot read', async () => {
    callbackData.current = { pr: 'lnbc1test', routes: [] };
    const { provider, payInvoice } = createProvider();

    await expect(pay(TEST_BOLT11_AMOUNT_MSAT, provider)).rejects.toThrow(
      'Lightning invoice could not be read.'
    );
    expect(payInvoice).not.toHaveBeenCalled();
  });

  it('still reports a missing invoice before reading it', async () => {
    callbackData.current = { pr: '', routes: [] };
    const { provider, payInvoice } = createProvider();

    await expect(pay(TEST_BOLT11_AMOUNT_MSAT, provider)).rejects.toThrow(
      'Unable to fetch LNURL invoice.'
    );
    expect(payInvoice).not.toHaveBeenCalled();
  });
});

describe('sendKeysendPayment', () => {
  it('reports the wallet result with verified false', async () => {
    const { provider, keysend } = createProvider();

    await expect(
      sendKeysendPayment({
        destination: '03abc',
        amountSats: 1,
        provider,
      })
    ).resolves.toEqual({ method: 'keysend', verified: false });
    expect(keysend).toHaveBeenCalledTimes(1);
  });
});

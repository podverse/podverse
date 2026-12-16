import { Nip47WalletError } from '@getalby/sdk/nwc';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { BoostPaymentCapability, BoostPaymentReconnectReason } from '@podverse/v4v-helpers';

import type { BoostPaymentProvider } from './boostPaymentProvider.js';
import type { NwcPayClient, NwcPaymentConnection } from './nwcPaymentProvider.js';
import { createNwcPaymentProvider } from './nwcPaymentProvider.js';

const SECRET = 'a'.repeat(64);
const WALLET_PUBKEY = 'b'.repeat(64);
const RELAYS = ['wss://relay.example/v1'];
const CONNECTION_URI = `nostr+walletconnect://${WALLET_PUBKEY}?relay=${encodeURIComponent(
  RELAYS[0] ?? ''
)}&secret=${SECRET}`;

const PAYMENT_FAILED = 'The wallet could not complete this payment.';
const KEYSEND_UNAVAILABLE = 'NWC keysend is not available.';
const SPENDING_LIMIT = 'The wallet spending limit was reached.';

/** The reason `nwcReconnectReason` returns for each code, so the approval module stays out. */
const RECONNECT_REASONS: Record<string, BoostPaymentReconnectReason> = {
  UNAUTHORIZED: 'revoked',
  NOT_FOUND: 'revoked',
  QUOTA_EXCEEDED: 'budget_exhausted',
  RATE_LIMITED: 'budget_exhausted',
  EXPIRED: 'expired',
  RESTRICTED: 'permission_denied',
};

const reconnectReason = (code: string): BoostPaymentReconnectReason | null =>
  RECONNECT_REASONS[code] ?? null;

type SetupOptions = {
  capabilities?: readonly BoostPaymentCapability[];
  connection?: Partial<NwcPaymentConnection>;
  payInvoice?: NwcPayClient['payInvoice'];
  payKeysend?: NwcPayClient['payKeysend'];
  close?: NwcPayClient['close'];
};

const setup = (options: SetupOptions = {}) => {
  const client = {
    payInvoice: vi.fn<NwcPayClient['payInvoice']>(
      options.payInvoice ?? (async () => ({ preimage: 'c'.repeat(64) }))
    ),
    payKeysend: vi.fn<NwcPayClient['payKeysend']>(
      options.payKeysend ?? (async () => ({ preimage: 'c'.repeat(64) }))
    ),
    close: vi.fn<NwcPayClient['close']>(options.close ?? (() => undefined)),
  };
  const createClient = vi.fn(() => client);
  const onWalletFailure = vi.fn(reconnectReason);
  const provider = createNwcPaymentProvider(
    {
      walletPubkey: WALLET_PUBKEY,
      secret: SECRET,
      relays: RELAYS,
      capabilities: options.capabilities ?? ['invoice', 'keysend'],
      ...options.connection,
    },
    onWalletFailure,
    createClient
  );
  return { provider, client, createClient, onWalletFailure };
};

const requireProvider = (provider: BoostPaymentProvider | null): BoostPaymentProvider => {
  if (provider === null) {
    throw new Error('Expected a payment provider.');
  }
  return provider;
};

const messageOf = async (promise: Promise<unknown>): Promise<string> => {
  try {
    await promise;
  } catch (error) {
    if (error instanceof Error) {
      return error.message;
    }
    throw new Error('Expected an Error rejection.', { cause: error });
  }
  throw new Error('Expected a rejection.');
};

const deferred = () => {
  let resolve: (value: unknown) => void = () => undefined;
  const promise = new Promise<unknown>((settle) => {
    resolve = settle;
  });
  return { promise, resolve };
};

const BOOST_KEYSEND = {
  destination: '02abc',
  amountSats: 3,
  customRecords: { '7629169': 'thanks' },
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('createNwcPaymentProvider connection checks', () => {
  it.each<[string, Partial<NwcPaymentConnection>]>([
    ['a short secret', { secret: 'a'.repeat(63) }],
    ['a secret that is not hex', { secret: 'z'.repeat(64) }],
    ['a wallet key that is not 64 hex', { walletPubkey: 'b'.repeat(65) }],
    ['an empty relay list', { relays: [] }],
    ['no capabilities', { capabilities: [] }],
  ])('returns null for %s without creating a client', (_label, connection) => {
    const t = setup({ connection });

    expect(t.provider).toBeNull();
    expect(t.createClient).not.toHaveBeenCalled();
  });
});

describe('createNwcPaymentProvider invoice-only wallet', () => {
  it('pays the invoice string alone and refuses keysend', async () => {
    const t = setup({ capabilities: ['invoice'] });
    const provider = requireProvider(t.provider);

    await provider.payInvoice('lnbc1example');

    expect(t.createClient).toHaveBeenCalledWith({
      relayUrls: RELAYS,
      walletPubkey: WALLET_PUBKEY,
      secret: SECRET,
    });
    expect(t.client.payInvoice).toHaveBeenCalledTimes(1);
    expect(t.client.payInvoice.mock.calls[0]?.[0]).toStrictEqual({ invoice: 'lnbc1example' });

    expect(await messageOf(provider.keysend(BOOST_KEYSEND))).toBe(KEYSEND_UNAVAILABLE);
    expect(t.client.payKeysend).not.toHaveBeenCalled();
    expect(t.createClient).toHaveBeenCalledTimes(1);
    expect(t.onWalletFailure).not.toHaveBeenCalled();
  });
});

describe('createNwcPaymentProvider keysend', () => {
  it('refuses an invoice on a keysend-only wallet without a client', async () => {
    const t = setup({ capabilities: ['keysend'] });

    expect(await messageOf(requireProvider(t.provider).payInvoice('lnbc1example'))).toBe(
      PAYMENT_FAILED
    );
    expect(t.createClient).not.toHaveBeenCalled();
  });

  it('sends msats, the destination, and the boost record as UTF-8 hex', async () => {
    const t = setup({ capabilities: ['keysend'] });

    await requireProvider(t.provider).keysend(BOOST_KEYSEND);

    expect(t.client.payKeysend).toHaveBeenCalledTimes(1);
    const request = t.client.payKeysend.mock.calls[0]?.[0];
    expect(request).toStrictEqual({
      amount: 3000,
      pubkey: '02abc',
      tlv_records: [{ type: 7629169, value: '7468616e6b73' }],
    });
    expect(request !== undefined && 'preimage' in request).toBe(false);
  });

  it('always includes tlv_records, even when there are none', async () => {
    const t = setup();

    await requireProvider(t.provider).keysend({ destination: '02abc', amountSats: 1 });

    expect(t.client.payKeysend.mock.calls[0]?.[0]).toStrictEqual({
      amount: 1000,
      pubkey: '02abc',
      tlv_records: [],
    });
  });

  it.each([0, 1.5, Number.MAX_SAFE_INTEGER])(
    'refuses amountSats %s without a client',
    async (amountSats) => {
      const t = setup();

      expect(
        await messageOf(requireProvider(t.provider).keysend({ ...BOOST_KEYSEND, amountSats }))
      ).toBe(PAYMENT_FAILED);
      expect(t.client.payKeysend).not.toHaveBeenCalled();
      expect(t.createClient).not.toHaveBeenCalled();
    }
  );

  it('refuses a TLV key that is not a decimal type without a client', async () => {
    const t = setup();

    expect(
      await messageOf(
        requireProvider(t.provider).keysend({ ...BOOST_KEYSEND, customRecords: { nope: 'x' } })
      )
    ).toBe(PAYMENT_FAILED);
    expect(t.client.payKeysend).not.toHaveBeenCalled();
  });

  it('refuses an empty destination without a client', async () => {
    const t = setup();

    expect(
      await messageOf(requireProvider(t.provider).keysend({ ...BOOST_KEYSEND, destination: '' }))
    ).toBe(PAYMENT_FAILED);
    expect(t.createClient).not.toHaveBeenCalled();
  });
});

describe('createNwcPaymentProvider overlapping calls', () => {
  it('refuses a second pay while one is in flight, then pays again after it settles', async () => {
    const pending = deferred();
    const t = setup({ payInvoice: () => pending.promise });
    const provider = requireProvider(t.provider);

    const first = provider.payInvoice('lnbc1first');
    expect(await messageOf(provider.payInvoice('lnbc1second'))).toBe(PAYMENT_FAILED);
    expect(await messageOf(provider.keysend(BOOST_KEYSEND))).toBe(PAYMENT_FAILED);
    expect(t.createClient).toHaveBeenCalledTimes(1);
    expect(t.client.payInvoice).toHaveBeenCalledTimes(1);
    expect(t.client.payKeysend).not.toHaveBeenCalled();

    pending.resolve({ preimage: 'c'.repeat(64) });
    await first;

    t.client.payInvoice.mockImplementation(async () => ({ preimage: 'c'.repeat(64) }));
    await provider.payInvoice('lnbc1third');
    expect(t.client.payInvoice).toHaveBeenCalledTimes(2);
    expect(t.createClient).toHaveBeenCalledTimes(2);
  });
});

describe('createNwcPaymentProvider preimage', () => {
  it('returns the pay_invoice preimage and an empty string when it is missing', async () => {
    const t = setup();
    const provider = requireProvider(t.provider);

    await expect(provider.payInvoice('lnbc1example')).resolves.toBe('c'.repeat(64));

    t.client.payInvoice.mockResolvedValueOnce({});
    await expect(provider.payInvoice('lnbc1example')).resolves.toBe('');

    t.client.payInvoice.mockResolvedValueOnce({ preimage: 12 });
    await expect(provider.payInvoice('lnbc1example')).resolves.toBe('');
  });
});

describe('createNwcPaymentProvider client lifetime', () => {
  it('closes the client after a success and after a wallet error', async () => {
    const t = setup();
    const provider = requireProvider(t.provider);

    await provider.payInvoice('lnbc1example');
    expect(t.client.close).toHaveBeenCalledTimes(1);

    t.client.payKeysend.mockRejectedValueOnce(new Nip47WalletError('nope', 'PAYMENT_FAILED'));
    await messageOf(provider.keysend(BOOST_KEYSEND));
    expect(t.client.close).toHaveBeenCalledTimes(2);
  });

  it('keeps the payment error when close throws', async () => {
    const t = setup({
      payInvoice: async () => {
        throw new Nip47WalletError('limit', 'QUOTA_EXCEEDED');
      },
      close: () => {
        throw new Error('pool already closed');
      },
    });

    expect(await messageOf(requireProvider(t.provider).payInvoice('lnbc1example'))).toBe(
      SPENDING_LIMIT
    );
    expect(t.client.close).toHaveBeenCalledTimes(1);
  });

  it('resolves a paid invoice when close throws', async () => {
    const t = setup({
      close: () => {
        throw new Error('pool already closed');
      },
    });

    await expect(requireProvider(t.provider).payInvoice('lnbc1example')).resolves.toBe(
      'c'.repeat(64)
    );
  });
});

describe('createNwcPaymentProvider wallet errors', () => {
  it('latches QUOTA_EXCEEDED without leaking the connection string', async () => {
    const consoleSpies = [
      vi.spyOn(console, 'log').mockImplementation(() => undefined),
      vi.spyOn(console, 'info').mockImplementation(() => undefined),
      vi.spyOn(console, 'warn').mockImplementation(() => undefined),
      vi.spyOn(console, 'error').mockImplementation(() => undefined),
      vi.spyOn(console, 'debug').mockImplementation(() => undefined),
    ];
    const t = setup({
      payInvoice: async () => {
        throw new Nip47WalletError(CONNECTION_URI, 'QUOTA_EXCEEDED');
      },
    });
    const provider = requireProvider(t.provider);

    const message = await messageOf(provider.payInvoice('lnbc1example'));

    expect(message).toBe(SPENDING_LIMIT);
    expect(t.onWalletFailure).toHaveBeenCalledTimes(1);
    expect(t.onWalletFailure.mock.calls[0]).toEqual(['QUOTA_EXCEEDED']);

    expect(await messageOf(provider.payInvoice('lnbc1example'))).toBe(SPENDING_LIMIT);
    expect(await messageOf(provider.keysend(BOOST_KEYSEND))).toBe(SPENDING_LIMIT);
    expect(t.createClient).toHaveBeenCalledTimes(1);
    expect(t.onWalletFailure).toHaveBeenCalledTimes(1);

    const exposed = JSON.stringify([message, t.onWalletFailure.mock.calls]);
    expect(exposed).not.toContain(SECRET);
    expect(exposed).not.toContain(WALLET_PUBKEY);
    for (const spy of consoleSpies) {
      expect(spy).not.toHaveBeenCalled();
    }
  });

  it.each([
    ['UNAUTHORIZED', 'The wallet refused this connection.'],
    ['NOT_FOUND', 'The wallet refused this connection.'],
    ['EXPIRED', 'The wallet connection expired.'],
    ['RESTRICTED', 'The wallet did not allow this payment.'],
    ['RATE_LIMITED', SPENDING_LIMIT],
  ])('latches %s as %j', async (code, expected) => {
    const t = setup({
      payKeysend: async () => {
        throw new Nip47WalletError(CONNECTION_URI, code);
      },
    });
    const provider = requireProvider(t.provider);

    expect(await messageOf(provider.keysend(BOOST_KEYSEND))).toBe(expected);
    expect(t.onWalletFailure.mock.calls).toEqual([[code]]);
    expect(await messageOf(provider.payInvoice('lnbc1example'))).toBe(expected);
    expect(t.createClient).toHaveBeenCalledTimes(1);
  });

  it('does not latch a wallet error the callback does not map', async () => {
    const t = setup({
      payInvoice: async () => {
        throw new Nip47WalletError('nope', 'PAYMENT_FAILED');
      },
    });
    const provider = requireProvider(t.provider);

    expect(await messageOf(provider.payInvoice('lnbc1example'))).toBe(PAYMENT_FAILED);
    expect(t.onWalletFailure.mock.calls).toEqual([['PAYMENT_FAILED']]);

    expect(await messageOf(provider.payInvoice('lnbc1example'))).toBe(PAYMENT_FAILED);
    expect(t.client.payInvoice).toHaveBeenCalledTimes(2);
    expect(t.createClient).toHaveBeenCalledTimes(2);
  });

  it('does not call the callback for an error that is not a wallet error', async () => {
    const t = setup({
      payInvoice: async () => {
        throw new Error(`relay timeout ${CONNECTION_URI}`);
      },
    });

    const message = await messageOf(requireProvider(t.provider).payInvoice('lnbc1example'));

    expect(message).toBe(PAYMENT_FAILED);
    expect(t.onWalletFailure).not.toHaveBeenCalled();
  });
});

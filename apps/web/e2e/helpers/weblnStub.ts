import type { Page } from '@playwright/test';

export const E2E_WEBLN_ALIAS = 'E2E Wallet';
export const E2E_WEBLN_PUBKEY =
  '02aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
export const E2E_WEBLN_BALANCE = 1234;

export type WeblnStubMode = 'success' | 'failure' | 'partial' | 'retry';

type WeblnStubOptions = {
  failDestination?: string;
  mode: WeblnStubMode;
};

/** Installs a WebLN wallet before the page loads. Probe uses isEnabled and never needs enable. */
export async function installWeblnStub(page: Page, options: WeblnStubOptions): Promise<void> {
  await page.addInitScript(
    ({ alias, balance, failDestination, mode, pubkey }) => {
      const attempts = new Map<string, number>();
      const wallet = {
        enable: async () => {},
        isEnabled: async () => true,
        getInfo: async () => ({
          node: { alias, pubkey },
          methods: ['sendPayment', 'keysend', 'getInfo', 'getBalance', 'isEnabled'],
        }),
        getBalance: async () => ({ balance, currency: 'sats' }),
        sendPayment: async () => ({ preimage: 'aa'.repeat(32) }),
        keysend: async (payment: { destination: string }) => {
          const destination = payment.destination;
          const count = (attempts.get(destination) ?? 0) + 1;
          attempts.set(destination, count);
          if (mode === 'failure') {
            throw new Error('The wallet declined this payment.');
          }
          if (
            mode === 'partial' &&
            failDestination !== undefined &&
            destination === failDestination
          ) {
            throw new Error('The wallet declined this payment.');
          }
          if (mode === 'retry' && count === 1) {
            throw new Error('The wallet declined this payment.');
          }
          return { preimage: 'bb'.repeat(32) };
        },
      };
      Object.defineProperty(window, 'webln', {
        configurable: true,
        value: wallet,
      });
    },
    {
      alias: E2E_WEBLN_ALIAS,
      balance: E2E_WEBLN_BALANCE,
      failDestination: options.failDestination,
      mode: options.mode,
      pubkey: E2E_WEBLN_PUBKEY,
    }
  );
}

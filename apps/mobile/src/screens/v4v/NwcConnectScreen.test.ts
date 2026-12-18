import { describe, expect, it, vi } from 'vitest';

import {
  createNwcBalanceWatch,
  NWC_BALANCE_REFRESH_INTERVAL_MS,
  nwcConnectedBalanceText,
  nwcWalletRefreshOptions,
} from '../../v4v/nwc/nwcBalanceRefresh';
import {
  clearClipboardAfterPastedConnection,
  isNwcConnectionLink,
  NWC_CONNECT_PASTE_FIELD_PROPS,
  reduceNwcPasteField,
} from './nwcConnectPasteField';

const WALLET_KEY = 'b'.repeat(64);
const SECRET = 'a'.repeat(64);
const CONNECTION_LINK =
  `nostr+walletconnect://${WALLET_KEY}?relay=` +
  `${encodeURIComponent('wss://relay.example/v1')}&secret=${SECRET}`;

const PASTED = 'nostr+walletconnect://example';

describe('NWC wallet balance refresh', () => {
  it('skips a focus read that just happened and always reads on a pull', () => {
    expect(nwcWalletRefreshOptions('focus')).toEqual({
      minAgeMs: NWC_BALANCE_REFRESH_INTERVAL_MS,
    });
    expect(nwcWalletRefreshOptions('pull')).toEqual({});
  });

  it('reads when the first screen opens, once per interval, and stops when none are open', () => {
    vi.useFakeTimers();
    const read = vi.fn();
    const watch = createNwcBalanceWatch(read, NWC_BALANCE_REFRESH_INTERVAL_MS);
    const stopFirst = watch.start();
    const stopSecond = watch.start();

    expect(read).toHaveBeenCalledTimes(1);
    expect(read).toHaveBeenCalledWith({ minAgeMs: NWC_BALANCE_REFRESH_INTERVAL_MS });

    vi.advanceTimersByTime(NWC_BALANCE_REFRESH_INTERVAL_MS);
    expect(read).toHaveBeenCalledTimes(2);
    expect(read).toHaveBeenLastCalledWith();

    stopFirst();
    vi.advanceTimersByTime(NWC_BALANCE_REFRESH_INTERVAL_MS);
    expect(read).toHaveBeenCalledTimes(3);

    stopSecond();
    vi.advanceTimersByTime(NWC_BALANCE_REFRESH_INTERVAL_MS);
    expect(read).toHaveBeenCalledTimes(3);
    vi.useRealTimers();
  });

  it('names the connected balance and hides it when the wallet is not connected', () => {
    const unavailable = 'Balance is unavailable right now.';
    const sats = (count: number) => `${count} sats`;
    expect(
      nwcConnectedBalanceText(
        {
          status: 'connected',
          address: null,
          publicKey: null,
          balance: { amount: 21, unit: 'sat' },
          capabilities: [],
          displayName: null,
        },
        unavailable,
        sats
      )
    ).toBe('21 sats');
    expect(
      nwcConnectedBalanceText(
        {
          status: 'connected',
          address: null,
          publicKey: null,
          balance: null,
          capabilities: [],
          displayName: null,
        },
        unavailable,
        sats
      )
    ).toBe(unavailable);
    expect(nwcConnectedBalanceText({ status: 'not_set_up' }, unavailable, sats)).toBeNull();
  });
});

describe('NWC connect paste field', () => {
  it('accepts a Nostr Wallet Connect link and rejects anything else', () => {
    expect(isNwcConnectionLink('', false)).toBe(false);
    expect(isNwcConnectionLink('   ', false)).toBe(false);
    expect(isNwcConnectionLink('https://my.albyhub.com/apps/new', false)).toBe(false);
    expect(isNwcConnectionLink(CONNECTION_LINK, false)).toBe(true);
    expect(isNwcConnectionLink(`  ${CONNECTION_LINK}\n`, false)).toBe(true);
  });

  it('hides the connection in the field and leaves paste available', () => {
    expect(NWC_CONNECT_PASTE_FIELD_PROPS).toEqual({
      autoCapitalize: 'none',
      autoComplete: 'off',
      autoCorrect: false,
      importantForAutofill: 'no',
      secureTextEntry: true,
      spellCheck: false,
      textContentType: 'none',
    });
    expect('contextMenuHidden' in NWC_CONNECT_PASTE_FIELD_PROPS).toBe(false);
  });

  it('empties the field when the screen loses focus, unmounts, or the paste settles', () => {
    expect(reduceNwcPasteField(PASTED, { kind: 'focus-lost' })).toBe('');
    expect(reduceNwcPasteField(PASTED, { kind: 'unmount' })).toBe('');
    expect(reduceNwcPasteField(PASTED, { kind: 'paste-settled' })).toBe('');
  });

  it('empties the field when the app leaves the foreground and keeps it while active', () => {
    expect(reduceNwcPasteField(PASTED, { kind: 'app-state', nextState: 'background' })).toBe('');
    expect(reduceNwcPasteField(PASTED, { kind: 'app-state', nextState: 'inactive' })).toBe('');
    expect(reduceNwcPasteField(PASTED, { kind: 'app-state', nextState: 'active' })).toBe(PASTED);
  });

  it('clears the clipboard after success when it still matches, and leaves it otherwise', async () => {
    const clearMatching = vi.fn(async () => undefined);
    const readMatching = vi.fn(async () => PASTED);
    await clearClipboardAfterPastedConnection(
      { outcome: 'connected' },
      PASTED,
      readMatching,
      clearMatching
    );
    expect(readMatching).toHaveBeenCalledOnce();
    expect(clearMatching).toHaveBeenCalledOnce();

    const clearOther = vi.fn(async () => undefined);
    const readOther = vi.fn(async () => 'other-clipboard-text');
    await clearClipboardAfterPastedConnection(
      { outcome: 'connected' },
      PASTED,
      readOther,
      clearOther
    );
    expect(readOther).toHaveBeenCalledOnce();
    expect(clearOther).not.toHaveBeenCalled();

    const clearOnFailure = vi.fn(async () => undefined);
    const readOnFailure = vi.fn(async () => PASTED);
    await clearClipboardAfterPastedConnection(
      { outcome: 'not_connected' },
      PASTED,
      readOnFailure,
      clearOnFailure
    );
    await clearClipboardAfterPastedConnection(
      { outcome: 'in_flight' },
      PASTED,
      readOnFailure,
      clearOnFailure
    );
    await clearClipboardAfterPastedConnection(
      { outcome: 'sign_in_required' },
      PASTED,
      readOnFailure,
      clearOnFailure
    );
    expect(readOnFailure).not.toHaveBeenCalled();
    expect(clearOnFailure).not.toHaveBeenCalled();
  });
});

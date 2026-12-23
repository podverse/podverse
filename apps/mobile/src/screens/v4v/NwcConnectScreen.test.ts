import { describe, expect, it, vi } from 'vitest';

import {
  formatNwcApprovalCountdown,
  NWC_APPROVAL_TIMEOUT_MINUTES,
  nwcApprovalRemainingMs,
} from '../../v4v/nwc/nwcApprovalCountdown';
import {
  createNwcBalanceWatch,
  NWC_BALANCE_REFRESH_INTERVAL_MS,
  nwcConnectedBalanceText,
  nwcWalletRefreshOptions,
} from '../../v4v/nwc/nwcBalanceRefresh';
import { nwcFailureSentence, nwcReconnectSentence } from '../../v4v/nwc/nwcConnectMessages';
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

describe('NWC Alby Hub countdown', () => {
  const startedAtMs = 1_000_000;

  it('uses a ten minute approval window and clamps remaining time to it', () => {
    expect(NWC_APPROVAL_TIMEOUT_MINUTES).toBe(10);
    expect(nwcApprovalRemainingMs(startedAtMs, startedAtMs)).toBe(600_000);
    expect(nwcApprovalRemainingMs(startedAtMs, startedAtMs - 50_000)).toBe(600_000);
    expect(nwcApprovalRemainingMs(startedAtMs, startedAtMs + 599_999)).toBe(1);
    expect(nwcApprovalRemainingMs(startedAtMs, startedAtMs + 600_000)).toBe(0);
    expect(nwcApprovalRemainingMs(startedAtMs, startedAtMs + 700_000)).toBe(0);
    expect(nwcApprovalRemainingMs(Number.NaN, startedAtMs)).toBe(0);
  });

  it('formats m:ss and rounds the final partial second up', () => {
    expect(formatNwcApprovalCountdown(600_000)).toBe('10:00');
    expect(formatNwcApprovalCountdown(599_999)).toBe('10:00');
    expect(formatNwcApprovalCountdown(590_001)).toBe('9:51');
    expect(formatNwcApprovalCountdown(1_000)).toBe('0:01');
    expect(formatNwcApprovalCountdown(0)).toBe('0:00');
    expect(formatNwcApprovalCountdown(-1)).toBe('0:00');
    expect(formatNwcApprovalCountdown(Number.NaN)).toBe('0:00');
  });
});

describe('NWC connect failure messages', () => {
  const t = (key: string): string => key;

  it('maps every connect failure to its catalog key', () => {
    const cases = [
      ['invalid', 'value.nwc.invalid'],
      ['timed_out', 'value.nwc.timed_out'],
      ['unavailable', 'value.nwc.unavailable'],
      ['encryption_unsupported', 'value.nwc.encryption_unsupported'],
      ['failed', 'value.nwc.failed'],
      ['conflict', 'value.nwc.conflict'],
    ] as const;
    for (const [failure, key] of cases) {
      expect(nwcFailureSentence(failure, t)).toBe(key);
    }
  });

  it('maps every reconnect reason to its catalog key', () => {
    const cases = [
      ['revoked', 'value.nwc.revoked'],
      ['expired', 'value.nwc.expired'],
      ['budget_exhausted', 'value.nwc.budget_exhausted'],
      ['permission_denied', 'value.nwc.permission_denied'],
      ['credential_unreadable', 'value.nwc.credential_unreadable'],
    ] as const;
    for (const [reason, key] of cases) {
      expect(nwcReconnectSentence(reason, t)).toBe(key);
    }
  });
});

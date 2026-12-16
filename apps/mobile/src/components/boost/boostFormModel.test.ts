import { describe, expect, it } from 'vitest';

import type { BoostSetupDraft } from './boostFormModel';
import {
  boostSheetAgreementPhase,
  boostSheetDraftAction,
  boostSheetSubmitStop,
} from './boostFormModel';

const draft: BoostSetupDraft = {
  amount: '21',
  channelId: 'channel-a',
  itemId: 'item-a',
  message: 'thanks',
  senderName: 'Ada',
};

describe('boostSheetDraftAction', () => {
  it('applies a draft when the open target matches both ids', () => {
    expect(boostSheetDraftAction(draft, 'channel-a', 'item-a')).toBe('apply');
  });

  it('holds a draft while the sheet is closed', () => {
    expect(boostSheetDraftAction(draft, '', 'item-a')).toBe('hold');
  });

  it('resets when the open channel is different', () => {
    expect(boostSheetDraftAction(draft, 'channel-b', 'item-a')).toBe('reset');
  });

  it('resets when the open item is different', () => {
    expect(boostSheetDraftAction(draft, 'channel-a', 'item-b')).toBe('reset');
  });

  it('resets when there is no draft', () => {
    expect(boostSheetDraftAction(null, 'channel-a', 'item-a')).toBe('reset');
  });
});

const canPay = {
  accountReady: true,
  agreementAllowed: true,
  agreementLoad: 'ready' as const,
  agreementVersion: '2026-01',
  amountParsed: true,
  busy: false,
  hasRecipients: true,
  loginDenied: false,
  offline: false,
  railCanPay: true,
  skipPayment: false,
  tierKnown: true,
  walletCanPay: true,
};

describe('boostSheetSubmitStop', () => {
  it('returns busy before login', () => {
    expect(
      boostSheetSubmitStop({
        ...canPay,
        busy: true,
        loginDenied: true,
      })
    ).toBe('busy');
  });

  it('returns login when the tier is known and boost is denied', () => {
    expect(
      boostSheetSubmitStop({
        ...canPay,
        loginDenied: true,
      })
    ).toBe('login');
  });

  it('returns login before a bad amount and a disconnected wallet', () => {
    expect(
      boostSheetSubmitStop({
        ...canPay,
        amountParsed: false,
        loginDenied: true,
        walletCanPay: false,
      })
    ).toBe('login');
  });

  it('does not return login while the tier is unknown', () => {
    expect(
      boostSheetSubmitStop({
        ...canPay,
        accountReady: false,
        loginDenied: true,
        tierKnown: false,
      })
    ).toBe(null);
  });

  it('waits on the agreement while the load is idle', () => {
    expect(
      boostSheetSubmitStop({
        ...canPay,
        agreementLoad: 'idle',
      })
    ).toBe('agreement_wait');
  });

  it('waits on the agreement while the load is in flight', () => {
    expect(
      boostSheetSubmitStop({
        ...canPay,
        agreementLoad: 'loading',
      })
    ).toBe('agreement_wait');
  });

  it('waits when the agreement version is empty', () => {
    expect(
      boostSheetSubmitStop({
        ...canPay,
        agreementAllowed: false,
        agreementVersion: '',
      })
    ).toBe('agreement_wait');
  });

  it('requires the agreement when the listener has opted out', () => {
    expect(
      boostSheetSubmitStop({
        ...canPay,
        agreementAllowed: false,
      })
    ).toBe('agreement_required');
  });

  it('waits when the agreement load failed', () => {
    expect(
      boostSheetSubmitStop({
        ...canPay,
        agreementLoad: 'error',
      })
    ).toBe('agreement_wait');
  });

  it('returns rail_unavailable before offline when the method row is empty', () => {
    expect(
      boostSheetSubmitStop({
        ...canPay,
        offline: true,
        railCanPay: false,
      })
    ).toBe('rail_unavailable');
  });

  it('returns offline when the device is offline', () => {
    expect(
      boostSheetSubmitStop({
        ...canPay,
        offline: true,
      })
    ).toBe('offline');
  });

  it('returns wallet when the selected method cannot pay', () => {
    expect(
      boostSheetSubmitStop({
        ...canPay,
        walletCanPay: false,
      })
    ).toBe('wallet');
  });

  it('does not return wallet when payment is skipped', () => {
    expect(
      boostSheetSubmitStop({
        ...canPay,
        skipPayment: true,
        walletCanPay: false,
      })
    ).toBe(null);
  });

  it('returns amount when the amount does not parse', () => {
    expect(
      boostSheetSubmitStop({
        ...canPay,
        amountParsed: false,
      })
    ).toBe('amount');
  });

  it('returns no_recipients when the rail has no recipients', () => {
    expect(
      boostSheetSubmitStop({
        ...canPay,
        hasRecipients: false,
      })
    ).toBe('no_recipients');
  });

  it('returns null when the sheet may pay', () => {
    expect(boostSheetSubmitStop(canPay)).toBe(null);
  });
});

const agreementReady = {
  accountReady: true,
  awaiting: false,
  choice: 'allowed' as const,
  load: 'ready' as const,
  prompt: false,
  version: '2026-01',
};

describe('boostSheetAgreementPhase', () => {
  it('stays hidden when the account is not ready, even if the prompt flag is set', () => {
    expect(
      boostSheetAgreementPhase({
        ...agreementReady,
        accountReady: false,
        prompt: true,
      })
    ).toBe('hidden');
  });

  it('shows loading while a submit is waiting on an idle load', () => {
    expect(
      boostSheetAgreementPhase({
        ...agreementReady,
        awaiting: true,
        load: 'idle',
      })
    ).toBe('loading');
  });

  it('shows loading while a submit is waiting on an in-flight load', () => {
    expect(
      boostSheetAgreementPhase({
        ...agreementReady,
        awaiting: true,
        load: 'loading',
      })
    ).toBe('loading');
  });

  it('shows the error while a submit is waiting and the load failed', () => {
    expect(
      boostSheetAgreementPhase({
        ...agreementReady,
        awaiting: true,
        load: 'error',
      })
    ).toBe('error');
  });

  it('shows the prompt when submit asked and the version is loaded', () => {
    expect(
      boostSheetAgreementPhase({
        ...agreementReady,
        choice: 'undecided',
        prompt: true,
      })
    ).toBe('prompt');
  });

  it('stays hidden when the prompt flag is set and the version is empty', () => {
    expect(
      boostSheetAgreementPhase({
        ...agreementReady,
        prompt: true,
        version: '',
      })
    ).toBe('hidden');
  });

  it('shows declined when the listener opted out and the prompt is closed', () => {
    expect(
      boostSheetAgreementPhase({
        ...agreementReady,
        choice: 'opted_out',
      })
    ).toBe('declined');
  });

  it('stays hidden when the choice is undecided and the prompt is closed', () => {
    expect(
      boostSheetAgreementPhase({
        ...agreementReady,
        choice: 'undecided',
      })
    ).toBe('hidden');
  });
});

import { describe, expect, it } from 'vitest';

import {
  boostRailCurrencyCode,
  boostRailDenominationKey,
  boostRailKey,
  boostRailLabelKey,
  boostRailServiceLabelKey,
  boostRailTabRecipients,
  boostRailTabRecipientTypes,
  buildBoostRailTabs,
  KNOWN_BOOST_RAIL_KEYS,
  resolveBoostRailTab,
} from './boostRails.js';

type Recipient = { address: string; type: string };
type ChannelValue = { type: string; method: string; channel_value_recipients: Recipient[] };
type ItemValue = { type: string; method: string; item_value_recipients: Recipient[] };

const recipient = (address: string, type = 'node'): Recipient => ({ address, type });

const channelValue = (type: string, method: string, recipients: Recipient[]): ChannelValue => ({
  type,
  method,
  channel_value_recipients: recipients,
});

const itemValue = (type: string, method: string, recipients: Recipient[]): ItemValue => ({
  type,
  method,
  item_value_recipients: recipients,
});

describe('boost rail keys', () => {
  it('uses lightning for every lightning method and type_method otherwise', () => {
    expect(boostRailKey({ type: 'lightning', method: 'keysend' })).toBe('lightning');
    expect(boostRailKey({ type: 'lightning', method: 'lnaddress' })).toBe('lightning');
    expect(boostRailKey({ type: 'paypal', method: 'send' })).toBe('paypal_send');
  });

  it.each(KNOWN_BOOST_RAIL_KEYS)('has catalog keys for %s', (key) => {
    if (key === 'paypal_send') {
      expect(boostRailLabelKey(key)).toBe('misc.paypal');
      expect(boostRailDenominationKey(key)).toBe('value.types.buymeacoffee_send.denomination');
      return;
    }
    if (key === 'patreon_send') {
      expect(boostRailLabelKey(key)).toBe('value.types.patreon_send.label');
      expect(boostRailDenominationKey(key)).toBe('value.types.buymeacoffee_send.denomination');
      return;
    }
    expect(boostRailLabelKey(key)).toBe(`value.types.${key}.label`);
    expect(boostRailDenominationKey(key)).toBe(`value.types.${key}.denomination`);
  });

  it('has no catalog keys for an unknown rail', () => {
    expect(boostRailLabelKey('ethereum_send')).toBeNull();
    expect(boostRailDenominationKey('ethereum_send')).toBeNull();
  });

  it('names the lightning payment service for each surface', () => {
    expect(boostRailServiceLabelKey('lightning', 'web')).toBe('value.payment_methods.webln.label');
    expect(boostRailServiceLabelKey('lightning', 'mobile')).toBe('value.payment_methods.nwc.label');
    expect(boostRailServiceLabelKey('paypal_send', 'web')).toBe('misc.paypal');
    expect(boostRailServiceLabelKey('ethereum_send', 'web')).toBeNull();
  });

  it('names btc only for lightning', () => {
    expect(boostRailCurrencyCode('lightning')).toBe('btc');
    expect(boostRailCurrencyCode('paypal_send')).toBeNull();
  });
});

describe('buildBoostRailTabs', () => {
  it('collapses channel lightning values into one tab at the first position', () => {
    const tabs = buildBoostRailTabs(
      [
        channelValue('lightning', 'keysend', [recipient('a')]),
        channelValue('paypal', 'send', [recipient('p', 'email')]),
        channelValue('lightning', 'lnaddress', [recipient('b', 'lnaddress')]),
      ],
      []
    );
    expect(tabs.map((tab) => tab.key)).toEqual(['lightning', 'paypal_send']);
    expect(tabs[0]?.channelRecipients.map((r) => r.address)).toEqual(['a', 'b']);
    expect(tabs[1]?.channelRecipients.map((r) => r.address)).toEqual(['p']);
  });

  it('keeps the first value of a repeated non-lightning rail', () => {
    const tabs = buildBoostRailTabs(
      [
        channelValue('paypal', 'send', [recipient('first', 'email')]),
        channelValue('paypal', 'send', [recipient('second', 'email')]),
      ],
      []
    );
    expect(tabs).toHaveLength(1);
    expect(tabs[0]?.channelRecipients.map((r) => r.address)).toEqual(['first']);
  });

  it('merges item lightning values and pairs item values by rail key', () => {
    const firstItemLightning = itemValue('lightning', 'keysend', [recipient('i1')]);
    const tabs = buildBoostRailTabs(
      [
        channelValue('lightning', 'keysend', [recipient('c')]),
        channelValue('paypal', 'send', [recipient('p', 'email')]),
      ],
      [
        itemValue('paypal', 'send', [recipient('ip', 'email')]),
        firstItemLightning,
        itemValue('lightning', 'lnaddress', [recipient('i2', 'lnaddress')]),
      ]
    );
    expect(tabs[0]?.itemValue).toBe(firstItemLightning);
    expect(tabs[0]?.itemRecipients.map((r) => r.address)).toEqual(['i1', 'i2']);
    expect(tabs[1]?.itemRecipients.map((r) => r.address)).toEqual(['ip']);
  });

  it('does not pair a PayPal tab with an item lightning value', () => {
    const [tab] = buildBoostRailTabs(
      [channelValue('paypal', 'send', [recipient('p', 'email')])],
      [itemValue('lightning', 'keysend', [recipient('i')])]
    );
    expect(tab?.itemValue).toBeNull();
    expect(tab?.itemRecipients).toEqual([]);
  });

  it('builds no tabs without channel values, even with item values', () => {
    expect(buildBoostRailTabs([], [itemValue('lightning', 'keysend', [recipient('i')])])).toEqual(
      []
    );
  });
});

describe('resolveBoostRailTab', () => {
  const tabs = [{ key: 'lightning' }, { key: 'paypal_send' }];

  it('returns the matching tab, falls back to the first, and is null for no tabs', () => {
    expect(resolveBoostRailTab(tabs, 'paypal_send')).toBe(tabs[1]);
    expect(resolveBoostRailTab(tabs, 'patreon_send')).toBe(tabs[0]);
    expect(resolveBoostRailTab(tabs, null)).toBe(tabs[0]);
    expect(resolveBoostRailTab([], 'lightning')).toBeNull();
  });
});

describe('effective recipients', () => {
  it('uses item recipients when the item has any', () => {
    const [tab] = buildBoostRailTabs(
      [channelValue('lightning', 'keysend', [recipient('c')])],
      [itemValue('lightning', 'lnaddress', [recipient('i', 'lnaddress')])]
    );
    expect(boostRailTabRecipients(tab ?? null).map((r) => r.address)).toEqual(['i']);
    expect(boostRailTabRecipientTypes(tab ?? null)).toEqual(['lnaddress']);
  });

  it('uses channel recipients when the item has none', () => {
    const [tab] = buildBoostRailTabs(
      [channelValue('lightning', 'keysend', [recipient('c')])],
      [itemValue('lightning', 'keysend', [])]
    );
    expect(boostRailTabRecipients(tab ?? null).map((r) => r.address)).toEqual(['c']);
    expect(boostRailTabRecipientTypes(tab ?? null)).toEqual(['node']);
  });

  it('is empty for no tab', () => {
    expect(boostRailTabRecipients(null)).toEqual([]);
    expect(boostRailTabRecipientTypes(null)).toEqual([]);
  });
});

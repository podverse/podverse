import { describe, expect, it } from 'vitest';

import {
  type BoostFormDraft,
  parseBoostFormDraft,
  serializeBoostFormDraft,
} from './boostFormDraft';

const validDraft: BoostFormDraft = {
  channelIdText: '',
  itemIdText: null,
  creatorAmount: 2,
  appAmount: 0,
  senderName: 'Ada',
  message: 'Thanks',
};

const infiniteAmount = [
  '{"channelIdText":"","itemIdText":null,"creatorAmount":1e309,',
  '"appAmount":0,"senderName":"Ada","message":"Thanks"}',
].join('');

describe('parseBoostFormDraft', () => {
  it.each([null, '', '[]', 'nope', '{}'])('returns null for %j', (raw) => {
    expect(parseBoostFormDraft(raw)).toBeNull();
  });

  it('round-trips a valid draft, including an empty channel id', () => {
    expect(parseBoostFormDraft(serializeBoostFormDraft(validDraft))).toEqual(validDraft);
    const withChannel: BoostFormDraft = {
      ...validDraft,
      channelIdText: 'show1',
      itemIdText: 'ep1',
      creatorAmount: 5,
      appAmount: 1,
    };
    expect(parseBoostFormDraft(serializeBoostFormDraft(withChannel))).toEqual(withChannel);
  });

  it('drops an extra secret field', () => {
    const parsed = parseBoostFormDraft(JSON.stringify({ ...validDraft, secret: 'drop-me' }));
    expect(parsed).toEqual(validDraft);
    expect(serializeBoostFormDraft(validDraft)).not.toContain('secret');
  });

  it('returns null for a non-finite amount or an item id that is not a string or null', () => {
    expect(parseBoostFormDraft(infiniteAmount)).toBeNull();
    expect(parseBoostFormDraft(JSON.stringify({ ...validDraft, itemIdText: 4 }))).toBeNull();
  });

  it('does not throw', () => {
    const samples: Array<string | null> = [null, '', '[]', 'nope', '{}', infiniteAmount];
    for (const raw of samples) {
      expect(() => parseBoostFormDraft(raw)).not.toThrow();
    }
    expect(() =>
      parseBoostFormDraft(JSON.stringify({ ...validDraft, itemIdText: false }))
    ).not.toThrow();
    expect(() => serializeBoostFormDraft(validDraft)).not.toThrow();
  });
});

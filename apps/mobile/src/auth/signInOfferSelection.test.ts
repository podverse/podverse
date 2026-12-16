import { describe, expect, it } from 'vitest';

import {
  addByRssCapFromStored,
  followCapFromStored,
  initialSignInOfferSelection,
  nextSignInOfferBulkSelection,
  signInOfferRemaining,
  signInOfferRoom,
  toggleSignInOfferId,
} from './signInOfferSelection';

const ids = ['a', 'b', 'c'] as const;

describe('sign-in offer caps', () => {
  it('reads a stored follow cap, and treats a missing or unusable value as 500', () => {
    expect(followCapFromStored(null)).toEqual({ kind: 'limited', cap: 500 });
    expect(followCapFromStored(undefined)).toEqual({ kind: 'limited', cap: 500 });
    expect(followCapFromStored(-1)).toEqual({ kind: 'unlimited' });
    expect(followCapFromStored(1000)).toEqual({ kind: 'limited', cap: 1000 });
    expect(followCapFromStored(7)).toEqual({ kind: 'limited', cap: 7 });
    expect(followCapFromStored(-2)).toEqual({ kind: 'limited', cap: 500 });
    expect(followCapFromStored(1.5)).toEqual({ kind: 'limited', cap: 500 });
  });

  it('reads a stored Add by RSS cap, and keeps 0 as a real cap', () => {
    expect(addByRssCapFromStored(null)).toEqual({ kind: 'limited', cap: 100 });
    expect(addByRssCapFromStored(undefined)).toEqual({ kind: 'limited', cap: 100 });
    expect(addByRssCapFromStored(-1)).toEqual({ kind: 'unlimited' });
    expect(addByRssCapFromStored(0)).toEqual({ kind: 'limited', cap: 0 });
    expect(addByRssCapFromStored(250)).toEqual({ kind: 'limited', cap: 250 });
  });
});

describe('sign-in offer selection', () => {
  it('computes room from the cap and the follows already on the account', () => {
    const cap = { kind: 'limited' as const, cap: 500 };
    expect(signInOfferRoom(cap, 490)).toBe(10);
    expect(signInOfferRoom(cap, 500)).toBe(0);
    expect(signInOfferRoom(cap, 600)).toBe(0);
    expect(signInOfferRoom({ kind: 'unlimited' }, 490)).toBeNull();
  });

  it('starts with the first ids that fit, or every id when the cap is unlimited', () => {
    expect(initialSignInOfferSelection(ids, 1)).toEqual(['a']);
    expect(initialSignInOfferSelection(ids, null)).toEqual(['a', 'b', 'c']);
    expect(initialSignInOfferSelection(ids, 0)).toEqual([]);
  });

  it('clears a selection, and fills the first ids that fit when nothing is selected', () => {
    expect(nextSignInOfferBulkSelection({ idsInOrder: ids, room: 2, selected: ['b'] })).toEqual([]);
    expect(nextSignInOfferBulkSelection({ idsInOrder: ids, room: 2, selected: [] })).toEqual([
      'a',
      'b',
    ]);
  });

  it('reports how many more can be selected', () => {
    expect(signInOfferRemaining(3, 1)).toBe(2);
    expect(signInOfferRemaining(null, 1)).toBeNull();
    expect(signInOfferRemaining(0, 0)).toBe(0);
  });

  it('toggles an id in list order and refuses a new id when no room is left', () => {
    expect(
      toggleSignInOfferId({ id: 'b', idsInOrder: ids, room: 3, selected: ['a', 'b', 'c'] })
    ).toEqual(['a', 'c']);
    expect(toggleSignInOfferId({ id: 'b', idsInOrder: ids, room: 1, selected: ['a'] })).toEqual([
      'a',
    ]);
    expect(toggleSignInOfferId({ id: 'a', idsInOrder: ids, room: 2, selected: ['c'] })).toEqual([
      'a',
      'c',
    ]);
  });
});

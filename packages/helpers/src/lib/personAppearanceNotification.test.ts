import { describe, expect, it } from 'vitest';

import type {
  PersonAppearanceItem,
  PersonNotificationSubscription,
} from './personAppearanceNotification.js';
import {
  formatPersonAppearanceTitle,
  joinPersonAppearanceNames,
  selectPersonAppearanceNotifications,
} from './personAppearanceNotification.js';

const adam = {
  personId: 1,
  personIdText: 'adam0000001',
  displayName: 'Adam Curry',
};
const john = {
  personId: 2,
  personIdText: 'john0000001',
  displayName: 'John C. Dvorak',
};

function item(
  itemId: number,
  pubDateMs: number,
  credits: PersonAppearanceItem['credits']
): PersonAppearanceItem {
  return { credits, itemId, pubDateMs };
}

function sub(
  accountId: number,
  personId: number,
  notifyForHostedShows: boolean
): PersonNotificationSubscription {
  return { accountId, notifyForHostedShows, personId };
}

describe('selectPersonAppearanceNotifications', () => {
  it('notifies a guest appearance and keeps a hosted credit when Their Shows is on', () => {
    const selections = selectPersonAppearanceNotifications({
      coveredAccountIds: new Set(),
      items: [
        item(10, 200, [{ ...adam, kind: 'hosted' }]),
        item(9, 100, [{ ...john, kind: 'guest' }]),
      ],
      subscriptions: [sub(7, adam.personId, true), sub(8, john.personId, false)],
    });

    expect(selections).toEqual([
      {
        accountId: 7,
        itemId: 10,
        people: [adam],
      },
      {
        accountId: 8,
        itemId: 9,
        people: [john],
      },
    ]);
  });

  it('skips hosted credits when Their Shows is off and still sends a guest on an older item', () => {
    const selections = selectPersonAppearanceNotifications({
      coveredAccountIds: new Set(),
      items: [
        item(10, 300, [{ ...adam, kind: 'hosted' }]),
        item(9, 200, [{ ...adam, kind: 'guest' }]),
      ],
      subscriptions: [sub(7, adam.personId, false)],
    });

    expect(selections).toEqual([
      {
        accountId: 7,
        itemId: 9,
        people: [adam],
      },
    ]);
  });

  it('drops a covered account for every item in the parse', () => {
    const selections = selectPersonAppearanceNotifications({
      coveredAccountIds: new Set([7]),
      items: [
        item(10, 300, [{ ...adam, kind: 'guest' }]),
        item(9, 100, [{ ...adam, kind: 'guest' }]),
      ],
      subscriptions: [sub(7, adam.personId, true)],
    });

    expect(selections).toEqual([]);
  });

  it('uses one item per account and sorts the people on that item by name', () => {
    const selections = selectPersonAppearanceNotifications({
      coveredAccountIds: new Set(),
      items: [
        item(10, 300, [
          { ...john, kind: 'guest' },
          { ...adam, kind: 'guest' },
        ]),
        item(9, 100, [{ ...adam, kind: 'guest' }]),
      ],
      subscriptions: [sub(7, adam.personId, true), sub(7, john.personId, true)],
    });

    expect(selections).toEqual([
      {
        accountId: 7,
        itemId: 10,
        people: [adam, john],
      },
    ]);
  });

  it('treats a missing subscription as off', () => {
    const selections = selectPersonAppearanceNotifications({
      coveredAccountIds: new Set(),
      items: [item(10, 300, [{ ...adam, kind: 'guest' }])],
      subscriptions: [],
    });

    expect(selections).toEqual([]);
  });
});

describe('formatPersonAppearanceTitle', () => {
  it('joins one, two, and three names, then counts the rest', () => {
    expect(joinPersonAppearanceNames(['Ada'], 'en-US')).toBe('Ada');
    expect(joinPersonAppearanceNames(['Ada', 'Bea'], 'en-US')).toBe('Ada and Bea');
    expect(joinPersonAppearanceNames(['Ada', 'Bea', 'Cam'], 'en-US')).toBe('Ada, Bea, and Cam');
    expect(joinPersonAppearanceNames(['Ada', 'Bea', 'Cam', 'Dee'], 'en-US')).toBe(
      'Ada, Bea, Cam, and 1 other'
    );
    expect(joinPersonAppearanceNames(['Ada', 'Bea', 'Cam', 'Dee', 'Eve'], 'en-US')).toBe(
      'Ada, Bea, Cam, and 2 others'
    );
  });

  it('uses the locale sentence and falls back to English', () => {
    expect(formatPersonAppearanceTitle(['Ada'], 'Show Notes', 'en-US')).toBe(
      'Ada appeared on Show Notes.'
    );
    expect(formatPersonAppearanceTitle(['Ada', 'Bea'], 'Notas', 'es')).toBe(
      'Ada y Bea aparecieron en Notas.'
    );
    expect(formatPersonAppearanceTitle(['Ada'], 'Notes', 'fr')).toBe('Ada apparaît dans Notes.');
    expect(formatPersonAppearanceTitle(['Ada'], 'Σημειώσεις', 'el-GR')).toBe(
      'Ada εμφανίστηκε στο Σημειώσεις.'
    );
    expect(formatPersonAppearanceTitle(['Ada'], 'Notes', 'de')).toBe('Ada appeared on Notes.');
  });

  it('joins names with the locale and-word for newly registered locales', () => {
    expect(joinPersonAppearanceNames(['Ada', 'Bea'], 'de')).toBe('Ada und Bea');
    expect(joinPersonAppearanceNames(['Ada', 'Bea', 'Cam', 'Dee'], 'ja')).toBe(
      'Ada, Bea, Cam, と 1 他'
    );
    expect(joinPersonAppearanceNames(['Ada', 'Bea', 'Cam', 'Dee', 'Eve'], 'pt-BR')).toBe(
      'Ada, Bea, Cam, e 2 outros'
    );
    expect(joinPersonAppearanceNames(['Ada', 'Bea'], 'ru')).toBe('Ada и Bea');
  });
});

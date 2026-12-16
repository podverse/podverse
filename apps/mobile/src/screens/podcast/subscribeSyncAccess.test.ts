import { describe, expect, it } from 'vitest';

import { subscribeSyncAccess } from './subscribeSyncAccess';

type SubscribeSyncCase = {
  expected: 'local' | 'wait' | 'sync' | 'gate';
  isSignedIn: boolean;
  isTierKnown: boolean;
  name: string;
  subscribeSyncAllowed: boolean;
};

const cases: readonly SubscribeSyncCase[] = [
  {
    name: 'signed out writes locally when the tier is unknown and sync is not allowed',
    isSignedIn: false,
    isTierKnown: false,
    subscribeSyncAllowed: false,
    expected: 'local',
  },
  {
    name: 'signed out writes locally when the tier is unknown and sync is allowed',
    isSignedIn: false,
    isTierKnown: false,
    subscribeSyncAllowed: true,
    expected: 'local',
  },
  {
    name: 'signed out writes locally when the tier is known and sync is not allowed',
    isSignedIn: false,
    isTierKnown: true,
    subscribeSyncAllowed: false,
    expected: 'local',
  },
  {
    name: 'signed out writes locally when the tier is known and sync is allowed',
    isSignedIn: false,
    isTierKnown: true,
    subscribeSyncAllowed: true,
    expected: 'local',
  },
  {
    name: 'signed in with an unknown tier waits when sync is not allowed',
    isSignedIn: true,
    isTierKnown: false,
    subscribeSyncAllowed: false,
    expected: 'wait',
  },
  {
    name: 'signed in with an unknown tier waits when sync is allowed',
    isSignedIn: true,
    isTierKnown: false,
    subscribeSyncAllowed: true,
    expected: 'wait',
  },
  {
    name: 'signed in with a known tier syncs when subscribe sync is allowed',
    isSignedIn: true,
    isTierKnown: true,
    subscribeSyncAllowed: true,
    expected: 'sync',
  },
  {
    name: 'signed in with a known tier opens the gate when subscribe sync is not allowed',
    isSignedIn: true,
    isTierKnown: true,
    subscribeSyncAllowed: false,
    expected: 'gate',
  },
];

describe('subscribeSyncAccess', () => {
  it.each(cases)('$name', (syncCase) => {
    expect(
      subscribeSyncAccess({
        isSignedIn: syncCase.isSignedIn,
        isTierKnown: syncCase.isTierKnown,
        subscribeSyncAllowed: syncCase.subscribeSyncAllowed,
      })
    ).toBe(syncCase.expected);
  });
});

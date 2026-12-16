import { describe, expect, it } from 'vitest';

import { personFollowAccess } from './personFollowAccess';

type PersonFollowCase = {
  expected: 'unfollow' | 'login' | 'wait' | 'follow' | 'membership';
  followAllowed: boolean;
  isFollowed: boolean;
  isSignedIn: boolean;
  isTierKnown: boolean;
  name: string;
};

const cases: readonly PersonFollowCase[] = [
  {
    name: 'followed while signed out unfollows',
    isFollowed: true,
    isSignedIn: false,
    isTierKnown: false,
    followAllowed: false,
    expected: 'unfollow',
  },
  {
    name: 'followed while signed in unfollows when the tier is known and follow is not allowed',
    isFollowed: true,
    isSignedIn: true,
    isTierKnown: true,
    followAllowed: false,
    expected: 'unfollow',
  },
  {
    name: 'not followed while signed out asks for login',
    isFollowed: false,
    isSignedIn: false,
    isTierKnown: false,
    followAllowed: false,
    expected: 'login',
  },
  {
    name: 'not followed while signed in waits when the tier is unknown',
    isFollowed: false,
    isSignedIn: true,
    isTierKnown: false,
    followAllowed: false,
    expected: 'wait',
  },
  {
    name: 'not followed follows when the tier is known and follow is allowed',
    isFollowed: false,
    isSignedIn: true,
    isTierKnown: true,
    followAllowed: true,
    expected: 'follow',
  },
  {
    name: 'not followed asks for a membership when the tier is known and follow is not allowed',
    isFollowed: false,
    isSignedIn: true,
    isTierKnown: true,
    followAllowed: false,
    expected: 'membership',
  },
];

describe('personFollowAccess', () => {
  it.each(cases)('$name', (followCase) => {
    expect(
      personFollowAccess({
        followAllowed: followCase.followAllowed,
        isFollowed: followCase.isFollowed,
        isSignedIn: followCase.isSignedIn,
        isTierKnown: followCase.isTierKnown,
      })
    ).toBe(followCase.expected);
  });
});

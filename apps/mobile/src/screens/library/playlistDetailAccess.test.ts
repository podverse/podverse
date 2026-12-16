import { describe, expect, it } from 'vitest';

import {
  type PlaylistDetailPress,
  playlistDetailPressAccess,
  type PlaylistDetailPressResult,
} from './playlistDetailAccess';

type PressCase = {
  expected: PlaylistDetailPressResult;
  followAllowed: boolean;
  hasValidMembership: boolean;
  isSignedIn: boolean;
  isTierKnown: boolean;
  name: string;
  press: PlaylistDetailPress;
};

const cases: readonly PressCase[] = [
  {
    name: 'follow while signed out asks for login even when the tier is unknown',
    press: 'follow',
    isSignedIn: false,
    isTierKnown: false,
    followAllowed: false,
    hasValidMembership: false,
    expected: 'login',
  },
  {
    name: 'follow while signed in with an unknown tier waits',
    press: 'follow',
    isSignedIn: true,
    isTierKnown: false,
    followAllowed: false,
    hasValidMembership: false,
    expected: 'wait',
  },
  {
    name: 'follow runs for a signed-in account when follow is allowed, with a membership',
    press: 'follow',
    isSignedIn: true,
    isTierKnown: true,
    followAllowed: true,
    hasValidMembership: true,
    expected: 'run',
  },
  {
    name: 'follow runs for a signed-in account when follow is allowed, without a membership',
    press: 'follow',
    isSignedIn: true,
    isTierKnown: true,
    followAllowed: true,
    hasValidMembership: false,
    expected: 'run',
  },
  {
    name: 'follow asks for a membership when follow is not allowed, even with a membership flag',
    press: 'follow',
    isSignedIn: true,
    isTierKnown: true,
    followAllowed: false,
    hasValidMembership: true,
    expected: 'membership',
  },
  {
    name: 'edit runs for a member even when follow is not allowed',
    press: 'edit',
    isSignedIn: true,
    isTierKnown: true,
    followAllowed: false,
    hasValidMembership: true,
    expected: 'run',
  },
  {
    name: 'reorder runs for a member even when follow is not allowed',
    press: 'reorder',
    isSignedIn: true,
    isTierKnown: true,
    followAllowed: false,
    hasValidMembership: true,
    expected: 'run',
  },
  {
    name: 'edit asks for a membership when the account has none',
    press: 'edit',
    isSignedIn: true,
    isTierKnown: true,
    followAllowed: true,
    hasValidMembership: false,
    expected: 'membership',
  },
  {
    name: 'reorder asks for a membership when the account has none',
    press: 'reorder',
    isSignedIn: true,
    isTierKnown: true,
    followAllowed: true,
    hasValidMembership: false,
    expected: 'membership',
  },
  {
    name: 'edit waits while the tier is unknown',
    press: 'edit',
    isSignedIn: true,
    isTierKnown: false,
    followAllowed: false,
    hasValidMembership: false,
    expected: 'wait',
  },
  {
    name: 'reorder waits while the tier is unknown',
    press: 'reorder',
    isSignedIn: true,
    isTierKnown: false,
    followAllowed: true,
    hasValidMembership: true,
    expected: 'wait',
  },
];

describe('playlistDetailPressAccess', () => {
  it.each(cases)('$name', (pressCase) => {
    expect(
      playlistDetailPressAccess({
        followAllowed: pressCase.followAllowed,
        hasValidMembership: pressCase.hasValidMembership,
        isSignedIn: pressCase.isSignedIn,
        isTierKnown: pressCase.isTierKnown,
        press: pressCase.press,
      })
    ).toBe(pressCase.expected);
  });
});

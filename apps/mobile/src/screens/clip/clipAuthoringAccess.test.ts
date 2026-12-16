import { describe, expect, it } from 'vitest';

import { type ClipAuthoringPress, clipAuthoringPressAccess } from './clipAuthoringAccess';

type PressCase = {
  authoringAllowed: boolean;
  expected: 'run' | 'login' | 'wait' | 'membership';
  isSignedIn: boolean;
  isTierKnown: boolean;
  name: string;
  press: ClipAuthoringPress;
};

const deleteCases: readonly PressCase[] = [
  {
    name: 'delete runs while signed out',
    press: 'delete',
    isSignedIn: false,
    isTierKnown: false,
    authoringAllowed: false,
    expected: 'run',
  },
  {
    name: 'delete runs while the tier is unknown',
    press: 'delete',
    isSignedIn: true,
    isTierKnown: false,
    authoringAllowed: false,
    expected: 'run',
  },
  {
    name: 'delete runs when authoring is not allowed',
    press: 'delete',
    isSignedIn: true,
    isTierKnown: true,
    authoringAllowed: false,
    expected: 'run',
  },
];

const membershipPresses: readonly ClipAuthoringPress[] = ['edit', 'save'];

const membershipCases: readonly PressCase[] = membershipPresses.flatMap((press) => [
  {
    name: `${press} while signed out asks for login`,
    press,
    isSignedIn: false,
    isTierKnown: false,
    authoringAllowed: false,
    expected: 'login',
  },
  {
    name: `${press} while signed in waits when the tier is unknown`,
    press,
    isSignedIn: true,
    isTierKnown: false,
    authoringAllowed: false,
    expected: 'wait',
  },
  {
    name: `${press} runs for a signed-in account that may author clips`,
    press,
    isSignedIn: true,
    isTierKnown: true,
    authoringAllowed: true,
    expected: 'run',
  },
  {
    name: `${press} asks for a membership when authoring is not allowed`,
    press,
    isSignedIn: true,
    isTierKnown: true,
    authoringAllowed: false,
    expected: 'membership',
  },
]);

const cases: readonly PressCase[] = [...deleteCases, ...membershipCases];

describe('clipAuthoringPressAccess', () => {
  it.each(cases)('$name', (pressCase) => {
    expect(
      clipAuthoringPressAccess({
        authoringAllowed: pressCase.authoringAllowed,
        isSignedIn: pressCase.isSignedIn,
        isTierKnown: pressCase.isTierKnown,
        press: pressCase.press,
      })
    ).toBe(pressCase.expected);
  });
});

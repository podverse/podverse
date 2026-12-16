import { describe, expect, it } from 'vitest';

import { type PlaylistWrite, playlistWriteAccess } from './playlistWriteAccess';

type WriteCase = {
  expected: 'run' | 'login' | 'wait' | 'membership';
  hasValidMembership: boolean;
  isSignedIn: boolean;
  isTierKnown: boolean;
  name: string;
  write: PlaylistWrite;
};

const alwaysRunWrites: readonly PlaylistWrite[] = ['remove', 'delete'];

const alwaysRunCases: readonly WriteCase[] = alwaysRunWrites.flatMap((write) => [
  {
    name: `${write} runs while signed out`,
    write,
    isSignedIn: false,
    isTierKnown: true,
    hasValidMembership: true,
    expected: 'run',
  },
  {
    name: `${write} runs while the tier is unknown`,
    write,
    isSignedIn: true,
    isTierKnown: false,
    hasValidMembership: true,
    expected: 'run',
  },
  {
    name: `${write} runs without a valid membership`,
    write,
    isSignedIn: true,
    isTierKnown: true,
    hasValidMembership: false,
    expected: 'run',
  },
]);

const membershipWrites: readonly PlaylistWrite[] = ['create', 'edit', 'add'];

const membershipCases: readonly WriteCase[] = membershipWrites.flatMap((write) => [
  {
    name: `${write} while signed out asks for login`,
    write,
    isSignedIn: false,
    isTierKnown: false,
    hasValidMembership: false,
    expected: 'login',
  },
  {
    name: `${write} while signed in waits when the tier is unknown`,
    write,
    isSignedIn: true,
    isTierKnown: false,
    hasValidMembership: false,
    expected: 'wait',
  },
  {
    name: `${write} runs for a signed-in account with a valid membership`,
    write,
    isSignedIn: true,
    isTierKnown: true,
    hasValidMembership: true,
    expected: 'run',
  },
  {
    name: `${write} asks for a membership when the account has none`,
    write,
    isSignedIn: true,
    isTierKnown: true,
    hasValidMembership: false,
    expected: 'membership',
  },
]);

const cases: readonly WriteCase[] = [...alwaysRunCases, ...membershipCases];

describe('playlistWriteAccess', () => {
  it.each(cases)('$name', (writeCase) => {
    expect(
      playlistWriteAccess({
        hasValidMembership: writeCase.hasValidMembership,
        isSignedIn: writeCase.isSignedIn,
        isTierKnown: writeCase.isTierKnown,
        write: writeCase.write,
      })
    ).toBe(writeCase.expected);
  });
});

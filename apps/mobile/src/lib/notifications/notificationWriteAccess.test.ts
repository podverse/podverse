import { describe, expect, it } from 'vitest';

import { type NotificationWrite, notificationWriteAccess } from './notificationWriteAccess';

type WriteCase = {
  expected: 'run' | 'login' | 'wait' | 'membership';
  isSignedIn: boolean;
  isTierKnown: boolean;
  name: string;
  notificationsAllowed: boolean;
  write: NotificationWrite;
};

const writes: readonly NotificationWrite[] = [
  'channel_on',
  'channel_off',
  'channel_type_on',
  'channel_type_off',
  'person_on',
  'person_off',
  'person_shows',
];

const gatedWrites: readonly NotificationWrite[] = writes.filter((write) => write !== 'person_off');

const loginCases: readonly WriteCase[] = writes.map((write) => ({
  name: `${write} asks for login while signed out`,
  write,
  isSignedIn: false,
  isTierKnown: true,
  notificationsAllowed: true,
  expected: 'login',
}));

const personOffCases: readonly WriteCase[] = [
  {
    name: 'person_off runs while signed in with an unknown tier and notifications not allowed',
    write: 'person_off',
    isSignedIn: true,
    isTierKnown: false,
    notificationsAllowed: false,
    expected: 'run',
  },
  {
    name: 'person_off runs while signed in with an unknown tier and notifications allowed',
    write: 'person_off',
    isSignedIn: true,
    isTierKnown: false,
    notificationsAllowed: true,
    expected: 'run',
  },
  {
    name: 'person_off runs while signed in with a known tier and notifications not allowed',
    write: 'person_off',
    isSignedIn: true,
    isTierKnown: true,
    notificationsAllowed: false,
    expected: 'run',
  },
  {
    name: 'person_off runs while signed in with a known tier and notifications allowed',
    write: 'person_off',
    isSignedIn: true,
    isTierKnown: true,
    notificationsAllowed: true,
    expected: 'run',
  },
];

const waitCases: readonly WriteCase[] = gatedWrites.flatMap((write) => [
  {
    name: `${write} waits while signed in with an unknown tier and notifications not allowed`,
    write,
    isSignedIn: true,
    isTierKnown: false,
    notificationsAllowed: false,
    expected: 'wait' as const,
  },
  {
    name: `${write} waits while signed in with an unknown tier and notifications allowed`,
    write,
    isSignedIn: true,
    isTierKnown: false,
    notificationsAllowed: true,
    expected: 'wait' as const,
  },
]);

const allowedCases: readonly WriteCase[] = gatedWrites.map((write) => ({
  name: `${write} runs for a signed-in account when notifications are allowed`,
  write,
  isSignedIn: true,
  isTierKnown: true,
  notificationsAllowed: true,
  expected: 'run' as const,
}));

const membershipCases: readonly WriteCase[] = gatedWrites.map((write) => ({
  name: `${write} asks for a membership when notifications are not allowed`,
  write,
  isSignedIn: true,
  isTierKnown: true,
  notificationsAllowed: false,
  expected: 'membership' as const,
}));

const cases: readonly WriteCase[] = [
  ...loginCases,
  ...personOffCases,
  ...waitCases,
  ...allowedCases,
  ...membershipCases,
];

describe('notificationWriteAccess', () => {
  it.each(cases)('$name', (writeCase) => {
    expect(
      notificationWriteAccess({
        isSignedIn: writeCase.isSignedIn,
        isTierKnown: writeCase.isTierKnown,
        notificationsAllowed: writeCase.notificationsAllowed,
        write: writeCase.write,
      })
    ).toBe(writeCase.expected);
  });
});

import { describe, expect, it } from 'vitest';

import {
  autoDownloadPressAccess,
  type AutoDownloadPressResult,
  type AutoDownloadSurface,
} from './autoDownloadPressAccess';

type PressCase = {
  autoDownloadAllowed: boolean;
  expected: AutoDownloadPressResult;
  isSignedIn: boolean;
  isTierKnown: boolean;
  name: string;
  surface: AutoDownloadSurface;
};

const surfaces: readonly AutoDownloadSurface[] = [
  'podcast_toggle',
  'settings_toggle',
  'album_artist_row',
];

const toggles: readonly AutoDownloadSurface[] = ['podcast_toggle', 'settings_toggle'];

const loginCases: readonly PressCase[] = surfaces.flatMap((surface) => [
  {
    name: `${surface} asks for login while signed out`,
    surface,
    isSignedIn: false,
    isTierKnown: true,
    autoDownloadAllowed: true,
    expected: 'login' as const,
  },
  {
    name: `${surface} asks for login while signed out when auto-download is not allowed`,
    surface,
    isSignedIn: false,
    isTierKnown: true,
    autoDownloadAllowed: false,
    expected: 'login' as const,
  },
  {
    name: `${surface} asks for login while signed out with an unknown tier`,
    surface,
    isSignedIn: false,
    isTierKnown: false,
    autoDownloadAllowed: false,
    expected: 'login' as const,
  },
]);

const waitCases: readonly PressCase[] = surfaces.flatMap((surface) => [
  {
    name: `${surface} waits while signed in with an unknown tier and auto-download allowed`,
    surface,
    isSignedIn: true,
    isTierKnown: false,
    autoDownloadAllowed: true,
    expected: 'wait' as const,
  },
  {
    name: `${surface} waits while signed in with an unknown tier and auto-download not allowed`,
    surface,
    isSignedIn: true,
    isTierKnown: false,
    autoDownloadAllowed: false,
    expected: 'wait' as const,
  },
]);

const runCases: readonly PressCase[] = toggles.map((surface) => ({
  name: `${surface} runs for a signed-in account when auto-download is allowed`,
  surface,
  isSignedIn: true,
  isTierKnown: true,
  autoDownloadAllowed: true,
  expected: 'run' as const,
}));

const placeholderCases: readonly PressCase[] = [
  {
    name: 'album_artist_row explains that auto-download is not available yet for a member',
    surface: 'album_artist_row',
    isSignedIn: true,
    isTierKnown: true,
    autoDownloadAllowed: true,
    expected: 'placeholder',
  },
];

const membershipCases: readonly PressCase[] = surfaces.map((surface) => ({
  name: `${surface} asks for a membership when auto-download is not allowed`,
  surface,
  isSignedIn: true,
  isTierKnown: true,
  autoDownloadAllowed: false,
  expected: 'membership' as const,
}));

const cases: readonly PressCase[] = [
  ...loginCases,
  ...waitCases,
  ...runCases,
  ...placeholderCases,
  ...membershipCases,
];

describe('autoDownloadPressAccess', () => {
  it.each(cases)('$name', (pressCase) => {
    expect(
      autoDownloadPressAccess({
        autoDownloadAllowed: pressCase.autoDownloadAllowed,
        isSignedIn: pressCase.isSignedIn,
        isTierKnown: pressCase.isTierKnown,
        surface: pressCase.surface,
      })
    ).toBe(pressCase.expected);
  });
});

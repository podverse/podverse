import { afterEach, describe, expect, it } from 'vitest';

import { resolveE2eMediaUrl } from './resolveE2eMediaUrl';

const ART = 'http://localhost:4300/images/the-amber-outpost.png';
const PUBLIC_ART = 'https://example.com/images/cover.png';

const PREVIOUS = {
  shared: process.env.EXPO_PUBLIC_MOBILE_API_BASE_URL,
  e2e: process.env.EXPO_PUBLIC_MOBILE_E2E,
};

const restoreEnv = (name: string, value: string | undefined): void => {
  if (value === undefined) {
    delete process.env[name];
    return;
  }
  process.env[name] = value;
};

afterEach(() => {
  restoreEnv('EXPO_PUBLIC_MOBILE_API_BASE_URL', PREVIOUS.shared);
  restoreEnv('EXPO_PUBLIC_MOBILE_E2E', PREVIOUS.e2e);
});

describe('resolveE2eMediaUrl', () => {
  it('keeps localhost media when the API is on this machine', () => {
    process.env.EXPO_PUBLIC_MOBILE_API_BASE_URL = 'http://localhost:3000/api/v2';
    process.env.EXPO_PUBLIC_MOBILE_E2E = '';

    expect(resolveE2eMediaUrl(ART)).toBe(ART);
  });

  it('loads localhost media from the Mac address a phone uses for the API', () => {
    process.env.EXPO_PUBLIC_MOBILE_API_BASE_URL = 'http://10.0.0.51:3000/api/v2';
    process.env.EXPO_PUBLIC_MOBILE_E2E = '';

    expect(resolveE2eMediaUrl(ART)).toBe('http://10.0.0.51:4300/images/the-amber-outpost.png');
    expect(resolveE2eMediaUrl(PUBLIC_ART)).toBe(PUBLIC_ART);
  });
});

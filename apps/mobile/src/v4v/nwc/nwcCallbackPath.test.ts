import { describe, expect, it } from 'vitest';

import { isNwcCallbackPath, nwcCallbackResumeAction } from './nwcCallbackPath';

describe('isNwcCallbackPath', () => {
  const cases: readonly (readonly [string, boolean])[] = [
    ['podverse-next://nwc/callback', true],
    ['podverse-next://nwc/callback?secret=should-not-stick', true],
    [
      'podverse://nwc/callback?secret=1&relay_url=wss://relay.example&wallet_pubkey=ab&lud16=a@b.c',
      true,
    ],
    ['podverse-next://nwc/callback/', true],
    ['podverse-next://nwc/callback#secret', true],
    ['/nwc/callback', true],
    ['nwc/callback', true],
    ['https://example.com/nwc/callback?nwc_state=abc', true],
    ['podverse-next://nwc/callback/extra', false],
    ['podverse-next://nwc/callback/extra?secret=should-not-stick', false],
    ['https://example.com/nwc/callback/extra', false],
    ['podverse-next://wallet/callback', false],
    ['podverse-next://wallet/callback?code=1&state=2', false],
    ['podverse-next://more/value-providers/nwc', false],
    ['podverse-next://nwc', false],
    ['podverse-next://NWC/callback', false],
    ['', false],
  ];

  it.each(cases)('%s is %s', (path, expected) => {
    expect(isNwcCallbackPath(path)).toBe(expected);
  });
});

describe('nwcCallbackResumeAction', () => {
  it('does not resume a callback while signed out', () => {
    expect(nwcCallbackResumeAction('anonymous')).toBe('skip');
  });

  it('resumes a callback when signed in', () => {
    expect(nwcCallbackResumeAction('authenticated')).toBe('resume');
  });

  it('keeps a callback while the session is still loading', () => {
    expect(nwcCallbackResumeAction('unknown')).toBe('wait');
  });
});

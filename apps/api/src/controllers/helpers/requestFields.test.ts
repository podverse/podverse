import { describe, expect, it } from 'vitest';

import {
  readAccountSignupMode,
  readOptionalCredentialsByUrl,
  readQueryParamsMedium,
  readRequestRecord,
  readRequiredString,
} from './requestFields.js';

describe('requestFields', () => {
  it('reads a validated medium and string field', () => {
    const query = readRequestRecord({ medium: 'podcasts', q: 'news' });
    expect(readQueryParamsMedium(query)).toBe('podcasts');
    expect(readRequiredString(query, 'q')).toBe('news');
  });

  it('rejects a missing signup mode', () => {
    expect(() => readAccountSignupMode(undefined)).toThrow(
      'ACCOUNT_SIGNUP_MODE is missing or invalid'
    );
  });

  it('reads an optional credentials map', () => {
    const body = readRequestRecord({
      credentials_by_url: {
        'https://example.test/feed.xml': { username: 'user', password: 'secret' },
      },
    });
    expect(readOptionalCredentialsByUrl(body, 'credentials_by_url')).toEqual({
      'https://example.test/feed.xml': { username: 'user', password: 'secret' },
    });
    expect(
      readOptionalCredentialsByUrl(readRequestRecord({}), 'credentials_by_url')
    ).toBeUndefined();
  });
});

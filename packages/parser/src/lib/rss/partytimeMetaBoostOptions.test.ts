import { describe, expect, it } from 'vitest';

import { resolveAllowInsecureHttpMetaboost } from './partytimeMetaBoostOptions.js';

describe('resolveAllowInsecureHttpMetaboost', () => {
  it('allows plain HTTP only when the flag is true outside production', () => {
    expect(
      resolveAllowInsecureHttpMetaboost({
        NODE_ENV: 'development',
        PARSER_ALLOW_INSECURE_HTTP_METABOOST: 'true',
      })
    ).toBe(true);
    expect(resolveAllowInsecureHttpMetaboost({ NODE_ENV: 'development' })).toBe(false);
    expect(
      resolveAllowInsecureHttpMetaboost({
        NODE_ENV: 'development',
        PARSER_ALLOW_INSECURE_HTTP_METABOOST: '1',
      })
    ).toBe(false);
    expect(
      resolveAllowInsecureHttpMetaboost({
        NODE_ENV: 'production',
        PARSER_ALLOW_INSECURE_HTTP_METABOOST: 'true',
      })
    ).toBe(false);
  });
});

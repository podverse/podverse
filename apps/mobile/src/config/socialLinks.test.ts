import { describe, expect, it } from 'vitest';

import { PODVERSE_SOCIAL_LINKS, resolveMobileSocialUrl } from './socialLinks';

describe('resolveMobileSocialUrl', () => {
  it('uses the built-in link when the variable is unset or blank', () => {
    expect(resolveMobileSocialUrl(undefined, PODVERSE_SOCIAL_LINKS.github)).toBe(
      'https://github.com/podverse'
    );
    expect(resolveMobileSocialUrl('   ', PODVERSE_SOCIAL_LINKS.github)).toBe(
      'https://github.com/podverse'
    );
  });

  it('uses a configured https address', () => {
    expect(resolveMobileSocialUrl(' https://example.com/org ', PODVERSE_SOCIAL_LINKS.github)).toBe(
      'https://example.com/org'
    );
  });

  it('keeps the built-in link when the configured value is not an http address', () => {
    expect(resolveMobileSocialUrl('javascript:alert(1)', PODVERSE_SOCIAL_LINKS.github)).toBe(
      'https://github.com/podverse'
    );
    expect(resolveMobileSocialUrl('mailto:hello@example.com', PODVERSE_SOCIAL_LINKS.github)).toBe(
      'https://github.com/podverse'
    );
  });
});

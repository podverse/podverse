import { describe, expect, it } from 'vitest';

import { resolveMembershipComparisonLocale } from './membershipComparisonCatalog.js';

describe('resolveMembershipComparisonLocale', () => {
  it('matches supported locales case-insensitively and maps legacy aliases', () => {
    expect(resolveMembershipComparisonLocale('ES')).toBe('es');
    expect(resolveMembershipComparisonLocale('el')).toBe('el-GR');
    expect(resolveMembershipComparisonLocale('el-gr')).toBe('el-GR');
  });

  it('normalizes underscores and falls back when the aliased locale is not registered yet', () => {
    expect(resolveMembershipComparisonLocale('pt_BR')).toBe('en-US');
    expect(resolveMembershipComparisonLocale('nb_NO')).toBe('en-US');
    expect(resolveMembershipComparisonLocale('nb-NO')).toBe('en-US');
  });

  it('uses en-US for unknown languages', () => {
    expect(resolveMembershipComparisonLocale('zz')).toBe('en-US');
  });
});

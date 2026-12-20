import { describe, expect, it } from 'vitest';

import { resolveMembershipComparisonLocale } from './membershipComparisonCatalog.js';

describe('resolveMembershipComparisonLocale', () => {
  it('matches supported locales case-insensitively and maps legacy aliases', () => {
    expect(resolveMembershipComparisonLocale('ES')).toBe('es');
    expect(resolveMembershipComparisonLocale('el')).toBe('el-GR');
    expect(resolveMembershipComparisonLocale('el-gr')).toBe('el-GR');
  });

  it('normalizes underscores and maps aliases onto registered locales', () => {
    expect(resolveMembershipComparisonLocale('pt_BR')).toBe('pt-BR');
    expect(resolveMembershipComparisonLocale('nb_NO')).toBe('nb');
    expect(resolveMembershipComparisonLocale('nb-NO')).toBe('nb');
  });

  it('uses en-US for unknown languages', () => {
    expect(resolveMembershipComparisonLocale('zz')).toBe('en-US');
  });
});

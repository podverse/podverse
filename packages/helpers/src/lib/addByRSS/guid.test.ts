import { describe, expect, it } from 'vitest';

import { normalizeAddByRSSGuid } from './guid.js';

describe('normalizeAddByRSSGuid', () => {
  it('trims and lowercases a guid, and gives null for an empty one', () => {
    expect(normalizeAddByRSSGuid('  ABC-Def-123 ')).toBe('abc-def-123');
    expect(normalizeAddByRSSGuid('')).toBeNull();
    expect(normalizeAddByRSSGuid('   ')).toBeNull();
    expect(normalizeAddByRSSGuid(null)).toBeNull();
    expect(normalizeAddByRSSGuid(undefined)).toBeNull();
  });
});

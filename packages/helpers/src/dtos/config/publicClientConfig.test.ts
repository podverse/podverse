import { describe, expect, it } from 'vitest';

import { readPublicClientDirectoryFilter } from './publicClientConfig.js';

describe('readPublicClientDirectoryFilter', () => {
  it('keeps column, off, and engine', () => {
    expect(readPublicClientDirectoryFilter('column')).toBe('column');
    expect(readPublicClientDirectoryFilter('off')).toBe('off');
    expect(readPublicClientDirectoryFilter('engine')).toBe('engine');
  });

  it('defaults missing or unknown values to column', () => {
    expect(readPublicClientDirectoryFilter(undefined)).toBe('column');
    expect(readPublicClientDirectoryFilter(null)).toBe('column');
    expect(readPublicClientDirectoryFilter('meilisearch')).toBe('column');
  });
});

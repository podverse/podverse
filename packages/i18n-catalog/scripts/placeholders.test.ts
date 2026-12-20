import { describe, expect, it } from 'vitest';

import { extractMessageSignature, signaturesMatch } from './placeholders.js';

describe('extractMessageSignature', () => {
  it('reads simple placeholders and ICU plural categories', () => {
    const signature = extractMessageSignature(
      'Hello {name}: {count, plural, one {# item} other {# items}}'
    );
    expect(signature.placeholders).toEqual(['name']);
    expect(signature.icuVariables).toEqual(['count']);
    expect(signature.icuCategories.count).toEqual(['one', 'other']);
  });

  it('detects a missing placeholder', () => {
    const source = extractMessageSignature('Hello {name}');
    const candidate = extractMessageSignature('Hello');
    expect(signaturesMatch(source, candidate)).toBe(false);
  });
});

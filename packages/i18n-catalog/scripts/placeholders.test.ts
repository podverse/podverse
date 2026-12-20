import { describe, expect, it } from 'vitest';

import { extractMessageSignature, signaturesMatch } from './placeholders.js';

const ENGLISH_ITEMS = '{count, plural, one {# item} other {# items}}';

describe('extractMessageSignature', () => {
  it('reads simple placeholders and ICU plural categories', () => {
    const signature = extractMessageSignature(
      'Hello {name}: {count, plural, one {# item} other {# items}}'
    );
    expect(signature.placeholders).toEqual(['name']);
    expect(signature.icuVariables).toEqual(['count']);
    expect(signature.icuCategories.count).toEqual(['one', 'other']);
    expect(signature.icuTypes.count).toBe('plural');
  });

  it('detects a missing placeholder', () => {
    const source = extractMessageSignature('Hello {name}');
    const candidate = extractMessageSignature('Hello');
    expect(signaturesMatch(source, candidate)).toBe(false);
  });
});

describe('signaturesMatch locale plurals', () => {
  const source = extractMessageSignature(ENGLISH_ITEMS);

  it('accepts Lithuanian few and many when the locale is lt', () => {
    const candidate = extractMessageSignature(
      '{count, plural, one {# elementas} few {# elementai} many {# elemento} other {# elementų}}'
    );
    expect(signaturesMatch(source, candidate, 'lt')).toBe(true);
  });

  it('accepts Russian few and many when the locale is ru', () => {
    const candidate = extractMessageSignature(
      '{count, plural, one {# элемент} few {# элемента} many {# элементов} other {# элемента}}'
    );
    expect(signaturesMatch(source, candidate, 'ru')).toBe(true);
  });

  it('accepts Japanese other-only plurals', () => {
    const candidate = extractMessageSignature('{count, plural, other {# 件}}');
    expect(signaturesMatch(source, candidate, 'ja')).toBe(true);
  });

  it('rejects Japanese few', () => {
    const candidate = extractMessageSignature('{count, plural, few {# 件} other {# 件}}');
    expect(signaturesMatch(source, candidate, 'ja')).toBe(false);
  });

  it('still requires exact categories when no locale is given', () => {
    const candidate = extractMessageSignature(
      '{count, plural, one {# elementas} few {# elementai} other {# elementų}}'
    );
    expect(signaturesMatch(source, candidate)).toBe(false);
  });
});

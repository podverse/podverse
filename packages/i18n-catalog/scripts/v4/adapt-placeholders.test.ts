import { describe, expect, it } from 'vitest';

import { adaptLegacyPlaceholders, placeholdersFit } from './adapt-placeholders.js';

describe('adaptLegacyPlaceholders', () => {
  it('rewrites v4 {{var}} and %s tokens onto NextGen placeholders', () => {
    expect(adaptLegacyPlaceholders('Hola {{name}}', 'Hello {name}')).toBe('Hola {name}');
    expect(adaptLegacyPlaceholders('Página %s', 'Page {page}')).toBe('Página {page}');
    expect(placeholdersFit('Hello {name}', 'Hola {name}', 'es')).toBe(true);
  });
});

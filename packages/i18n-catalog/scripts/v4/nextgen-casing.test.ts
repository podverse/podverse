import { describe, expect, it } from 'vitest';

import { applyNextGenCasing, differsOnlyByCase } from './nextgen-casing.js';

describe('applyNextGenCasing', () => {
  it('writes the NextGen original when the v4 value differs only by capitalization', () => {
    expect(differsOnlyByCase('ahora suena', 'Ahora suena', 'es')).toBe(true);
    expect(applyNextGenCasing('ahora suena', 'Ahora suena', 'es')).toBe('Ahora suena');
  });

  it('keeps the v4 wording when the translation itself changed', () => {
    expect(applyNextGenCasing('Jetzt läuft', 'Aktuelle Wiedergabe', 'de')).toBe('Jetzt läuft');
  });
});

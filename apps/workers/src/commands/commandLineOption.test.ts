import { describe, expect, it } from 'vitest';

import { hasOption } from './commandLineOption.js';

describe('hasOption', () => {
  it('is true only for an own flag, including an empty string', () => {
    expect(hasOption({}, 'dry-run')).toBe(false);
    expect(hasOption({ 'dry-run': '' }, 'dry-run')).toBe(true);
    expect(hasOption({ stage: 'pilot' }, 'stage')).toBe(true);
    expect(hasOption({ max: ['1'] }, 'max')).toBe(true);
    expect(hasOption(Object.create({ 'dry-run': '' }), 'dry-run')).toBe(false);
  });
});

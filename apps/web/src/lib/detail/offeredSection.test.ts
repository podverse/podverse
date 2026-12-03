import { describe, expect, it } from 'vitest';

import { sectionWhenHidden } from './offeredSection';

describe('sectionWhenHidden', () => {
  it('keeps a requested section that is still offered', () => {
    expect(sectionWhenHidden('about', ['episodes', 'about', 'clips'])).toBe('about');
    expect(sectionWhenHidden('clips', ['episodes', 'clips'])).toBe('clips');
  });

  it('sends a hidden About or Summary to the first section still offered', () => {
    expect(sectionWhenHidden('about', ['episodes', 'clips'])).toBe('episodes');
    expect(sectionWhenHidden('summary', ['chapters', 'clips'])).toBe('chapters');
    expect(sectionWhenHidden('summary', ['transcript', 'people'])).toBe('transcript');
  });

  it('leaves any other missing section requested', () => {
    expect(sectionWhenHidden('settings', ['episodes', 'clips'])).toBe('settings');
    expect(sectionWhenHidden('people', ['summary', 'clips'])).toBe('people');
  });

  it('returns null when a hidden About or Summary was the only section', () => {
    expect(sectionWhenHidden('summary', [])).toBeNull();
    expect(sectionWhenHidden('about', [])).toBeNull();
  });
});

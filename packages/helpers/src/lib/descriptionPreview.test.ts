import { describe, expect, it } from 'vitest';

import { readDescriptionDocument } from './descriptionDocument.js';
import {
  buildArchivedDescriptionValue,
  descriptionProseText,
  hasDescriptionProse,
} from './descriptionPreview.js';

describe('hasDescriptionProse', () => {
  it('is false when the description is missing or both fields are empty', () => {
    expect(hasDescriptionProse(null)).toBe(false);
    expect(hasDescriptionProse(undefined)).toBe(false);
    expect(hasDescriptionProse({ preview: '', value: '' })).toBe(false);
    expect(hasDescriptionProse({ preview: null, value: null })).toBe(false);
  });

  it('is true when either stored field has text, including whitespace', () => {
    expect(hasDescriptionProse({ value: 'Notes' })).toBe(true);
    expect(hasDescriptionProse({ preview: 'Short' })).toBe(true);
    expect(hasDescriptionProse({ preview: ' ', value: '' })).toBe(true);
  });

  it('prefers the full value over the preview for the pane body', () => {
    expect(descriptionProseText({ preview: 'Short', value: 'Full notes' })).toBe('Full notes');
    expect(descriptionProseText({ preview: 'Short', value: '' })).toBe('Short');
    expect(descriptionProseText(null)).toBe('');
  });
});

describe('buildArchivedDescriptionValue', () => {
  it('returns an empty string for an empty preview', () => {
    expect(buildArchivedDescriptionValue('')).toBe('');
  });

  it('wraps the escaped preview in a paragraph that strict parsing accepts', () => {
    const preview = `Tom & Jerry <3 "quotes" and 'apostrophes'`;
    const value = buildArchivedDescriptionValue(preview);

    expect(value).toBe('Tom & Jerry \\<3 "quotes" and \'apostrophes\'');
    expect(readDescriptionDocument(value).rich).toEqual([
      { kind: 'p', children: [{ kind: 'text', text: preview }] },
    ]);
  });
});

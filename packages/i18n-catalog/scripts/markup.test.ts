import { describe, expect, it } from 'vitest';

import { describeMarkupMismatch, extractHttpUrls, extractMarkupTags } from './markup.js';

describe('extractMarkupTags', () => {
  it('reads rich-text tags and HTML tags with attributes', () => {
    expect(extractMarkupTags('See <link>Terms</link>.')).toEqual(['</link>', '<link>']);
    expect(extractMarkupTags('<a href="{link}">verify</a>')).toEqual(['</a>', '<a href="{link}">']);
  });
});

describe('describeMarkupMismatch', () => {
  it('accepts matching tags and a localized example URL', () => {
    expect(
      describeMarkupMismatch(
        'feed_url_example',
        'https://example.com/feed.xml',
        'https://ejemplo.com/feed.xml'
      )
    ).toBeNull();
    expect(
      describeMarkupMismatch(
        'banner_message',
        'See our <termsLink>Terms of Service</termsLink>.',
        'Consulte nuestros <termsLink>Términos de servicio</termsLink>.'
      )
    ).toBeNull();
  });

  it('rejects a missing tag, a new URL, and dangerous markup', () => {
    expect(
      describeMarkupMismatch(
        'banner_message',
        'See our <termsLink>Terms of Service</termsLink>.',
        'See our Terms of Service.'
      )
    ).toContain('expected tags');
    expect(
      describeMarkupMismatch('login', 'Log in to continue.', 'Log in at https://evil.example')
    ).toContain('adds a URL');
    expect(describeMarkupMismatch('login', 'Log in to continue.', 'javascript:alert(1)')).toContain(
      'javascript URL'
    );
    expect(extractHttpUrls('Visit https://example.com/feed.xml.')).toEqual([
      'https://example.com/feed.xml',
    ]);
  });
});

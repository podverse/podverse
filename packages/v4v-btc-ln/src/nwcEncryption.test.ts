import { describe, expect, it } from 'vitest';

import { preferredNwcEncryption } from './nwcEncryption.js';

describe('preferredNwcEncryption', () => {
  it('prefers nip44_v2 when the encryption tag lists both schemes', () => {
    expect(preferredNwcEncryption([['encryption', 'nip44_v2 nip04']])).toBe('nip44_v2');
  });

  it('returns nip04 when the encryption tag lists only nip04', () => {
    expect(preferredNwcEncryption([['encryption', 'nip04']])).toBe('nip04');
  });

  it('returns null when the encryption tag is empty', () => {
    expect(preferredNwcEncryption([['encryption', '']])).toBeNull();
    expect(preferredNwcEncryption([['encryption']])).toBeNull();
  });

  it('returns nip04 when the wallet sends no tags', () => {
    expect(preferredNwcEncryption([])).toBe('nip04');
  });

  it('returns nip44_v2 for version 1.0 with no encryption tag', () => {
    expect(preferredNwcEncryption([['v', '1.0']])).toBe('nip44_v2');
  });

  it('lets the encryption tag decide when a version tag is also present', () => {
    expect(
      preferredNwcEncryption([
        ['v', '1.0'],
        ['encryption', 'nip44_v2'],
      ])
    ).toBe('nip44_v2');
    expect(
      preferredNwcEncryption([
        ['v', '1.0'],
        ['encryption', 'nip04'],
      ])
    ).toBe('nip04');
  });
});

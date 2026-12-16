import { createHash } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import { sha256Bytes } from './sha256.js';

const hex = (bytes: Uint8Array): string =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

describe('sha256Bytes', () => {
  it('matches the empty-string and abc vectors', () => {
    expect(hex(sha256Bytes(new Uint8Array()))).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
    );
    expect(hex(sha256Bytes(new TextEncoder().encode('abc')))).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
    );
  });

  it('matches node for a 32-byte preimage', () => {
    const preimage = Uint8Array.from({ length: 32 }, () => 0x11);
    const expected = createHash('sha256').update(preimage).digest('hex');
    expect(hex(sha256Bytes(preimage))).toBe(expected);
  });
});

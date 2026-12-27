import { afterEach, describe, expect, it } from 'vitest';

import { clearCookie, readCookie, writeCookie } from '@podverse/helpers-browser';

let mockCookie = '';

function setMockDocumentCookie(cookie: string) {
  mockCookie = cookie;
  Object.defineProperty(document, 'cookie', {
    configurable: true,
    get: () => mockCookie,
    set: (value: string) => {
      mockCookie = value;
    },
  });
}

describe('cookie utilities', () => {
  afterEach(() => {
    Reflect.deleteProperty(document, 'cookie');
  });

  it('reads matching cookie values and keeps "=" inside values', () => {
    setMockDocumentCookie('foo=bar; token=a=b=c; x=y');
    expect(readCookie('foo')).toBe('bar');
    expect(readCookie('token')).toBe('a=b=c');
    expect(readCookie('missing')).toBeUndefined();
  });

  it('writes cookies with path and max-age', () => {
    setMockDocumentCookie('');
    writeCookie('theme', 'dark', 120);
    expect(document.cookie).toBe('theme=dark; path=/; max-age=120');
  });

  it('clears cookies with max-age 0', () => {
    setMockDocumentCookie('theme=dark');
    clearCookie('theme');
    expect(document.cookie).toBe('theme=; path=/; max-age=0');
  });
});

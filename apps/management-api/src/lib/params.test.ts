import { describe, expect, it } from 'vitest';

import { parseIdParam } from './params.js';

describe('parseIdParam', () => {
  it.each<[string | string[] | undefined, number | null]>([
    [undefined, null],
    ['', null],
    ['   ', null],
    ['abc', null],
    [[], null],
    [['12'], null],
    ['0', 0],
    ['-3', -3],
    ['+12', 12],
    ['12', 12],
    ['12abc', 12],
    [' 12', 12],
    ['1.9', 1],
    ['0x10', 0],
  ])('parses %j to %j', (raw, expected) => {
    expect(parseIdParam(raw)).toBe(expected);
  });
});

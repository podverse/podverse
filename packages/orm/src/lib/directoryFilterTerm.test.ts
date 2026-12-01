import { FindOperator } from 'typeorm';
import { describe, expect, it } from 'vitest';

import {
  acceptedDirectoryFilterIds,
  containsLikePattern,
  escapeLikePattern,
  orderByIdTexts,
  prefixLikePattern,
  titleContains,
} from './directoryFilterTerm.js';

describe('escapeLikePattern', () => {
  it('escapes backslash, percent, and underscore for a bound LIKE pattern', () => {
    expect(escapeLikePattern('\\%_')).toBe('\\\\\\%\\_');
    expect(containsLikePattern('\\%_')).toBe('%\\\\\\%\\_%');
    expect(prefixLikePattern('\\%_')).toBe('\\\\\\%\\_%');
  });
});

describe('titleContains', () => {
  it('binds the contains pattern and does not put the term in the SQL text', () => {
    const term = 'a\\b%c_d';
    const operator = titleContains(term);
    expect(operator).toBeInstanceOf(FindOperator);
    if (!(operator instanceof FindOperator)) {
      return;
    }
    const toSql = operator.getSql;
    expect(typeof toSql).toBe('function');
    if (typeof toSql !== 'function') {
      return;
    }
    const sql = toSql('title');
    expect(sql).toBe(`title ILIKE :directoryFilterTerm ESCAPE '\\'`);
    expect(sql).not.toContain(term);
    expect(operator.objectLiteralParameters).toEqual({
      directoryFilterTerm: containsLikePattern(term),
    });
  });
});

describe('acceptedDirectoryFilterIds', () => {
  it('keeps at most 100 ids of length 1 through 512 and drops a control character', () => {
    const first = 'z'.repeat(512);
    const rest = ['ok ok', ...Array.from({ length: 98 }, (_, index) => `id-${index}`)];
    const kept = [first, ...rest];
    const ids = [first, 'bad\nid', '', 'y'.repeat(513), ...rest, 'one-past'];
    expect(acceptedDirectoryFilterIds(ids)).toEqual(kept);
  });
});

describe('orderByIdTexts', () => {
  it('returns rows in the given id order and drops a row whose id is absent', () => {
    const rows = [
      { id: 'b', label: 'B' },
      { id: 'a', label: 'A-first' },
      { id: 'a', label: 'A-second' },
      { id: 'c', label: 'C' },
    ];
    expect(orderByIdTexts(rows, ['c', 'missing', 'a'], (row) => row.id)).toEqual([
      { id: 'c', label: 'C' },
      { id: 'a', label: 'A-first' },
    ]);
  });
});

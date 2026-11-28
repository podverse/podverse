import { describe, expect, it } from 'vitest';

import {
  readQueryResultRows,
  readTypeOrmQueryRows,
  readTypeOrmStatementRowCount,
} from './queryResultRows.js';

describe('readQueryResultRows', () => {
  it('returns a plain row array as is', () => {
    const rows = [{ id: 1 }, { id: 2 }];

    expect(readQueryResultRows(rows)).toBe(rows);
  });

  it('reads the rows from a [rows, affectedCount] tuple', () => {
    const rows = [{ id: 1 }, { id: 2 }];

    expect(readQueryResultRows([rows, 2])).toBe(rows);
  });

  it('returns null for non-array values', () => {
    expect(readQueryResultRows({ id: 1 })).toBeNull();
  });
});

describe('readTypeOrmQueryRows', () => {
  it('unwraps only a length-2 tuple whose second slot is a number', () => {
    const rows = [{ id: 1 }, { id: 2 }];
    const nested = [[{ id: 1 }], [{ id: 2 }]];
    const stringCount = [rows, '2'];
    const length3 = [rows, 2, 'extra'];

    expect(readTypeOrmQueryRows(rows)).toBe(rows);
    expect(readTypeOrmQueryRows([rows, 2])).toBe(rows);
    expect(readTypeOrmQueryRows([rows, 0])).toBe(rows);
    expect(readTypeOrmQueryRows(nested)).toBe(nested);
    expect(readTypeOrmQueryRows(stringCount)).toBe(stringCount);
    expect(readTypeOrmQueryRows(length3)).toBe(length3);
    expect(readTypeOrmQueryRows(null)).toEqual([]);
    expect(readTypeOrmQueryRows(undefined)).toEqual([]);
    expect(readTypeOrmQueryRows({ rowCount: 1 })).toEqual([]);
  });
});

describe('readTypeOrmStatementRowCount', () => {
  it('reads a finite count from tuple slot 1 or rowCount', () => {
    const rows = [{ id: 1 }];

    expect(readTypeOrmStatementRowCount([rows, 3])).toBe(3);
    expect(readTypeOrmStatementRowCount([rows, 0])).toBe(0);
    expect(readTypeOrmStatementRowCount([rows, Number.NaN])).toBe(0);
    expect(readTypeOrmStatementRowCount([rows, Number.POSITIVE_INFINITY])).toBe(0);
    expect(readTypeOrmStatementRowCount([rows, '3'])).toBe(0);
    expect(readTypeOrmStatementRowCount({ rowCount: 4 })).toBe(4);
    expect(readTypeOrmStatementRowCount({ rowCount: 0 })).toBe(0);
    expect(readTypeOrmStatementRowCount({ rowCount: Number.NaN })).toBe(0);
    expect(readTypeOrmStatementRowCount(null)).toBe(0);
    expect(readTypeOrmStatementRowCount(undefined)).toBe(0);
    expect(readTypeOrmStatementRowCount([])).toBe(0);
  });
});

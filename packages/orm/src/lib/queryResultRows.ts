export function readQueryResultRows(value: unknown): unknown[] | null {
  if (!Array.isArray(value)) {
    return null;
  }

  const first: unknown = value[0];
  // Postgres UPDATE and DELETE results from TypeORM are [rows, affectedCount].
  if (Array.isArray(first)) {
    return first;
  }

  return value;
}

/** SELECT and INSERT return the rows; UPDATE and DELETE return `[rows, rowCount]`. */
export function readTypeOrmQueryRows(result: unknown): unknown[] {
  if (!Array.isArray(result)) {
    return [];
  }
  if (result.length === 2 && Array.isArray(result[0]) && typeof result[1] === 'number') {
    return result[0];
  }
  return result;
}

/** Affected-row count from a TypeORM `query()` result: tuple slot 1, or `rowCount`. */
export function readTypeOrmStatementRowCount(result: unknown): number {
  if (Array.isArray(result)) {
    const count = result[1];
    if (typeof count === 'number' && Number.isFinite(count)) {
      return count;
    }
  }
  if (typeof result === 'object' && result !== null) {
    const rowCount = Reflect.get(result, 'rowCount');
    if (typeof rowCount === 'number' && Number.isFinite(rowCount)) {
      return rowCount;
    }
  }
  return 0;
}

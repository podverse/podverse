import { describe, expect, it } from 'vitest';

import { safeJsonParse } from './serialization';

describe('safeJsonParse', () => {
  it('returns the parsed value', () => {
    expect(safeJsonParse('{"id":1}')).toEqual({ id: 1 });
  });

  it('returns null for malformed, empty, or JSON null payloads', () => {
    expect(safeJsonParse('')).toBeNull();
    expect(safeJsonParse('{')).toBeNull();
    expect(safeJsonParse('null')).toBeNull();
  });
});

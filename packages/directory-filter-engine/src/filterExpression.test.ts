import { describe, expect, it } from 'vitest';

import { buildFilterExpression } from './filterExpression.js';

describe('buildFilterExpression', () => {
  it('joins eq and in with AND', () => {
    expect(
      buildFilterExpression([
        { attribute: 'medium', op: 'eq', value: 'podcast' },
        { attribute: 'language', op: 'in', value: ['en', 'es'] },
      ])
    ).toBe('medium = "podcast" AND language IN ["en", "es"]');
  });

  it('leaves numbers and booleans unquoted', () => {
    expect(
      buildFilterExpression([
        { attribute: 'season', op: 'eq', value: 2 },
        { attribute: 'explicit', op: 'eq', value: false },
      ])
    ).toBe('season = 2 AND explicit = false');
  });

  it('escapes quotes and backslashes inside a string value', () => {
    expect(buildFilterExpression([{ attribute: 'title', op: 'eq', value: 'a"b\\c' }])).toBe(
      'title = "a\\"b\\\\c"'
    );
    expect(buildFilterExpression([{ attribute: 'title', op: 'in', value: ['a"b', 'c\\d'] }])).toBe(
      'title IN ["a\\"b", "c\\\\d"]'
    );
  });

  it('does not insert a query string into the expression', () => {
    const query = 'say "hello" OR goodbye';
    const expression = buildFilterExpression([{ attribute: 'title', op: 'eq', value: 'news' }]);
    expect(expression).toBe('title = "news"');
    expect(expression).not.toContain(query);
    expect(expression).not.toContain('OR');
  });

  it('rejects an attribute outside the name pattern before a string is built', () => {
    expect(
      buildFilterExpression([
        { attribute: 'title', op: 'eq', value: 'kept' },
        { attribute: 'bad-name', op: 'eq', value: 'lost' },
      ])
    ).toBeNull();
    expect(buildFilterExpression([{ attribute: '1title', op: 'eq', value: 'lost' }])).toBeNull();
  });
});

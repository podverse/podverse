import { describe, expect, it } from 'vitest';

import { readApiErrorMessage, readApiErrorStatus } from './apiErrorMessage';

describe('readApiErrorMessage', () => {
  it('reads the nested response message', () => {
    expect(readApiErrorMessage({ response: { data: { message: 'nope' } } })).toBe('nope');
  });

  it('returns undefined when the payload is not an API error', () => {
    expect(readApiErrorMessage('nope')).toBeUndefined();
    expect(readApiErrorMessage({ response: { data: {} } })).toBeUndefined();
    expect(readApiErrorMessage({ response: { data: { message: 12 } } })).toBeUndefined();
  });
});

describe('readApiErrorStatus', () => {
  it('reads a numeric response status', () => {
    expect(readApiErrorStatus({ response: { status: 401 } })).toBe(401);
  });

  it('returns undefined when status is missing or not a number', () => {
    expect(readApiErrorStatus({ response: { status: '401' } })).toBeUndefined();
    expect(readApiErrorStatus(null)).toBeUndefined();
  });
});

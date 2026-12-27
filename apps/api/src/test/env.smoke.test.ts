import { describe, expect, it } from 'vitest';

describe('API test environment', () => {
  it('has test DB configured with test database name (isolated from dev DB)', () => {
    expect(process.env.DB_PORT).toBeDefined();
    expect(process.env.DB_APP_NAME).toMatch(/^podverse_app_test(_s\d+)?$/);
    expect(process.env.KEYVALDB_DB).toBeDefined();
    expect(Number(process.env.KEYVALDB_DB)).toBeGreaterThanOrEqual(1);
  });

  it('has test env vars set', () => {
    expect(process.env.NODE_ENV).toBe('test');
    expect(process.env.AUTH_JWT_SECRET).toBeDefined();
    expect(process.env.API_PORT).toBeDefined();
  });
});

import { afterEach, describe, expect, it } from 'vitest';

import {
  buildPodverseApiTestEnv,
  buildPodverseManagementApiTestEnv,
} from './podverseTestEnv.js';

const SLOT_KEYS = [
  'TEST_DB_PORT',
  'TEST_DB_NAME',
  'TEST_MANAGEMENT_DB_NAME',
  'TEST_KEYVALDB_PORT',
  'TEST_KEYVALDB_DB',
  'TEST_KEYVALDB_PASSWORD',
  'TEST_DB_APP_READ_PASSWORD',
  'TEST_DB_APP_READ_WRITE_PASSWORD',
  'TEST_MQ_PORT',
  'E2E_WEB_API_PORT',
  'E2E_WEB_PORT',
  'E2E_MANAGEMENT_API_PORT',
  'E2E_MANAGEMENT_WEB_PORT',
  'VITEST_API_PORT',
  'VITEST_MANAGEMENT_API_PORT',
] as const;

describe('podverseTestEnv slot isolation', () => {
  const saved: Record<string, string | undefined> = {};

  afterEach(() => {
    for (const key of SLOT_KEYS) {
      if (saved[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = saved[key];
      }
      delete saved[key];
    }
  });

  const setEnv = (overrides: Record<string, string>) => {
    for (const key of SLOT_KEYS) {
      saved[key] = process.env[key];
      delete process.env[key];
    }
    for (const [key, value] of Object.entries(overrides)) {
      process.env[key] = value;
    }
  };

  it('defaults to shared local backing infra ports and slot 0 test DBs when unset', () => {
    setEnv({});
    const api = buildPodverseApiTestEnv({ profile: 'apiVitest' });
    expect(api.DB_PORT).toBe('5432');
    expect(api.DB_APP_NAME).toBe('podverse_app_test');
    expect(api.KEYVALDB_PORT).toBe('6379');
    expect(api.KEYVALDB_DB).toBe('1');
    expect(api.MESSAGE_QUEUE_PORT).toBe('5684');
    expect(api.API_PORT).toBe('29999');

    const mgmt = buildPodverseManagementApiTestEnv({ profile: 'managementApiE2e' });
    expect(mgmt.DB_PORT).toBe('5432');
    expect(mgmt.DB_MANAGEMENT_NAME).toBe('podverse_management_test');
    expect(mgmt.KEYVALDB_DB).toBe('1');
    expect(mgmt.API_PORT).toBe('4130');
  });

  it('applies worktree slot overrides for DBs, Valkey DB index, and ports', () => {
    setEnv({
      TEST_DB_NAME: 'podverse_app_test_s2',
      TEST_MANAGEMENT_DB_NAME: 'podverse_management_test_s2',
      TEST_KEYVALDB_DB: '5',
      TEST_KEYVALDB_PASSWORD: 'local-shared-secret',
      E2E_WEB_API_PORT: '13230',
      E2E_WEB_PORT: '13232',
      E2E_MANAGEMENT_API_PORT: '13240',
      E2E_MANAGEMENT_WEB_PORT: '13242',
      VITEST_API_PORT: '13270',
      VITEST_MANAGEMENT_API_PORT: '13271',
    });

    const webE2e = buildPodverseApiTestEnv({ profile: 'apiWebE2e' });
    expect(webE2e.DB_APP_NAME).toBe('podverse_app_test_s2');
    expect(webE2e.KEYVALDB_DB).toBe('5');
    expect(webE2e.KEYVALDB_PASSWORD).toBe('local-shared-secret');
    expect(webE2e.API_PORT).toBe('13230');
    expect(webE2e.API_PUBLIC_BASE_URL).toBe('http://localhost:13230');
    expect(webE2e.API_ALLOWED_CORS_ORIGINS).toBe('http://localhost:13232');

    const vitestApi = buildPodverseApiTestEnv({ profile: 'apiVitest' });
    expect(vitestApi.API_PORT).toBe('13270');

    const mgmtE2e = buildPodverseManagementApiTestEnv({ profile: 'managementApiE2e' });
    expect(mgmtE2e.DB_APP_NAME).toBe('podverse_app_test_s2');
    expect(mgmtE2e.DB_MANAGEMENT_NAME).toBe('podverse_management_test_s2');
    expect(mgmtE2e.KEYVALDB_DB).toBe('5');
    expect(mgmtE2e.API_PORT).toBe('13240');
    expect(mgmtE2e.API_ALLOWED_CORS_ORIGINS).toBe('http://localhost:13242');
  });
});

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { validateObservabilityConfigFromEnv } from '@podverse/observability/config';

import {
  buildManagementApiEnvBucketOffForPlaywright,
  buildManagementApiPlaywrightCommand,
  buildManagementSidecarEnvForPlaywright,
  buildManagementSidecarPlaywrightCommand,
  buildManagementWebE2eAppEnv,
  buildManagementWebE2eStartCommand,
} from '../../playwright.management-api-env';

const toProcessEnv = (env: Record<string, string>): NodeJS.ProcessEnv => ({
  ...env,
  NODE_ENV: 'production',
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('Playwright E2E management-web app env', () => {
  it('passes observability validation for instrumentation hook', () => {
    expect(() =>
      validateObservabilityConfigFromEnv(toProcessEnv(buildManagementWebE2eAppEnv()))
    ).not.toThrow();
  });

  it('builds management API and sidecar dependencies before starting servers by default', () => {
    vi.stubEnv('E2E_SKIP_BUILD', '0');

    expect(
      buildManagementApiPlaywrightCommand(buildManagementApiEnvBucketOffForPlaywright())
    ).toMatch(
      /^npm run build -w @podverse\/helpers-config && npm run build -w @podverse\/management-api && /
    );
    expect(
      buildManagementSidecarPlaywrightCommand(buildManagementSidecarEnvForPlaywright())
    ).toMatch(/^npm run build -w @podverse\/management-web-sidecar && /);
    expect(buildManagementWebE2eStartCommand()).toContain(
      'bash scripts/e2e/build-and-start-next-standalone.sh @podverse/management-web'
    );
  });

  it('omits build prefixes and checks dist directories when E2E_SKIP_BUILD=1', () => {
    vi.stubEnv('E2E_SKIP_BUILD', '1');

    const apiCommand = buildManagementApiPlaywrightCommand(
      buildManagementApiEnvBucketOffForPlaywright()
    );
    expect(apiCommand).not.toContain('npm run build');
    expect(apiCommand).toContain('test -d packages/helpers-config/dist');
    expect(apiCommand).toContain('test -d apps/management-api/dist');

    const sidecarCommand = buildManagementSidecarPlaywrightCommand(
      buildManagementSidecarEnvForPlaywright()
    );
    expect(sidecarCommand).not.toContain('npm run build');
    expect(sidecarCommand).toContain('test -d apps/management-web/sidecar/dist');
  });

  it('fails fast when skipped build dist outputs are missing', () => {
    vi.stubEnv('E2E_SKIP_BUILD', '1');

    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'podverse-mgmt-skip-build-'));
    try {
      const result = spawnSync(
        'bash',
        ['-c', buildManagementApiPlaywrightCommand(buildManagementApiEnvBucketOffForPlaywright())],
        { cwd: tempDir, encoding: 'utf8' }
      );
      expect(result.status).toBe(1);
      expect(result.stderr).toContain(
        'E2E_SKIP_BUILD=1 requires existing packages/helpers-config/dist'
      );
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });
});

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { validateObservabilityConfigFromEnv } from '@podverse/observability/config';

import { buildE2eWebAppEnv } from '../../playwright.e2e-server-env';
import { buildE2eWebServers } from '../../playwright.e2e-webservers';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const STANDALONE_SCRIPT = path.join(REPO_ROOT, 'scripts/e2e/build-and-start-next-standalone.sh');

const toProcessEnv = (env: Record<string, string>): NodeJS.ProcessEnv => ({
  ...env,
  NODE_ENV: 'production',
});

const serverByPort = (port: number) => {
  const server = buildE2eWebServers().find((entry) => entry.port === port);
  if (!server) {
    throw new Error(`Missing web Playwright server on port ${port}`);
  }
  return server;
};

const withTempDir = (prefix: string, run: (tempDir: string) => void) => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  try {
    run(tempDir);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
};

// org-sandbox exports linked-worktree slot ports globally inside the container;
// clear them so the default-port assertions do not depend on the host environment.
beforeEach(() => {
  vi.stubEnv('E2E_WEB_API_PORT', '');
  vi.stubEnv('E2E_WEB_SIDECAR_PORT', '');
  vi.stubEnv('E2E_WEB_PORT', '');
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('Playwright E2E web app env', () => {
  it('passes observability validation for instrumentation hook', () => {
    expect(() =>
      validateObservabilityConfigFromEnv(toProcessEnv(buildE2eWebAppEnv()))
    ).not.toThrow();
  });

  it('builds web dependencies before starting servers by default', () => {
    vi.stubEnv('E2E_SKIP_BUILD', '0');

    expect(serverByPort(4030).command).toMatch(
      /^npm run build -w @podverse\/helpers-config && npm run build -w @podverse\/api && /
    );
    expect(serverByPort(4031).command).toMatch(/^npm run build -w @podverse\/web-sidecar && /);
    expect(serverByPort(4032).command).toContain(
      'bash scripts/e2e/build-and-start-next-standalone.sh @podverse/web'
    );
  });

  it('uses linked-worktree slot ports when E2E_WEB_* ports are set', () => {
    vi.stubEnv('E2E_WEB_API_PORT', '13230');
    vi.stubEnv('E2E_WEB_SIDECAR_PORT', '13231');
    vi.stubEnv('E2E_WEB_PORT', '13232');

    expect(buildE2eWebServers().map(({ port }) => port)).toEqual([13230, 13231, 13232, 2111]);
    expect(buildE2eWebAppEnv()).toMatchObject({
      PORT: '13232',
      NEXT_PUBLIC_API_PORT: '13230',
      RUNTIME_CONFIG_URL: 'http://localhost:13231',
    });
  });

  it('pins test-assets to port 2111 when a linked-worktree slot sets TEST_ASSETS_PORT', () => {
    vi.stubEnv('TEST_ASSETS_PORT', '13160');

    expect(serverByPort(2111).command).toContain('TEST_ASSETS_PORT=2111');
  });

  it('omits build prefixes and checks dist directories when E2E_SKIP_BUILD=1', () => {
    vi.stubEnv('E2E_SKIP_BUILD', '1');

    const apiCommand = serverByPort(4030).command;
    expect(apiCommand).not.toContain('npm run build');
    expect(apiCommand).toContain('test -d packages/helpers-config/dist');
    expect(apiCommand).toContain('test -d apps/api/dist');

    const sidecarCommand = serverByPort(4031).command;
    expect(sidecarCommand).not.toContain('npm run build');
    expect(sidecarCommand).toContain('test -d apps/web/sidecar/dist');

    expect(serverByPort(4032).command).toContain(
      'bash scripts/e2e/build-and-start-next-standalone.sh @podverse/web'
    );
  });

  it('fails fast when skipped build dist outputs are missing', () => {
    vi.stubEnv('E2E_SKIP_BUILD', '1');

    withTempDir('podverse-web-skip-build-', (tempDir) => {
      const result = spawnSync('bash', ['-c', serverByPort(4030).command], {
        cwd: tempDir,
        encoding: 'utf8',
      });
      expect(result.status).toBe(1);
      expect(result.stderr).toContain(
        'E2E_SKIP_BUILD=1 requires existing packages/helpers-config/dist'
      );
    });
  });

  it('standalone start script fails fast when skipped standalone output is missing', () => {
    withTempDir('podverse-web-standalone-missing-', (tempDir) => {
      const cases = [
        {
          workspace: '@podverse/web',
          bundle: 'apps/web/.next/standalone/apps/web/server.js',
        },
        {
          workspace: '@podverse/management-web',
          bundle: 'apps/management-web/.next/standalone/apps/management-web/server.js',
        },
      ];
      for (const { workspace, bundle } of cases) {
        const result = spawnSync('bash', [STANDALONE_SCRIPT, workspace], {
          cwd: tempDir,
          env: { ...process.env, E2E_SKIP_BUILD: '1' },
          encoding: 'utf8',
        });
        expect(result.status).toBe(1);
        expect(result.stderr).toContain(
          `E2E_SKIP_BUILD=1 but missing standalone bundle: ${bundle}`
        );
      }
    });
  });

  it('standalone start script fails fast when standalone static output is missing', () => {
    withTempDir('podverse-web-standalone-static-', (tempDir) => {
      const serverDir = path.join(tempDir, 'apps/web/.next/standalone/apps/web');
      fs.mkdirSync(serverDir, { recursive: true });
      fs.writeFileSync(path.join(serverDir, 'server.js'), '');

      const result = spawnSync('bash', [STANDALONE_SCRIPT, '@podverse/web'], {
        cwd: tempDir,
        env: { ...process.env, E2E_SKIP_BUILD: '1' },
        encoding: 'utf8',
      });
      expect(result.status).toBe(1);
      expect(result.stderr).toContain(
        'E2E_SKIP_BUILD=1 but missing standalone static output: apps/web/.next/standalone/apps/web/.next/static'
      );
    });
  });
});

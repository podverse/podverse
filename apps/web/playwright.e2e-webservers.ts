/**
 * Build webServers array for Podverse web E2E Playwright config.
 * Ports: API 4030, sidecar 4031, web 4032.
 * Depends on the shared test stack running (make test_deps): Postgres via TEST_DB_PORT
 * (default 5432) and Valkey via TEST_KEYVALDB_PORT (default 6379).
 */

import type { E2eWebSidecarEnvOptions } from './playwright.e2e-server-env';
import {
  buildE2eWebApiEnvPrefix,
  buildE2eWebAppEnvPrefix,
  buildE2eWebSidecarEnvPrefix,
  getE2eWebPorts,
} from './playwright.e2e-server-env';

export type BuildE2eWebServersOptions = E2eWebSidecarEnvOptions & {
  /** Start test-assets (2111) before sidecar/web so custom theme JSON is reachable at startup. */
  testAssetsFirst?: boolean;
};

export function buildE2eWebServers(options?: BuildE2eWebServersOptions) {
  const skipBuild = process.env.E2E_SKIP_BUILD === '1';
  const sidecarEnvPrefix = buildE2eWebSidecarEnvPrefix(options);
  const apiEnvPrefix = buildE2eWebApiEnvPrefix(options);
  const appEnvPrefix = buildE2eWebAppEnvPrefix(options);
  const buildPrefix = (workspace: string): string =>
    skipBuild ? '' : `npm run build -w ${workspace} && `;
  const requireDist = (workspaceDir: string, workspace: string): string =>
    skipBuild
      ? `test -d ${workspaceDir}/dist || { echo "E2E_SKIP_BUILD=1 requires existing ${workspaceDir}/dist for ${workspace}; run the prebuild first." >&2; exit 1; }; `
      : '';

  const { apiPort, sidecarPort, webPort } = getE2eWebPorts();
  const apiServer = {
    command: `${requireDist('packages/helpers-config', '@podverse/helpers-config')}${requireDist('apps/api', '@podverse/api')}${buildPrefix('@podverse/helpers-config')}${buildPrefix('@podverse/api')}${apiEnvPrefix} npm run start -w @podverse/api`,
    port: Number(apiPort),
    cwd: '../..',
    timeout: 420_000,
    reuseExistingServer: false,
  };

  const sidecarServer = {
    command: `${requireDist('apps/web/sidecar', '@podverse/web-sidecar')}${buildPrefix('@podverse/web-sidecar')}${sidecarEnvPrefix} node apps/web/sidecar/dist/server.js`,
    port: Number(sidecarPort),
    cwd: '../..',
    timeout: 420_000,
    reuseExistingServer: false,
  };

  const webServer = {
    command: `${appEnvPrefix} bash scripts/e2e/build-and-start-next-standalone.sh @podverse/web`,
    port: Number(webPort),
    cwd: '../..',
    timeout: 420_000,
    reuseExistingServer: false,
  };

  // Local test-asset server (port 2111) serves deterministic E2E fixtures (media, themes, etc.).
  // Redirect fixtures hop between localhost and 127.0.0.1, so the process must accept IPv4.
  // Pin TEST_ASSETS_PORT: fixture URLs hardcode :2111 while linked worktrees export a slot port.
  const testAssetsServer = {
    command: 'env BIND_ADDRESS=0.0.0.0 TEST_ASSETS_PORT=2111 npm run start -w podverse-test-assets',
    port: 2111,
    cwd: '../..',
    timeout: 30_000,
    reuseExistingServer: true,
  };

  if (options?.testAssetsFirst === true) {
    return [apiServer, testAssetsServer, sidecarServer, webServer];
  }

  return [apiServer, sidecarServer, webServer, testAssetsServer];
}

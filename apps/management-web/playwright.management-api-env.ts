/**
 * Env fragments for Playwright-spawned management-web stack (API + sidecar + Next).
 * Management API env: @podverse/helpers-config `buildPodverseManagementApiTestEnv`.
 */

import {
  buildPodverseManagementApiTestEnv,
  PODVERSE_MANAGEMENT_WEB_E2E_OBSERVABILITY_ENV,
  PODVERSE_SKIP_DOTENV_ENV,
  PODVERSE_STARTUP_VALIDATION_SILENT_ENV,
  toShellEnvPrefix,
} from '@podverse/helpers-config';

/** Default Playwright run: no inherited bucket creds; GET /storage reports disabled. */
export function buildManagementApiEnvBucketOffForPlaywright(): string {
  return toShellEnvPrefix({
    ...buildPodverseManagementApiTestEnv({
      profile: 'managementApiE2e',
      bucketMode: 'off',
    }),
    ...PODVERSE_SKIP_DOTENV_ENV,
  });
}

/**
 * Minimal valid `aws-s3` bucket env so `isBucketStorageEnabled()` is true for storage UI E2E.
 */
export function buildManagementApiEnvFakeAwsForPlaywright(): string {
  return toShellEnvPrefix({
    ...buildPodverseManagementApiTestEnv({
      profile: 'managementApiE2e',
      bucketMode: 'fakeAws',
    }),
    ...PODVERSE_SKIP_DOTENV_ENV,
  });
}

export const MANAGEMENT_SIDECAR_INTEGRATIONS_ENV_DISABLED = [
  `CLOUDFLARE_WEB_ANALYTICS_ENABLED=false`,
  `CLOUDFLARE_WEB_ANALYTICS_TOKEN=`,
].join(' ');

export const MANAGEMENT_SIDECAR_INTEGRATIONS_ENV_ENABLED = [
  `CLOUDFLARE_WEB_ANALYTICS_ENABLED=true`,
  `CLOUDFLARE_WEB_ANALYTICS_TOKEN=e2e-test-cloudflare-token`,
].join(' ');

export type ManagementSidecarEnvOptions = {
  cloudflareWebAnalyticsEnabled?: boolean;
};

export function getManagementE2ePorts() {
  const apiPort = process.env.E2E_MANAGEMENT_API_PORT?.trim() || '4130';
  const sidecarPort = process.env.E2E_MANAGEMENT_SIDECAR_PORT?.trim() || '4131';
  const webPort = process.env.E2E_MANAGEMENT_WEB_PORT?.trim() || '4132';
  return { apiPort, sidecarPort, webPort };
}

export function buildManagementSidecarEnvForPlaywright(
  options?: ManagementSidecarEnvOptions
): string {
  const { apiPort, sidecarPort } = getManagementE2ePorts();
  const integrationsEnv =
    options?.cloudflareWebAnalyticsEnabled === true
      ? MANAGEMENT_SIDECAR_INTEGRATIONS_ENV_ENABLED
      : MANAGEMENT_SIDECAR_INTEGRATIONS_ENV_DISABLED;
  return [
    `PORT=${sidecarPort}`,
    `API_URL=http://localhost:${apiPort}`,
    integrationsEnv,
    `NEXT_PUBLIC_API_PROTOCOL=http`,
    `NEXT_PUBLIC_API_HOST=localhost`,
    `NEXT_PUBLIC_API_PORT=${apiPort}`,
    `NEXT_PUBLIC_API_PREFIX=/api`,
    `NEXT_PUBLIC_API_VERSION=/v2`,
    `NEXT_PUBLIC_SSR_API_PROTOCOL=http`,
    `NEXT_PUBLIC_SSR_API_HOST=localhost`,
    `NEXT_PUBLIC_SSR_API_PORT=${apiPort}`,
    `NEXT_PUBLIC_FEATURES_DEFAULT_LOCALE=en-US`,
    `NEXT_PUBLIC_FEATURES_SUPPORTED_LOCALES=all-available`,
    `NEXT_PUBLIC_DEFAULT_THEME=dark`,
    `NEXT_PUBLIC_SUPPORTED_THEMES=all-available`,
    toShellEnvPrefix(PODVERSE_STARTUP_VALIDATION_SILENT_ENV),
  ].join(' ');
}

const getManagementWebE2eNextPublicEnv = (): Record<string, string> => {
  const { apiPort } = getManagementE2ePorts();
  return {
    NEXT_PUBLIC_API_PROTOCOL: 'http',
    NEXT_PUBLIC_API_HOST: 'localhost',
    NEXT_PUBLIC_API_PORT: apiPort,
    NEXT_PUBLIC_API_PREFIX: '/api',
    NEXT_PUBLIC_API_VERSION: '/v2',
    NEXT_PUBLIC_SSR_API_PROTOCOL: 'http',
    NEXT_PUBLIC_SSR_API_HOST: 'localhost',
    NEXT_PUBLIC_SSR_API_PORT: apiPort,
    NEXT_PUBLIC_FEATURES_DEFAULT_LOCALE: 'en-US',
    NEXT_PUBLIC_FEATURES_SUPPORTED_LOCALES: 'all-available',
    NEXT_PUBLIC_DEFAULT_THEME: 'dark',
    NEXT_PUBLIC_SUPPORTED_THEMES: 'all-available',
  };
};

/** Env record for the management-web app build and start in E2E mode (production Next.js build). */
export function buildManagementWebE2eAppEnv(): Record<string, string> {
  const { sidecarPort, webPort } = getManagementE2ePorts();
  return {
    NODE_ENV: 'production',
    PORT: webPort,
    RUNTIME_CONFIG_URL: `http://localhost:${sidecarPort}`,
    ...PODVERSE_MANAGEMENT_WEB_E2E_OBSERVABILITY_ENV,
    ...getManagementWebE2eNextPublicEnv(),
  };
}

export const MANAGEMENT_WEB_ENV_FOR_PLAYWRIGHT = toShellEnvPrefix(buildManagementWebE2eAppEnv());

const requireDist = (workspaceDir: string, workspace: string): string =>
  `test -d ${workspaceDir}/dist || { echo "E2E_SKIP_BUILD=1 requires existing ${workspaceDir}/dist for ${workspace}; run the prebuild first." >&2; exit 1; }; `;

/** Playwright webServer command for management-api (build prefix omitted when E2E_SKIP_BUILD=1). */
export function buildManagementApiPlaywrightCommand(envPrefix: string): string {
  if (process.env.E2E_SKIP_BUILD === '1') {
    return `${requireDist('packages/helpers-config', '@podverse/helpers-config')}${requireDist('apps/management-api', '@podverse/management-api')}${envPrefix} npm run start -w @podverse/management-api`;
  }
  return `npm run build -w @podverse/helpers-config && npm run build -w @podverse/management-api && ${envPrefix} npm run start -w @podverse/management-api`;
}

/** Playwright webServer command for management-web sidecar (build prefix omitted when E2E_SKIP_BUILD=1). */
export function buildManagementSidecarPlaywrightCommand(envPrefix: string): string {
  if (process.env.E2E_SKIP_BUILD === '1') {
    return `${requireDist('apps/management-web/sidecar', '@podverse/management-web-sidecar')}${envPrefix} node apps/management-web/sidecar/dist/server.js`;
  }
  return `npm run build -w @podverse/management-web-sidecar && ${envPrefix} node apps/management-web/sidecar/dist/server.js`;
}

/** Playwright webServer command: quiet build + standalone Next.js start (matches Docker). */
export function buildManagementWebE2eStartCommand(): string {
  return `${MANAGEMENT_WEB_ENV_FOR_PLAYWRIGHT} bash scripts/e2e/build-and-start-next-standalone.sh @podverse/management-web`;
}

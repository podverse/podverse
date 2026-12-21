import type { IncomingMessage, Server, ServerResponse } from 'node:http';

import type { ValidationResult, ValidationSummary } from '@podverse/helpers-config';
import {
  displayValidationResults,
  displayValidationResultsSilent,
  isAllowedCustomThemesUrl,
  isPodverseStartupValidationSilent,
} from '@podverse/helpers-config';
import {
  buildIntegrationsWebConfigFromEnv,
  validateIntegrationsWebConfigFromEnv,
} from '@podverse/integrations-web/config';

export type SidecarRuntimeConfig = {
  env: Record<string, string | undefined>;
  integrations: ReturnType<typeof buildIntegrationsWebConfigFromEnv>;
};

export function validateSidecarListenPort(): ValidationResult {
  const value = process.env.PORT;
  const isSet =
    value !== undefined && value !== null && typeof value === 'string' && value.trim() !== '';
  if (!isSet) {
    return {
      name: 'PORT',
      isSet: false,
      isValid: false,
      isRequired: true,
      message: 'Missing',
      category: 'Server',
    };
  }
  const port = Number.parseInt(value, 10);
  if (!Number.isFinite(port) || port <= 0) {
    return {
      name: 'PORT',
      isSet: true,
      isValid: false,
      isRequired: true,
      message: `Invalid value: "${value}" - must be a positive integer`,
      category: 'Server',
    };
  }
  return {
    name: 'PORT',
    isSet: true,
    isValid: true,
    isRequired: true,
    message: `Set to ${value}`,
    category: 'Server',
  };
}

export function validateCloudflareWebAnalyticsRow(): ValidationResult {
  const enabled = process.env.CLOUDFLARE_WEB_ANALYTICS_ENABLED === 'true';
  const tokenRaw = process.env.CLOUDFLARE_WEB_ANALYTICS_TOKEN;
  const tokenSet =
    tokenRaw !== undefined &&
    tokenRaw !== null &&
    typeof tokenRaw === 'string' &&
    tokenRaw.trim() !== '';

  try {
    validateIntegrationsWebConfigFromEnv(process.env);
    if (!enabled) {
      return {
        name: 'CLOUDFLARE_WEB_ANALYTICS_ENABLED',
        isSet: false,
        isValid: true,
        isRequired: false,
        message: 'Disabled (default)',
        category: 'Integrations / Cloudflare Web Analytics',
      };
    }
    return {
      name: 'CLOUDFLARE_WEB_ANALYTICS_TOKEN',
      isSet: tokenSet,
      isValid: true,
      isRequired: false,
      message: 'Set',
      category: 'Integrations / Cloudflare Web Analytics',
    };
  } catch (error) {
    return {
      name: 'CLOUDFLARE_WEB_ANALYTICS_TOKEN',
      isSet: false,
      isValid: false,
      isRequired: true,
      message:
        error instanceof Error
          ? error.message
          : 'CLOUDFLARE_WEB_ANALYTICS_TOKEN is required when CLOUDFLARE_WEB_ANALYTICS_ENABLED=true',
      category: 'Integrations / Cloudflare Web Analytics',
    };
  }
}

export function validateOptionalCustomThemesUrl(key: string, category: string): ValidationResult {
  const value = process.env[key] ?? '';
  if (value.trim() === '') {
    return {
      name: key,
      isSet: false,
      isValid: true,
      isRequired: false,
      message: 'Blank',
      category,
    };
  }
  if (!isAllowedCustomThemesUrl(value)) {
    return {
      name: key,
      isSet: true,
      isValid: false,
      isRequired: false,
      message: `Invalid value: "${value}" - must be https:// or local http://localhost/... URL`,
      category,
    };
  }
  return {
    name: key,
    isSet: true,
    isValid: true,
    isRequired: false,
    message: `Set to ${value}`,
    category,
  };
}

export function buildSidecarValidationSummary(results: ValidationResult[]): ValidationSummary {
  const total = results.length;
  const passed = results.filter((r) => r.isValid && r.isSet).length;
  const failed = results.filter((r) => !r.isValid).length;
  const requiredMissing = results.filter((r) => r.isRequired && !r.isValid).length;
  const skipped = results.filter((r) => !r.isRequired && !r.isSet).length;
  const defaultsUsed = results.filter(
    (r) => r.isValid && r.isSet && (r.message.includes('Use Default') || r.message === 'Blank')
  ).length;
  return {
    total,
    passed,
    failed,
    requiredMissing,
    skipped,
    defaultsUsed,
    results,
  };
}

const normalizeEnvValue = (value: string | undefined): string | undefined =>
  value === '' ? undefined : value;

export function buildSidecarRuntimeConfig(keys: readonly string[]): SidecarRuntimeConfig {
  const env: Record<string, string | undefined> = {};
  for (const key of keys) {
    env[key] = normalizeEnvValue(process.env[key]);
  }
  return {
    env,
    integrations: buildIntegrationsWebConfigFromEnv(process.env),
  };
}

export function readSidecarListenPort(): number {
  const portValue = process.env.PORT;
  if (!portValue) {
    throw new Error('Missing PORT for runtime config sidecar.');
  }
  const port = Number.parseInt(portValue, 10);
  if (!Number.isFinite(port) || port <= 0) {
    throw new Error('Invalid PORT for runtime config sidecar.');
  }
  return port;
}

export function sendSidecarJson(res: ServerResponse, status: number, payload: unknown): void {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(payload));
}

export function handleSidecarRequest(
  req: IncomingMessage,
  res: ServerResponse,
  options: {
    healthMessage: string;
    loadConfig: () => SidecarRuntimeConfig;
    missingRequiredKeys: (runtimeConfig: SidecarRuntimeConfig) => string[];
  }
): void {
  const requestUrl = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
  if (req.method !== 'GET') {
    res.writeHead(405, { 'Cache-Control': 'no-store' });
    res.end('Method Not Allowed');
    return;
  }

  if (requestUrl.pathname === '/' || requestUrl.pathname === '') {
    sendSidecarJson(res, 200, { status: 'ok', message: options.healthMessage });
    return;
  }

  if (requestUrl.pathname !== '/runtime-config') {
    res.writeHead(404, { 'Cache-Control': 'no-store' });
    res.end('Not Found');
    return;
  }

  const runtimeConfig = options.loadConfig();
  const missingKeys = options.missingRequiredKeys(runtimeConfig);
  if (missingKeys.length > 0) {
    sendSidecarJson(res, 500, {
      error: 'Missing required runtime config values.',
      missingKeys,
    });
    return;
  }

  sendSidecarJson(res, 200, runtimeConfig);
}

export function runSidecarStartupValidation(results: ValidationResult[]): void {
  const startupValidationSilent = isPodverseStartupValidationSilent();
  if (!startupValidationSilent) {
    process.stdout.write('Running startup validation...\n');
  }
  const summary = buildSidecarValidationSummary(results);
  if (startupValidationSilent) {
    displayValidationResultsSilent(summary);
  } else {
    displayValidationResults(summary);
  }
  if (summary.requiredMissing > 0) {
    console.error(
      `FATAL: ${summary.requiredMissing} required environment variable(s) are missing or invalid. Please check the validation output above for details.`
    );
    process.exit(1);
  }
  if (!startupValidationSilent) {
    process.stdout.write('Startup validation completed successfully\n');
  }
}

export function listenSidecar(server: Server): void {
  const port = readSidecarListenPort();
  server.listen(port, '0.0.0.0', () => {
    process.stdout.write(`Runtime config sidecar listening on ${port}.\n`);
  });
}

import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ValidationResult } from '@podverse/helpers-config';

import type { SidecarRuntimeConfig } from './runtimeConfigSidecar.js';
import {
  buildSidecarRuntimeConfig,
  buildSidecarValidationSummary,
  handleSidecarRequest,
  readSidecarListenPort,
  runSidecarStartupValidation,
  validateCloudflareWebAnalyticsRow,
  validateOptionalCustomThemesUrl,
  validateSidecarListenPort,
} from './runtimeConfigSidecar.js';

const MANAGED_ENV_KEYS = [
  'PORT',
  'PODVERSE_STARTUP_VALIDATION_SILENT',
  'CLOUDFLARE_WEB_ANALYTICS_ENABLED',
  'CLOUDFLARE_WEB_ANALYTICS_TOKEN',
  'A',
  'B',
  'NEXT_PUBLIC_CUSTOM_THEMES_URL',
] as const;

type ManagedEnvKey = (typeof MANAGED_ENV_KEYS)[number];

const FATAL_ONE_REQUIRED =
  'FATAL: 1 required environment variable(s) are missing or invalid. Please check the validation output above for details.';

let savedEnv: Record<ManagedEnvKey, string | undefined> = {
  PORT: undefined,
  PODVERSE_STARTUP_VALIDATION_SILENT: undefined,
  CLOUDFLARE_WEB_ANALYTICS_ENABLED: undefined,
  CLOUDFLARE_WEB_ANALYTICS_TOKEN: undefined,
  A: undefined,
  B: undefined,
  NEXT_PUBLIC_CUSTOM_THEMES_URL: undefined,
};

function readManagedEnv(): Record<ManagedEnvKey, string | undefined> {
  return {
    PORT: process.env.PORT,
    PODVERSE_STARTUP_VALIDATION_SILENT: process.env.PODVERSE_STARTUP_VALIDATION_SILENT,
    CLOUDFLARE_WEB_ANALYTICS_ENABLED: process.env.CLOUDFLARE_WEB_ANALYTICS_ENABLED,
    CLOUDFLARE_WEB_ANALYTICS_TOKEN: process.env.CLOUDFLARE_WEB_ANALYTICS_TOKEN,
    A: process.env.A,
    B: process.env.B,
    NEXT_PUBLIC_CUSTOM_THEMES_URL: process.env.NEXT_PUBLIC_CUSTOM_THEMES_URL,
  };
}

function restoreManagedEnv(snapshot: Record<ManagedEnvKey, string | undefined>): void {
  for (const key of MANAGED_ENV_KEYS) {
    const value = snapshot[key];
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
}

function unsetManagedEnv(key: ManagedEnvKey): void {
  delete process.env[key];
}

beforeEach(() => {
  savedEnv = readManagedEnv();
});

afterEach(() => {
  restoreManagedEnv(savedEnv);
  vi.restoreAllMocks();
});

describe('validateSidecarListenPort', () => {
  it('reports PORT missing when unset', () => {
    unsetManagedEnv('PORT');
    expect(validateSidecarListenPort()).toEqual({
      name: 'PORT',
      isSet: false,
      isValid: false,
      isRequired: true,
      message: 'Missing',
      category: 'Server',
    });
  });

  it('reports PORT missing when the value is only spaces', () => {
    process.env.PORT = '   ';
    expect(validateSidecarListenPort()).toEqual({
      name: 'PORT',
      isSet: false,
      isValid: false,
      isRequired: true,
      message: 'Missing',
      category: 'Server',
    });
  });

  it('rejects PORT 0', () => {
    process.env.PORT = '0';
    const result = validateSidecarListenPort();
    expect(result.isSet).toBe(true);
    expect(result.isValid).toBe(false);
    expect(result.message).toBe('Invalid value: "0" - must be a positive integer');
  });

  it('accepts PORT 3000', () => {
    process.env.PORT = '3000';
    const result = validateSidecarListenPort();
    expect(result.isSet).toBe(true);
    expect(result.isValid).toBe(true);
    expect(result.message).toBe('Set to 3000');
  });
});

describe('buildSidecarValidationSummary', () => {
  it('counts passed, failed, required missing, skipped, and defaults from one array', () => {
    const results: ValidationResult[] = [
      {
        name: 'PASSED',
        isSet: true,
        isValid: true,
        isRequired: true,
        message: 'Set',
        category: 'Server',
      },
      {
        name: 'FAILED',
        isSet: false,
        isValid: false,
        isRequired: true,
        message: 'Missing',
        category: 'Server',
      },
      {
        name: 'SKIPPED',
        isSet: false,
        isValid: true,
        isRequired: false,
        message: 'Skipped',
        category: 'Server',
      },
      {
        name: 'BLANK',
        isSet: true,
        isValid: true,
        isRequired: false,
        message: 'Blank',
        category: 'Server',
      },
      {
        name: 'DEFAULT',
        isSet: true,
        isValid: true,
        isRequired: false,
        message: 'Use Default (disabled)',
        category: 'Server',
      },
      {
        name: 'SET_TO_ONE',
        isSet: true,
        isValid: true,
        isRequired: false,
        message: 'Set to 1',
        category: 'Server',
      },
    ];

    const summary = buildSidecarValidationSummary(results);

    expect(summary.total).toBe(6);
    expect(summary.passed).toBe(4);
    expect(summary.failed).toBe(1);
    expect(summary.requiredMissing).toBe(1);
    expect(summary.skipped).toBe(1);
    expect(summary.defaultsUsed).toBe(2);
    expect(summary.results).toBe(results);
  });
});

describe('buildSidecarRuntimeConfig', () => {
  it('turns an empty string into undefined and keeps other strings', () => {
    process.env.A = '';
    process.env.B = ' x ';

    const config = buildSidecarRuntimeConfig(['A', 'B']);

    expect(config.env.A).toBeUndefined();
    expect(config.env.B).toBe(' x ');
    expect(Object.keys(config.env).sort()).toEqual(['A', 'B']);
    expect(config.integrations.cloudflare.webAnalytics).toEqual(expect.any(Object));
  });
});

describe('readSidecarListenPort', () => {
  it('throws when PORT is missing', () => {
    unsetManagedEnv('PORT');
    expect(() => readSidecarListenPort()).toThrow('Missing PORT for runtime config sidecar.');
  });

  it('throws when PORT is not a positive integer', () => {
    process.env.PORT = 'nope';
    expect(() => readSidecarListenPort()).toThrow('Invalid PORT for runtime config sidecar.');
  });
});

describe('validateOptionalCustomThemesUrl', () => {
  it('treats a blank value as optional', () => {
    process.env.NEXT_PUBLIC_CUSTOM_THEMES_URL = '   ';
    const result = validateOptionalCustomThemesUrl('NEXT_PUBLIC_CUSTOM_THEMES_URL', 'Themes');
    expect(result.message).toBe('Blank');
    expect(result.isValid).toBe(true);
    expect(result.isSet).toBe(false);
    expect(result.category).toBe('Themes');
  });

  it('rejects a remote http URL', () => {
    process.env.NEXT_PUBLIC_CUSTOM_THEMES_URL = 'http://example.com/themes.json';
    const result = validateOptionalCustomThemesUrl('NEXT_PUBLIC_CUSTOM_THEMES_URL', 'Themes');
    expect(result.message).toBe(
      'Invalid value: "http://example.com/themes.json" - must be https:// or local http://localhost/... URL'
    );
  });

  it('accepts an https URL', () => {
    process.env.NEXT_PUBLIC_CUSTOM_THEMES_URL = 'https://example.com/themes.json';
    const result = validateOptionalCustomThemesUrl('NEXT_PUBLIC_CUSTOM_THEMES_URL', 'Themes');
    expect(result.message).toBe('Set to https://example.com/themes.json');
    expect(result.isValid).toBe(true);
  });
});

describe('validateCloudflareWebAnalyticsRow', () => {
  it('reports analytics disabled when the flag is unset', () => {
    unsetManagedEnv('CLOUDFLARE_WEB_ANALYTICS_ENABLED');
    unsetManagedEnv('CLOUDFLARE_WEB_ANALYTICS_TOKEN');
    const result = validateCloudflareWebAnalyticsRow();
    expect(result.name).toBe('CLOUDFLARE_WEB_ANALYTICS_ENABLED');
    expect(result.message).toBe('Disabled (default)');
    expect(result.isSet).toBe(false);
    expect(result.isValid).toBe(true);
  });

  it('reports the token set when analytics is enabled with a token', () => {
    process.env.CLOUDFLARE_WEB_ANALYTICS_ENABLED = 'true';
    process.env.CLOUDFLARE_WEB_ANALYTICS_TOKEN = 'abc';
    const result = validateCloudflareWebAnalyticsRow();
    expect(result.name).toBe('CLOUDFLARE_WEB_ANALYTICS_TOKEN');
    expect(result.message).toBe('Set');
    expect(result.isSet).toBe(true);
    expect(result.isValid).toBe(true);
    expect(result.isRequired).toBe(false);
  });

  it('requires a token when analytics is enabled', () => {
    process.env.CLOUDFLARE_WEB_ANALYTICS_ENABLED = 'true';
    unsetManagedEnv('CLOUDFLARE_WEB_ANALYTICS_TOKEN');
    const result = validateCloudflareWebAnalyticsRow();
    expect(result.name).toBe('CLOUDFLARE_WEB_ANALYTICS_TOKEN');
    expect(result.isSet).toBe(false);
    expect(result.isValid).toBe(false);
    expect(result.isRequired).toBe(true);
    expect(result.message).toBe(
      'CLOUDFLARE_WEB_ANALYTICS_TOKEN is required when CLOUDFLARE_WEB_ANALYTICS_ENABLED=true'
    );
  });
});

describe('runSidecarStartupValidation', () => {
  const requiredInvalid: ValidationResult = {
    name: 'PORT',
    isSet: false,
    isValid: false,
    isRequired: true,
    message: 'Missing',
    category: 'Server',
  };

  const requiredValid: ValidationResult = {
    name: 'PORT',
    isSet: true,
    isValid: true,
    isRequired: true,
    message: 'Set to 3000',
    category: 'Server',
  };

  function spyExitAndConsole() {
    const exitSpy = vi.spyOn(process, 'exit').mockImplementation(() => {
      throw new Error('exit');
    });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    return { exitSpy };
  }

  it('exits when a required result is invalid and startup output is not silent', () => {
    unsetManagedEnv('PODVERSE_STARTUP_VALIDATION_SILENT');
    const { exitSpy } = spyExitAndConsole();

    expect(() => runSidecarStartupValidation([requiredInvalid])).toThrow('exit');
    expect(console.error).toHaveBeenCalledWith(FATAL_ONE_REQUIRED);
    expect(exitSpy).toHaveBeenCalledWith(1);
  });

  it('exits when a required result is invalid and startup output is silent', () => {
    process.env.PODVERSE_STARTUP_VALIDATION_SILENT = '1';
    const { exitSpy } = spyExitAndConsole();

    expect(() => runSidecarStartupValidation([requiredInvalid])).toThrow('exit');
    expect(exitSpy).toHaveBeenCalledWith(1);
  });

  it('does not exit when the required result is valid and startup output is silent', () => {
    process.env.PODVERSE_STARTUP_VALIDATION_SILENT = '1';
    const { exitSpy } = spyExitAndConsole();

    expect(() => runSidecarStartupValidation([requiredValid])).not.toThrow();
    expect(exitSpy).not.toHaveBeenCalled();
  });
});

describe('handleSidecarRequest', () => {
  function invoke(
    method: string,
    url: string,
    options: {
      healthMessage: string;
      loadConfig: () => SidecarRuntimeConfig;
      missingRequiredKeys: (runtimeConfig: SidecarRuntimeConfig) => string[];
    }
  ) {
    const socket = new Socket();
    const req = new IncomingMessage(socket);
    req.method = method;
    req.url = url;
    req.headers.host = 'localhost';
    const res = new ServerResponse(req);
    const writeHead = vi.spyOn(res, 'writeHead');
    writeHead.mockImplementation(() => res);
    const end = vi.spyOn(res, 'end');
    end.mockImplementation(() => res);
    try {
      handleSidecarRequest(req, res, options);
    } finally {
      socket.destroy();
    }
    return { writeHead, end };
  }

  const emptyConfig = (): SidecarRuntimeConfig => ({
    env: {},
    integrations: {
      cloudflare: {
        webAnalytics: { enabled: false },
      },
    },
  });

  it('rejects POST with 405', () => {
    const { writeHead, end } = invoke('POST', '/', {
      healthMessage: 'Web runtime-config sidecar is online',
      loadConfig: emptyConfig,
      missingRequiredKeys: () => [],
    });

    expect(writeHead).toHaveBeenCalledWith(405, { 'Cache-Control': 'no-store' });
    expect(end).toHaveBeenCalledWith('Method Not Allowed');
  });

  it('returns the health JSON for GET /', () => {
    const { writeHead, end } = invoke('GET', '/', {
      healthMessage: 'Web runtime-config sidecar is online',
      loadConfig: emptyConfig,
      missingRequiredKeys: () => [],
    });

    expect(writeHead).toHaveBeenCalledWith(200, {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    });
    expect(end).toHaveBeenCalledWith(
      JSON.stringify({
        status: 'ok',
        message: 'Web runtime-config sidecar is online',
      })
    );
  });

  it('returns 404 for an unknown path', () => {
    const { writeHead, end } = invoke('GET', '/nope', {
      healthMessage: 'Web runtime-config sidecar is online',
      loadConfig: emptyConfig,
      missingRequiredKeys: () => [],
    });

    expect(writeHead).toHaveBeenCalledWith(404, { 'Cache-Control': 'no-store' });
    expect(end).toHaveBeenCalledWith('Not Found');
  });

  it('returns 500 when required runtime config keys are missing', () => {
    const { writeHead, end } = invoke('GET', '/runtime-config', {
      healthMessage: 'Web runtime-config sidecar is online',
      loadConfig: emptyConfig,
      missingRequiredKeys: () => ['NEXT_PUBLIC_API_HOST'],
    });

    expect(writeHead).toHaveBeenCalledWith(500, {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    });
    expect(end).toHaveBeenCalledWith(
      JSON.stringify({
        error: 'Missing required runtime config values.',
        missingKeys: ['NEXT_PUBLIC_API_HOST'],
      })
    );
  });

  it('returns the loaded config when no required keys are missing', () => {
    const config: SidecarRuntimeConfig = {
      env: { NEXT_PUBLIC_API_HOST: 'api.example' },
      integrations: {
        cloudflare: {
          webAnalytics: { enabled: false },
        },
      },
    };
    const { writeHead, end } = invoke('GET', '/runtime-config', {
      healthMessage: 'Web runtime-config sidecar is online',
      loadConfig: () => config,
      missingRequiredKeys: () => [],
    });

    expect(writeHead).toHaveBeenCalledWith(200, {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    });
    expect(end).toHaveBeenCalledWith(JSON.stringify(config));
  });
});

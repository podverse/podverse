import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  validateAbsoluteHttpUrlValue,
  validateOptionalValue,
  validateRequiredValue,
} from '@podverse/helpers';

import type { ValidationResult, ValidationSummary } from './startupValidation.js';
import {
  buildValidationSummary,
  displayValidationResults,
  isEnvVarPortName,
  validateBucketStorageEnv,
  validateJwtSecretValue,
  validateOptional,
  validateOptionalExactTrueFalse,
  validatePrometheusOtelEnv,
  validateRequired,
  validateRetentionDays,
  validateUserAgentFormat,
} from './startupValidation.js';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('isEnvVarPortName', () => {
  it('matches PORT and *_PORT env keys', () => {
    expect(isEnvVarPortName('PORT')).toBe(true);
    expect(isEnvVarPortName('DB_PORT')).toBe(true);
    expect(isEnvVarPortName('API_PORT')).toBe(true);
    expect(isEnvVarPortName('KEYVALDB_PORT')).toBe(true);
  });

  it('does not treat OTEL_EXPORTER_OTLP_ENDPOINT as a port key', () => {
    expect(isEnvVarPortName('OTEL_EXPORTER_OTLP_ENDPOINT')).toBe(false);
  });
});

describe('validateRequired', () => {
  it('accepts OTEL_EXPORTER_OTLP_ENDPOINT as a URL when extensions need OTLP', () => {
    vi.stubEnv('OTEL_EXPORTER_OTLP_ENDPOINT', 'http://127.0.0.1:4318');
    const result = validateRequired('OTEL_EXPORTER_OTLP_ENDPOINT', 'Extensions / OpenTelemetry');
    expect(result.isValid).toBe(true);
    expect(result.message).toBe('Set');
  });

  it('accepts numeric DB_PORT and API_PORT', () => {
    vi.stubEnv('DB_PORT', '5432');
    expect(validateRequired('DB_PORT', 'App database').isValid).toBe(true);

    vi.stubEnv('API_PORT', '3000');
    expect(validateRequired('API_PORT', 'API').isValid).toBe(true);
  });

  it('rejects non-numeric DB_PORT', () => {
    vi.stubEnv('DB_PORT', 'not-a-port');
    const result = validateRequired('DB_PORT', 'App database');
    expect(result.isValid).toBe(false);
    expect(result.message).toContain('Invalid number');
  });
});

describe('validateOptional', () => {
  it('does not apply port validation to OTEL_EXPORTER_OTLP_ENDPOINT when set', () => {
    vi.stubEnv('OTEL_EXPORTER_OTLP_ENDPOINT', 'http://127.0.0.1:4318');
    const result = validateOptional(
      'OTEL_EXPORTER_OTLP_ENDPOINT',
      'Extensions / OpenTelemetry',
      'Skipped'
    );
    expect(result.isValid).toBe(true);
    expect(result.message).toBe('Set');
  });
});

describe('validateOptionalExactTrueFalse', () => {
  const name = 'ALLOW_LOCALHOST_PROXY';
  const category = 'Proxy Configuration';

  function expectFlag(
    value: string | undefined,
    expected: Pick<ValidationResult, 'isSet' | 'isValid' | 'isRequired' | 'message'>
  ): void {
    vi.stubEnv(name, value);
    expect(validateOptionalExactTrueFalse(name, category)).toEqual({
      name,
      category,
      ...expected,
    });
  }

  it('treats unset and empty as blank', () => {
    for (const value of [undefined, ''] as const) {
      expectFlag(value, {
        isSet: false,
        isValid: true,
        isRequired: false,
        message: 'Blank',
      });
    }
  });

  it('accepts the exact strings true and false', () => {
    for (const value of ['true', 'false'] as const) {
      expectFlag(value, {
        isSet: true,
        isValid: true,
        isRequired: false,
        message: 'Set',
      });
    }
  });

  it('rejects values that are not the exact strings true or false', () => {
    for (const value of ['TRUE', ' true', 'yes', '1'] as const) {
      expectFlag(value, {
        isSet: true,
        isValid: false,
        isRequired: false,
        message: `Invalid value: "${value}" - must be "true" or "false"`,
      });
    }
  });
});

describe('validateUserAgentFormat', () => {
  const name = 'USER_AGENT';
  const category = 'Auth & Security';

  function expectFormat(
    value: string | undefined,
    expected: Pick<ValidationResult, 'isSet' | 'isValid' | 'message'>
  ): void {
    expect(validateUserAgentFormat(value, name, category)).toEqual({
      name,
      category,
      isRequired: true,
      ...expected,
    });
  }

  it('treats undefined, empty, and whitespace as missing and required', () => {
    for (const value of [undefined, '', '   '] as const) {
      expectFormat(value, {
        isSet: false,
        isValid: false,
        message: 'Missing (required)',
      });
    }
  });

  it('accepts BrandName Bot Environment/AppName/Version in any letter case', () => {
    for (const value of ['Example Bot/API/5', 'example bot/API/5'] as const) {
      expectFormat(value, {
        isSet: true,
        isValid: true,
        message: 'Valid format',
      });
    }
  });

  it('rejects a first segment that does not contain bot', () => {
    expectFormat('Example/API/5', {
      isSet: true,
      isValid: false,
      message: 'Missing "Bot" in first part: "Example/API/5"',
    });
  });

  it('rejects a value that is not three slash-separated parts', () => {
    expectFormat('Example Bot/API', {
      isSet: true,
      isValid: false,
      message:
        'Invalid format: "Example Bot/API" - must follow format: BrandName Bot Environment/AppName/Version',
    });
  });

  it('trims the value before checking the pattern', () => {
    expectFormat('  Example Bot/API/5  ', {
      isSet: true,
      isValid: true,
      message: 'Valid format',
    });
  });
});

describe('validateJwtSecretValue', () => {
  const name = 'AUTH_JWT_SECRET';
  const category = 'Auth & Security';

  function expectJwt(
    value: string | undefined,
    expected: Pick<ValidationResult, 'isSet' | 'isValid' | 'message'>
  ): void {
    expect(validateJwtSecretValue(value, name, category)).toEqual({
      name,
      category,
      isRequired: true,
      ...expected,
    });
  }

  it('treats undefined and empty as missing', () => {
    for (const value of [undefined, ''] as const) {
      expectJwt(value, {
        isSet: false,
        isValid: false,
        message: 'Missing - must be a valid UUID',
      });
    }
  });

  it('treats whitespace as set and invalid', () => {
    expectJwt('   ', {
      isSet: true,
      isValid: false,
      message: 'Invalid UUID format: "   "',
    });
  });

  it('rejects a string that is not a UUID', () => {
    expectJwt('not-a-uuid', {
      isSet: true,
      isValid: false,
      message: 'Invalid UUID format: "not-a-uuid"',
    });
  });

  it('accepts a valid UUID', () => {
    expectJwt('550e8400-e29b-41d4-a716-446655440000', {
      isSet: true,
      isValid: true,
      message: 'Valid UUID',
    });
  });
});

describe('validateBucketStorageEnv', () => {
  const isProvider = (value: string): boolean =>
    value === 'aws-s3' || value === 'garage' || value === 's3-compatible';
  const supported = 'digitalocean, aws-s3, backblaze-b2, garage, s3-compatible';
  const category = 'Bucket Category';
  const requiredKeys = [
    'BUCKET_ACCESS_KEY',
    'BUCKET_SECRET_KEY',
    'BUCKET_REGION',
    'BUCKET_NAME',
    'BUCKET_CDN_BASE_URL',
  ];
  const disabledMessage = 'Disabled - BUCKET_PROVIDER not set';
  const endpointOptionalMessage =
    'Optional override for S3 API base URL (see docs/image-shrinking/BUCKET-PROVIDERS.md)';

  function expectCategory(results: ValidationResult[]): void {
    for (const result of results) {
      expect(result.category).toBe(category);
    }
  }

  function run(env: { [key: string]: string | undefined }): ValidationResult[] {
    const results = validateBucketStorageEnv(env, category, isProvider, supported);
    expectCategory(results);
    return results;
  }

  function endpointUrlResult(): ValidationResult {
    return validateAbsoluteHttpUrlValue(undefined, 'BUCKET_ENDPOINT', category, {
      notSetMessage: 'Skipped',
      required: false,
    });
  }

  function forcePathDefault(): ValidationResult {
    return {
      name: 'BUCKET_FORCE_PATH_STYLE',
      isSet: false,
      isValid: true,
      isRequired: false,
      message: 'Use Default (provider-specific)',
      category,
    };
  }

  function providerResult(provider: string, providerValid: boolean): ValidationResult {
    return {
      name: 'BUCKET_PROVIDER',
      isSet: true,
      isValid: providerValid,
      isRequired: true,
      message: providerValid
        ? 'Set'
        : `Invalid value: "${provider}" (expected one of: ${supported})`,
      category,
    };
  }

  it('disables storage when the provider is missing or empty', () => {
    const blankEnvs: Array<{ [key: string]: string | undefined }> = [{}, { BUCKET_PROVIDER: '' }];
    for (const env of blankEnvs) {
      const results = run(env);
      expect(results).toEqual([
        validateOptionalValue(env.BUCKET_PROVIDER, 'BUCKET_PROVIDER', category, disabledMessage),
      ]);
      expect(results[0]).toMatchObject({
        message: disabledMessage,
        isSet: false,
        isValid: true,
        isRequired: false,
      });
    }
  });

  it('uses the raw whitespace provider for the disabled result and skips bucket keys', () => {
    const results = run({ BUCKET_PROVIDER: '   ' });
    expect(results).toEqual([
      validateOptionalValue('   ', 'BUCKET_PROVIDER', category, disabledMessage),
    ]);
    expect(results[0]).toMatchObject({
      message: 'Set',
      isSet: true,
      isValid: true,
      isRequired: false,
    });
  });

  it('rejects an unknown provider and does not check the endpoint', () => {
    const results = run({ BUCKET_PROVIDER: 'nope' });
    expect(results.map((result) => result.name)).toEqual([
      'BUCKET_PROVIDER',
      ...requiredKeys,
      'BUCKET_FORCE_PATH_STYLE',
    ]);
    expect(results[0]).toEqual(providerResult('nope', false));
    for (const name of requiredKeys) {
      expect(results.find((result) => result.name === name)).toEqual(
        validateRequiredValue(undefined, name, category)
      );
    }
    expect(results.some((result) => result.name === 'BUCKET_ENDPOINT')).toBe(false);
    expect(results[results.length - 1]).toEqual(forcePathDefault());
  });

  it('requires the endpoint for garage and s3-compatible, then checks the URL', () => {
    for (const provider of ['garage', 's3-compatible']) {
      const results = run({ BUCKET_PROVIDER: provider });
      expect(results.map((result) => result.name)).toEqual([
        'BUCKET_PROVIDER',
        ...requiredKeys,
        'BUCKET_ENDPOINT',
        'BUCKET_ENDPOINT',
        'BUCKET_FORCE_PATH_STYLE',
      ]);
      expect(results[0]).toEqual(providerResult(provider, true));
      requiredKeys.forEach((name, index) => {
        expect(results[index + 1]).toEqual(validateRequiredValue(undefined, name, category));
      });
      expect(results[6]).toEqual(validateRequiredValue(undefined, 'BUCKET_ENDPOINT', category));
      expect(results[7]).toEqual(endpointUrlResult());
      expect(results[8]).toEqual(forcePathDefault());
    }
  });

  it('treats the endpoint as optional for aws-s3 and still checks the URL', () => {
    const results = run({ BUCKET_PROVIDER: 'aws-s3' });
    expect(results.map((result) => result.name)).toEqual([
      'BUCKET_PROVIDER',
      ...requiredKeys,
      'BUCKET_ENDPOINT',
      'BUCKET_ENDPOINT',
      'BUCKET_FORCE_PATH_STYLE',
    ]);
    expect(results[0]).toEqual(providerResult('aws-s3', true));
    requiredKeys.forEach((name, index) => {
      expect(results[index + 1]).toEqual(validateRequiredValue(undefined, name, category));
    });
    expect(results[6]).toEqual(
      validateOptionalValue(undefined, 'BUCKET_ENDPOINT', category, endpointOptionalMessage)
    );
    expect(results[7]).toEqual(endpointUrlResult());
    expect(results[8]).toEqual(forcePathDefault());
  });

  it('reports the force-path default when the flag is unset or empty', () => {
    const unset = run({ BUCKET_PROVIDER: 'aws-s3' });
    const empty = run({ BUCKET_PROVIDER: 'aws-s3', BUCKET_FORCE_PATH_STYLE: '' });
    expect(unset[unset.length - 1]).toEqual(forcePathDefault());
    expect(empty[empty.length - 1]).toEqual(forcePathDefault());
  });

  it('accepts the exact force-path strings true and false', () => {
    const trueResults = run({ BUCKET_PROVIDER: 'aws-s3', BUCKET_FORCE_PATH_STYLE: 'true' });
    const falseResults = run({ BUCKET_PROVIDER: 'aws-s3', BUCKET_FORCE_PATH_STYLE: 'false' });
    expect(trueResults[trueResults.length - 1]).toEqual({
      name: 'BUCKET_FORCE_PATH_STYLE',
      isSet: true,
      isValid: true,
      isRequired: false,
      message: 'Set (true)',
      category,
    });
    expect(falseResults[falseResults.length - 1]).toEqual({
      name: 'BUCKET_FORCE_PATH_STYLE',
      isSet: true,
      isValid: true,
      isRequired: false,
      message: 'Set (false)',
      category,
    });
  });

  it('rejects force-path values other than true, false, or unset', () => {
    const upper = run({ BUCKET_PROVIDER: 'aws-s3', BUCKET_FORCE_PATH_STYLE: 'TRUE' });
    const padded = run({ BUCKET_PROVIDER: 'aws-s3', BUCKET_FORCE_PATH_STYLE: ' yes ' });
    expect(upper[upper.length - 1]).toEqual({
      name: 'BUCKET_FORCE_PATH_STYLE',
      isSet: true,
      isValid: false,
      isRequired: false,
      message: 'Invalid value: "TRUE" (expected true, false, or unset)',
      category,
    });
    expect(padded[padded.length - 1]).toEqual({
      name: 'BUCKET_FORCE_PATH_STYLE',
      isSet: true,
      isValid: false,
      isRequired: false,
      message: 'Invalid value: "yes" (expected true, false, or unset)',
      category,
    });
  });
});

describe('validateRetentionDays', () => {
  const key = 'EXAMPLE_RETENTION_DAYS';
  const category = 'Example Category';

  function expectDays(
    value: string | undefined,
    expected: Pick<ValidationResult, 'isSet' | 'isValid' | 'isRequired' | 'message'>,
    min?: number
  ): void {
    const env = { [key]: value };
    const result =
      min === undefined
        ? validateRetentionDays(env, key, category, 30)
        : validateRetentionDays(env, key, category, 30, min);
    expect(result).toEqual({
      name: key,
      category,
      ...expected,
    });
  }

  it('treats undefined, empty, and whitespace as the fallback default', () => {
    for (const value of [undefined, '', '   '] as const) {
      expectDays(value, {
        isSet: false,
        isValid: true,
        isRequired: false,
        message: 'Use Default (30 days)',
      });
    }
  });

  it('accepts a value inside the default window', () => {
    expectDays('10', {
      isSet: true,
      isValid: true,
      isRequired: false,
      message: 'Valid number: 10 (1-3650)',
    });
  });

  it('rejects zero and a value above the maximum', () => {
    expectDays('0', {
      isSet: true,
      isValid: false,
      isRequired: false,
      message: 'Invalid number: "0" - must be a positive number between 1 and 3650',
    });
    expectDays('3651', {
      isSet: true,
      isValid: false,
      isRequired: false,
      message: 'Invalid number: "3651" - must be a positive number between 1 and 3650',
    });
  });

  it('uses a caller minimum when one is passed', () => {
    expectDays(
      '31',
      {
        isSet: true,
        isValid: false,
        isRequired: false,
        message: 'Invalid number: "31" - must be a positive number between 32 and 3650',
      },
      32
    );
    expectDays(
      '32',
      {
        isSet: true,
        isValid: true,
        isRequired: false,
        message: 'Valid number: 32 (32-3650)',
      },
      32
    );
  });
});

function validationResult(
  overrides: Pick<ValidationResult, 'isValid' | 'isSet' | 'isRequired' | 'message'>
): ValidationResult {
  return {
    name: 'EXAMPLE',
    category: 'General',
    ...overrides,
  };
}

describe('buildValidationSummary', () => {
  it('counts an empty list as zeros and returns that results array', () => {
    const results: ValidationResult[] = [];
    const summary = buildValidationSummary(results);

    expect(summary.results).toBe(results);
    expect(summary).toEqual({
      total: 0,
      passed: 0,
      failed: 0,
      requiredMissing: 0,
      skipped: 0,
      defaultsUsed: 0,
      results,
    });
  });

  it('counts a required invalid unset result as failed and required missing', () => {
    const results = [
      validationResult({
        isValid: false,
        isRequired: true,
        isSet: false,
        message: 'Missing',
      }),
    ];
    const summary = buildValidationSummary(results);

    expect(summary.results).toBe(results);
    expect(summary.total).toBe(1);
    expect(summary.failed).toBe(1);
    expect(summary.requiredMissing).toBe(1);
    expect(summary.passed).toBe(0);
    expect(summary.skipped).toBe(0);
    expect(summary.defaultsUsed).toBe(0);
  });

  it('counts an optional unset valid result as skipped', () => {
    const results = [
      validationResult({
        isValid: true,
        isSet: false,
        isRequired: false,
        message: 'Unset',
      }),
    ];
    const summary = buildValidationSummary(results);

    expect(summary.results).toBe(results);
    expect(summary.skipped).toBe(1);
    expect(summary.passed).toBe(0);
    expect(summary.failed).toBe(0);
    expect(summary.requiredMissing).toBe(0);
  });

  it('counts an exact Blank message on a valid set result as a default', () => {
    const results = [
      validationResult({
        isValid: true,
        isSet: true,
        isRequired: false,
        message: 'Blank',
      }),
    ];
    const summary = buildValidationSummary(results);

    expect(summary.results).toBe(results);
    expect(summary.passed).toBe(1);
    expect(summary.defaultsUsed).toBe(1);
  });

  it('counts a Use Default message on a valid set result as a default', () => {
    const results = [
      validationResult({
        isValid: true,
        isSet: true,
        isRequired: false,
        message: 'Use Default (30 days)',
      }),
    ];
    const summary = buildValidationSummary(results);

    expect(summary.results).toBe(results);
    expect(summary.passed).toBe(1);
    expect(summary.defaultsUsed).toBe(1);
  });

  it('does not count a message that only starts with Blank as a default', () => {
    const results = [
      validationResult({
        isValid: true,
        isSet: true,
        isRequired: false,
        message: 'Blank extra',
      }),
    ];
    const summary = buildValidationSummary(results);

    expect(summary.results).toBe(results);
    expect(summary.passed).toBe(1);
    expect(summary.defaultsUsed).toBe(0);
  });

  it('does not count a Skipped message on a set result as a default', () => {
    const results = [
      validationResult({
        isValid: true,
        isSet: true,
        isRequired: false,
        message: 'Skipped',
      }),
    ];
    const summary = buildValidationSummary(results);

    expect(summary.results).toBe(results);
    expect(summary.defaultsUsed).toBe(0);
  });

  it('counts a required valid unset result in total only', () => {
    const results = [
      validationResult({
        isValid: true,
        isSet: false,
        isRequired: true,
        message: 'Missing',
      }),
    ];
    const summary = buildValidationSummary(results);

    expect(summary.results).toBe(results);
    expect(summary.total).toBe(1);
    expect(summary.passed).toBe(0);
    expect(summary.failed).toBe(0);
    expect(summary.requiredMissing).toBe(0);
    expect(summary.skipped).toBe(0);
    expect(summary.defaultsUsed).toBe(0);
  });
});

describe('displayValidationResults', () => {
  const calls: Array<['log' | 'warn' | 'error', unknown]> = [];

  beforeAll(() => {
    vi.spyOn(process.stdout, 'write').mockImplementation((chunk: string | Uint8Array) => {
      const text = typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString();
      calls.push(['log', text.replace(/\n$/, '')]);
      return true;
    });
    vi.spyOn(console, 'warn').mockImplementation((message?: unknown) => {
      calls.push(['warn', message]);
    });
    vi.spyOn(console, 'error').mockImplementation((message?: unknown) => {
      calls.push(['error', message]);
    });
  });

  afterAll(() => {
    vi.restoreAllMocks();
  });

  beforeEach(() => {
    calls.length = 0;
  });

  it('prints categories, failures, and skipped names in call order', () => {
    const results: ValidationResult[] = [
      {
        name: 'B',
        isSet: false,
        isValid: true,
        isRequired: false,
        message: 'Skipped',
        category: 'Alpha',
      },
      {
        name: 'C',
        isSet: true,
        isValid: true,
        isRequired: false,
        message: 'Set',
        category: 'Alpha',
      },
      {
        name: 'D',
        isSet: true,
        isValid: false,
        isRequired: false,
        message: 'Invalid value: "x"',
        category: 'Alpha',
      },
      {
        name: 'A',
        isSet: false,
        isValid: false,
        isRequired: true,
        message: 'Missing or empty',
        category: 'Zebra',
      },
    ];
    const summary: ValidationSummary = {
      total: 4,
      passed: 1,
      failed: 2,
      requiredMissing: 1,
      skipped: 1,
      defaultsUsed: 0,
      results,
    };

    displayValidationResults(summary);

    expect(calls).toEqual([
      ['log', '=== Environment Variable Validation ==='],
      ['log', '[Alpha]'],
      ['warn', '  ✓ B (optional) - Skipped'],
      ['log', '  ✓ C (optional) - Set'],
      ['error', '  ✗ D (optional) - Invalid value: "x"'],
      ['log', '[Zebra]'],
      ['error', '  ✗ A - Missing or empty'],
      ['log', '=== Validation Summary ==='],
      ['log', 'Total: 4'],
      ['log', 'Passed: 1'],
      ['log', 'Skipped: 1'],
      ['log', 'Failed: 2'],
      ['log', 'Required Missing: 1'],
      ['error', 'The following environment variables failed validation:'],
      ['error', '  - D (optional): Invalid value: "x"'],
      ['error', '  - A (required): Missing or empty'],
      ['log', 'Skipped optional variables (not set):'],
      ['log', '  - B'],
    ]);
  });

  it('prints a defaults count and omits failure and skipped headers', () => {
    const results: ValidationResult[] = [
      {
        name: 'C',
        isSet: true,
        isValid: true,
        isRequired: false,
        message: 'Use Default (false)',
        category: 'General',
      },
    ];
    const summary: ValidationSummary = {
      total: 1,
      passed: 1,
      failed: 0,
      requiredMissing: 0,
      skipped: 0,
      defaultsUsed: 1,
      results,
    };

    displayValidationResults(summary);

    expect(calls).toEqual([
      ['log', '=== Environment Variable Validation ==='],
      ['log', '[General]'],
      ['log', '  ✓ C (optional) - Use Default (false)'],
      ['log', '=== Validation Summary ==='],
      ['log', 'Total: 1'],
      ['log', 'Passed: 1 (1 using defaults)'],
      ['log', 'Skipped: 0'],
      ['log', 'Failed: 0'],
      ['log', 'Required Missing: 0'],
    ]);
  });
});

describe('validatePrometheusOtelEnv', () => {
  const otelCategory = 'Extensions / OpenTelemetry';
  const prometheusCategory = 'Extensions / Prometheus';
  const extensionsDisabled = 'Skipped (extensions disabled)';
  const prometheusUnsetMessage =
    'Blank/false: disabled; true: enable sidecar — set OTEL_* when true';
  const otelKeys = [
    'OTEL_EXPORTER_OTLP_ENDPOINT',
    'OTEL_SERVICE_NAME',
    'OTEL_RESOURCE_ATTRIBUTES',
  ] as const;

  it('leaves OpenTelemetry optional unless PROMETHEUS_ENABLED is exactly true', () => {
    const envs: Array<{ [key: string]: string | undefined }> = [
      {},
      { PROMETHEUS_ENABLED: '' },
      { PROMETHEUS_ENABLED: 'TRUE' },
      { PROMETHEUS_ENABLED: 'true ' },
    ];

    for (const env of envs) {
      const results = validatePrometheusOtelEnv(env);
      expect(results).toHaveLength(4);
      otelKeys.forEach((name, index) => {
        expect(results[index]).toEqual(
          validateOptionalValue(env[name], name, otelCategory, extensionsDisabled)
        );
      });
      for (const result of results.slice(0, 3)) {
        expect(result.isRequired).toBe(false);
      }
      expect(results[3]).toEqual(
        validateOptionalValue(
          env.PROMETHEUS_ENABLED,
          'PROMETHEUS_ENABLED',
          prometheusCategory,
          prometheusUnsetMessage
        )
      );
    }
  });

  it('requires the exporter endpoint and service name when Prometheus is enabled', () => {
    const results = validatePrometheusOtelEnv({ PROMETHEUS_ENABLED: 'true' });
    expect(results[0]).toEqual(
      validateRequiredValue(undefined, 'OTEL_EXPORTER_OTLP_ENDPOINT', otelCategory)
    );
    expect(results[1]).toEqual(validateRequiredValue(undefined, 'OTEL_SERVICE_NAME', otelCategory));
    expect(results[2]).toEqual(
      validateOptionalValue(undefined, 'OTEL_RESOURCE_ATTRIBUTES', otelCategory, 'Skipped')
    );
    const prometheus = validateOptionalValue(
      'true',
      'PROMETHEUS_ENABLED',
      prometheusCategory,
      prometheusUnsetMessage
    );
    expect(results[3]).toEqual(prometheus);
    expect(results[3]).toMatchObject({ isSet: true, message: 'Set' });
  });

  it('accepts a set endpoint and service name and skips resource attributes', () => {
    const endpoint = 'http://127.0.0.1:4318';
    const serviceName = 'web';
    const results = validatePrometheusOtelEnv({
      PROMETHEUS_ENABLED: 'true',
      OTEL_EXPORTER_OTLP_ENDPOINT: endpoint,
      OTEL_SERVICE_NAME: serviceName,
    });
    expect(results[0]).toEqual(
      validateRequiredValue(endpoint, 'OTEL_EXPORTER_OTLP_ENDPOINT', otelCategory)
    );
    expect(results[0]).toMatchObject({ isValid: true });
    expect(results[1]).toEqual(
      validateRequiredValue(serviceName, 'OTEL_SERVICE_NAME', otelCategory)
    );
    expect(results[1]).toMatchObject({ isValid: true });
    expect(results[2]).toEqual(
      validateOptionalValue(undefined, 'OTEL_RESOURCE_ATTRIBUTES', otelCategory, 'Skipped')
    );
  });
});

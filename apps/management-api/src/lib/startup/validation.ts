/* eslint-disable no-console */
/**
 * Startup validation module - console output is intentional for startup diagnostics.
 * This module validates environment variables before the application starts.
 *
 * Every check reads from the env it is given, so the same checks validate this process at startup
 * and list the keys a start requires for any env (`getRequiredEnvKeys`, which the k8s env contract
 * test uses).
 */

import {
  isBucketProvider,
  SUPPORTED_BUCKET_PROVIDERS,
} from '@podverse/external-services-object-storage';
import {
  isSecondFactorMode,
  validateBooleanValue,
  validateOptionalValue,
  validateRequiredValue,
} from '@podverse/helpers';
import type { ValidationResult, ValidationSummary } from '@podverse/helpers-config';
import {
  buildValidationSummary,
  displayValidationResults,
  displayValidationResultsSilent,
  isPodverseStartupValidationSilent,
  validateAppleProcessorEnv,
  validateBillingSandboxAllowlistEnv,
  validateBucketStorageEnv,
  validateCatalogEnv,
  validateGooglePlayProcessorEnv,
  validateJwtSecretValue,
  validatePayPalProcessorEnv,
  validatePrometheusOtelEnv,
  validateRetentionDays,
  validateStrikeProcessorEnv,
  validateUserAgentFormat,
} from '@podverse/helpers-config';
import { buildObservabilityValidationResults } from '@podverse/observability/config';

/**
 * `node dist/index.js adminSessionPurge` purges admin sessions and exits. It connects to the
 * management database only, so it does not need KeyValDB.
 */
export const ADMIN_SESSION_PURGE_COMMAND = 'adminSessionPurge';

type StartupEnv = NodeJS.ProcessEnv;

function validateRequired(env: StartupEnv, name: string, category: string): ValidationResult {
  return validateRequiredValue(env[name], name, category);
}

function validateOptional(
  env: StartupEnv,
  name: string,
  category: string,
  defaultMessage = 'Skipped'
): ValidationResult {
  return validateOptionalValue(env[name], name, category, defaultMessage);
}

function validateBoolean(env: StartupEnv, name: string, category: string): ValidationResult {
  return validateBooleanValue(env[name], name, category);
}

/**
 * Env var names a start requires when its environment is `env`. `command` is the first CLI
 * argument (`adminSessionPurge`), or undefined when the process serves the API.
 */
export function getRequiredEnvKeys(env: NodeJS.ProcessEnv, command?: string): string[] {
  const required = validateAllEnvironmentVariables(env, command)
    .results.filter((result) => result.isRequired)
    .map((result) => result.name);
  return [...new Set(required)];
}

/**
 * Validates critical environment variables and configuration at application startup.
 * This function runs early in the initialization process to catch configuration errors
 * before the application attempts to start serving requests.
 *
 * @param command - First CLI argument, when the process runs a one-shot command
 * @throws Error if any critical validation fails
 */
export const validateStartupRequirements = (command?: string): void => {
  const silent = isPodverseStartupValidationSilent();

  if (!silent) {
    console.log('Running startup validation...');
  }

  const summary = validateAllEnvironmentVariables(process.env, command);
  if (silent) {
    displayValidationResultsSilent(summary);
  } else {
    displayValidationResults(summary);
  }

  if (summary.requiredMissing > 0) {
    const errorMessage = `FATAL: ${summary.requiredMissing} required environment variable(s) are missing or invalid. Please check the validation output above for details.`;
    console.error(errorMessage);
    // index.ts exits with EXIT_CODE_CONFIG_INVALID on this error, without a stack trace
    throw new Error(errorMessage);
  }

  if (!silent) {
    console.log('Startup validation completed successfully');
  }
};

/**
 * Validates all environment variables and returns a comprehensive summary
 */
const validateAllEnvironmentVariables = (env: StartupEnv, command?: string): ValidationSummary => {
  const results: ValidationResult[] = [];

  // Auth & Security
  results.push(validateJwtSecretValue(env.AUTH_JWT_SECRET, 'AUTH_JWT_SECRET', 'Auth & Security'));
  results.push(
    validateOptional(
      env,
      'AUTH_SESSION_IDLE_EXPIRATION',
      'Auth & Security',
      'Blank uses default (31536000 seconds)'
    )
  );
  results.push(
    validateOptional(
      env,
      'AUTH_ACCESS_TOKEN_EXPIRATION',
      'Auth & Security',
      'Blank uses default (900 seconds)'
    )
  );
  results.push(
    validateOptional(
      env,
      'AUTH_ALLOW_TOKEN_IN_RESPONSE_BODY',
      'Auth & Security',
      'Blank/false: omit token from login JSON; true: allow token when client sends includeTokenInResponseBody'
    )
  );
  results.push(validateManagementSecondFactorMode(env, command !== ADMIN_SESSION_PURGE_COMMAND));
  results.push(validateManagementSecondFactorKey(env, command !== ADMIN_SESSION_PURGE_COMMAND));
  results.push(
    validateOptional(
      env,
      'MANAGEMENT_AUTH_SECOND_FACTOR_EMAIL_MAX_PER_HOUR',
      'Auth & Security',
      'Use Default (3)'
    )
  );
  results.push(
    validateOptional(
      env,
      'MANAGEMENT_AUTH_SECOND_FACTOR_EMAIL_MAX_PER_DAY',
      'Auth & Security',
      'Use Default (5)'
    )
  );
  results.push(
    validateOptional(
      env,
      'MANAGEMENT_AUTH_SECOND_FACTOR_EMAIL_IP_MAX_PER_HOUR',
      'Auth & Security',
      'Use Default (5)'
    )
  );
  results.push(
    validateOptional(env, 'MAILER_HOST', 'Mailer', 'Blank: email codes are unavailable')
  );
  results.push(
    validateOptional(env, 'MAILER_PORT', 'Mailer', 'Blank: email codes are unavailable')
  );
  results.push(
    validateOptional(env, 'MAILER_USERNAME', 'Mailer', 'Blank: email codes are unavailable')
  );
  results.push(
    validateOptional(env, 'MAILER_PASSWORD', 'Mailer', 'Blank: email codes are unavailable')
  );
  results.push(
    validateOptional(env, 'MAILER_FROM', 'Mailer', 'Blank: email codes are unavailable')
  );
  results.push(validateRequired(env, 'BRAND_NAME', 'Auth & Security'));
  results.push(validateUserAgentFormat(env.USER_AGENT, 'USER_AGENT', 'Auth & Security'));
  results.push(validateRetentionDays(env, 'ADMIN_SESSION_RETENTION_DAYS', 'Auth & Security', 30));

  // One Postgres instance: shared host/port; DB_APP_* and DB_MANAGEMENT_* name each database and its roles.
  results.push(validateRequired(env, 'DB_HOST', 'Postgres'));
  results.push(validateRequired(env, 'DB_PORT', 'Postgres'));
  results.push(validateOptional(env, 'DB_SSL_CONNECTION', 'Postgres', 'Use Default (false)'));

  // Main app database
  results.push(validateRequired(env, 'DB_APP_NAME', 'App Database'));
  results.push(validateRequired(env, 'DB_APP_READ_USER', 'App Database'));
  results.push(validateRequired(env, 'DB_APP_READ_PASSWORD', 'App Database'));
  results.push(validateRequired(env, 'DB_APP_READ_WRITE_USER', 'App Database'));
  results.push(validateRequired(env, 'DB_APP_READ_WRITE_PASSWORD', 'App Database'));

  // Management (admin) database
  results.push(validateRequired(env, 'DB_MANAGEMENT_NAME', 'Management Database'));
  results.push(validateRequired(env, 'DB_MANAGEMENT_READ_USER', 'Management Database'));
  results.push(validateRequired(env, 'DB_MANAGEMENT_READ_PASSWORD', 'Management Database'));
  results.push(validateRequired(env, 'DB_MANAGEMENT_READ_WRITE_USER', 'Management Database'));
  results.push(validateRequired(env, 'DB_MANAGEMENT_READ_WRITE_PASSWORD', 'Management Database'));

  // KeyValDB (account event publishing). adminSessionPurge exits before the publisher starts.
  for (const key of ['KEYVALDB_HOST', 'KEYVALDB_PORT', 'KEYVALDB_PASSWORD']) {
    results.push(
      command === ADMIN_SESSION_PURGE_COMMAND
        ? validateOptional(env, key, 'KeyValDB', `Skipped (${ADMIN_SESSION_PURGE_COMMAND})`)
        : validateRequired(env, key, 'KeyValDB')
    );
  }

  // API Configuration
  results.push(validateRequired(env, 'API_PORT', 'API'));
  results.push(validateRequired(env, 'API_PREFIX', 'API'));
  results.push(validateRequired(env, 'API_VERSION', 'API'));
  results.push(validateRequired(env, 'API_RELEASE', 'API'));
  results.push(validateRequired(env, 'COOKIE_DOMAIN', 'API'));
  results.push(validateRequired(env, 'API_ALLOWED_CORS_ORIGINS', 'API'));

  // Web origins (public web vs management web — different invite-link bases)
  results.push(validateRequired(env, 'APP_WEB_PROTOCOL', 'Web (main app)'));
  results.push(validateRequired(env, 'APP_WEB_DOMAIN', 'Web (main app)'));
  results.push(validateRequired(env, 'MANAGEMENT_WEB_PROTOCOL', 'Web (management app)'));
  results.push(validateRequired(env, 'MANAGEMENT_WEB_DOMAIN', 'Web (management app)'));

  // User Management
  results.push(
    validateOptional(
      env,
      'MANAGEMENT_API_SET_PASSWORD_EXPIRATION',
      'User Management',
      'Blank uses default (604800 seconds)'
    )
  );
  results.push(
    validateOptional(
      env,
      'MEMBERSHIP_FREE_TRIAL_EXPIRATION',
      'Membership',
      'Blank uses default trial duration (31 days in seconds); when set, integer seconds'
    )
  );
  results.push(
    validateOptional(
      env,
      'MEMBERSHIP_MAX_ADD_BY_RSS_FEEDS',
      'Membership',
      'Blank uses default (100); Trial and Premium share it'
    )
  );
  results.push(
    validateOptional(
      env,
      'MEMBERSHIP_PREMIUM_COST_MONTHLY',
      'Membership pricing',
      'Optional; aligns with main API pricing env'
    )
  );
  results.push(
    validateOptional(
      env,
      'MEMBERSHIP_PREMIUM_COST_ANNUALLY',
      'Membership pricing',
      'Optional; aligns with main API pricing env'
    )
  );

  results.push(...validateObjectStorageBucket(env));

  // Billing (optional; each processor runs only when its *_ENABLED flag is "true", and then
  // every key it needs is required). Account resync re-reads transactions through these.
  results.push(validateBillingSandboxAllowlistEnv(env));
  results.push(validateBoolean(env, 'BILLING_SANDBOX_GRANT_ALL', 'Billing'));
  results.push(validateBoolean(env, 'BILLING_ALLOW_TEST_ADAPTER', 'Billing'));
  results.push(...validatePayPalProcessorEnv(env));
  results.push(...validateAppleProcessorEnv(env));
  results.push(...validateGooglePlayProcessorEnv(env));
  results.push(...validateStrikeProcessorEnv(env));
  results.push(...validateCatalogEnv(env, ''));
  results.push(
    validateOptional(
      env,
      'PODCAST_INDEX_AUTH_KEY',
      'Podcast Index',
      'Blank: directory search is off'
    )
  );
  results.push(
    validateOptional(
      env,
      'PODCAST_INDEX_BASE_URL',
      'Podcast Index',
      'Blank: directory search is off'
    )
  );
  results.push(
    validateOptional(
      env,
      'PODCAST_INDEX_SECRET_KEY',
      'Podcast Index',
      'Blank: directory search is off'
    )
  );

  // General
  results.push(validateRequired(env, 'NODE_ENV', 'General'));
  results.push(validateRequired(env, 'LOG_LEVEL', 'General'));

  results.push(...buildObservabilityValidationResults(env));

  // Extensions (sidecar — separate container) — last in apps/management-api/.env.example; OpenTelemetry export, then Prometheus extension
  results.push(...validatePrometheusOtelEnv(env));

  return buildValidationSummary(results);
};

/**
 * Validates the AUTH_JWT_SECRET environment variable.
 * The JWT secret MUST be a valid UUID to ensure secure token generation.
 */
const validateManagementSecondFactorMode = (
  env: StartupEnv,
  required: boolean
): ValidationResult => {
  const mode = env.MANAGEMENT_AUTH_SECOND_FACTOR_MODE ?? '';
  if (!required) {
    return {
      name: 'MANAGEMENT_AUTH_SECOND_FACTOR_MODE',
      isSet: mode !== '',
      isValid: mode === '' || isSecondFactorMode(mode),
      isRequired: false,
      message: `Skipped (${ADMIN_SESSION_PURGE_COMMAND})`,
      category: 'Auth & Security',
    };
  }
  if (!isSecondFactorMode(mode)) {
    return {
      name: 'MANAGEMENT_AUTH_SECOND_FACTOR_MODE',
      isSet: mode !== '',
      isValid: false,
      isRequired: true,
      message: 'Must be optional or required',
      category: 'Auth & Security',
    };
  }
  return {
    name: 'MANAGEMENT_AUTH_SECOND_FACTOR_MODE',
    isSet: true,
    isValid: true,
    isRequired: true,
    message: 'Valid',
    category: 'Auth & Security',
  };
};

const validateManagementSecondFactorKey = (
  env: StartupEnv,
  required: boolean
): ValidationResult => {
  const key = env.MANAGEMENT_AUTH_SECOND_FACTOR_KEY ?? '';
  if (!required) {
    return {
      name: 'MANAGEMENT_AUTH_SECOND_FACTOR_KEY',
      isSet: key !== '',
      isValid: true,
      isRequired: false,
      message: `Skipped (${ADMIN_SESSION_PURGE_COMMAND})`,
      category: 'Auth & Security',
    };
  }
  if (!/^[0-9a-fA-F]{64}$/u.test(key)) {
    return {
      name: 'MANAGEMENT_AUTH_SECOND_FACTOR_KEY',
      isSet: key !== '',
      isValid: false,
      isRequired: true,
      message: 'Must be 64 hex characters',
      category: 'Auth & Security',
    };
  }
  return {
    name: 'MANAGEMENT_AUTH_SECOND_FACTOR_KEY',
    isSet: true,
    isValid: true,
    isRequired: true,
    message: 'Valid',
    category: 'Auth & Security',
  };
};

const OBJECT_STORAGE_CATEGORY = 'Object Storage';

/**
 * When `BUCKET_PROVIDER` is unset, object storage management routes stay disabled.
 * When set, validate the same bucket env contract as workers (including `BUCKET_CDN_BASE_URL`).
 */
function validateObjectStorageBucket(env: StartupEnv): ValidationResult[] {
  return validateBucketStorageEnv(
    env,
    OBJECT_STORAGE_CATEGORY,
    isBucketProvider,
    SUPPORTED_BUCKET_PROVIDERS.join(', ')
  );
}

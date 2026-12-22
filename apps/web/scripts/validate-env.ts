/* eslint-disable no-console */
/**
 * Validates the web app process env before build. The app only needs RUNTIME_CONFIG_URL;
 * all other config is loaded from the runtime-config sidecar at runtime.
 * The sidecar has its own validation (apps/web/sidecar/src/server.ts) for the full variable list.
 * Aborts the build process if any required variables are missing or invalid.
 */

import { config } from 'dotenv';
import { existsSync } from 'fs';
import { resolve } from 'path';

import type { ValidationResult, ValidationSummary } from '@podverse/helpers-config';
import {
  buildValidationSummary,
  validateOptional,
  validateOptionalExactTrueFalse,
  validatePrometheusOtelEnv,
  validateRequired,
} from '@podverse/helpers-config';
import { buildObservabilityValidationResults } from '@podverse/observability/config';

// Load .env file based on NODE_ENV
// Next.js loads .env files automatically, but this script runs standalone via tsx
// In production builds (Docker), env files are copied to .env.production
// In development, use .env.local (if exists) or .env
const nodeEnv = process.env.NODE_ENV || 'development';
const cwd = process.cwd();

let loadedEnvFile: string | null = null;

if (nodeEnv === 'production') {
  // Production: Try .env.production first (as set in Dockerfile), then .env
  const prodPath = resolve(cwd, '.env.production');
  const envPath = resolve(cwd, '.env');

  if (existsSync(prodPath)) {
    config({ path: prodPath });
    loadedEnvFile = prodPath;
  } else if (existsSync(envPath)) {
    config({ path: envPath });
    loadedEnvFile = envPath;
  }
} else {
  // Development: Try .env.local first (Next.js priority), then .env
  const localPath = resolve(cwd, '.env.local');
  const envPath = resolve(cwd, '.env');

  if (existsSync(localPath)) {
    config({ path: localPath });
    loadedEnvFile = localPath;
  } else if (existsSync(envPath)) {
    config({ path: envPath });
    loadedEnvFile = envPath;
  }
}

// Log which env file was loaded (helpful for CI debugging)
if (loadedEnvFile) {
  console.log(`📁 Loaded env file: ${loadedEnvFile}`);
} else {
  console.log(`⚠️  No .env file found (NODE_ENV=${nodeEnv})`);
}

/**
 * Validates all environment variables and returns a comprehensive summary
 */
const validateAllEnvironmentVariables = (): ValidationSummary => {
  const results: ValidationResult[] = [];

  // Runtime config sidecar connection
  results.push(validateRequired('RUNTIME_CONFIG_URL', 'Runtime Config Sidecar'));

  // Optional proxy override for local dev
  results.push(validateOptionalExactTrueFalse('ALLOW_LOCALHOST_PROXY', 'Proxy Configuration'));

  // Winston-style level (same as apps/api); when `debug`, /api/proxy may log failure diagnostics
  results.push(validateOptional('LOG_LEVEL', 'General', 'Blank'));

  results.push(...buildObservabilityValidationResults(process.env));

  // Extensions — from sidecar env catalog (synced to .env.local by local_env_setup)
  results.push(...validatePrometheusOtelEnv(process.env));

  return buildValidationSummary(results);
};

/**
 * Displays validation results in a formatted table
 */
const displayValidationResults = (summary: ValidationSummary): void => {
  console.log('\n=== Environment Variable Validation ===');

  // Group results by category
  const byCategory = summary.results.reduce(
    (acc, result) => {
      if (!acc[result.category]) {
        acc[result.category] = [];
      }
      acc[result.category].push(result);
      return acc;
    },
    {} satisfies Record<string, ValidationResult[]>
  );

  // Display by category
  const categories = Object.keys(byCategory).sort();
  for (const category of categories) {
    console.log(`[${category}]`);
    for (const result of byCategory[category]) {
      const status = result.isValid ? '✓' : '✗';
      const requiredText = result.isRequired ? '' : ' (optional)';
      const logMessage = `  ${status} ${result.name}${requiredText} - ${result.message}`;
      // Log failures as errors, skipped optional vars as warn, passes as info
      if (!result.isValid) {
        console.error(logMessage);
      } else if (!result.isSet && !result.isRequired) {
        console.warn(logMessage);
      } else {
        console.log(logMessage);
      }
    }
  }

  // Display summary
  console.log('\n=== Validation Summary ===');
  console.log(`Total: ${summary.total}`);
  const passedText =
    summary.defaultsUsed > 0
      ? `Passed: ${summary.passed} (${summary.defaultsUsed} using defaults)`
      : `Passed: ${summary.passed}`;
  console.log(passedText);
  console.log(`Skipped: ${summary.skipped}`);
  console.log(`Failed: ${summary.failed}`);
  console.log(`Required Missing: ${summary.requiredMissing}`);

  if (summary.failed > 0) {
    console.error('\nThe following environment variables failed validation:');
    summary.results
      .filter((r) => !r.isValid)
      .forEach((r) => {
        const requiredText = r.isRequired ? ' (required)' : ' (optional)';
        console.error(`  - ${r.name}${requiredText}: ${r.message}`);
      });
  }

  if (summary.skipped > 0) {
    console.log('Skipped optional variables (not set):');
    summary.results
      .filter((r) => !r.isRequired && !r.isSet)
      .forEach((r) => console.log(`  - ${r.name}`));
  }

  if (summary.requiredMissing > 0) {
    console.error('\n❌ Build aborted: Required environment variables are missing or invalid.');
    console.error('Please set these variables in your .env file or environment.\n');
  }
};

/**
 * Main validation function
 */
const validateEnvVars = (): void => {
  console.log('Running startup validation...');

  const summary = validateAllEnvironmentVariables();
  displayValidationResults(summary);

  if (summary.requiredMissing > 0) {
    process.exit(1);
  }

  console.log('✅ All required environment variables are set and valid\n');
};

// Run validation
validateEnvVars();

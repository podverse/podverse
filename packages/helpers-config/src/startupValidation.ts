import type { ValidationResult, ValidationSummary } from '@podverse/helpers';
import {
  isEnvVarPortName as isEnvVarPortNameValue,
  isValidServerEnv,
  isValidUUID,
  SERVER_ENV_VALUES,
  SUPPORTED_LOCALES,
  validateAbsoluteHttpUrlValue,
  validateBooleanValue,
  validateOptionalNonEmptyValue,
  validateOptionalValue,
  validatePositiveNumberValue,
  validateRequiredValue,
} from '@podverse/helpers';
import { ALL_THEME_IDS } from '@podverse/org-tokens';

/**
 * Types and functions for validating environment variables at application startup.
 * These utilities can be used across different projects to validate required and optional environment variables.
 */

export type { ValidationResult, ValidationSummary } from '@podverse/helpers';

/** True when the env var name denotes a TCP/UDP port (not e.g. OTEL_EXPORTER_*). */
export function isEnvVarPortName(varName: string): boolean {
  return isEnvVarPortNameValue(varName);
}

/**
 * Validates a required environment variable
 * @param varName - The name of the environment variable to validate
 * @param category - The category/group this variable belongs to (for display purposes)
 * @returns ValidationResult indicating whether the variable is set and valid
 */
export function validateRequired(varName: string, category: string): ValidationResult {
  return validateRequiredValue(process.env[varName], varName, category);
}

/**
 * Validates an optional environment variable
 * @param varName - The name of the environment variable to validate
 * @param category - The category/group this variable belongs to (for display purposes)
 * @param defaultMessage - Optional message to display when variable is not set (defaults to "Skipped")
 * @returns ValidationResult indicating whether the variable is set and valid (optional vars are always valid even if not set)
 */
export function validateOptional(
  varName: string,
  category: string,
  defaultMessage: string = 'Skipped'
): ValidationResult {
  return validateOptionalValue(process.env[varName], varName, category, defaultMessage);
}

/**
 * Optional web branding image URL: if set, must be an absolute `http://` or `https://` URL
 * (so assets are not required to be bundled in the app image).
 */
export function validateOptionalAbsoluteHttpUrlIfSet(
  varName: string,
  category: string,
  notSetMessage: string = 'Skipped'
): ValidationResult {
  return validateAbsoluteHttpUrlValue(process.env[varName], varName, category, {
    notSetMessage,
    required: false,
  });
}

/**
 * Validates a conditionally optional environment variable (only logs if set but not needed)
 * Returns null if variable is not set (so it won't be included in results)
 * @param varName - The name of the environment variable to validate
 * @param category - The category/group this variable belongs to (for display purposes)
 * @returns ValidationResult if variable is set, null otherwise
 */
export function validateConditionalOptional(
  varName: string,
  category: string
): ValidationResult | null {
  const value = process.env[varName] || '';
  const isSet = value !== '';

  // Only validate if the variable is set (if not set, don't include in results)
  if (!isSet) {
    return null;
  }

  // Additional validation for numeric values if set
  if (isEnvVarPortName(varName) || varName.endsWith('_EXPIRATION')) {
    const numValue = Number(value);
    if (isNaN(numValue) || numValue <= 0) {
      return {
        name: varName,
        isSet: true,
        isValid: false,
        isRequired: false,
        message: `Invalid number: "${value}"`,
        category,
      };
    }
  }

  return {
    name: varName,
    isSet: true,
    isValid: true,
    isRequired: false,
    message: 'Set (not needed when signup mode is disabled)',
    category,
  };
}

/**
 * Generates a validation error message for variables that accept "all-available" or comma-delimited list
 * @param validValues - Array of valid values that can be used in the comma-delimited list
 * @returns Error message string
 */
export function getAllAvailableOrListMessage(validValues: string[]): string {
  return `must be "all-available" or comma-delimited list (valid values: ${validValues.join(', ')})`;
}

/**
 * Displays validation results silently - only logs failures.
 * This is intended for modules (not apps) that should not show validation output unless there are errors.
 * @param summary - The validation summary to display
 */
export function isPodverseStartupValidationSilent(): boolean {
  return process.env.PODVERSE_STARTUP_VALIDATION_SILENT === '1';
}

export function displayValidationResultsSilent(summary: ValidationSummary): void {
  // Only log if there are failures
  if (summary.failed === 0 && summary.requiredMissing === 0) {
    return;
  }

  // Group results by category
  const byCategory = summary.results.reduce(
    (acc, result) => {
      const categoryResults = acc[result.category];
      if (!categoryResults) {
        acc[result.category] = [];
      }
      acc[result.category]?.push(result);
      return acc;
    },
    {} as Record<string, ValidationResult[]>
  );

  // Display failures by category
  const categories = Object.keys(byCategory).sort();
  for (const category of categories) {
    const categoryResults = byCategory[category];
    const failures = categoryResults?.filter((r) => !r.isValid) ?? [];
    if (failures.length > 0) {
      console.error(`[${category}]`);
      for (const result of failures) {
        const requiredText = result.isRequired ? ' (required)' : ' (optional)';
        console.error(`  ✗ ${result.name}${requiredText} - ${result.message}`);
      }
    }
  }

  // Display summary of failures
  if (summary.failed > 0) {
    console.error('\n=== Validation Failures ===');
    console.error(`Failed: ${summary.failed}`);
    console.error(`Required Missing: ${summary.requiredMissing}`);

    if (summary.requiredMissing > 0) {
      console.error('\nThe following required environment variables are missing or invalid:');
      summary.results
        .filter((r) => r.isRequired && !r.isValid)
        .forEach((r) => {
          console.error(`  - ${r.name}: ${r.message}`);
        });
    }
  }
}

/**
 * Validates a single locale value against supported locales
 * @param varName - The name of the environment variable to validate
 * @param category - The category/group this variable belongs to (for display purposes)
 * @param isRequired - Whether the variable is required (default: true)
 * @returns ValidationResult indicating whether the locale is valid
 */
export function validateLocale(
  varName: string,
  category: string,
  isRequired: boolean = true
): ValidationResult {
  const value = process.env[varName] || '';
  const isSet = value !== '';

  if (!isSet) {
    return {
      name: varName,
      isSet: false,
      isValid: !isRequired,
      isRequired,
      message: isRequired ? `Missing - must be one of: ${SUPPORTED_LOCALES.join(', ')}` : 'Skipped',
      category,
    };
  }

  const trimmedValue = value.trim();
  if (!SUPPORTED_LOCALES.includes(trimmedValue as (typeof SUPPORTED_LOCALES)[number])) {
    return {
      name: varName,
      isSet: true,
      isValid: false,
      isRequired,
      message: `Invalid locale: "${value}". Valid locales: ${SUPPORTED_LOCALES.join(', ')}`,
      category,
    };
  }

  return {
    name: varName,
    isSet: true,
    isValid: true,
    isRequired,
    message: `Valid locale: ${trimmedValue}`,
    category,
  };
}

/**
 * Validates NEXT_PUBLIC_FEATURES_SUPPORTED_LOCALES
 * Must be "all-available" or comma-delimited list of valid locales
 * @param varName - The name of the environment variable to validate (defaults to 'NEXT_PUBLIC_FEATURES_SUPPORTED_LOCALES')
 * @param category - The category/group this variable belongs to (for display purposes)
 * @returns ValidationResult indicating whether the supported locales list is valid
 */
export function validateSupportedLocalesList(
  varName: string = 'NEXT_PUBLIC_FEATURES_SUPPORTED_LOCALES',
  category: string
): ValidationResult {
  const value = process.env[varName] || '';
  const isSet = value !== '';

  if (!isSet || value.trim() === '') {
    return {
      name: varName,
      isSet: false,
      isValid: false,
      isRequired: true,
      message: `Missing - ${getAllAvailableOrListMessage(SUPPORTED_LOCALES)}`,
      category,
    };
  }

  const trimmedValue = value.trim();

  // Allow "all-available" as a special value
  if (trimmedValue === 'all-available') {
    return {
      name: varName,
      isSet: true,
      isValid: true,
      isRequired: true,
      message: 'Set to "all-available"',
      category,
    };
  }

  // Validate comma-delimited list of locales
  const locales = trimmedValue
    .split(',')
    .map((l) => l.trim())
    .filter(Boolean);

  if (locales.length === 0) {
    return {
      name: varName,
      isSet: true,
      isValid: false,
      isRequired: true,
      message: `Empty after parsing - ${getAllAvailableOrListMessage(SUPPORTED_LOCALES)}`,
      category,
    };
  }

  // Check that all locales are valid
  const invalidLocales = locales.filter(
    (locale) => !SUPPORTED_LOCALES.includes(locale as (typeof SUPPORTED_LOCALES)[number])
  );
  if (invalidLocales.length > 0) {
    return {
      name: varName,
      isSet: true,
      isValid: false,
      isRequired: true,
      message: `Invalid locale(s): ${invalidLocales.join(', ')}. Valid locales: ${SUPPORTED_LOCALES.join(', ')}`,
      category,
    };
  }

  return {
    name: varName,
    isSet: true,
    isValid: true,
    isRequired: true,
    message: `Valid locales: ${locales.join(', ')}`,
    category,
  };
}

/**
 * Validates an optional environment variable - if set, must not be empty
 * @param varName - The name of the environment variable to validate
 * @param category - The category/group this variable belongs to (for display purposes)
 * @returns ValidationResult indicating whether the variable is valid (optional, but if set must not be empty)
 */
export function validateOptionalNonEmpty(varName: string, category: string): ValidationResult {
  return validateOptionalNonEmptyValue(process.env[varName], varName, category);
}

/**
 * Validates a boolean environment variable - must be "true" or "false" if set
 * @param varName - The name of the environment variable to validate
 * @param category - The category/group this variable belongs to (for display purposes)
 * @param isRequired - Whether the variable is required (default: false)
 * @param defaultValue - Optional default value message if not set (e.g., "Use Default (false)")
 * @returns ValidationResult indicating whether the boolean value is valid
 */
/**
 * Optional env boolean using common tokens: true/1/yes vs false/0/no.
 * Unset or blank → valid (treated as false at runtime).
 */
export function validateOptionalBooleanEnvToken(
  varName: string,
  category: string,
  notSetMessage: string = 'Use Default (false)'
): ValidationResult {
  const value = process.env[varName];
  const isSet =
    value !== undefined && value !== null && typeof value === 'string' && value.trim() !== '';

  if (!isSet) {
    return {
      name: varName,
      isSet: false,
      isValid: true,
      isRequired: false,
      message: notSetMessage,
      category,
    };
  }

  const t = value.trim().toLowerCase();
  const ok = t === 'true' || t === '1' || t === 'yes' || t === 'false' || t === '0' || t === 'no';
  if (!ok) {
    return {
      name: varName,
      isSet: true,
      isValid: false,
      isRequired: false,
      message: `Invalid value: "${value}" - use true/false, 1/0, or yes/no`,
      category,
    };
  }

  const on = t === 'true' || t === '1' || t === 'yes';
  return {
    name: varName,
    isSet: true,
    isValid: true,
    isRequired: false,
    message: on ? 'Strict KeyVal checks enabled' : 'Strict KeyVal checks disabled',
    category,
  };
}

export function validateBoolean(
  varName: string,
  category: string,
  isRequired: boolean = false,
  defaultValue?: string
): ValidationResult {
  return validateBooleanValue(process.env[varName], varName, category, isRequired, defaultValue);
}

/** Optional env flag. Unset is valid. Only the exact strings true and false are valid. */
export function validateOptionalExactTrueFalse(
  varName: string,
  category: string
): ValidationResult {
  const value = process.env[varName] ?? '';
  if (value === '') {
    return {
      name: varName,
      isSet: false,
      isValid: true,
      isRequired: false,
      message: 'Blank',
      category,
    };
  }
  if (value !== 'true' && value !== 'false') {
    return {
      name: varName,
      isSet: true,
      isValid: false,
      isRequired: false,
      message: `Invalid value: "${value}" - must be "true" or "false"`,
      category,
    };
  }
  return {
    name: varName,
    isSet: true,
    isValid: true,
    isRequired: false,
    message: 'Set',
    category,
  };
}

/**
 * Validates WEB_PROTOCOL - must be "http" or "https" if set
 * @param varName - The name of the environment variable to validate (defaults to 'WEB_PROTOCOL')
 * @param category - The category/group this variable belongs to (for display purposes)
 * @param isRequired - Whether the variable is required (default: false)
 * @returns ValidationResult indicating whether the protocol is valid
 */
export function validateWebProtocol(
  varName: string = 'WEB_PROTOCOL',
  category: string,
  isRequired: boolean = false
): ValidationResult {
  const value = process.env[varName];
  const isSet =
    value !== undefined && value !== null && typeof value === 'string' && value.trim() !== '';

  if (!isSet) {
    return {
      name: varName,
      isSet: false,
      isValid: !isRequired,
      isRequired,
      message: isRequired ? 'Missing - must be "http" or "https"' : 'Skipped',
      category,
    };
  }

  const lowerValue = value.toLowerCase().trim();
  if (lowerValue !== 'http' && lowerValue !== 'https') {
    return {
      name: varName,
      isSet: true,
      isValid: false,
      isRequired,
      message: `Invalid protocol: "${value}" - must be "http" or "https"`,
      category,
    };
  }

  return {
    name: varName,
    isSet: true,
    isValid: true,
    isRequired,
    message: `Set to ${lowerValue}`,
    category,
  };
}

/**
 * Validates LOG_LEVEL - must be a valid winston log level
 * @param varName - The name of the environment variable to validate (defaults to 'LOG_LEVEL')
 * @param category - The category/group this variable belongs to (for display purposes)
 * @param isRequired - Whether the variable is required (default: true)
 * @param validLevels - Optional array of valid log levels (defaults to winston levels)
 * @returns ValidationResult indicating whether the log level is valid
 */
export function validateLogLevel(
  varName: string = 'LOG_LEVEL',
  category: string,
  isRequired: boolean = true,
  validLevels: string[] = ['error', 'warn', 'info', 'debug', 'verbose', 'silly', 'silent']
): ValidationResult {
  const value = process.env[varName];
  const isSet =
    value !== undefined && value !== null && typeof value === 'string' && value.trim() !== '';

  if (!isSet) {
    return {
      name: varName,
      isSet: false,
      isValid: !isRequired,
      isRequired,
      message: isRequired
        ? `Missing or empty - must be a valid log level (${validLevels.join(', ')})`
        : 'Skipped',
      category,
    };
  }

  const lowerValue = value.toLowerCase().trim();
  if (!validLevels.includes(lowerValue)) {
    return {
      name: varName,
      isSet: true,
      isValid: false,
      isRequired,
      message: `Invalid log level: "${value}" - must be one of: ${validLevels.join(', ')}`,
      category,
    };
  }

  return {
    name: varName,
    isSet: true,
    isValid: true,
    isRequired,
    message: `Valid log level: ${lowerValue}`,
    category,
  };
}

/**
 * Validates a positive number environment variable
 * @param varName - The name of the environment variable to validate
 * @param category - The category/group this variable belongs to (for display purposes)
 * @param isRequired - Whether the variable is required (default: false)
 * @param min - Optional minimum value (default: 1)
 * @param max - Optional maximum value (no limit if not specified)
 * @returns ValidationResult indicating whether the number is valid
 */
export function validatePositiveNumber(
  varName: string,
  category: string,
  isRequired: boolean = false,
  min: number = 1,
  max?: number
): ValidationResult {
  return validatePositiveNumberValue(process.env[varName], varName, category, isRequired, min, max);
}

/** Allowed values for ACCOUNT_SIGNUP_MODE / NEXT_PUBLIC_ACCOUNT_SIGNUP_MODE */
const SIGNUP_MODES = ['admin_only_username', 'admin_only_email', 'user_signup_email'] as const;

/**
 * Validates signup mode - must be one of the three allowed values.
 */
export function validateSignupMode(varName: string, category: string): ValidationResult {
  const value = process.env[varName];
  const isSet =
    value !== undefined && value !== null && typeof value === 'string' && value.trim() !== '';

  if (!isSet) {
    return {
      name: varName,
      isSet: false,
      isValid: false,
      isRequired: true,
      message: `Missing - must be one of: ${SIGNUP_MODES.map((m) => `"${m}"`).join(' or ')}`,
      category,
    };
  }

  const trimmed = value.trim();
  if (!SIGNUP_MODES.includes(trimmed as (typeof SIGNUP_MODES)[number])) {
    return {
      name: varName,
      isSet: true,
      isValid: false,
      isRequired: true,
      message: `Invalid value: "${value}" - must be one of: ${SIGNUP_MODES.map((m) => `"${m}"`).join(' or ')}`,
      category,
    };
  }

  return {
    name: varName,
    isSet: true,
    isValid: true,
    isRequired: true,
    message: `Set to "${trimmed}"`,
    category,
  };
}

/**
 * Validates SERVER_ENV / NEXT_PUBLIC_SERVER_ENV using helpers constants.
 * Blank/empty is valid (disclaimer modal is skipped when unset).
 */
export function validateServerEnv(varName: string, category: string): ValidationResult {
  const value = process.env[varName];
  const isSet =
    value !== undefined && value !== null && typeof value === 'string' && value.trim() !== '';

  if (!isSet) {
    return {
      name: varName,
      isSet: false,
      isValid: true,
      isRequired: false,
      message: 'Blank - disclaimer modal skipped',
      category,
    };
  }

  const trimmed = value.trim();
  if (!isValidServerEnv(trimmed)) {
    return {
      name: varName,
      isSet: true,
      isValid: false,
      isRequired: true,
      message: `Invalid value: "${value}" - must be one of: ${SERVER_ENV_VALUES.join(', ')}`,
      category,
    };
  }

  return {
    name: varName,
    isSet: true,
    isValid: true,
    isRequired: true,
    message: `Set to "${trimmed}"`,
    category,
  };
}

const USER_AGENT_PATTERN = /^[^/]+\/[^/]+\/[^/]+$/;

/**
 * Validates proxy user-agent - format X/Y/Z with "Bot" in first segment.
 */
export function validateProxyUserAgent(varName: string, category: string): ValidationResult {
  const value = process.env[varName];
  const isSet =
    value !== undefined && value !== null && typeof value === 'string' && value.trim() !== '';

  if (!isSet) {
    return {
      name: varName,
      isSet: false,
      isValid: false,
      isRequired: true,
      message: 'Missing - must follow format: BrandName Bot Environment/AppName/Version',
      category,
    };
  }

  const trimmed = value.trim();
  if (!USER_AGENT_PATTERN.test(trimmed)) {
    return {
      name: varName,
      isSet: true,
      isValid: false,
      isRequired: true,
      message: `Invalid format: "${value}" - must follow format: BrandName Bot Environment/AppName/Version`,
      category,
    };
  }

  const firstPart = trimmed.split('/')[0];
  if (firstPart && !firstPart.toLowerCase().includes('bot')) {
    return {
      name: varName,
      isSet: true,
      isValid: false,
      isRequired: true,
      message: `Missing "Bot" in first part: "${value}"`,
      category,
    };
  }

  return {
    name: varName,
    isSet: true,
    isValid: true,
    isRequired: true,
    message: 'Valid format',
    category,
  };
}

/**
 * Validates a user-agent value: `BrandName Bot Environment/AppName/Version`, with "Bot" in the
 * first segment. Blank values are missing and required.
 */
export function validateUserAgentFormat(
  value: string | undefined,
  varName: string,
  category: string
): ValidationResult {
  const raw = (value ?? '').trim();
  if (raw === '') {
    return {
      name: varName,
      isSet: false,
      isValid: false,
      isRequired: true,
      message: 'Missing (required)',
      category,
    };
  }
  if (!USER_AGENT_PATTERN.test(raw)) {
    return {
      name: varName,
      isSet: true,
      isValid: false,
      isRequired: true,
      message: `Invalid format: "${raw}" - must follow format: BrandName Bot Environment/AppName/Version`,
      category,
    };
  }
  const firstPart = raw.split('/')[0];
  if (firstPart && !firstPart.toLowerCase().includes('bot')) {
    return {
      name: varName,
      isSet: true,
      isValid: false,
      isRequired: true,
      message: `Missing "Bot" in first part: "${raw}"`,
      category,
    };
  }
  return {
    name: varName,
    isSet: true,
    isValid: true,
    isRequired: true,
    message: 'Valid format',
    category,
  };
}

/**
 * Required UUID for a JWT secret. Empty is missing. A whitespace-only string is set and invalid.
 */
export function validateJwtSecretValue(
  value: string | undefined,
  varName: string,
  category: string
): ValidationResult {
  const jwtSecret = value || '';
  if (!jwtSecret) {
    return {
      name: varName,
      isSet: false,
      isValid: false,
      isRequired: true,
      message: 'Missing - must be a valid UUID',
      category,
    };
  }
  if (!isValidUUID(jwtSecret)) {
    return {
      name: varName,
      isSet: true,
      isValid: false,
      isRequired: true,
      message: `Invalid UUID format: "${jwtSecret}"`,
      category,
    };
  }
  return {
    name: varName,
    isSet: true,
    isValid: true,
    isRequired: true,
    message: 'Valid UUID',
    category,
  };
}

/** Theme ids published by @podverse/org-tokens. */
export const SUPPORTED_THEMES = ALL_THEME_IDS;

/**
 * Validates NEXT_PUBLIC_SUPPORTED_THEMES - "all-available" or comma-delimited list of valid themes.
 */
export function validateSupportedThemesList(
  varName: string = 'NEXT_PUBLIC_SUPPORTED_THEMES',
  category: string
): ValidationResult {
  const value = process.env[varName] || '';
  const isSet = value.trim() !== '';

  if (!isSet) {
    return {
      name: varName,
      isSet: false,
      isValid: false,
      isRequired: true,
      message: `Missing - must be "all-available" or comma-delimited list (valid: ${SUPPORTED_THEMES.join(', ')})`,
      category,
    };
  }

  const trimmed = value.trim();
  if (trimmed === 'all-available') {
    return {
      name: varName,
      isSet: true,
      isValid: true,
      isRequired: true,
      message: 'Set to "all-available"',
      category,
    };
  }

  const list = trimmed
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);
  const invalid = list.filter(
    (t) => !SUPPORTED_THEMES.includes(t as (typeof SUPPORTED_THEMES)[number])
  );
  if (invalid.length > 0) {
    return {
      name: varName,
      isSet: true,
      isValid: false,
      isRequired: true,
      message: `Invalid theme(s): ${invalid.join(', ')}. Valid: ${SUPPORTED_THEMES.join(', ')}`,
      category,
    };
  }

  return {
    name: varName,
    isSet: true,
    isValid: true,
    isRequired: true,
    message: `Valid themes: ${list.join(', ')}`,
    category,
  };
}

/**
 * Validates NEXT_PUBLIC_DEFAULT_THEME - must be one of SUPPORTED_THEMES.
 */
export function validateDefaultTheme(
  varName: string = 'NEXT_PUBLIC_DEFAULT_THEME',
  category: string
): ValidationResult {
  const value = process.env[varName] || '';
  const isSet = value.trim() !== '';

  if (!isSet) {
    return {
      name: varName,
      isSet: false,
      isValid: false,
      isRequired: true,
      message: `Missing - must be one of: ${SUPPORTED_THEMES.join(', ')}`,
      category,
    };
  }

  const trimmed = value.trim();
  if (!SUPPORTED_THEMES.includes(trimmed as (typeof SUPPORTED_THEMES)[number])) {
    return {
      name: varName,
      isSet: true,
      isValid: false,
      isRequired: true,
      message: `Invalid value: "${value}" - must be one of: ${SUPPORTED_THEMES.join(', ')}`,
      category,
    };
  }

  return {
    name: varName,
    isSet: true,
    isValid: true,
    isRequired: true,
    message: `Set to "${trimmed}"`,
    category,
  };
}

type StartupEnvValues = { [key: string]: string | undefined };

/**
 * A day is the smallest window worth expressing and ten years is past the point where a retention
 * setting is doing anything, so a value outside that is a unit mistake — seconds or milliseconds
 * pasted into a field counted in days — rather than a deliberate choice.
 */
const RETENTION_DAYS_MIN = 1;
const RETENTION_DAYS_MAX = 3650;

/**
 * Every retention window is optional and falls back to a shared default, so the check is the same
 * shape each time: blank reports which default will apply, and anything else must be a plausible
 * number of days. The category is what differs, because an operator scanning startup output looks
 * for the subsystem rather than the variable.
 */
export function validateRetentionDays(
  env: StartupEnvValues,
  key: string,
  category: string,
  fallback: number,
  min = RETENTION_DAYS_MIN
): ValidationResult {
  const value = env[key] ?? '';
  if (value.trim() === '') {
    return {
      name: key,
      isSet: false,
      isValid: true,
      isRequired: false,
      message: `Use Default (${fallback} days)`,
      category,
    };
  }
  return validatePositiveNumberValue(value, key, category, false, min, RETENTION_DAYS_MAX);
}

function validateBucketForcePathStyleValue(
  value: string | undefined,
  category: string
): ValidationResult {
  const raw = (value ?? '').trim();
  if (raw === '') {
    return {
      name: 'BUCKET_FORCE_PATH_STYLE',
      isSet: false,
      isValid: true,
      isRequired: false,
      message: 'Use Default (provider-specific)',
      category,
    };
  }
  if (raw === 'true' || raw === 'false') {
    return {
      name: 'BUCKET_FORCE_PATH_STYLE',
      isSet: true,
      isValid: true,
      isRequired: false,
      message: `Set (${raw})`,
      category,
    };
  }
  return {
    name: 'BUCKET_FORCE_PATH_STYLE',
    isSet: true,
    isValid: false,
    isRequired: false,
    message: `Invalid value: "${raw}" (expected true, false, or unset)`,
    category,
  };
}

const BUCKET_ENDPOINT_OPTIONAL_MESSAGE =
  'Optional override for S3 API base URL (see docs/image-shrinking/BUCKET-PROVIDERS.md)';

/** Bucket provider and credentials. A blank provider disables storage and skips the later keys. */
export function validateBucketStorageEnv(
  env: StartupEnvValues,
  category: string,
  isProvider: (value: string) => boolean,
  supportedProviderList: string
): ValidationResult[] {
  const results: ValidationResult[] = [];
  const bucketProvider = env.BUCKET_PROVIDER?.trim() ?? '';
  if (bucketProvider === '') {
    results.push(
      validateOptionalValue(
        env.BUCKET_PROVIDER,
        'BUCKET_PROVIDER',
        category,
        'Disabled - BUCKET_PROVIDER not set'
      )
    );
    return results;
  }

  const providerValid = isProvider(bucketProvider);
  results.push({
    name: 'BUCKET_PROVIDER',
    isSet: true,
    isValid: providerValid,
    isRequired: true,
    message: providerValid
      ? 'Set'
      : `Invalid value: "${bucketProvider}" (expected one of: ${supportedProviderList})`,
    category,
  });

  results.push(validateRequiredValue(env.BUCKET_ACCESS_KEY, 'BUCKET_ACCESS_KEY', category));
  results.push(validateRequiredValue(env.BUCKET_SECRET_KEY, 'BUCKET_SECRET_KEY', category));
  results.push(validateRequiredValue(env.BUCKET_REGION, 'BUCKET_REGION', category));
  results.push(validateRequiredValue(env.BUCKET_NAME, 'BUCKET_NAME', category));
  results.push(validateRequiredValue(env.BUCKET_CDN_BASE_URL, 'BUCKET_CDN_BASE_URL', category));

  if (providerValid) {
    if (bucketProvider === 'garage' || bucketProvider === 's3-compatible') {
      results.push(validateRequiredValue(env.BUCKET_ENDPOINT, 'BUCKET_ENDPOINT', category));
    } else {
      results.push(
        validateOptionalValue(
          env.BUCKET_ENDPOINT,
          'BUCKET_ENDPOINT',
          category,
          BUCKET_ENDPOINT_OPTIONAL_MESSAGE
        )
      );
    }
    results.push(
      validateAbsoluteHttpUrlValue(env.BUCKET_ENDPOINT, 'BUCKET_ENDPOINT', category, {
        notSetMessage: 'Skipped',
        required: false,
      })
    );
  }

  results.push(validateBucketForcePathStyleValue(env.BUCKET_FORCE_PATH_STYLE, category));
  return results;
}

const PROMETHEUS_ENABLED_MESSAGE =
  'Blank/false: disabled; true: enable sidecar — set OTEL_* when true';
const OTEL_CATEGORY = 'Extensions / OpenTelemetry';
const PROMETHEUS_CATEGORY = 'Extensions / Prometheus';

/**
 * `PROMETHEUS_ENABLED` turns on the sidecar only as the exact string `true`. That requires the
 * OpenTelemetry exporter endpoint and service name. Any other value leaves those keys optional.
 */
export function validatePrometheusOtelEnv(env: StartupEnvValues): ValidationResult[] {
  const results: ValidationResult[] = [];
  if (env.PROMETHEUS_ENABLED === 'true') {
    results.push(
      validateRequiredValue(
        env.OTEL_EXPORTER_OTLP_ENDPOINT,
        'OTEL_EXPORTER_OTLP_ENDPOINT',
        OTEL_CATEGORY
      )
    );
    results.push(validateRequiredValue(env.OTEL_SERVICE_NAME, 'OTEL_SERVICE_NAME', OTEL_CATEGORY));
    results.push(
      validateOptionalValue(
        env.OTEL_RESOURCE_ATTRIBUTES,
        'OTEL_RESOURCE_ATTRIBUTES',
        OTEL_CATEGORY,
        'Skipped'
      )
    );
  } else {
    results.push(
      validateOptionalValue(
        env.OTEL_EXPORTER_OTLP_ENDPOINT,
        'OTEL_EXPORTER_OTLP_ENDPOINT',
        OTEL_CATEGORY,
        'Skipped (extensions disabled)'
      )
    );
    results.push(
      validateOptionalValue(
        env.OTEL_SERVICE_NAME,
        'OTEL_SERVICE_NAME',
        OTEL_CATEGORY,
        'Skipped (extensions disabled)'
      )
    );
    results.push(
      validateOptionalValue(
        env.OTEL_RESOURCE_ATTRIBUTES,
        'OTEL_RESOURCE_ATTRIBUTES',
        OTEL_CATEGORY,
        'Skipped (extensions disabled)'
      )
    );
  }
  results.push(
    validateOptionalValue(
      env.PROMETHEUS_ENABLED,
      'PROMETHEUS_ENABLED',
      PROMETHEUS_CATEGORY,
      PROMETHEUS_ENABLED_MESSAGE
    )
  );
  return results;
}

/**
 * Counts for startup validation. Passed means valid and set. Skipped means optional and unset.
 * A default is valid, set, and either a message that contains "Use Default" or the exact
 * message "Blank".
 */
export function buildValidationSummary(results: ValidationResult[]): ValidationSummary {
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

function writeValidationLine(message: string): void {
  process.stdout.write(`${message}\n`);
}

/**
 * Displays validation results by category with checkmarks, then summary and failed/skipped lists.
 * Matches the format used by api and workers startup validation.
 */
export function displayValidationResults(summary: ValidationSummary): void {
  writeValidationLine('=== Environment Variable Validation ===');

  const byCategory: Record<string, ValidationResult[]> = {};
  for (const result of summary.results) {
    const category = result.category;
    const list = byCategory[category] ?? (byCategory[category] = []);
    list.push(result);
  }

  const categories = Object.keys(byCategory).sort();
  for (const category of categories) {
    writeValidationLine(`[${category}]`);
    const list = byCategory[category] ?? [];
    for (const r of list) {
      const status = r.isValid ? '✓' : '✗';
      const requiredText = r.isRequired ? '' : ' (optional)';
      const msg = `  ${status} ${r.name}${requiredText} - ${r.message}`;
      if (!r.isValid) {
        console.error(msg);
      } else if (!r.isSet && !r.isRequired) {
        console.warn(msg);
      } else {
        writeValidationLine(msg);
      }
    }
  }

  writeValidationLine('=== Validation Summary ===');
  writeValidationLine(`Total: ${summary.total}`);
  const passedText =
    summary.defaultsUsed > 0
      ? `Passed: ${summary.passed} (${summary.defaultsUsed} using defaults)`
      : `Passed: ${summary.passed}`;
  writeValidationLine(passedText);
  writeValidationLine(`Skipped: ${summary.skipped}`);
  writeValidationLine(`Failed: ${summary.failed}`);
  writeValidationLine(`Required Missing: ${summary.requiredMissing}`);

  if (summary.failed > 0) {
    console.error('The following environment variables failed validation:');
    summary.results
      .filter((r) => !r.isValid)
      .forEach((r) => {
        const requiredText = r.isRequired ? ' (required)' : ' (optional)';
        console.error(`  - ${r.name}${requiredText}: ${r.message}`);
      });
  }

  if (summary.skipped > 0) {
    writeValidationLine('Skipped optional variables (not set):');
    summary.results
      .filter((r) => !r.isRequired && !r.isSet)
      .forEach((r) => writeValidationLine(`  - ${r.name}`));
  }
}

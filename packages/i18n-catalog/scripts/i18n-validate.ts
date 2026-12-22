import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  getLeafEntries,
  getLeafKeys,
  isJsonObject,
  type JsonObject,
  type JsonValue,
  parseJsonObject,
  valueAtPath,
} from './catalog-json.js';
import { isCliEntry } from './cli.js';
import { type LayerName, LAYERS, REQUIRED_LOCALES, SOURCE_LOCALE } from './locales.js';
import { describeMarkupMismatch } from './markup.js';
import {
  describeSignatureMismatch,
  extractMessageSignature,
  signaturesMatch,
} from './placeholders.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_PACKAGE_ROOT = path.resolve(__dirname, '..');

export type ValidationError = {
  type: string;
  message: string;
};

function layerPath(
  packageRoot: string,
  layer: LayerName,
  section: 'originals' | 'overrides',
  locale: string
): string {
  return path.join(packageRoot, layer, section, `${locale}.json`);
}

function collectNonStringLeaves(
  obj: JsonObject,
  fileLabel: string,
  errors: ValidationError[]
): void {
  for (const entry of getLeafEntries(obj)) {
    if (typeof entry.value !== 'string') {
      errors.push({
        type: 'non_string_value',
        message: `${fileLabel} has a non-string value at ${entry.key}`,
      });
    }
  }
}

function validateOverrideTree(
  originals: JsonValue,
  overrides: JsonValue,
  fileLabel: string,
  errors: ValidationError[],
  prefix = ''
): void {
  if (!isJsonObject(overrides)) {
    if (typeof overrides !== 'string') {
      errors.push({
        type: 'non_string_value',
        message: `${fileLabel} has a non-string value at ${prefix || '(root)'}`,
      });
      return;
    }
    if (overrides === '') {
      errors.push({
        type: 'empty_override',
        message: `${fileLabel} has an empty string at ${prefix}`,
      });
    }
    if (typeof originals !== 'string' && prefix !== '') {
      errors.push({
        type: 'override_key_mismatch',
        message: `${fileLabel} has extra key ${prefix}`,
      });
    }
    return;
  }

  if (!isJsonObject(originals) && prefix !== '') {
    errors.push({
      type: 'override_key_mismatch',
      message: `${fileLabel} has extra key ${prefix}`,
    });
  }

  for (const key of Object.keys(overrides)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    const overrideValue = overrides[key];
    const originalValue = isJsonObject(originals) ? originals[key] : undefined;
    if (originalValue === undefined) {
      errors.push({
        type: 'override_key_mismatch',
        message: `${fileLabel} has extra key ${fullKey}`,
      });
      continue;
    }
    if (overrideValue === undefined) {
      continue;
    }
    validateOverrideTree(originalValue, overrideValue, fileLabel, errors, fullKey);
  }
}

function validatePlaceholderParity(
  source: JsonObject,
  candidate: JsonObject,
  fileLabel: string,
  locale: string,
  errors: ValidationError[]
): void {
  for (const entry of getLeafEntries(candidate)) {
    if (typeof entry.value !== 'string' || entry.value === '') {
      continue;
    }
    const sourceValue = valueAtPath(source, entry.key);
    if (typeof sourceValue !== 'string') {
      continue;
    }
    const sourceSignature = extractMessageSignature(sourceValue);
    const candidateSignature = extractMessageSignature(entry.value);
    if (!signaturesMatch(sourceSignature, candidateSignature, locale)) {
      errors.push({
        type: 'placeholder_mismatch',
        message: `${fileLabel} ${describeSignatureMismatch(entry.key, sourceSignature, candidateSignature)}`,
      });
    }
    const markupMismatch = describeMarkupMismatch(entry.key, sourceValue, entry.value);
    if (markupMismatch !== null) {
      errors.push({
        type: 'markup_mismatch',
        message: `${fileLabel} ${markupMismatch}`,
      });
    }
  }
}

function validateLayerLocaleStructure(
  packageRoot: string,
  layer: LayerName,
  locale: string,
  errors: ValidationError[]
): void {
  const originalsPath = layerPath(packageRoot, layer, 'originals', locale);
  if (!fs.existsSync(originalsPath)) {
    errors.push({ type: 'missing_file', message: `${layer}/originals/${locale}.json is missing` });
    return;
  }

  let originals: JsonObject;
  try {
    originals = parseJsonObject(originalsPath);
  } catch (error) {
    errors.push({
      type: 'invalid_json',
      message:
        error instanceof Error ? error.message : `${layer}/originals/${locale}.json is invalid`,
    });
    return;
  }

  collectNonStringLeaves(originals, `${layer}/originals/${locale}.json`, errors);

  if (locale === SOURCE_LOCALE) {
    const sourceOverridePath = layerPath(packageRoot, layer, 'overrides', SOURCE_LOCALE);
    if (fs.existsSync(sourceOverridePath)) {
      errors.push({
        type: 'unexpected_file',
        message: `${layer}/overrides/${SOURCE_LOCALE}.json must not exist`,
      });
    }
    return;
  }

  const overridesPath = layerPath(packageRoot, layer, 'overrides', locale);
  if (!fs.existsSync(overridesPath)) {
    errors.push({
      type: 'missing_file',
      message: `${layer}/overrides/${locale}.json is missing`,
    });
    return;
  }

  let overrides: JsonObject;
  try {
    overrides = parseJsonObject(overridesPath);
  } catch (error) {
    errors.push({
      type: 'invalid_json',
      message:
        error instanceof Error ? error.message : `${layer}/overrides/${locale}.json is invalid`,
    });
    return;
  }

  collectNonStringLeaves(overrides, `${layer}/overrides/${locale}.json`, errors);

  const sourcePath = layerPath(packageRoot, layer, 'originals', SOURCE_LOCALE);
  if (!fs.existsSync(sourcePath)) {
    return;
  }
  const sourceOriginals = parseJsonObject(sourcePath);
  validateOverrideTree(sourceOriginals, overrides, `${layer}/overrides/${locale}.json`, errors);
}

function validateLayerTranslations(
  packageRoot: string,
  layer: LayerName,
  errors: ValidationError[]
): void {
  const sourcePath = layerPath(packageRoot, layer, 'originals', SOURCE_LOCALE);
  if (!fs.existsSync(sourcePath)) {
    errors.push({
      type: 'missing_file',
      message: `${layer}/originals/${SOURCE_LOCALE}.json is missing`,
    });
    return;
  }

  const source = parseJsonObject(sourcePath);
  const sourceKeys = getLeafKeys(source);

  for (const key of sourceKeys) {
    if (valueAtPath(source, key) === '') {
      errors.push({
        type: 'empty_value',
        message: `${layer}/originals/en-US.json has empty value at ${key}`,
      });
    }
  }

  for (const locale of REQUIRED_LOCALES) {
    if (locale === SOURCE_LOCALE) {
      continue;
    }

    const localePath = layerPath(packageRoot, layer, 'originals', locale);
    if (!fs.existsSync(localePath)) {
      errors.push({
        type: 'missing_file',
        message: `${layer}/originals/${locale}.json is missing`,
      });
      continue;
    }

    const localeData = parseJsonObject(localePath);
    const localeKeys = getLeafKeys(localeData);
    const missingKeys = sourceKeys.filter((key) => !localeKeys.includes(key));
    const extraKeys = localeKeys.filter((key) => !sourceKeys.includes(key));

    if (missingKeys.length > 0) {
      errors.push({
        type: 'key_mismatch',
        message: `${layer}/originals/${locale}.json missing ${missingKeys.length} keys from en-US`,
      });
    }
    if (extraKeys.length > 0) {
      errors.push({
        type: 'key_mismatch',
        message: `${layer}/originals/${locale}.json has ${extraKeys.length} extra keys not in en-US`,
      });
    }

    validatePlaceholderParity(
      source,
      localeData,
      `${layer}/originals/${locale}.json`,
      locale,
      errors
    );

    const overridesPath = layerPath(packageRoot, layer, 'overrides', locale);
    if (fs.existsSync(overridesPath)) {
      try {
        const overrides = parseJsonObject(overridesPath);
        validatePlaceholderParity(
          source,
          overrides,
          `${layer}/overrides/${locale}.json`,
          locale,
          errors
        );
      } catch {
        // Structure validation already recorded invalid JSON.
      }
    }
  }
}

function collectKeysByLayer(packageRoot: string, locale: string): Record<LayerName, Set<string>> {
  const result: Record<LayerName, Set<string>> = {
    shared: new Set<string>(),
    consumer: new Set<string>(),
    management: new Set<string>(),
    mobile: new Set<string>(),
  };

  for (const layer of LAYERS) {
    const originalsPath = layerPath(packageRoot, layer, 'originals', locale);
    if (!fs.existsSync(originalsPath)) {
      continue;
    }
    const keys = getLeafKeys(parseJsonObject(originalsPath));
    for (const key of keys) {
      result[layer].add(key);
    }
  }

  return result;
}

function validateLayerDuplicates(packageRoot: string, errors: ValidationError[]): void {
  for (const locale of REQUIRED_LOCALES) {
    const keySets = collectKeysByLayer(packageRoot, locale);

    const sharedConsumerDupes = [...keySets.shared].filter((key) => keySets.consumer.has(key));
    const sharedManagementDupes = [...keySets.shared].filter((key) => keySets.management.has(key));
    const consumerMobileDupes = [...keySets.consumer].filter((key) => keySets.mobile.has(key));

    if (sharedConsumerDupes.length > 0) {
      errors.push({
        type: 'duplicate_key_path',
        message: `duplicate keys in shared+consumer (${locale}): ${sharedConsumerDupes.slice(0, 5).join(', ')}`,
      });
    }
    if (sharedManagementDupes.length > 0) {
      errors.push({
        type: 'duplicate_key_path',
        message: `duplicate keys in shared+management (${locale}): ${sharedManagementDupes.slice(0, 5).join(', ')}`,
      });
    }
    if (consumerMobileDupes.length > 0) {
      errors.push({
        type: 'duplicate_key_path',
        message: `duplicate keys in consumer+mobile (${locale}): ${consumerMobileDupes.slice(0, 5).join(', ')}`,
      });
    }
  }
}

export function validateCatalog(packageRoot = DEFAULT_PACKAGE_ROOT): ValidationError[] {
  const errors: ValidationError[] = [];

  for (const layer of LAYERS) {
    for (const locale of REQUIRED_LOCALES) {
      validateLayerLocaleStructure(packageRoot, layer, locale, errors);
    }
    validateLayerTranslations(packageRoot, layer, errors);
  }

  validateLayerDuplicates(packageRoot, errors);
  return errors;
}

function main(): void {
  const errors = validateCatalog();

  if (errors.length > 0) {
    console.error(`❌ i18n-catalog validation failed (${errors.length} errors)`);
    for (const error of errors) {
      console.error(`- [${error.type}] ${error.message}`);
    }
    process.exit(1);
  }

  console.info('✅ i18n-catalog validation passed');
}

if (isCliEntry(import.meta.url)) {
  main();
}

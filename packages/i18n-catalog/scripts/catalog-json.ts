import fs from 'node:fs';
import path from 'node:path';

export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonObject | JsonValue[];
export type JsonObject = { [key: string]: JsonValue };

export function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseJsonObject(filePath: string): JsonObject {
  const parsed: unknown = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  if (!isJsonObject(parsed)) {
    throw new Error(`Expected JSON object at ${filePath}`);
  }
  return parsed;
}

export function writeJsonFile(filePath: string, value: JsonObject): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

export function getLeafEntries(
  obj: JsonObject,
  prefix = ''
): Array<{ key: string; value: JsonValue }> {
  const entries: Array<{ key: string; value: JsonValue }> = [];
  for (const key of Object.keys(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    const value = obj[key];
    if (value === undefined) {
      continue;
    }
    if (isJsonObject(value)) {
      entries.push(...getLeafEntries(value, fullKey));
    } else {
      entries.push({ key: fullKey, value });
    }
  }
  return entries;
}

export function getLeafKeys(obj: JsonObject, prefix = ''): string[] {
  return getLeafEntries(obj, prefix).map((entry) => entry.key);
}

export function valueAtPath(obj: JsonObject, keyPath: string): JsonValue | undefined {
  const parts = keyPath.split('.');
  let current: JsonValue | undefined = obj;
  for (const part of parts) {
    if (!isJsonObject(current) || !(part in current)) {
      return undefined;
    }
    current = current[part];
  }
  return current;
}

export function setValueAtPath(obj: JsonObject, keyPath: string, value: string): void {
  const parts = keyPath.split('.');
  if (parts.length === 0) {
    throw new Error('Cannot set an empty key path');
  }

  let current = obj;
  for (let index = 0; index < parts.length - 1; index += 1) {
    const part = parts[index];
    if (part === undefined) {
      throw new Error(`Invalid key path ${keyPath}`);
    }
    const next = current[part];
    if (isJsonObject(next)) {
      current = next;
      continue;
    }
    const created: JsonObject = {};
    current[part] = created;
    current = created;
  }

  const leaf = parts[parts.length - 1];
  if (leaf === undefined) {
    throw new Error(`Invalid key path ${keyPath}`);
  }
  current[leaf] = value;
}

export function mergeForCompiled(
  originals: JsonValue,
  overrides: JsonValue | undefined
): JsonValue {
  if (!isJsonObject(originals)) {
    if (typeof overrides === 'string' && overrides !== '') {
      return overrides;
    }
    return originals;
  }

  const result: JsonObject = {};
  for (const key of Object.keys(originals)) {
    const originalValue = originals[key];
    if (originalValue === undefined) {
      continue;
    }
    result[key] = mergeForCompiled(
      originalValue,
      isJsonObject(overrides) ? overrides[key] : undefined
    );
  }

  return result;
}

export function deepMerge(base: JsonObject, incoming: JsonObject): JsonObject {
  const result: JsonObject = { ...base };

  for (const key of Object.keys(incoming)) {
    const baseValue = result[key];
    const incomingValue = incoming[key];
    if (incomingValue === undefined) {
      continue;
    }

    if (isJsonObject(baseValue) && isJsonObject(incomingValue)) {
      result[key] = deepMerge(baseValue, incomingValue);
    } else {
      result[key] = incomingValue;
    }
  }

  return result;
}

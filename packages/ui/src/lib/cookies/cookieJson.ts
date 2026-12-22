import { isPlainObject } from '@podverse/helpers';

/**
 * Parse a JSON object stored in a cookie value (server-safe, pure).
 */
export function parseCookieJsonObject(raw: string | undefined): Record<string, unknown> {
  if (raw === undefined || raw === '') {
    return {};
  }
  try {
    const decoded = raw.indexOf('%') !== -1 ? decodeURIComponent(raw) : raw;
    const value: unknown = JSON.parse(decoded);
    if (!isPlainObject(value)) {
      return {};
    }
    return value;
  } catch {
    return {};
  }
}

export function serializeCookieJsonObject(map: object): string {
  return JSON.stringify(map);
}

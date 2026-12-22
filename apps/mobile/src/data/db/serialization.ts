/**
 * Parse a JSON payload persisted by this app. Callers still check the fields they read.
 * Returns `null` on malformed or empty payloads so callers can fall back.
 */
export const safeJsonParse = <T>(raw: string): T | null => {
  try {
    const parsed: T | null = JSON.parse(raw);
    if (parsed === null || parsed === undefined) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
};

/**
 * Parse a JSON payload persisted by this app. Callers narrow the result.
 * Returns `null` on malformed or empty payloads so callers can fall back.
 */
export const safeJsonParse = (raw: string): unknown => {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed === null || parsed === undefined) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
};

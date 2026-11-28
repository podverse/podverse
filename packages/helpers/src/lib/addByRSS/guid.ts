/** Trimmed, lowercased guid. Null when missing, not a string, or empty after trim. */
export const normalizeAddByRSSGuid = (value: string | null | undefined): string | null => {
  if (typeof value !== 'string') {
    return null;
  }
  const normalized = value.trim().toLowerCase();
  return normalized === '' ? null : normalized;
};

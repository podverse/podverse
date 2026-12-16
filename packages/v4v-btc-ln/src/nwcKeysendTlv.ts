/**
 * Maps keysend `customRecords` (decimal TLV type to string value) onto NIP-47 `pay_keysend`
 * `tlv_records`. Each value is the lowercase hex of its UTF-8 bytes. The keysend preimage record
 * is the wallet's to set, so it is never added here.
 */

export type NwcTlvRecord = { type: number; value: string };

export type NwcKeysendTlvResult = { ok: true; records: NwcTlvRecord[] } | { ok: false };

const DECIMAL_KEY_PATTERN = /^[0-9]+$/;

const utf8Hex = (value: string): string =>
  Array.from(new TextEncoder().encode(value), (byte) => byte.toString(16).padStart(2, '0')).join(
    ''
  );

/** The TLV type for `key`, or null unless it is a canonical non-negative safe integer. */
const tlvType = (key: string): number | null => {
  if (!DECIMAL_KEY_PATTERN.test(key)) {
    return null;
  }
  const type = Number(key);
  if (!Number.isSafeInteger(type) || type < 0 || String(type) !== key) {
    return null;
  }
  return type;
};

/** Any refused key refuses the whole set, so a keysend never goes out with records missing. */
export const nwcKeysendTlvRecords = (
  customRecords: Record<string, string> | undefined
): NwcKeysendTlvResult => {
  if (customRecords === undefined) {
    return { ok: true, records: [] };
  }
  const records: NwcTlvRecord[] = [];
  for (const [key, value] of Object.entries(customRecords)) {
    const type = tlvType(key);
    if (type === null || typeof value !== 'string') {
      return { ok: false };
    }
    records.push({ type, value: utf8Hex(value) });
  }
  return { ok: true, records };
};

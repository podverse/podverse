import { getOwnPropertyValue, isPlainObject } from '@podverse/helpers';

export function readOptionalBooleanField(
  value: unknown,
  objectKey: string,
  fieldKey: string
): boolean | null | undefined {
  const nested = getOwnPropertyValue(value, objectKey);
  const field = getOwnPropertyValue(nested, fieldKey);
  if (field === undefined || field === null || typeof field === 'boolean') {
    return field;
  }
  return undefined;
}

export function readOptionalStringField(
  value: unknown,
  objectKey: string,
  fieldKey: string
): string | null | undefined {
  const nested = getOwnPropertyValue(value, objectKey);
  const field = getOwnPropertyValue(nested, fieldKey);
  if (field === undefined || field === null || typeof field === 'string') {
    return field;
  }
  return undefined;
}

export function readQueueIdTexts(value: unknown): Array<{ id_text: string }> {
  if (!Array.isArray(value)) {
    throw new Error('Queue list response is not an array');
  }
  return value.flatMap((entry) => {
    const idText = getOwnPropertyValue(entry, 'id_text');
    return typeof idText === 'string' ? [{ id_text: idText }] : [];
  });
}

export function readSignupConsentPayload(value: unknown): {
  terms_version?: string;
  allow_listen_stats?: boolean;
} {
  if (!isPlainObject(value)) {
    return {};
  }
  const termsVersion = value.terms_version;
  const allowListenStats = value.allow_listen_stats;
  return {
    ...(typeof termsVersion === 'string' ? { terms_version: termsVersion } : {}),
    ...(typeof allowListenStats === 'boolean' ? { allow_listen_stats: allowListenStats } : {}),
  };
}

export function readPreferredMediaType(value: unknown): string | undefined {
  const pmt = getOwnPropertyValue(value, 'pmt');
  return typeof pmt === 'string' ? pmt : undefined;
}

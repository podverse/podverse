const JPEG = [0xff, 0xd8, 0xff] as const;
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;
const GIF = [0x47, 0x49, 0x46, 0x38] as const;
const RIFF = [0x52, 0x49, 0x46, 0x46] as const;
const WEBP = [0x57, 0x45, 0x42, 0x50] as const;

const ACCEPTED_DECLARED_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/*',
]);

export type ProxyRasterContentType = 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp';

const startsWith = (bytes: Uint8Array, signature: readonly number[]): boolean => {
  if (bytes.length < signature.length) {
    return false;
  }
  return signature.every((byte, index) => bytes[index] === byte);
};

/** Raster type implied by the file signature, or null when the bytes are not JPEG, PNG, GIF, or WebP. */
export const rasterMediaType = (bytes: Uint8Array): ProxyRasterContentType | null => {
  if (startsWith(bytes, JPEG)) {
    return 'image/jpeg';
  }
  if (startsWith(bytes, PNG)) {
    return 'image/png';
  }
  if (startsWith(bytes, GIF)) {
    return 'image/gif';
  }
  if (
    bytes.length >= 12 &&
    startsWith(bytes, RIFF) &&
    bytes[8] === WEBP[0] &&
    bytes[9] === WEBP[1] &&
    bytes[10] === WEBP[2] &&
    bytes[11] === WEBP[3]
  ) {
    return 'image/webp';
  }
  return null;
};

/**
 * Content type to send for a proxied image. A wildcard upstream type is accepted only when the
 * bytes are a raster image. The returned type is that raster type, never the upstream header.
 */
export const proxyImageContentType = (
  declaredHeader: string,
  bytes: Uint8Array
): ProxyRasterContentType | null => {
  const declared = declaredHeader.toLowerCase().split(';')[0]?.trim() ?? '';
  if (!ACCEPTED_DECLARED_TYPES.has(declared)) {
    return null;
  }
  const detected = rasterMediaType(bytes);
  if (detected === null) {
    return null;
  }
  if (declared === 'image/*') {
    return detected;
  }
  const expected = declared === 'image/jpg' ? 'image/jpeg' : declared;
  return detected === expected ? detected : null;
};

/** True when the upstream type is one this proxy will consider, before the body is checked. */
export const isAcceptedProxyImageDeclaredType = (declaredHeader: string): boolean => {
  const declared = declaredHeader.toLowerCase().split(';')[0]?.trim() ?? '';
  return ACCEPTED_DECLARED_TYPES.has(declared);
};

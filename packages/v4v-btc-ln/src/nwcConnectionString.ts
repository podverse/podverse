/**
 * Reads a pasted Nostr Wallet Connect (NIP-47) connection string without network or storage, and
 * strips connection strings and secrets from text before it is shown or logged.
 *
 * The parser is strict on purpose: the plus-separated lowercase scheme only, a hex wallet pubkey
 * and hex secret (no `nsec` or `npub`), `wss:` relays, and no query keys beyond `relay`, `secret`,
 * and `lud16`. A failure carries no part of the input, so it is safe to log or return to a client.
 */

export const NWC_CONNECTION_STRING_MAX_LENGTH = 2048;

export const NWC_DEFAULT_RELAY_URL = 'wss://relay.getalby.com/v1';

export type NwcConnectionFields = {
  walletPubkey: string;
  secret: string;
  relays: string[];
  lud16: string | null;
};

export type NwcParseResult =
  { ok: true; fields: NwcConnectionFields } | { ok: false; reason: 'invalid' };

type NwcParseOptions = { allowInsecureRelay: boolean };

const NWC_SCHEME = 'nostr+walletconnect://';
const URL_PARSE_SCHEME = 'https://';
const HEX_64_PATTERN = /^[0-9a-fA-F]{64}$/;
const WHITESPACE_PATTERN = /\s/;
const ALLOWED_QUERY_KEYS = new Set(['relay', 'secret', 'lud16']);

const INVALID: NwcParseResult = { ok: false, reason: 'invalid' };

const parseUrl = (value: string): URL | null => {
  try {
    return new URL(value);
  } catch {
    return null;
  }
};

/** Returns the relay as `url.href`, or null when it is not an acceptable relay URL. */
const normalizeRelayUrl = (value: string, options: NwcParseOptions): string | null => {
  if (value === '' || WHITESPACE_PATTERN.test(value)) {
    return null;
  }
  const url = parseUrl(value);
  if (url === null) {
    return null;
  }
  const protocolAllowed =
    url.protocol === 'wss:' || (url.protocol === 'ws:' && options.allowInsecureRelay);
  if (!protocolAllowed || url.hostname === '' || url.username !== '' || url.password !== '') {
    return null;
  }
  return url.href;
};

const isValidLud16 = (value: string, secret: string): boolean => {
  if (WHITESPACE_PATTERN.test(value)) {
    return false;
  }
  const parts = value.split('@');
  const local = parts[0];
  const domain = parts[1];
  if (parts.length !== 2 || local === undefined || domain === undefined || local === '') {
    return false;
  }
  if (!domain.includes('.') || domain.startsWith('.') || domain.endsWith('.')) {
    return false;
  }
  return !value.toLowerCase().includes(secret);
};

/**
 * Parses a `nostr+walletconnect://` connection string. Callers pass
 * `allowInsecureRelay: nodeEnv !== 'production'` so a `ws:` relay only works outside production.
 * Never throws.
 */
export function parseNwcConnectionString(input: string, options: NwcParseOptions): NwcParseResult {
  const trimmed = input.trim();
  if (
    trimmed === '' ||
    trimmed.length > NWC_CONNECTION_STRING_MAX_LENGTH ||
    WHITESPACE_PATTERN.test(trimmed)
  ) {
    return INVALID;
  }
  if (!trimmed.startsWith(NWC_SCHEME) || trimmed.includes('#')) {
    return INVALID;
  }

  const rest = trimmed.slice(NWC_SCHEME.length);
  const authorityEnd = rest.search(/[/?]/);
  const authority = authorityEnd === -1 ? rest : rest.slice(0, authorityEnd);
  if (!HEX_64_PATTERN.test(authority)) {
    return INVALID;
  }

  const url = parseUrl(`${URL_PARSE_SCHEME}${rest}`);
  if (
    url === null ||
    url.hostname !== authority.toLowerCase() ||
    url.username !== '' ||
    url.password !== '' ||
    url.port !== '' ||
    (url.pathname !== '' && url.pathname !== '/')
  ) {
    return INVALID;
  }

  const params = url.searchParams;
  for (const key of params.keys()) {
    if (!ALLOWED_QUERY_KEYS.has(key)) {
      return INVALID;
    }
  }

  const secrets = params.getAll('secret');
  const rawSecret = secrets[0];
  if (secrets.length !== 1 || rawSecret === undefined || !HEX_64_PATTERN.test(rawSecret)) {
    return INVALID;
  }
  const secret = rawSecret.toLowerCase();

  const rawRelays = params.getAll('relay');
  if (rawRelays.length === 0) {
    return INVALID;
  }
  const relays: string[] = [];
  for (const rawRelay of rawRelays) {
    const relay = normalizeRelayUrl(rawRelay, options);
    if (relay === null) {
      return INVALID;
    }
    relays.push(relay);
  }

  const lud16Values = params.getAll('lud16');
  const rawLud16 = lud16Values[0];
  if (lud16Values.length > 1) {
    return INVALID;
  }
  if (rawLud16 !== undefined && !isValidLud16(rawLud16, secret)) {
    return INVALID;
  }

  return {
    ok: true,
    fields: {
      walletPubkey: authority.toLowerCase(),
      secret,
      relays,
      lud16: rawLud16 ?? null,
    },
  };
}

const REDACTED = '[REDACTED]';

/**
 * Schemes and `secret` labels match with or without backslash-escaped quotes and slashes.
 * A URI ends at whitespace, a quote, or a backslash so one secret inside JSON cannot consume
 * the rest of the line.
 */
const NWC_CONNECT_URI_PATTERN = /nostr\+walletconnect:(?:\\*\/){2}[^\s"\\]*/gi;
const NWC_AUTH_URI_PATTERN = /nostr\+walletauth(?:\+[^\s:/]+)?:(?:\\*\/){2}[^\s"\\]*/gi;
const SECRET_PARAM_PATTERN = /(?<![a-z0-9])secret=[0-9a-f]{32,}/gi;
const JSON_SECRET_FIELD_PATTERN =
  /((?:\\*")(?:appsecret|secret)(?:\\*")\s*:\s*(?:\\*"))[0-9a-f]{32,}((?:\\*"))/gi;
const NSEC_PATTERN = /nsec1[023456789acdefghjklmnpqrstuvwxyz]+/gi;
const HEX_64_RUN_PATTERN = /(?<![0-9a-f])[0-9a-f]{64}(?![0-9a-f])/gi;

const SECRET_PATTERNS: readonly RegExp[] = [
  NWC_CONNECT_URI_PATTERN,
  NWC_AUTH_URI_PATTERN,
  SECRET_PARAM_PATTERN,
  JSON_SECRET_FIELD_PATTERN,
  NSEC_PATTERN,
  HEX_64_RUN_PATTERN,
];

const patternMatches = (pattern: RegExp, value: string): boolean => {
  pattern.lastIndex = 0;
  const found = pattern.test(value);
  pattern.lastIndex = 0;
  return found;
};

const holdsNwcSecret = (value: string): boolean => {
  return SECRET_PATTERNS.some((pattern) => patternMatches(pattern, value));
};

/** True when one `decodeURIComponent` pass reveals a secret the raw text may hide. */
const percentDecodedHoldsSecret = (text: string): boolean => {
  try {
    const decoded = decodeURIComponent(text);
    return decoded !== text && holdsNwcSecret(decoded);
  } catch {
    return false;
  }
};

/**
 * Replaces wallet connection strings, `secret` labels, `nsec1` keys, and unlabeled 64-character
 * hex runs with `[REDACTED]`. When percent-decoding the text once produces any of those, the
 * whole input is replaced: the encoded text has no safe boundary to cut on. A public key and a
 * payment hash are the same 64 hex characters and are removed with the secrets.
 */
export function redactNwcSecretText(text: string): string {
  if (percentDecodedHoldsSecret(text)) {
    return REDACTED;
  }
  return text
    .replace(NWC_CONNECT_URI_PATTERN, REDACTED)
    .replace(NWC_AUTH_URI_PATTERN, REDACTED)
    .replace(SECRET_PARAM_PATTERN, `secret=${REDACTED}`)
    .replace(JSON_SECRET_FIELD_PATTERN, `$1${REDACTED}$2`)
    .replace(NSEC_PATTERN, REDACTED)
    .replace(HEX_64_RUN_PATTERN, REDACTED);
}

/**
 * Returns the relay override as `url.href` when it passes the same relay rules as a connection
 * string relay, and `NWC_DEFAULT_RELAY_URL` otherwise. Never throws.
 */
export function parseNwcRelayOverride(
  raw: string | null | undefined,
  options: NwcParseOptions
): string {
  const trimmed = raw?.trim() ?? '';
  if (trimmed === '') {
    return NWC_DEFAULT_RELAY_URL;
  }
  return normalizeRelayUrl(trimmed, options) ?? NWC_DEFAULT_RELAY_URL;
}

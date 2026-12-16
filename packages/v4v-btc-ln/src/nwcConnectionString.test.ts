import { describe, expect, it } from 'vitest';

import {
  NWC_CONNECTION_STRING_MAX_LENGTH,
  NWC_DEFAULT_RELAY_URL,
  parseNwcConnectionString,
  parseNwcRelayOverride,
  redactNwcSecretText,
} from './nwcConnectionString.js';

const SECRET = 'a'.repeat(64);
const PUBKEY = 'b'.repeat(64);
const FEED_URL = 'https://feeds.example.com/ab12cd.xml';
const NSEC = `nsec1${'q'.repeat(58)}`;
const HEX_64_RUN = /(?<![0-9a-f])[0-9a-f]{64}(?![0-9a-f])/i;
const ESCAPED_APP_SECRET = 'c'.repeat(40);
const ESCAPED_SECRET = 'f'.repeat(40);
const ESCAPED_JSON = [
  '{\\"appSecret\\":\\"',
  ESCAPED_APP_SECRET,
  '\\",\\"Secret\\":\\"',
  ESCAPED_SECRET,
  '\\"}',
].join('');
const STRINGIFIED_JSON = JSON.stringify({
  http_status: '503',
  native_detail: `failed ${ESCAPED_JSON}`,
});
const ENCODED_RELAY_LINK =
  `nostr+walletconnect://${PUBKEY}?relay=` +
  `${encodeURIComponent('wss://relay.example/v1')}&secret=${SECRET}`;

type RedactionCase = {
  absent?: readonly string[];
  name: string;
  survives: string | null;
  text: string;
  unchanged?: boolean;
};

const RELAY_PRIMARY = 'wss://relay.getalby.com/v1';
const RELAY_SECONDARY = 'wss://relay.damus.io/';

const SECURE = { allowInsecureRelay: false };
const INSECURE = { allowInsecureRelay: true };

const encodeRelay = (relay: string): string => encodeURIComponent(relay);

const connectionString = ({
  pubkey = PUBKEY,
  query = `relay=${encodeRelay(RELAY_PRIMARY)}&secret=${SECRET}`,
}: { pubkey?: string; query?: string } = {}): string => `nostr+walletconnect://${pubkey}?${query}`;

const expectInvalid = (input: string, options = SECURE) => {
  const result = parseNwcConnectionString(input, options);
  expect(result).toEqual({ ok: false, reason: 'invalid' });
  const serialized = JSON.stringify(result);
  expect(serialized).not.toContain(SECRET);
  expect(serialized).not.toContain(PUBKEY);
  expect(serialized).not.toContain(input);
};

describe('parseNwcConnectionString', () => {
  it('reads two relays and a lud16, and lowercases uppercase hex', () => {
    const input = connectionString({
      pubkey: PUBKEY.toUpperCase(),
      query: [
        `relay=${encodeRelay(RELAY_PRIMARY)}`,
        `relay=${encodeRelay(RELAY_SECONDARY)}`,
        `secret=${SECRET.toUpperCase()}`,
        'lud16=listener%40getalby.com',
      ].join('&'),
    });
    expect(parseNwcConnectionString(`  ${input}\n`, SECURE)).toEqual({
      ok: true,
      fields: {
        walletPubkey: PUBKEY,
        secret: SECRET,
        relays: [RELAY_PRIMARY, RELAY_SECONDARY],
        lud16: 'listener@getalby.com',
      },
    });
  });

  it('returns a null lud16 when the string has none', () => {
    const result = parseNwcConnectionString(connectionString(), SECURE);
    expect(result).toEqual({
      ok: true,
      fields: { walletPubkey: PUBKEY, secret: SECRET, relays: [RELAY_PRIMARY], lud16: null },
    });
  });

  it('rejects malformed strings with a result that carries no part of the input', () => {
    const relay = `relay=${encodeRelay(RELAY_PRIMARY)}`;
    const invalid = [
      connectionString({ query: relay }),
      connectionString({ query: `${relay}&secret=${SECRET}&secret=${SECRET}` }),
      `nostrwalletconnect://${PUBKEY}?${relay}&secret=${SECRET}`,
      `Nostr+walletconnect://${PUBKEY}?${relay}&secret=${SECRET}`,
      `nostr+walletconnect:${PUBKEY}?${relay}&secret=${SECRET}`,
      connectionString({ query: `${relay}&secret=${SECRET}&max_amount=1000` }),
      `${connectionString()}#fragment`,
      `nostr+walletconnect://user:pass@${PUBKEY}?${relay}&secret=${SECRET}`,
      connectionString({
        query: `relay=${encodeRelay('http://relay.example.com')}&secret=${SECRET}`,
      }),
      connectionString({ query: `${relay}&secret=nsec1${'q'.repeat(58)}` }),
      connectionString({ pubkey: `npub1${'q'.repeat(58)}` }),
      `nostr+walletconnect://${PUBKEY}?${relay} &secret=${SECRET}`,
      connectionString({
        query: `${relay}&secret=${SECRET}&lud16=${'x'.repeat(NWC_CONNECTION_STRING_MAX_LENGTH)}%40getalby.com`,
      }),
      connectionString({ query: `${relay}&secret=${SECRET}&lud16=not-an-address` }),
      connectionString({ query: `${relay}&secret=${SECRET}&lud16=${SECRET}%40getalby.com` }),
    ];
    for (const input of invalid) {
      expectInvalid(input);
    }
  });

  it('accepts a ws relay only when insecure relays are allowed', () => {
    const input = connectionString({
      query: `relay=${encodeRelay('ws://localhost:7447/')}&secret=${SECRET}`,
    });
    expectInvalid(input, SECURE);
    expect(parseNwcConnectionString(input, INSECURE)).toEqual({
      ok: true,
      fields: {
        walletPubkey: PUBKEY,
        secret: SECRET,
        relays: ['ws://localhost:7447/'],
        lud16: null,
      },
    });
  });
});

describe('redactNwcSecretText', () => {
  it('replaces connection and auth URIs and secret hex runs', () => {
    const text = [
      `paste nostr+walletconnect://${PUBKEY}?secret=${SECRET} failed`,
      `auth NOSTR+WALLETAUTH://${PUBKEY}?relay=x`,
      `alby nostr+walletauth+alby://${PUBKEY}?relay=x`,
      `query secret=${SECRET}&relay=x`,
    ].join('\n');
    const redacted = redactNwcSecretText(text);
    expect(redacted).toBe(
      [
        'paste [REDACTED] failed',
        'auth [REDACTED]',
        'alby [REDACTED]',
        'query secret=[REDACTED]&relay=x',
      ].join('\n')
    );
    expect(redacted).not.toContain(SECRET);
    expect(redacted).not.toContain(PUBKEY);
  });

  it('replaces JSON secret and appSecret hex values', () => {
    const text = `{"secret":"${SECRET}","appSecret":"${'c'.repeat(64)}","walletPubkey":"${PUBKEY}"}`;
    const redacted = redactNwcSecretText(text);
    expect(redacted).toBe(
      '{"secret":"[REDACTED]","appSecret":"[REDACTED]","walletPubkey":"[REDACTED]"}'
    );
    expect(redacted).not.toContain(SECRET);
    expect(redacted).not.toContain('c'.repeat(64));
    expect(redacted).not.toContain(PUBKEY);
  });

  it.each([
    {
      name: 'an escaped JSON secret',
      text: `failed ${ESCAPED_JSON} at ${FEED_URL}`,
      survives: FEED_URL,
      absent: [ESCAPED_APP_SECRET, ESCAPED_SECRET],
    },
    {
      name: 'a secret inside stringified JSON',
      text: STRINGIFIED_JSON,
      survives: '503',
      absent: [ESCAPED_APP_SECRET, ESCAPED_SECRET],
    },
    {
      name: 'a URL-encoded wallet link',
      text: `see ${encodeURIComponent(
        `nostr+walletconnect://${PUBKEY}?secret=${SECRET}`
      )} in notes`,
      survives: null,
    },
    {
      name: 'a URL-encoded secret parameter',
      text: `see secret%3D${SECRET} in notes`,
      survives: null,
    },
    {
      name: 'a wallet link with a percent-encoded relay',
      text: `paste ${ENCODED_RELAY_LINK} failed`,
      survives: null,
    },
    {
      name: 'an nsec key',
      text: `key ${NSEC} and ${NSEC.toUpperCase()} at ${FEED_URL}`,
      survives: FEED_URL,
    },
    {
      name: 'a bare 64-character hex string',
      text: `hash ${PUBKEY} at ${FEED_URL}`,
      survives: FEED_URL,
    },
    {
      name: 'an uppercase wallet scheme',
      text: `paste NOSTR+WALLETCONNECT://${PUBKEY}?SECRET=${SECRET} at ${FEED_URL}`,
      survives: FEED_URL,
    },
    {
      name: 'an uppercase secret label',
      text: `query SECRET=${'e'.repeat(32)} at ${FEED_URL}`,
      survives: FEED_URL,
      absent: ['e'.repeat(32)],
    },
    {
      name: 'a clear secret beside a broken percent escape',
      text: `100% done secret=${SECRET}`,
      survives: '100% done',
    },
    {
      name: 'a feed URL with a short hex id',
      text: FEED_URL,
      survives: FEED_URL,
      unchanged: true,
    },
    {
      name: 'a feed URL with an encoded slash',
      text: 'https://feeds.example.com/ab%2Fcd.xml',
      survives: 'https://feeds.example.com/ab%2Fcd.xml',
      unchanged: true,
    },
    {
      name: 'a 63-character hex string',
      text: `id ${'a'.repeat(63)} at ${FEED_URL}`,
      survives: FEED_URL,
      unchanged: true,
    },
    {
      name: 'a 65-character hex string',
      text: `id ${'d'.repeat(65)} at ${FEED_URL}`,
      survives: FEED_URL,
      unchanged: true,
    },
  ] satisfies RedactionCase[])(
    'redacts $name mixed into normal text',
    ({ absent, survives, text, unchanged }) => {
      const redacted = redactNwcSecretText(text);
      const lower = redacted.toLowerCase();
      expect(redacted).not.toMatch(HEX_64_RUN);
      expect(lower).not.toContain('nsec1');
      expect(lower).not.toContain('walletconnect');
      expect(lower).not.toContain('walletauth');
      if (unchanged === true) {
        expect(redacted).toBe(text);
        return;
      }
      if (survives === null) {
        expect(redacted).toBe('[REDACTED]');
        return;
      }
      expect(redacted).toContain(survives);
      for (const secret of absent ?? []) {
        expect(redacted).not.toContain(secret);
      }
    }
  );
});

describe('parseNwcRelayOverride', () => {
  it('returns a valid wss override and falls back to the default otherwise', () => {
    expect(parseNwcRelayOverride('', SECURE)).toBe(NWC_DEFAULT_RELAY_URL);
    expect(parseNwcRelayOverride('   ', SECURE)).toBe(NWC_DEFAULT_RELAY_URL);
    expect(parseNwcRelayOverride(null, SECURE)).toBe(NWC_DEFAULT_RELAY_URL);
    expect(parseNwcRelayOverride(undefined, SECURE)).toBe(NWC_DEFAULT_RELAY_URL);
    expect(parseNwcRelayOverride('wss://relay.example.com/nwc', SECURE)).toBe(
      'wss://relay.example.com/nwc'
    );
    expect(parseNwcRelayOverride(connectionString(), SECURE)).toBe(NWC_DEFAULT_RELAY_URL);
    expect(parseNwcRelayOverride('http://relay.example.com/nwc', SECURE)).toBe(
      NWC_DEFAULT_RELAY_URL
    );
  });
});

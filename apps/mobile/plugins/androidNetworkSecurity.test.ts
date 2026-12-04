import { createRequire } from 'node:module';

import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);

type MobileApiEnv = {
  EXPO_PUBLIC_MOBILE_API_BASE_URL?: string;
  EXPO_PUBLIC_MOBILE_API_BASE_URL_ANDROID?: string;
};

// createRequire loads the CommonJS module; the assertion names the exports this file calls.
const { buildNetworkSecurityConfigXml, resolveCleartextDeniedHosts } =
  require('./androidNetworkSecurity') as {
    buildNetworkSecurityConfigXml: (deniedHosts: readonly string[]) => string;
    resolveCleartextDeniedHosts: (env: MobileApiEnv) => string[];
  };

const EMPTY_CONFIG = `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <base-config cleartextTrafficPermitted="true">
    <trust-anchors>
      <certificates src="system" />
    </trust-anchors>
  </base-config>
</network-security-config>
`;

const ONE_HOST_CONFIG = `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <base-config cleartextTrafficPermitted="true">
    <trust-anchors>
      <certificates src="system" />
    </trust-anchors>
  </base-config>
  <domain-config cleartextTrafficPermitted="false">
    <domain includeSubdomains="false">api.example.com</domain>
  </domain-config>
</network-security-config>
`;

describe('resolveCleartextDeniedHosts', () => {
  it('denies the host of a shared https API URL', () => {
    expect(
      resolveCleartextDeniedHosts({
        EXPO_PUBLIC_MOBILE_API_BASE_URL: 'https://api.example.com/api/v2',
      })
    ).toEqual(['api.example.com']);
  });

  it('uses the Android URL when the shared URL is unset', () => {
    expect(
      resolveCleartextDeniedHosts({
        EXPO_PUBLIC_MOBILE_API_BASE_URL_ANDROID: 'https://api.example.com/api/v2',
      })
    ).toEqual(['api.example.com']);
  });

  it('lets the shared URL win over the Android URL', () => {
    expect(
      resolveCleartextDeniedHosts({
        EXPO_PUBLIC_MOBILE_API_BASE_URL: 'https://a.example.com/api/v2',
        EXPO_PUBLIC_MOBILE_API_BASE_URL_ANDROID: 'https://b.example.com/api/v2',
      })
    ).toEqual(['a.example.com']);
  });

  it('treats a blank shared URL as unset and uses the Android URL', () => {
    expect(
      resolveCleartextDeniedHosts({
        EXPO_PUBLIC_MOBILE_API_BASE_URL: '   ',
        EXPO_PUBLIC_MOBILE_API_BASE_URL_ANDROID: 'https://api.example.com/api/v2',
      })
    ).toEqual(['api.example.com']);
  });

  it('adds no host for an http API URL', () => {
    expect(
      resolveCleartextDeniedHosts({
        EXPO_PUBLIC_MOBILE_API_BASE_URL: 'http://10.0.2.2:4230/api/v2',
      })
    ).toEqual([]);
    expect(
      resolveCleartextDeniedHosts({
        EXPO_PUBLIC_MOBILE_API_BASE_URL: 'http://localhost:3000/api/v2',
      })
    ).toEqual([]);
  });

  it('adds no host for an unparsable URL or a hostname outside the allowlist', () => {
    expect(
      resolveCleartextDeniedHosts({
        EXPO_PUBLIC_MOBILE_API_BASE_URL: 'not a url',
      })
    ).toEqual([]);
    expect(
      resolveCleartextDeniedHosts({
        EXPO_PUBLIC_MOBILE_API_BASE_URL: 'https://api_example.com/api/v2',
      })
    ).toEqual([]);
  });

  it('adds no host when both API URLs are unset', () => {
    expect(resolveCleartextDeniedHosts({})).toEqual([]);
  });
});

describe('buildNetworkSecurityConfigXml', () => {
  it('permits cleartext in the base config and omits domain-config when no host is denied', () => {
    const xml = buildNetworkSecurityConfigXml([]);
    expect(xml).toBe(EMPTY_CONFIG);
    expect(xml).toContain('<base-config cleartextTrafficPermitted="true">');
    expect(xml).not.toContain('domain-config');
  });

  it('writes one cleartext denial for a repeated host', () => {
    const xml = buildNetworkSecurityConfigXml(['api.example.com', 'api.example.com']);
    expect(xml).toBe(ONE_HOST_CONFIG);
    expect(xml.match(/<domain\b[^>]*>api\.example\.com<\/domain>/g)).toEqual([
      '<domain includeSubdomains="false">api.example.com</domain>',
    ]);
    expect(xml).toContain('<domain-config cleartextTrafficPermitted="false">');
  });
});

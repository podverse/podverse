/**
 * Enclosures and artwork are served over plain HTTP by many hosts, so cleartext stays allowed
 * in general, and the app's own HTTPS API never accepts it.
 */

const NETWORK_SECURITY_CONFIG_RESOURCE = 'network_security_config';

const CLEARTEXT_DENY_HOSTNAME = /^[a-z0-9.-]+$/;

const trimmedEnv = (env, name) => {
  const value = env[name];
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
};

const deniedHost = (urlValue) => {
  try {
    const url = new URL(urlValue);
    if (url.protocol !== 'https:') {
      return null;
    }
    if (!CLEARTEXT_DENY_HOSTNAME.test(url.hostname)) {
      return null;
    }
    return url.hostname;
  } catch {
    return null;
  }
};

/**
 * Host of the effective Android API base URL when that URL is HTTPS.
 * Shared `EXPO_PUBLIC_MOBILE_API_BASE_URL` wins over `EXPO_PUBLIC_MOBILE_API_BASE_URL_ANDROID`.
 */
const resolveCleartextDeniedHosts = (env) => {
  const shared = trimmedEnv(env, 'EXPO_PUBLIC_MOBILE_API_BASE_URL');
  const effective =
    shared !== null ? shared : trimmedEnv(env, 'EXPO_PUBLIC_MOBILE_API_BASE_URL_ANDROID');
  if (effective === null) {
    return [];
  }
  const host = deniedHost(effective);
  return host === null ? [] : [host];
};

const uniqueHosts = (deniedHosts) => {
  const seen = new Set();
  const unique = [];
  for (const host of deniedHosts) {
    if (seen.has(host)) {
      continue;
    }
    seen.add(host);
    unique.push(host);
  }
  return unique;
};

const BASE_CONFIG = `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <base-config cleartextTrafficPermitted="true">
    <trust-anchors>
      <certificates src="system" />
    </trust-anchors>
  </base-config>
`;

const buildNetworkSecurityConfigXml = (deniedHosts) => {
  const hosts = uniqueHosts(deniedHosts);
  const domainBlock =
    hosts.length === 0
      ? ''
      : `  <domain-config cleartextTrafficPermitted="false">\n${hosts
          .map((host) => `    <domain includeSubdomains="false">${host}</domain>`)
          .join('\n')}\n  </domain-config>\n`;
  return `${BASE_CONFIG}${domainBlock}</network-security-config>\n`;
};

module.exports = {
  NETWORK_SECURITY_CONFIG_RESOURCE,
  buildNetworkSecurityConfigXml,
  resolveCleartextDeniedHosts,
};

/**
 * Document policy for HTML responses.
 *
 * script-src and default-src are omitted. A wallet extension sets window.webln by inserting a
 * script into the page, and either directive would block that script. WebLN is the Lightning
 * payment path on the website.
 *
 * img-src, media-src, and connect-src allow any http and https host. Episode audio, artwork,
 * Lightning address lookups, and MetaBoost ingest URLs may use any host. The runtime-config
 * sidecar is fetched on the server and is not a browser connect target.
 */

const SAFE_ORIGIN = /^https?:\/\/[A-Za-z0-9.-]+(?::[0-9]{1,5})?$/;

/** PayPal JS SDK script hosts, from `@paypal/paypal-js` `processSdkBaseUrl`. */
const PAYPAL_SDK_ORIGINS = ['https://www.paypal.com', 'https://www.sandbox.paypal.com'] as const;

/**
 * Frame, form, and style hosts from PayPal's published SDK policy, plus the sandbox script host.
 * `https://*.paypal.com` does not match `www.sandbox.paypal.com`.
 */
const PAYPAL_DOCUMENT_ORIGINS = [
  'https://www.paypal.com',
  'https://www.sandbox.paypal.com',
  'https://*.paypal.com',
  'https://*.paypalobjects.com',
  'https://*.venmo.com',
] as const;

/** Cloudflare web analytics beacon script and the host it reports to. */
const CLOUDFLARE_ANALYTICS_ORIGINS = [
  'https://static.cloudflareinsights.com',
  'https://cloudflareinsights.com',
] as const;

const CONTENT_SECURITY_POLICY_HOST_LIST = [
  ...PAYPAL_SDK_ORIGINS,
  ...PAYPAL_DOCUMENT_ORIGINS,
  ...CLOUDFLARE_ANALYTICS_ORIGINS,
] as const;

type PublicApiEnv = {
  NEXT_PUBLIC_API_PROTOCOL?: string;
  NEXT_PUBLIC_API_HOST?: string;
  NEXT_PUBLIC_API_PORT?: string;
};

function uniqueSources(sources: readonly string[]): string[] {
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const source of sources) {
    if (seen.has(source)) {
      continue;
    }
    seen.add(source);
    unique.push(source);
  }
  return unique;
}

export const CONTENT_SECURITY_POLICY_HOSTS = uniqueSources(CONTENT_SECURITY_POLICY_HOST_LIST);

function directive(name: string, sources: readonly string[]): string {
  return `${name} ${uniqueSources(sources).join(' ')}`;
}

function acceptedOrigin(origin: string | null): string | null {
  if (origin === null || !SAFE_ORIGIN.test(origin)) {
    return null;
  }
  return origin;
}

/** Browser API origin from public env. A value that could change the header is omitted. */
export function publicClientApiOrigin(env: PublicApiEnv): string | null {
  const protocol = env.NEXT_PUBLIC_API_PROTOCOL?.trim() ?? '';
  const host = env.NEXT_PUBLIC_API_HOST?.trim() ?? '';
  const port = env.NEXT_PUBLIC_API_PORT?.trim() ?? '';
  if ((protocol !== 'http' && protocol !== 'https') || host.length === 0) {
    return null;
  }
  const origin = port.length > 0 ? `${protocol}://${host}:${port}` : `${protocol}://${host}`;
  return acceptedOrigin(origin);
}

export function buildContentSecurityPolicy(input: {
  apiOrigin: string | null;
  frameAncestors?: string;
}): string {
  const apiOrigin = acceptedOrigin(input.apiOrigin);
  const frameAncestors = input.frameAncestors === '*' ? '*' : "'none'";
  const connectSources = [
    "'self'",
    'https:',
    'http:',
    ...CLOUDFLARE_ANALYTICS_ORIGINS,
    ...(apiOrigin === null ? [] : [apiOrigin]),
  ];

  return [
    directive('base-uri', ["'none'"]),
    directive('object-src', ["'none'"]),
    directive('frame-ancestors', [frameAncestors]),
    directive('form-action', ["'self'", ...PAYPAL_DOCUMENT_ORIGINS]),
    directive('frame-src', ["'self'", ...PAYPAL_DOCUMENT_ORIGINS]),
    directive('style-src', ["'self'", "'unsafe-inline'", ...PAYPAL_DOCUMENT_ORIGINS]),
    directive('font-src', ["'self'"]),
    // data: is the checkout invoice image. blob: is the media-source URL and the hls.js worker.
    directive('img-src', ["'self'", 'https:', 'http:', 'data:']),
    directive('media-src', ["'self'", 'https:', 'http:', 'blob:']),
    directive('connect-src', connectSources),
    directive('worker-src', ["'self'", 'blob:']),
  ].join('; ');
}

/** Production enforces. Every other environment only reports, including local development. */
export function contentSecurityPolicyHeaderName(
  nodeEnv: string | undefined
): 'Content-Security-Policy' | 'Content-Security-Policy-Report-Only' {
  return nodeEnv === 'production'
    ? 'Content-Security-Policy'
    : 'Content-Security-Policy-Report-Only';
}

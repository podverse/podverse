import { describe, expect, it } from 'vitest';

import {
  buildContentSecurityPolicy,
  CONTENT_SECURITY_POLICY_HOSTS,
  contentSecurityPolicyHeaderName,
  publicClientApiOrigin,
} from './contentSecurityPolicy';

function sources(policy: string, name: string): string[] {
  const directive = policy.split('; ').find((part) => part.startsWith(`${name} `));
  if (directive === undefined) {
    throw new Error(`missing ${name}`);
  }
  return directive.slice(name.length + 1).split(' ');
}

describe('buildContentSecurityPolicy', () => {
  const policy = buildContentSecurityPolicy({ apiOrigin: null });

  it('blocks framing and plugins, and leaves scripts unrestricted for WebLN', () => {
    expect(sources(policy, 'frame-ancestors')).toEqual(["'none'"]);
    expect(sources(policy, 'object-src')).toEqual(["'none'"]);
    expect(sources(policy, 'base-uri')).toEqual(["'none'"]);
    expect(policy).not.toContain('script-src');
    expect(policy).not.toContain('default-src');
    expect(policy).not.toContain('nonce-');
    expect(policy).not.toContain('strict-dynamic');
    expect(policy).not.toContain("'unsafe-eval'");
    expect(policy).not.toMatch(/script-src[^;]*'unsafe-inline'/);
    const inlineDirectives = policy.split('; ').filter((part) => part.includes("'unsafe-inline'"));
    expect(inlineDirectives).toEqual([expect.stringContaining("style-src 'self' 'unsafe-inline'")]);
  });

  it('allows any host for images, media, and connections, including the inventoried hosts', () => {
    expect(sources(policy, 'img-src')).toEqual(["'self'", 'https:', 'http:', 'data:']);
    expect(sources(policy, 'media-src')).toEqual(["'self'", 'https:', 'http:', 'blob:']);
    expect(sources(policy, 'connect-src')).toEqual([
      "'self'",
      'https:',
      'http:',
      'https://static.cloudflareinsights.com',
      'https://cloudflareinsights.com',
    ]);
    expect(sources(policy, 'font-src')).toEqual(["'self'"]);
    expect(sources(policy, 'worker-src')).toEqual(["'self'", 'blob:']);

    const framed = sources(policy, 'frame-src');
    const forms = sources(policy, 'form-action');
    const styles = sources(policy, 'style-src');
    const connect = sources(policy, 'connect-src');
    for (const host of CONTENT_SECURITY_POLICY_HOSTS) {
      const listed =
        framed.includes(host) ||
        forms.includes(host) ||
        styles.includes(host) ||
        connect.includes(host);
      if (!listed) {
        throw new Error(`${host} is missing from the policy`);
      }
    }
    expect(framed).toContain('https://www.paypal.com');
    expect(framed).toContain('https://www.sandbox.paypal.com');
    expect(framed).toContain('https://*.paypal.com');
    expect(framed).toContain('https://*.paypalobjects.com');
    expect(framed).toContain('https://*.venmo.com');
    expect(forms).toEqual(framed);
    expect(styles).toContain("'unsafe-inline'");
    expect(styles).toContain('https://*.paypal.com');
  });

  it('allows framing only for chromeless embed routes', () => {
    const embedPolicy = buildContentSecurityPolicy({
      apiOrigin: null,
      frameAncestors: '*',
    });
    expect(sources(embedPolicy, 'frame-ancestors')).toEqual(['*']);
    const builderPolicy = buildContentSecurityPolicy({
      apiOrigin: null,
      frameAncestors: "'none'",
    });
    expect(sources(builderPolicy, 'frame-ancestors')).toEqual(["'none'"]);
  });

  it('adds a safe API origin and drops a value that would change another directive', () => {
    const withApi = buildContentSecurityPolicy({ apiOrigin: 'https://api.example.test' });
    expect(sources(withApi, 'connect-src')).toContain('https://api.example.test');

    const injected = buildContentSecurityPolicy({
      apiOrigin: 'https://api.example.test; script-src https://evil.example',
    });
    expect(injected).not.toContain('script-src');
    expect(injected).not.toContain('evil.example');
    expect(sources(injected, 'connect-src')).not.toContain(
      'https://api.example.test; script-src https://evil.example'
    );
  });
});

describe('publicClientApiOrigin', () => {
  it('builds an origin from the public API env and rejects a host that is not an origin', () => {
    expect(
      publicClientApiOrigin({
        NEXT_PUBLIC_API_PROTOCOL: 'https',
        NEXT_PUBLIC_API_HOST: 'api.example.test',
        NEXT_PUBLIC_API_PORT: '',
      })
    ).toBe('https://api.example.test');
    expect(
      publicClientApiOrigin({
        NEXT_PUBLIC_API_PROTOCOL: 'http',
        NEXT_PUBLIC_API_HOST: 'localhost',
        NEXT_PUBLIC_API_PORT: '3000',
      })
    ).toBe('http://localhost:3000');
    expect(
      publicClientApiOrigin({
        NEXT_PUBLIC_API_PROTOCOL: 'https',
        NEXT_PUBLIC_API_HOST: 'api.example.test/path',
      })
    ).toBeNull();
    expect(
      publicClientApiOrigin({
        NEXT_PUBLIC_API_PROTOCOL: 'javascript',
        NEXT_PUBLIC_API_HOST: 'alert(1)',
      })
    ).toBeNull();
  });
});

describe('contentSecurityPolicyHeaderName', () => {
  it('enforces only in production', () => {
    expect(contentSecurityPolicyHeaderName('production')).toBe('Content-Security-Policy');
    expect(contentSecurityPolicyHeaderName('development')).toBe(
      'Content-Security-Policy-Report-Only'
    );
    expect(contentSecurityPolicyHeaderName(undefined)).toBe('Content-Security-Policy-Report-Only');
  });
});

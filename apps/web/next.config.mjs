import { createRequire } from 'node:module';

import withBundleAnalyzerInit from '@next/bundle-analyzer';
import createNextIntlPlugin from 'next-intl/plugin';
import path from 'path';

const resolve = createRequire(import.meta.url).resolve;

const withBundleAnalyzer = withBundleAnalyzerInit({
  enabled: process.env.ANALYZE === 'true',
  analyzerMode: 'static',
  openAnalyzer: false,
});

const nextConfig = {
  devIndicators: false,
  logging: {
    incomingRequests: {
      /** Avoid dev-terminal spam from Next/Image + `/api/proxy` when upstream artwork fails (403/404). */
      ignore: [/^\/api\/proxy/],
    },
  },
  async redirects() {
    return [
      {
        source: '/v4v/boost-messages',
        destination: '/v4v/metaboost',
        permanent: true,
      },
    ];
  },
  output: 'standalone',
  outputFileTracingRoot: path.join(import.meta.dirname, '../../'),
  sassOptions: {
    implementation: resolve('sass'),
  },
  serverExternalPackages: [
    'winston',
    '@podverse/observability',
    '@podverse/extension-metrics-sdk',
    '@opentelemetry/api',
    '@opentelemetry/exporter-metrics-otlp-http',
    '@opentelemetry/resources',
    '@opentelemetry/sdk-metrics',
    '@opentelemetry/semantic-conventions',
  ],
  transpilePackages: ['@podverse/helpers', '@podverse/ui', '@podverse/integrations-web'],
  // Turbopack config for development (Next.js 16 default bundler)
  turbopack: {
    resolveAlias: {
      fs: { browser: './turbopack-empty.ts' },
      net: { browser: './turbopack-empty.ts' },
      tls: { browser: './turbopack-empty.ts' },
      dgram: { browser: './turbopack-empty.ts' },
    },
  },
  // Webpack config for production builds
  webpack: (config, { isServer }) => {
    if (!isServer) {
      // Polyfill or ignore Node.js modules for client-side
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        net: false,
        tls: false,
        dgram: false,
      };
    }
    return config;
  },
  images: {
    minimumCacheTTL: 86400,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
      {
        protocol: 'http',
        hostname: '**',
      },
    ],
    localPatterns: [
      {
        pathname: '/api/proxy',
      },
      {
        pathname: '/branding/**',
      },
      {
        pathname: '/images/**',
      },
    ],
  },
};

const withNextIntl = createNextIntlPlugin();

export default withBundleAnalyzer(withNextIntl(nextConfig));

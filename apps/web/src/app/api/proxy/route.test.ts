import axios from 'axios';
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const axiosRequest = vi.hoisted(() =>
  vi.fn(() => {
    throw new Error('axios must not be called');
  })
);

vi.mock('axios', () => ({
  default: {
    request: axiosRequest,
  },
}));

vi.mock('node:dns', () => {
  const lookup = vi.fn(async () => [{ address: '169.254.169.254', family: 4 }]);
  return {
    default: { promises: { lookup } },
    promises: { lookup },
  };
});

vi.mock('@podverse/helpers-backend', () => ({
  fetchWithTimeout: vi.fn(() => {
    throw new Error('direct fetch must not be called');
  }),
}));

vi.mock('@podverse/helpers-requests/outbound-requests', async () => {
  const actual = await vi.importActual<
    typeof import('@podverse/helpers-requests/outbound-requests')
  >('@podverse/helpers-requests/outbound-requests');
  return {
    ...actual,
    fetchForOutbound: vi.fn(actual.fetchForOutbound),
  };
});

vi.mock('../../../config', () => ({
  getConfig: () => ({
    public: { imageProxy: { enabled: true } },
    proxy: { responseCacheMaxAgeSeconds: 60, userAgent: 'PodverseTest' },
  }),
}));

vi.mock('../../../utils/proxy/rateLimiter', () => ({
  checkRateLimit: vi.fn(() => ({
    allowed: true,
    remaining: 999,
    resetTime: Date.now() + 60_000,
  })),
}));

import { fetchForOutbound } from '@podverse/helpers-requests/outbound-requests';

import { validateProxyUrl } from '../../../utils/proxy/urlValidator';
import { GET } from './route';

const imageUrl = 'https://images.example/cover.png';

describe('GET /api/proxy', () => {
  beforeEach(() => {
    axiosRequest.mockClear();
  });

  it('refuses a hostname the string checker allows when resolution is link-local', async () => {
    expect(validateProxyUrl(imageUrl).isValid).toBe(true);

    const response = await GET(
      new NextRequest(`http://localhost:4032/api/proxy?url=${encodeURIComponent(imageUrl)}`)
    );

    expect(response.status).toBe(400);
    await expect(response.text()).resolves.toBe('Invalid URL');
    expect(axios.request).not.toHaveBeenCalled();
  });

  it('rejects an SVG and serves a PNG body as image/png', async () => {
    const fetchMock = vi.mocked(fetchForOutbound);
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    fetchMock.mockResolvedValueOnce(
      new Response(png, { status: 200, headers: { 'content-type': 'image/*' } })
    );

    const allowed = await GET(
      new NextRequest(`http://localhost:4032/api/proxy?url=${encodeURIComponent(imageUrl)}`)
    );

    expect(allowed.status).toBe(200);
    expect(allowed.headers.get('content-type')).toBe('image/png');
    expect(allowed.headers.get('x-content-type-options')).toBe('nosniff');

    fetchMock.mockResolvedValueOnce(
      new Response('<svg xmlns="http://www.w3.org/2000/svg"></svg>', {
        status: 200,
        headers: { 'content-type': 'image/svg+xml' },
      })
    );

    const rejected = await GET(
      new NextRequest(`http://localhost:4032/api/proxy?url=${encodeURIComponent(imageUrl)}`)
    );

    expect(rejected.status).toBe(403);
    await expect(rejected.text()).resolves.toContain('Content-Type not allowed');
  });
});

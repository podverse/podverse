import { describe, expect, it } from 'vitest';

import { renameDeprecatedV4 } from './rename-deprecated-v4.js';

const TOKEN = 'wlu_rename_token_do_not_print';
const PROJECT = 'podverse';
const CATEGORY_URL = 'https://hosted.weblate.org/api/categories/346/';
const ANNOUNCEMENT =
  'Podverse NextGen translations now live on this same project in Shared, Consumer (Web + Mobile), Management Web, and Mobile Only. The deprecated v4 components are in the Deprecated: v4 archive (locked) category and stay readable. Confirmed v4 strings were imported where the NextGen meaning still matches; the rest remain in the locked archive. Review the mapping: https://github.com/podverse/podverse/blob/develop/docs/localization/V4-TRANSLATION-MIGRATION.md';

type RecordedCall = {
  method: string;
  url: string;
  body: unknown;
};

function jsonResponse(status: number, payload: unknown): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function createMockFetch(options: { renamed: boolean }): {
  fetchImpl: typeof fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const names = new Map<string, string>([
    [
      'podverse-rn',
      options.renamed ? 'Deprecated: v4 Mobile App (locked)' : 'v4 Mobile App (locked)',
    ],
    ['podverse-web', options.renamed ? 'Deprecated: v4 Website (locked)' : 'v4 Website (locked)'],
    ['glossary', options.renamed ? 'Deprecated: v4 Glossary (locked)' : 'v4 Glossary (locked)'],
  ]);
  const locked = new Map<string, boolean>([
    ['podverse-rn', true],
    ['podverse-web', true],
    ['glossary', true],
  ]);
  let categoryName = options.renamed ? 'Deprecated: v4 archive (locked)' : 'v4 archive (locked)';
  let announcementPosted = options.renamed;

  const fetchImpl: typeof fetch = async (input, init) => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    let body: unknown = null;
    if (typeof init?.body === 'string' && init.body !== '') {
      body = JSON.parse(init.body);
    }
    calls.push({ method, url, body });

    if (url.endsWith(`/api/projects/${PROJECT}/`) && method === 'PATCH') {
      return jsonResponse(200, { slug: PROJECT });
    }

    if (url.endsWith(`/api/projects/${PROJECT}/announcements/`)) {
      if (method === 'GET') {
        const results = announcementPosted
          ? [{ id: 3002, message: ANNOUNCEMENT }]
          : [
              {
                id: 2093,
                message:
                  'Podverse NextGen translations now live on this same project in Shared, Consumer (Web + Mobile), Management Web, and Mobile Only. The v4 components are in the v4 archive (locked) category and stay readable so existing human translations remain visible.',
              },
            ];
        return jsonResponse(200, { results, next: null });
      }
      if (method === 'POST') {
        announcementPosted = true;
        return jsonResponse(201, { id: 3002, message: ANNOUNCEMENT });
      }
    }

    if (url.endsWith(`/api/projects/${PROJECT}/announcements/2093/`) && method === 'DELETE') {
      return new Response(null, { status: 204 });
    }

    if (url.endsWith(`/api/projects/${PROJECT}/categories/`) && method === 'GET') {
      return jsonResponse(200, {
        results: [
          {
            id: 346,
            slug: 'v4-archive',
            name: categoryName,
            url: CATEGORY_URL,
          },
        ],
        next: null,
      });
    }

    if (url === CATEGORY_URL && method === 'PATCH') {
      if (
        typeof body === 'object' &&
        body !== null &&
        'name' in body &&
        typeof body.name === 'string'
      ) {
        categoryName = body.name;
      }
      return jsonResponse(200, { slug: 'v4-archive', name: categoryName, url: CATEGORY_URL });
    }

    if (url.endsWith(`/api/projects/${PROJECT}/components/`) && method === 'GET') {
      const results = ['podverse-rn', 'podverse-web', 'glossary'].map((slug) => ({
        slug,
        name: names.get(slug),
        url: `https://hosted.weblate.org/api/components/podverse/v4-archive%252F${slug}/`,
        lock_url: `https://hosted.weblate.org/api/components/podverse/v4-archive%252F${slug}/lock/`,
        locked: locked.get(slug) === true,
      }));
      return jsonResponse(200, { results, next: null });
    }

    const lockMatch = url.match(/\/api\/components\/podverse\/v4-archive%252F([^/]+)\/lock\/$/);
    if (lockMatch !== null && method === 'POST') {
      const slug = lockMatch[1] ?? '';
      const nextLocked =
        typeof body === 'object' && body !== null && 'lock' in body && body.lock === true;
      locked.set(slug, nextLocked);
      return jsonResponse(200, { locked: nextLocked });
    }

    const componentMatch = url.match(/\/api\/components\/podverse\/v4-archive%252F([^/]+)\/$/);
    if (componentMatch !== null && method === 'PATCH') {
      const slug = componentMatch[1] ?? '';
      if (
        typeof body === 'object' &&
        body !== null &&
        'name' in body &&
        typeof body.name === 'string'
      ) {
        names.set(slug, body.name);
      }
      return jsonResponse(200, { slug, name: names.get(slug) });
    }

    return jsonResponse(500, { detail: `Unhandled ${method} ${url}` });
  };

  return { fetchImpl, calls };
}

describe('renameDeprecatedV4', () => {
  it('renames the archive labels and keeps the v4 components locked', async () => {
    const mock = createMockFetch({ renamed: false });
    const lines: string[] = [];
    await renameDeprecatedV4({
      env: { WEBLATE_API_TOKEN: TOKEN },
      fetchImpl: mock.fetchImpl,
      log: (message) => {
        lines.push(message);
      },
    });
    expect(
      mock.calls.some(
        (call) =>
          call.method === 'DELETE' &&
          call.url.endsWith('/api/projects/podverse/announcements/2093/')
      )
    ).toBe(true);
    expect(mock.calls.some((call) => call.method === 'PATCH' && call.url === CATEGORY_URL)).toBe(
      true
    );
    expect(
      mock.calls.filter(
        (call) =>
          call.method === 'PATCH' &&
          /\/api\/components\/podverse\/v4-archive%252F[^/]+\/$/.test(call.url)
      ).length
    ).toBe(3);
    expect(
      mock.calls.filter(
        (call) =>
          call.method === 'POST' &&
          call.url.endsWith('/lock/') &&
          typeof call.body === 'object' &&
          call.body !== null &&
          'lock' in call.body &&
          call.body.lock === true
      ).length
    ).toBe(3);
    expect(lines.join('\n')).not.toContain(TOKEN);
  });

  it('can run twice without posting the announcement or renaming again', async () => {
    const mock = createMockFetch({ renamed: true });
    await renameDeprecatedV4({
      env: { WEBLATE_API_TOKEN: TOKEN },
      fetchImpl: mock.fetchImpl,
    });
    expect(
      mock.calls.some(
        (call) =>
          call.method === 'POST' && call.url.endsWith('/api/projects/podverse/announcements/')
      )
    ).toBe(false);
    expect(mock.calls.some((call) => call.method === 'PATCH' && call.url === CATEGORY_URL)).toBe(
      false
    );
    expect(
      mock.calls.some(
        (call) =>
          call.method === 'PATCH' &&
          /\/api\/components\/podverse\/v4-archive%252F[^/]+\/$/.test(call.url)
      )
    ).toBe(false);
  });
});

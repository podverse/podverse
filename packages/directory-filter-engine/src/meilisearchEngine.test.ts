import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createDirectoryFilterEngine } from './engine.js';
import type { DirectoryFilterEngine, DirectoryFilterIndexSettings } from './types.js';

const fetchWithTimeout = vi.hoisted(() => vi.fn());

vi.mock('@podverse/helpers-backend', () => ({
  fetchWithTimeout,
}));

const apiKey = '0123456789abcdef';
const base = 'http://directory-filter.example:7700';

const settings: DirectoryFilterIndexSettings = {
  searchableAttributes: ['title'],
  filterableAttributes: ['medium'],
  sortableAttributes: ['publishedAt'],
  rankingRules: [
    'words',
    'typo',
    'proximity',
    'attribute',
    'exactness',
    { attribute: 'popularity', direction: 'desc' },
    { attribute: 'title', direction: 'asc' },
    'sort',
  ],
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function calls(): { url: string; options: Record<string, unknown> }[] {
  return fetchWithTimeout.mock.calls.flatMap((call: unknown) => {
    if (!Array.isArray(call)) {
      return [];
    }
    const url = call[0];
    const options = call[1];
    if (typeof url !== 'string' || !isRecord(options)) {
      return [];
    }
    return [{ url, options }];
  });
}

function jsonBody(options: Record<string, unknown>): unknown {
  const body = options.body;
  if (typeof body !== 'string') {
    throw new Error('expected a JSON body');
  }
  const parsed: unknown = JSON.parse(body);
  return parsed;
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status });
}

function enabledEngine(): DirectoryFilterEngine {
  return createDirectoryFilterEngine({
    enabled: true,
    mode: 'engine',
    engine: 'meilisearch',
    url: `${base}/`,
    apiKey,
  });
}

describe('directory filter engine HTTP client', () => {
  beforeEach(() => {
    fetchWithTimeout.mockReset();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('does not call fetch when the engine is off', async () => {
    const engine = createDirectoryFilterEngine({ enabled: false, mode: 'column' });
    await expect(
      engine.search({ indexUid: 'channels', query: 'news', limit: 10, offset: 0 })
    ).resolves.toEqual({ status: 'unavailable' });
    await expect(engine.ensureIndex('channels')).resolves.toEqual({ status: 'skipped' });
    await expect(engine.updateSettings('channels', settings)).resolves.toEqual({
      status: 'skipped',
    });
    await expect(
      engine.upsertDocuments('channels', [{ id: 'a1', values: { title: 'Hello' } }])
    ).resolves.toEqual({ status: 'skipped' });
    await expect(engine.deleteDocuments('channels', ['a1'])).resolves.toEqual({
      status: 'skipped',
    });
    await expect(engine.waitForTask(1, 1000)).resolves.toEqual({ status: 'skipped' });
    expect(fetchWithTimeout).not.toHaveBeenCalled();
  });

  it('posts search with the query in q and ids only', async () => {
    const query = 'say "hello" OR goodbye';
    fetchWithTimeout.mockResolvedValue(
      jsonResponse(200, {
        hits: [
          { id: 'a1', title: 'hidden' },
          { id: 5, title: 'skipped' },
        ],
        estimatedTotalHits: 4,
      })
    );
    const engine = enabledEngine();
    await expect(
      engine.search({
        indexUid: 'channels',
        query,
        limit: 10,
        offset: 0,
        filter: [{ attribute: 'medium', op: 'eq', value: 'podcast' }],
        sort: [{ attribute: 'publishedAt', direction: 'desc' }],
      })
    ).resolves.toEqual({ status: 'ok', hits: [{ id: 'a1' }], estimatedTotal: 4 });

    const [call] = calls();
    expect(call?.url).toBe(`${base}/indexes/channels/search`);
    expect(call?.url).not.toContain(apiKey);
    expect(call?.options.method).toBe('POST');
    expect(call?.options.redirect).toBe('error');
    expect(call?.options.timeoutMs).toBe(1500);
    expect(call?.options.maxBodyBytes).toBe(1048576);
    expect(call?.options.headers).toEqual({
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    });
    const body = call === undefined ? undefined : jsonBody(call.options);
    expect(body).toEqual({
      q: query,
      limit: 10,
      offset: 0,
      attributesToRetrieve: ['id'],
      filter: 'medium = "podcast"',
      sort: ['publishedAt:desc'],
    });
    expect(isRecord(body) ? body.filter : '').not.toContain(query);
    expect(isRecord(body) ? body.filter : '').not.toContain('OR');
  });

  it('uses hits.length when estimatedTotalHits is absent', async () => {
    fetchWithTimeout.mockResolvedValue(jsonResponse(200, { hits: [{ id: 'a1' }, { id: 'a2' }] }));
    const engine = enabledEngine();
    await expect(
      engine.search({ indexUid: 'channels', query: 'news', limit: 10, offset: 0 })
    ).resolves.toEqual({ status: 'ok', hits: [{ id: 'a1' }, { id: 'a2' }], estimatedTotal: 2 });
  });

  it('returns unavailable for a network failure or HTTP 5xx', async () => {
    const engine = enabledEngine();
    const request = { indexUid: 'channels', query: 'news', limit: 10, offset: 0 };
    fetchWithTimeout.mockRejectedValueOnce(new TypeError('connect ECONNREFUSED'));
    await expect(engine.search(request)).resolves.toEqual({ status: 'unavailable' });
    fetchWithTimeout.mockResolvedValueOnce(new Response('upstream', { status: 503 }));
    await expect(engine.search(request)).resolves.toEqual({ status: 'unavailable' });
  });

  it('returns rejected for HTTP 4xx', async () => {
    fetchWithTimeout.mockResolvedValue(new Response('no', { status: 400 }));
    const engine = enabledEngine();
    await expect(
      engine.search({ indexUid: 'channels', query: 'news', limit: 10, offset: 0 })
    ).resolves.toEqual({ status: 'rejected' });
  });

  it('returns timeout when the request is aborted', async () => {
    const abort = new Error('The operation was aborted');
    abort.name = 'AbortError';
    fetchWithTimeout.mockRejectedValue(abort);
    const engine = enabledEngine();
    await expect(
      engine.search({ indexUid: 'channels', query: 'news', limit: 10, offset: 0 })
    ).resolves.toEqual({ status: 'timeout' });
  });

  it('rejects out of bounds search input before HTTP', async () => {
    const engine = enabledEngine();
    await expect(
      engine.search({ indexUid: 'channels', query: '   ', limit: 10, offset: 0 })
    ).resolves.toEqual({ status: 'rejected' });
    await expect(
      engine.search({ indexUid: 'channels', query: 'x'.repeat(201), limit: 10, offset: 0 })
    ).resolves.toEqual({ status: 'rejected' });
    await expect(
      engine.search({ indexUid: 'channels', query: 'news', limit: 101, offset: 0 })
    ).resolves.toEqual({ status: 'rejected' });
    await expect(
      engine.search({ indexUid: 'bad/uid', query: 'news', limit: 10, offset: 0 })
    ).resolves.toEqual({ status: 'rejected' });
    expect(fetchWithTimeout).not.toHaveBeenCalled();
  });

  it('creates an index when GET returns 404 and reports an existing index as ready', async () => {
    const engine = enabledEngine();
    fetchWithTimeout.mockResolvedValueOnce(new Response('', { status: 200 }));
    await expect(engine.ensureIndex('channels')).resolves.toEqual({ status: 'ready' });
    expect(calls()[0]?.url).toBe(`${base}/indexes/channels`);
    expect(calls()[0]?.options.method).toBe('GET');
    expect(calls()[0]?.options.headers).toEqual({ Authorization: `Bearer ${apiKey}` });

    fetchWithTimeout.mockReset();
    fetchWithTimeout.mockImplementation((url: unknown, options: unknown) => {
      const method = isRecord(options) && typeof options.method === 'string' ? options.method : '';
      if (method === 'GET') {
        return Promise.resolve(new Response('', { status: 404 }));
      }
      expect(url).toBe(`${base}/indexes`);
      return Promise.resolve(jsonResponse(202, { taskUid: 9 }));
    });
    await expect(engine.ensureIndex('channels')).resolves.toEqual({
      status: 'accepted',
      taskUid: 9,
    });
    const post = calls()[1];
    expect(post?.options.method).toBe('POST');
    expect(post === undefined ? undefined : jsonBody(post.options)).toEqual({
      uid: 'channels',
      primaryKey: 'id',
    });
  });

  it('patches settings with ranking rules and posts document batches', async () => {
    fetchWithTimeout.mockImplementation(() =>
      Promise.resolve(jsonResponse(202, { taskUid: 3 }))
    );
    const engine = enabledEngine();
    await expect(engine.updateSettings('channels', settings)).resolves.toEqual({
      status: 'accepted',
      taskUid: 3,
    });
    const settingsCall = calls()[0];
    expect(settingsCall?.url).toBe(`${base}/indexes/channels/settings`);
    expect(settingsCall?.options.method).toBe('PATCH');
    expect(settingsCall?.options.timeoutMs).toBe(10000);
    expect(settingsCall?.options.maxBodyBytes).toBe(65536);
    expect(settingsCall === undefined ? undefined : jsonBody(settingsCall.options)).toEqual({
      searchableAttributes: ['title'],
      filterableAttributes: ['medium'],
      sortableAttributes: ['publishedAt'],
      rankingRules: [
        'words',
        'typo',
        'proximity',
        'attribute',
        'exactness',
        'popularity:desc',
        'title:asc',
        'sort',
      ],
    });

    fetchWithTimeout.mockClear();
    await expect(
      engine.upsertDocuments('channels', [{ id: 'a1', values: { title: 'Hello' } }])
    ).resolves.toEqual({ status: 'accepted', taskUid: 3 });
    const upsert = calls()[0];
    expect(upsert?.url).toBe(`${base}/indexes/channels/documents?primaryKey=id`);
    expect(upsert?.options.method).toBe('POST');
    expect(upsert === undefined ? undefined : jsonBody(upsert.options)).toEqual([
      { id: 'a1', title: 'Hello' },
    ]);

    fetchWithTimeout.mockClear();
    await expect(engine.deleteDocuments('channels', ['a1', 'a2'])).resolves.toEqual({
      status: 'accepted',
      taskUid: 3,
    });
    const deleted = calls()[0];
    expect(deleted?.url).toBe(`${base}/indexes/channels/documents/delete-batch`);
    expect(deleted === undefined ? undefined : jsonBody(deleted.options)).toEqual(['a1', 'a2']);
  });

  it('rejects a values key named id before HTTP', async () => {
    const engine = enabledEngine();
    await expect(
      engine.upsertDocuments('channels', [{ id: 'a1', values: { id: 'other' } }])
    ).resolves.toEqual({ status: 'rejected' });
    expect(fetchWithTimeout).not.toHaveBeenCalled();
  });

  it('rejects a non-positive task wait before HTTP and reads a succeeded task', async () => {
    const engine = enabledEngine();
    await expect(engine.waitForTask(4, 0)).resolves.toEqual({ status: 'rejected' });
    expect(fetchWithTimeout).not.toHaveBeenCalled();

    fetchWithTimeout.mockResolvedValue(jsonResponse(200, { status: 'succeeded', taskUid: 4 }));
    await expect(engine.waitForTask(4, 1000)).resolves.toEqual({ status: 'ready' });
    expect(calls()[0]?.url).toBe(`${base}/tasks/4`);
    expect(calls()[0]?.options.method).toBe('GET');
    expect(calls()[0]?.url).not.toContain(apiKey);
  });
});

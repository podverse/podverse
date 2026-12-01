import { describe, expect, it } from 'vitest';

import type {
  DirectoryFilterClause,
  DirectoryFilterEngine,
  DirectoryFilterMode,
  DirectoryFilterSearchRequest,
} from '@podverse/directory-filter-engine';

import {
  DIRECTORY_FILTER_INDEX,
  liveClause,
  mediumIdClauses,
  readDirectoryFilterTerm,
  resolveDirectoryFilter,
} from './query.js';

const term = 'daily news';

function directoryFilterEngine(args: {
  mode: DirectoryFilterMode;
  search: DirectoryFilterEngine['search'];
}): DirectoryFilterEngine {
  return {
    enabled: args.mode === 'engine',
    mode: args.mode,
    search: args.search,
    ensureIndex: async () => ({ status: 'skipped' }),
    updateSettings: async () => ({ status: 'skipped' }),
    upsertDocuments: async () => ({ status: 'skipped' }),
    deleteDocuments: async () => ({ status: 'skipped' }),
    waitForTask: async () => ({ status: 'skipped' }),
  };
}

describe('readDirectoryFilterTerm', () => {
  it('trims a string, caps it at 200 characters, and drops anything else', () => {
    expect(readDirectoryFilterTerm('  Daily  ')).toBe('Daily');
    expect(readDirectoryFilterTerm('   ')).toBeNull();
    expect(readDirectoryFilterTerm('a'.repeat(2000))).toBe('a'.repeat(200));
    expect(readDirectoryFilterTerm(12)).toBeNull();
    expect(readDirectoryFilterTerm(null)).toBeNull();
  });
});

describe('medium and live clauses', () => {
  it('maps medium ids and a live flag onto engine clauses', () => {
    expect(mediumIdClauses(null)).toEqual([]);
    expect(mediumIdClauses([])).toEqual([]);
    expect(mediumIdClauses([4])).toEqual([{ attribute: 'mediumId', op: 'eq', value: 4 }]);
    expect(mediumIdClauses([4, 9])).toEqual([{ attribute: 'mediumId', op: 'in', value: [4, 9] }]);
    expect(liveClause(false)).toEqual({ attribute: 'live', op: 'eq', value: false });
  });
});

describe('resolveDirectoryFilter', () => {
  it('does not search when the term is null', async () => {
    let calls = 0;
    const engine = directoryFilterEngine({
      mode: 'engine',
      search: async () => {
        calls += 1;
        return { status: 'ok', hits: [], estimatedTotal: 0 };
      },
    });
    const resolution = await resolveDirectoryFilter(engine, {
      filter: [],
      indexUid: DIRECTORY_FILTER_INDEX.people,
      limit: 20,
      offset: 0,
      term: null,
    });
    expect(calls).toBe(0);
    expect(resolution).toEqual({ mode: 'list' });
  });

  it('uses the column match when the mode is column', async () => {
    let calls = 0;
    const engine = directoryFilterEngine({
      mode: 'column',
      search: async () => {
        calls += 1;
        return { status: 'ok', hits: [], estimatedTotal: 0 };
      },
    });
    const resolution = await resolveDirectoryFilter(engine, {
      filter: [],
      indexUid: DIRECTORY_FILTER_INDEX.people,
      limit: 20,
      offset: 0,
      term,
    });
    expect(calls).toBe(0);
    expect(resolution).toEqual({ mode: 'column', term });
  });

  it('returns a 400 when the mode is off', async () => {
    let calls = 0;
    const engine = directoryFilterEngine({
      mode: 'off',
      search: async () => {
        calls += 1;
        return { status: 'ok', hits: [], estimatedTotal: 0 };
      },
    });
    const resolution = await resolveDirectoryFilter(engine, {
      filter: [],
      indexUid: DIRECTORY_FILTER_INDEX.people,
      limit: 20,
      offset: 0,
      term,
    });
    expect(calls).toBe(0);
    expect(resolution).toEqual({
      mode: 'error',
      status: 400,
      message: 'Directory filter is off',
    });
  });

  it.each([
    ['unavailable', 503, 'Directory filter is unavailable'],
    ['timeout', 503, 'Directory filter is unavailable'],
    ['rejected', 400, 'Directory filter request was rejected'],
  ] as const)('returns an error when search returns %s', async (status, httpStatus, message) => {
    const engine = directoryFilterEngine({
      mode: 'engine',
      search: async () => ({ status }),
    });
    const resolution = await resolveDirectoryFilter(engine, {
      filter: [],
      indexUid: DIRECTORY_FILTER_INDEX.people,
      limit: 20,
      offset: 0,
      term,
    });
    expect(resolution).toEqual({ mode: 'error', status: httpStatus, message });
  });

  it('keeps accepted hit ids in order and the estimated total', async () => {
    const first = 'z'.repeat(512);
    const rest = ['ok ok', ...Array.from({ length: 98 }, (_, index) => `hit-${index}`)];
    const kept = [first, ...rest];
    const hits = [
      { id: first },
      { id: 'bad\nid' },
      { id: '' },
      { id: 'y'.repeat(513) },
      ...rest.map((id) => ({ id })),
      { id: 'one-past' },
    ];
    const engine = directoryFilterEngine({
      mode: 'engine',
      search: async () => ({ status: 'ok', hits, estimatedTotal: 4321 }),
    });
    const resolution = await resolveDirectoryFilter(engine, {
      filter: [],
      indexUid: DIRECTORY_FILTER_INDEX.people,
      limit: 20,
      offset: 40,
      term,
    });
    expect(resolution).toEqual({ mode: 'hits', ids: kept, estimatedTotal: 4321 });
  });

  it('sends the term as query and omits an empty filter and sort', async () => {
    const requests: DirectoryFilterSearchRequest[] = [];
    const engine = directoryFilterEngine({
      mode: 'engine',
      search: async (request) => {
        requests.push(request);
        return { status: 'ok', hits: [{ id: 'person-1' }], estimatedTotal: 1 };
      },
    });
    await resolveDirectoryFilter(engine, {
      filter: [],
      indexUid: DIRECTORY_FILTER_INDEX.people,
      limit: 20,
      offset: 40,
      term,
    });
    expect(requests).toEqual([
      {
        indexUid: DIRECTORY_FILTER_INDEX.people,
        query: term,
        limit: 20,
        offset: 40,
      },
    ]);
    const request = requests[0];
    expect(request).toBeDefined();
    if (request === undefined) {
      return;
    }
    expect(request).not.toHaveProperty('filter');
    expect(request).not.toHaveProperty('sort');
  });

  it('sends the clause list as filter and does not put the term on a clause', async () => {
    const filter: DirectoryFilterClause[] = [...mediumIdClauses([4, 9]), liveClause(true)];
    const requests: DirectoryFilterSearchRequest[] = [];
    const engine = directoryFilterEngine({
      mode: 'engine',
      search: async (request) => {
        requests.push(request);
        return { status: 'unavailable' };
      },
    });
    await resolveDirectoryFilter(engine, {
      filter,
      indexUid: DIRECTORY_FILTER_INDEX.channels,
      limit: 10,
      offset: 0,
      term,
    });
    expect(requests).toEqual([
      {
        indexUid: DIRECTORY_FILTER_INDEX.channels,
        query: term,
        limit: 10,
        offset: 0,
        filter,
      },
    ]);
    const request = requests[0];
    expect(request).toBeDefined();
    if (request === undefined) {
      return;
    }
    expect(request).not.toHaveProperty('sort');
    for (const clause of request.filter ?? []) {
      expect(clause.attribute).not.toBe(term);
      if (Array.isArray(clause.value)) {
        expect(clause.value).not.toContain(term);
      } else {
        expect(clause.value).not.toBe(term);
      }
    }
  });
});

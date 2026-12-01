import { getFiniteNumberProperty, getOwnPropertyValue, isPlainObject } from '@podverse/helpers';
import { fetchWithTimeout } from '@podverse/helpers-backend';

import {
  buildFilterExpression,
  isDirectoryFilterAttributeName,
  isDirectoryFilterIndexUid,
} from './filterExpression.js';
import type {
  DirectoryFilterDocument,
  DirectoryFilterDocumentValue,
  DirectoryFilterEngine,
  DirectoryFilterIndexSettings,
  DirectoryFilterRankingRule,
  DirectoryFilterSearchRequest,
  DirectoryFilterSearchResult,
  DirectoryFilterSort,
  DirectoryFilterWriteResult,
} from './types.js';

const SEARCH_TIMEOUT_MS = 1500;
const SEARCH_MAX_BODY_BYTES = 1048576;
const WRITE_TIMEOUT_MS = 10000;
const WRITE_MAX_BODY_BYTES = 65536;
const TASK_POLL_INTERVAL_MS = 200;
const TASK_WAIT_CAP_MS = 10000;
const MAX_QUERY_LENGTH = 200;
const MAX_LIMIT = 100;
const MAX_OFFSET = 1000;
const MAX_PAGE_SPAN = 1000;
const MAX_BATCH = 100;
const MAX_ID_LENGTH = 512;
const MAX_STRING_VALUE_LENGTH = 10000;
const RANKING_LITERALS = new Set(['words', 'typo', 'proximity', 'attribute', 'exactness', 'sort']);

const rejected: DirectoryFilterWriteResult = { status: 'rejected' };
const searchRejected: DirectoryFilterSearchResult = { status: 'rejected' };

type HttpOutcome =
  { kind: 'timeout' } | { kind: 'unavailable' } | { kind: 'http'; status: number; body: unknown };

function directoryFilterBaseUrl(url: string): string {
  if (url.endsWith('/')) {
    return url.slice(0, -1);
  }
  return url;
}

function hasCharBelowSpace(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code < 0x20) {
      return true;
    }
  }
  return false;
}

function isDocumentId(id: string): boolean {
  return id.length > 0 && id.length <= MAX_ID_LENGTH && !hasCharBelowSpace(id);
}

function isDocumentFieldValue(
  value: DirectoryFilterDocumentValue | undefined
): value is DirectoryFilterDocumentValue {
  if (value === undefined) {
    return false;
  }
  if (value === null || typeof value === 'boolean') {
    return true;
  }
  if (typeof value === 'string') {
    return value.length <= MAX_STRING_VALUE_LENGTH;
  }
  if (typeof value === 'number') {
    return Number.isFinite(value);
  }
  return value.every(
    (entry) => typeof entry === 'string' && entry.length <= MAX_STRING_VALUE_LENGTH
  );
}

function isAbortError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null || !('name' in error)) {
    return false;
  }
  const name = error.name;
  return name === 'AbortError' || name === 'TimeoutError';
}

function parseJsonText(text: string): unknown {
  if (text.trim() === '') {
    return undefined;
  }
  try {
    const parsed: unknown = JSON.parse(text);
    return parsed;
  } catch {
    return undefined;
  }
}

function readTaskUid(body: unknown): number | null {
  if (!isPlainObject(body)) {
    return null;
  }
  const taskUid = getFiniteNumberProperty(body, 'taskUid');
  if (taskUid === null || !Number.isInteger(taskUid)) {
    return null;
  }
  return taskUid;
}

function readStringProperty(body: unknown, key: string): string | null {
  const value = getOwnPropertyValue(body, key);
  return typeof value === 'string' ? value : null;
}

function readSearchHits(body: unknown): { hits: { id: string }[]; estimatedTotal: number } | null {
  if (!isPlainObject(body)) {
    return null;
  }
  const hitsValue = getOwnPropertyValue(body, 'hits');
  if (!Array.isArray(hitsValue)) {
    return null;
  }
  const hits: { id: string }[] = [];
  for (const hit of hitsValue) {
    if (!isPlainObject(hit)) {
      continue;
    }
    const id = getOwnPropertyValue(hit, 'id');
    if (typeof id === 'string') {
      hits.push({ id });
    }
  }
  const estimatedTotalHits = getFiniteNumberProperty(body, 'estimatedTotalHits');
  return {
    hits,
    estimatedTotal: estimatedTotalHits === null ? hits.length : estimatedTotalHits,
  };
}

function logRequestFailed(
  indexUid: string | undefined,
  httpStatus: number,
  taskUid?: number
): void {
  const detail: { indexUid?: string; httpStatus: number; taskUid?: number } = { httpStatus };
  if (indexUid !== undefined) {
    detail.indexUid = indexUid;
  }
  if (taskUid !== undefined) {
    detail.taskUid = taskUid;
  }
  console.error('Directory filter engine request failed', detail);
}

function attributeList(names: readonly string[]): string[] | null {
  const copy: string[] = [];
  for (const name of names) {
    if (!isDirectoryFilterAttributeName(name)) {
      return null;
    }
    copy.push(name);
  }
  return copy;
}

function isRankingLiteral(
  value: string
): value is 'words' | 'typo' | 'proximity' | 'attribute' | 'exactness' | 'sort' {
  return RANKING_LITERALS.has(value);
}

function rankingRules(rules: readonly DirectoryFilterRankingRule[]): string[] | null {
  const rendered: string[] = [];
  for (const rule of rules) {
    if (typeof rule === 'string') {
      if (!isRankingLiteral(rule)) {
        return null;
      }
      rendered.push(rule);
      continue;
    }
    if (!isDirectoryFilterAttributeName(rule.attribute)) {
      return null;
    }
    if (rule.direction !== 'asc' && rule.direction !== 'desc') {
      return null;
    }
    rendered.push(`${rule.direction}(${rule.attribute})`);
  }
  return rendered;
}

function sortRules(sort: readonly DirectoryFilterSort[]): string[] | null {
  const rendered: string[] = [];
  for (const entry of sort) {
    if (!isDirectoryFilterAttributeName(entry.attribute)) {
      return null;
    }
    if (entry.direction !== 'asc' && entry.direction !== 'desc') {
      return null;
    }
    rendered.push(`${entry.attribute}:${entry.direction}`);
  }
  return rendered;
}

function normalizeQuery(query: string): string | null {
  const trimmed = query.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_QUERY_LENGTH || hasCharBelowSpace(trimmed)) {
    return null;
  }
  return trimmed;
}

function isPage(limit: number, offset: number): boolean {
  return (
    Number.isInteger(limit) &&
    Number.isInteger(offset) &&
    limit >= 1 &&
    limit <= MAX_LIMIT &&
    offset >= 0 &&
    offset <= MAX_OFFSET &&
    offset + limit <= MAX_PAGE_SPAN
  );
}

function withinBatch(length: number): boolean {
  return length >= 1 && length <= MAX_BATCH;
}

function engineDocument(document: DirectoryFilterDocument): Record<string, unknown> | null {
  if (!isDocumentId(document.id)) {
    return null;
  }
  const payload: Record<string, unknown> = { id: document.id };
  for (const key of Object.keys(document.values)) {
    if (key === 'id' || !isDirectoryFilterAttributeName(key)) {
      return null;
    }
    const value = document.values[key];
    if (!isDocumentFieldValue(value)) {
      return null;
    }
    payload[key] = value;
  }
  return payload;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export function createMeilisearchDirectoryFilterEngine(config: {
  url: string;
  apiKey: string;
}): DirectoryFilterEngine {
  const baseUrl = directoryFilterBaseUrl(config.url);
  const apiKey = config.apiKey;

  async function request(args: {
    method: string;
    path: string;
    body?: unknown;
    timeoutMs: number;
    maxBodyBytes: number;
    indexUid?: string;
  }): Promise<HttpOutcome> {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${apiKey}`,
    };
    let bodyText: string | undefined;
    if (args.body !== undefined) {
      bodyText = JSON.stringify(args.body);
      headers['Content-Type'] = 'application/json';
    }
    try {
      const response = await fetchWithTimeout(`${baseUrl}${args.path}`, {
        method: args.method,
        headers,
        redirect: 'error',
        timeoutMs: args.timeoutMs,
        maxBodyBytes: args.maxBodyBytes,
        ...(bodyText !== undefined ? { body: bodyText } : {}),
      });
      const text = await response.text();
      return { kind: 'http', status: response.status, body: parseJsonText(text) };
    } catch (error) {
      if (isAbortError(error)) {
        console.error('Directory filter engine request timed out', { indexUid: args.indexUid });
        return { kind: 'timeout' };
      }
      console.error('Directory filter engine request failed', {
        indexUid: args.indexUid,
        error: 'unavailable',
      });
      return { kind: 'unavailable' };
    }
  }

  function mapWrite(
    status: number,
    body: unknown,
    indexUid: string | undefined
  ): DirectoryFilterWriteResult {
    if (status >= 500) {
      logRequestFailed(indexUid, status);
      return { status: 'unavailable' };
    }
    if (status >= 400) {
      logRequestFailed(indexUid, status);
      return rejected;
    }
    const taskUid = readTaskUid(body);
    if (status === 202 && taskUid !== null) {
      return { status: 'accepted', taskUid };
    }
    logRequestFailed(indexUid, status, taskUid ?? undefined);
    return rejected;
  }

  return {
    enabled: true,
    mode: 'engine',

    async search(
      searchRequest: DirectoryFilterSearchRequest
    ): Promise<DirectoryFilterSearchResult> {
      if (!isDirectoryFilterIndexUid(searchRequest.indexUid)) {
        return searchRejected;
      }
      const query = normalizeQuery(searchRequest.query);
      if (query === null || !isPage(searchRequest.limit, searchRequest.offset)) {
        return searchRejected;
      }

      let filter: string | undefined;
      if (searchRequest.filter !== undefined && searchRequest.filter.length > 0) {
        const expression = buildFilterExpression(searchRequest.filter);
        if (expression === null) {
          return searchRejected;
        }
        filter = expression;
      }

      let sort: string[] | undefined;
      if (searchRequest.sort !== undefined && searchRequest.sort.length > 0) {
        const rendered = sortRules(searchRequest.sort);
        if (rendered === null) {
          return searchRejected;
        }
        sort = rendered;
      }

      const payload: {
        q: string;
        limit: number;
        offset: number;
        attributesToRetrieve: readonly ['id'];
        filter?: string;
        sort?: string[];
      } = {
        q: query,
        limit: searchRequest.limit,
        offset: searchRequest.offset,
        attributesToRetrieve: ['id'],
      };
      if (filter !== undefined) {
        payload.filter = filter;
      }
      if (sort !== undefined) {
        payload.sort = sort;
      }

      const outcome = await request({
        method: 'POST',
        path: `/indexes/${searchRequest.indexUid}/search`,
        body: payload,
        timeoutMs: SEARCH_TIMEOUT_MS,
        maxBodyBytes: SEARCH_MAX_BODY_BYTES,
        indexUid: searchRequest.indexUid,
      });
      if (outcome.kind !== 'http') {
        return { status: outcome.kind };
      }
      if (outcome.status >= 500) {
        logRequestFailed(searchRequest.indexUid, outcome.status);
        return { status: 'unavailable' };
      }
      if (outcome.status >= 400) {
        logRequestFailed(searchRequest.indexUid, outcome.status);
        return searchRejected;
      }
      if (outcome.status !== 200) {
        logRequestFailed(searchRequest.indexUid, outcome.status);
        return { status: 'unavailable' };
      }
      const hits = readSearchHits(outcome.body);
      if (hits === null) {
        return { status: 'unavailable' };
      }
      return { status: 'ok', hits: hits.hits, estimatedTotal: hits.estimatedTotal };
    },

    async ensureIndex(indexUid: string): Promise<DirectoryFilterWriteResult> {
      if (!isDirectoryFilterIndexUid(indexUid)) {
        return rejected;
      }
      const existing = await request({
        method: 'GET',
        path: `/indexes/${indexUid}`,
        timeoutMs: WRITE_TIMEOUT_MS,
        maxBodyBytes: WRITE_MAX_BODY_BYTES,
        indexUid,
      });
      if (existing.kind !== 'http') {
        return { status: existing.kind };
      }
      if (existing.status === 200) {
        return { status: 'ready' };
      }
      if (existing.status !== 404) {
        return mapWrite(existing.status, existing.body, indexUid);
      }
      const created = await request({
        method: 'POST',
        path: '/indexes',
        body: { uid: indexUid, primaryKey: 'id' },
        timeoutMs: WRITE_TIMEOUT_MS,
        maxBodyBytes: WRITE_MAX_BODY_BYTES,
        indexUid,
      });
      if (created.kind !== 'http') {
        return { status: created.kind };
      }
      return mapWrite(created.status, created.body, indexUid);
    },

    async updateSettings(
      indexUid: string,
      settings: DirectoryFilterIndexSettings
    ): Promise<DirectoryFilterWriteResult> {
      if (!isDirectoryFilterIndexUid(indexUid)) {
        return rejected;
      }
      const searchableAttributes = attributeList(settings.searchableAttributes);
      const filterableAttributes = attributeList(settings.filterableAttributes);
      const sortableAttributes = attributeList(settings.sortableAttributes);
      const renderedRanking = rankingRules(settings.rankingRules);
      if (
        searchableAttributes === null ||
        filterableAttributes === null ||
        sortableAttributes === null ||
        renderedRanking === null
      ) {
        return rejected;
      }
      const outcome = await request({
        method: 'PATCH',
        path: `/indexes/${indexUid}/settings`,
        body: {
          searchableAttributes,
          filterableAttributes,
          sortableAttributes,
          rankingRules: renderedRanking,
        },
        timeoutMs: WRITE_TIMEOUT_MS,
        maxBodyBytes: WRITE_MAX_BODY_BYTES,
        indexUid,
      });
      if (outcome.kind !== 'http') {
        return { status: outcome.kind };
      }
      return mapWrite(outcome.status, outcome.body, indexUid);
    },

    async upsertDocuments(
      indexUid: string,
      documents: DirectoryFilterDocument[]
    ): Promise<DirectoryFilterWriteResult> {
      if (!isDirectoryFilterIndexUid(indexUid) || !withinBatch(documents.length)) {
        return rejected;
      }
      const payload: Record<string, unknown>[] = [];
      for (const document of documents) {
        const row = engineDocument(document);
        if (row === null) {
          return rejected;
        }
        payload.push(row);
      }
      const outcome = await request({
        method: 'POST',
        path: `/indexes/${indexUid}/documents?primaryKey=id`,
        body: payload,
        timeoutMs: WRITE_TIMEOUT_MS,
        maxBodyBytes: WRITE_MAX_BODY_BYTES,
        indexUid,
      });
      if (outcome.kind !== 'http') {
        return { status: outcome.kind };
      }
      return mapWrite(outcome.status, outcome.body, indexUid);
    },

    async deleteDocuments(indexUid: string, ids: string[]): Promise<DirectoryFilterWriteResult> {
      if (!isDirectoryFilterIndexUid(indexUid) || !withinBatch(ids.length)) {
        return rejected;
      }
      for (const id of ids) {
        if (!isDocumentId(id)) {
          return rejected;
        }
      }
      const outcome = await request({
        method: 'POST',
        path: `/indexes/${indexUid}/documents/delete-batch`,
        body: ids,
        timeoutMs: WRITE_TIMEOUT_MS,
        maxBodyBytes: WRITE_MAX_BODY_BYTES,
        indexUid,
      });
      if (outcome.kind !== 'http') {
        return { status: outcome.kind };
      }
      return mapWrite(outcome.status, outcome.body, indexUid);
    },

    async waitForTask(taskUid: number, timeoutMs: number): Promise<DirectoryFilterWriteResult> {
      if (
        !Number.isSafeInteger(taskUid) ||
        taskUid < 0 ||
        !Number.isFinite(timeoutMs) ||
        timeoutMs <= 0
      ) {
        return rejected;
      }
      const deadline = Date.now() + Math.min(timeoutMs, TASK_WAIT_CAP_MS);
      while (Date.now() < deadline) {
        const outcome = await request({
          method: 'GET',
          path: `/tasks/${taskUid}`,
          timeoutMs: WRITE_TIMEOUT_MS,
          maxBodyBytes: WRITE_MAX_BODY_BYTES,
        });
        if (outcome.kind !== 'http') {
          return { status: outcome.kind };
        }
        if (outcome.status >= 500) {
          logRequestFailed(undefined, outcome.status, taskUid);
          return { status: 'unavailable' };
        }
        if (outcome.status !== 200) {
          logRequestFailed(undefined, outcome.status, taskUid);
          return rejected;
        }
        const taskStatus = readStringProperty(outcome.body, 'status');
        if (taskStatus === 'succeeded') {
          return { status: 'ready' };
        }
        if (taskStatus === 'failed' || taskStatus === 'canceled') {
          console.error('Directory filter engine task did not succeed', { taskUid, taskStatus });
          return rejected;
        }
        const remaining = deadline - Date.now();
        if (remaining <= 0) {
          return { status: 'timeout' };
        }
        await sleep(Math.min(TASK_POLL_INTERVAL_MS, remaining));
      }
      return { status: 'timeout' };
    },
  };
}

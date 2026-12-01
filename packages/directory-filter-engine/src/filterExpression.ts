import type { DirectoryFilterClause, DirectoryFilterScalar } from './types.js';

/** Index uids and attribute names are checked before a filter string or request path is built. */
const ATTRIBUTE_NAME = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;
const INDEX_UID = /^[a-z][a-z0-9_-]{0,62}$/;

export function isDirectoryFilterAttributeName(value: string): boolean {
  return ATTRIBUTE_NAME.test(value);
}

export function isDirectoryFilterIndexUid(value: string): boolean {
  return INDEX_UID.test(value);
}

function escapeFilterString(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function renderScalar(value: DirectoryFilterScalar): string | null {
  if (typeof value === 'string') {
    return `"${escapeFilterString(value)}"`;
  }
  if (typeof value === 'boolean') {
    return value ? 'true' : 'false';
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  return null;
}

function renderClause(clause: DirectoryFilterClause): string | null {
  if (clause.op === 'eq') {
    const rendered = renderScalar(clause.value);
    if (rendered === null) {
      return null;
    }
    return `${clause.attribute} = ${rendered}`;
  }

  if (clause.value.length === 0) {
    return null;
  }
  const rendered: string[] = [];
  for (const value of clause.value) {
    const scalar = renderScalar(value);
    if (scalar === null) {
      return null;
    }
    rendered.push(scalar);
  }
  return `${clause.attribute} IN [${rendered.join(', ')}]`;
}

/**
 * Joins clauses with AND. Returns null when an attribute or value cannot be rendered.
 * Attribute names are checked before any clause text is built.
 */
export function buildFilterExpression(clauses: readonly DirectoryFilterClause[]): string | null {
  for (const clause of clauses) {
    if (!isDirectoryFilterAttributeName(clause.attribute)) {
      return null;
    }
  }

  const parts: string[] = [];
  for (const clause of clauses) {
    const rendered = renderClause(clause);
    if (rendered === null) {
      return null;
    }
    parts.push(rendered);
  }
  if (parts.length === 0) {
    return null;
  }
  return parts.join(' AND ');
}

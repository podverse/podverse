import { Raw } from 'typeorm';

const DIRECTORY_FILTER_ID_LIMIT = 100;
const DIRECTORY_FILTER_ID_MAX_LENGTH = 512;

export function escapeLikePattern(value: string): string {
  return value.replaceAll('\\', '\\\\').replaceAll('%', '\\%').replaceAll('_', '\\_');
}

export function containsLikePattern(value: string): string {
  return `%${escapeLikePattern(value)}%`;
}

export function prefixLikePattern(value: string): string {
  return `${escapeLikePattern(value)}%`;
}

export function titleContains(term: string) {
  return Raw((alias) => `${alias} ILIKE :directoryFilterTerm ESCAPE '\\'`, {
    directoryFilterTerm: containsLikePattern(term),
  });
}

/**
 * Ids a directory page may bind. At most 100 strings, each 1–512 characters, with no
 * character below U+0020. Later ids and any other id are dropped. Order is kept.
 */
export function acceptedDirectoryFilterIds(ids: readonly string[]): string[] {
  const accepted: string[] = [];
  for (const id of ids) {
    if (accepted.length >= DIRECTORY_FILTER_ID_LIMIT) {
      break;
    }
    if (isAcceptedDirectoryFilterId(id)) {
      accepted.push(id);
    }
  }
  return accepted;
}

export function orderByIdTexts<Row>(
  rows: readonly Row[],
  idTexts: readonly string[],
  idOf: (row: Row) => string
): Row[] {
  const firstById = new Map<string, Row>();
  for (const row of rows) {
    const id = idOf(row);
    if (!firstById.has(id)) {
      firstById.set(id, row);
    }
  }
  const ordered: Row[] = [];
  for (const id of idTexts) {
    const row = firstById.get(id);
    if (row !== undefined) {
      ordered.push(row);
    }
  }
  return ordered;
}

function isAcceptedDirectoryFilterId(id: string): boolean {
  if (id.length < 1 || id.length > DIRECTORY_FILTER_ID_MAX_LENGTH) {
    return false;
  }
  for (const char of id) {
    const code = char.codePointAt(0);
    if (code === undefined || code < 0x20) {
      return false;
    }
  }
  return true;
}

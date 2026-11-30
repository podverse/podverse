import type { ResizedRowRef } from '@podverse/helpers';
import { staleResizedRowIds } from '@podverse/helpers';

const RESIZED_PAGE_SIZE = 200;

/**
 * Deletes resized rows whose shrink key does not match a source URL still stored on that parent.
 * Pages by id so a large table is not loaded at once.
 */
export async function deleteResizedRowsWithoutCurrentSource(params: {
  loadPage: (lastId: number, limit: number) => Promise<readonly ResizedRowRef[]>;
  loadSourceUrls: (parentIds: readonly number[]) => Promise<ReadonlyMap<number, readonly string[]>>;
  deleteByIds: (ids: readonly number[]) => Promise<void>;
}): Promise<number> {
  let lastId = 0;
  let deleted = 0;

  for (;;) {
    const page = await params.loadPage(lastId, RESIZED_PAGE_SIZE);
    const lastRow = page[page.length - 1];
    if (lastRow === undefined || lastRow.id <= lastId) {
      return deleted;
    }
    lastId = lastRow.id;

    const parentIds = [
      ...new Set(page.flatMap((row) => (row.parentId === null ? [] : [row.parentId]))),
    ];
    const sources = await params.loadSourceUrls(parentIds);
    const ids = staleResizedRowIds(page, sources);
    if (ids.length === 0) {
      continue;
    }
    await params.deleteByIds(ids);
    deleted += ids.length;
  }
}

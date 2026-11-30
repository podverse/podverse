import { describe, expect, it } from 'vitest';

import type { ResizedRowRef } from '@podverse/helpers';
import { sha256Hex } from '@podverse/helpers';

import { deleteResizedRowsWithoutCurrentSource } from './deleteResizedRowsWithoutCurrentSource.js';

const currentSource = 'https://cdn.example.com/current.jpg';
const previousSource = 'https://cdn.example.com/previous.jpg';

function shrinkThumb(sourceUrl: string): string {
  const hash = sha256Hex(sourceUrl);
  return `https://cdn.example.com/images/channel/1/${hash}-w400-c081e0b6dfd31a613.webp`;
}

describe('deleteResizedRowsWithoutCurrentSource', () => {
  it('deletes shrink rows whose source left and asks for the next page', async () => {
    const stale: ResizedRowRef = { id: 1, url: shrinkThumb(previousSource), parentId: 9 };
    const kept: ResizedRowRef = { id: 2, url: shrinkThumb(currentSource), parentId: 9 };
    const pages: ResizedRowRef[][] = [[stale, kept], []];
    const deleted: number[][] = [];
    const seenLastIds: number[] = [];

    const count = await deleteResizedRowsWithoutCurrentSource({
      loadPage: async (lastId) => {
        seenLastIds.push(lastId);
        return pages.shift() ?? [];
      },
      loadSourceUrls: async () => new Map([[9, [currentSource]]]),
      deleteByIds: async (ids) => {
        deleted.push([...ids]);
      },
    });

    expect(count).toBe(1);
    expect(deleted).toEqual([[1]]);
    expect(seenLastIds).toEqual([0, 2]);
  });

  it('skips a row whose parent did not load', async () => {
    const orphan: ResizedRowRef = { id: 4, url: shrinkThumb(previousSource), parentId: null };
    const pages: ResizedRowRef[][] = [[orphan], []];
    const deleted: number[][] = [];

    const count = await deleteResizedRowsWithoutCurrentSource({
      loadPage: async () => pages.shift() ?? [],
      loadSourceUrls: async () => new Map(),
      deleteByIds: async (ids) => {
        deleted.push([...ids]);
      },
    });

    expect(count).toBe(0);
    expect(deleted).toEqual([]);
  });
});

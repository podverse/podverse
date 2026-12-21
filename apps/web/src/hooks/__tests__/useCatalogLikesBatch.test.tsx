import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useLikesClipBatch } from '../useLikesClipBatch';
import { useLikesItemBatch } from '../useLikesItemBatch';

const hoisted = vi.hoisted(
  (): {
    loggedInAccount: { id: number } | null;
    reqPlaylistLikesMembership: ReturnType<typeof vi.fn>;
    reqPlaylistToggleLike: ReturnType<typeof vi.fn>;
  } => ({
    loggedInAccount: null,
    reqPlaylistLikesMembership: vi.fn(),
    reqPlaylistToggleLike: vi.fn(),
  })
);

vi.mock('../../contexts/Account', () => ({
  useAccount: () => ({ loggedInAccount: hoisted.loggedInAccount }),
}));

vi.mock('../../factories/apiRequestService', () => ({
  getApiRequestService: () => ({
    reqPlaylistLikesMembership: hoisted.reqPlaylistLikesMembership,
    reqPlaylistToggleLike: hoisted.reqPlaylistToggleLike,
  }),
}));

describe('useCatalogLikesBatch', () => {
  beforeEach(() => {
    cleanup();
    hoisted.loggedInAccount = null;
    hoisted.reqPlaylistLikesMembership.mockReset();
    hoisted.reqPlaylistToggleLike.mockReset();
  });

  it('does not request membership for items when the account is signed out', () => {
    renderHook(() => useLikesItemBatch(['item-b', 'item-a']));

    expect(hoisted.reqPlaylistLikesMembership).not.toHaveBeenCalled();
  });

  it('requests sorted item ids and reads the item field from the membership response', async () => {
    hoisted.loggedInAccount = { id: 1 };
    hoisted.reqPlaylistLikesMembership.mockResolvedValue({
      item_id_texts: ['item-a'],
      clip_id_texts: ['item-a'],
      add_by_rss_hash_ids: [],
    });

    const { result } = renderHook(() => useLikesItemBatch(['item-b', 'item-a']));

    await waitFor(() => {
      expect(result.current.isLiked('item-a')).toBe(true);
    });
    expect(hoisted.reqPlaylistLikesMembership).toHaveBeenCalledTimes(1);
    expect(hoisted.reqPlaylistLikesMembership).toHaveBeenCalledWith({
      item_id_texts: ['item-a', 'item-b'],
    });
    expect(result.current.isLiked('item-b')).toBe(false);
  });

  it('requests sorted clip ids and reads the clip field from the membership response', async () => {
    hoisted.loggedInAccount = { id: 1 };
    hoisted.reqPlaylistLikesMembership.mockResolvedValue({
      item_id_texts: [],
      clip_id_texts: ['clip-a'],
      add_by_rss_hash_ids: [],
    });

    const { result } = renderHook(() => useLikesClipBatch(['clip-b', 'clip-a']));

    await waitFor(() => {
      expect(result.current.isLiked('clip-a')).toBe(true);
    });
    expect(hoisted.reqPlaylistLikesMembership).toHaveBeenCalledTimes(1);
    expect(hoisted.reqPlaylistLikesMembership).toHaveBeenCalledWith({
      clip_id_texts: ['clip-a', 'clip-b'],
    });
    expect(result.current.isLiked('clip-b')).toBe(false);
  });

  it('sends an item toggle and restores the like when that request rejects', async () => {
    hoisted.loggedInAccount = { id: 1 };
    hoisted.reqPlaylistLikesMembership.mockResolvedValue({
      item_id_texts: ['item-a'],
      clip_id_texts: ['item-a'],
      add_by_rss_hash_ids: [],
    });
    hoisted.reqPlaylistToggleLike.mockRejectedValue(new Error('toggle failed'));

    const { result } = renderHook(() => useLikesItemBatch(['item-b', 'item-a']));

    await waitFor(() => {
      expect(result.current.isLiked('item-a')).toBe(true);
    });

    await act(async () => {
      await result.current.toggle('item-a');
    });

    expect(hoisted.reqPlaylistToggleLike).toHaveBeenCalledTimes(1);
    expect(hoisted.reqPlaylistToggleLike).toHaveBeenCalledWith({
      resource_type: 'item',
      item_id_text: 'item-a',
    });
    expect(result.current.isLiked('item-a')).toBe(true);
  });

  it('sends a clip toggle and restores the like when that request rejects', async () => {
    hoisted.loggedInAccount = { id: 1 };
    hoisted.reqPlaylistLikesMembership.mockResolvedValue({
      item_id_texts: [],
      clip_id_texts: ['clip-a'],
      add_by_rss_hash_ids: [],
    });
    hoisted.reqPlaylistToggleLike.mockRejectedValue(new Error('toggle failed'));

    const { result } = renderHook(() => useLikesClipBatch(['clip-b', 'clip-a']));

    await waitFor(() => {
      expect(result.current.isLiked('clip-a')).toBe(true);
    });

    await act(async () => {
      await result.current.toggle('clip-a');
    });

    expect(hoisted.reqPlaylistToggleLike).toHaveBeenCalledTimes(1);
    expect(hoisted.reqPlaylistToggleLike).toHaveBeenCalledWith({
      resource_type: 'clip',
      clip_id_text: 'clip-a',
    });
    expect(result.current.isLiked('clip-a')).toBe(true);
  });
});

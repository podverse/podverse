import { describe, expect, it } from 'vitest';

import {
  foldedPlaylistTagName,
  playlistRawIntegerId,
  playlistSortDirection,
} from './playlistListQueryHelpers.js';

describe('playlistListQueryHelpers', () => {
  it('folds a playlist tag name, or returns null when the name is absent or rejected', () => {
    expect(foldedPlaylistTagName(null)).toBeNull();
    expect(foldedPlaylistTagName('  Rock ')).toBe('rock');
    expect(foldedPlaylistTagName('')).toBeNull();
    expect(foldedPlaylistTagName('   ')).toBeNull();
    expect(foldedPlaylistTagName('a'.repeat(50))).toBe('a'.repeat(50));
    expect(foldedPlaylistTagName('a'.repeat(51))).toBeNull();
  });

  it('reads ASC or DESC, and throws the caller message for an unsupported order', () => {
    const listMessage = 'Playlist list order is not supported';
    const topMessage = 'Playlist top order is not supported';

    expect(playlistSortDirection('ASC', listMessage)).toBe('ASC');
    expect(playlistSortDirection('asc', listMessage)).toBe('ASC');
    expect(playlistSortDirection(1, listMessage)).toBe('ASC');
    expect(playlistSortDirection('DESC', topMessage)).toBe('DESC');
    expect(playlistSortDirection('desc', topMessage)).toBe('DESC');
    expect(playlistSortDirection(-1, topMessage)).toBe('DESC');
    expect(playlistSortDirection({ direction: 'asc' }, listMessage)).toBe('ASC');
    expect(playlistSortDirection({ direction: -1 }, topMessage)).toBe('DESC');

    expect(() => playlistSortDirection('SIDEWAYS', listMessage)).toThrow(new Error(listMessage));
    expect(() => playlistSortDirection(null, listMessage)).toThrow(new Error(listMessage));
    expect(() => playlistSortDirection(['ASC'], listMessage)).toThrow(new Error(listMessage));
    expect(() => playlistSortDirection('SIDEWAYS', topMessage)).toThrow(new Error(topMessage));
  });

  it('reads a whole number or a digit string, and returns null for every other raw id', () => {
    expect(playlistRawIntegerId(0)).toBe(0);
    expect(playlistRawIntegerId(12)).toBe(12);
    expect(playlistRawIntegerId('0')).toBe(0);
    expect(playlistRawIntegerId('12')).toBe(12);
    expect(playlistRawIntegerId('01')).toBe(1);
    expect(playlistRawIntegerId('')).toBeNull();
    expect(playlistRawIntegerId('-1')).toBeNull();
    expect(playlistRawIntegerId('12a')).toBeNull();
    expect(playlistRawIntegerId(' 12')).toBeNull();
    expect(playlistRawIntegerId(1.5)).toBeNull();
    expect(playlistRawIntegerId(null)).toBeNull();
    expect(playlistRawIntegerId(undefined)).toBeNull();
  });
});

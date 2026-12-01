import { describe, expect, it } from 'vitest';

import {
  BROWSE_DIRECTORY_FILTER_BY_CHIP,
  BROWSE_DIRECTORY_FILTER_LABEL_KEY,
  BROWSE_DIRECTORY_FILTER_MAX_LENGTH,
  BROWSE_DIRECTORY_FILTER_PLACEHOLDER_KEYS,
  BROWSE_DIRECTORY_FILTER_QUERY_PARAM,
  browseDirectoryFilterForChip,
  browseDirectoryFilterTerm,
  isBrowseDirectoryFilterVisible,
} from './browseDirectoryFilter.js';
import { BROWSE_LIST_SCREEN_CHIPS } from './listScreenDefaults.js';

describe('browse directory filter contract', () => {
  it('covers every browse chip and leaves categories out', () => {
    const expectedChips: string[] = [...BROWSE_LIST_SCREEN_CHIPS];

    expect(Object.keys(BROWSE_DIRECTORY_FILTER_BY_CHIP).slice().sort()).toEqual(
      expectedChips.slice().sort()
    );
    expect(Object.keys(BROWSE_DIRECTORY_FILTER_BY_CHIP)).not.toContain('categories');

    for (const chip of BROWSE_LIST_SCREEN_CHIPS) {
      expect(browseDirectoryFilterForChip(chip)).toBe(BROWSE_DIRECTORY_FILTER_BY_CHIP[chip]);
      expect(browseDirectoryFilterForChip(chip).chip).toBe(chip);
    }
  });

  it('uses q and a placeholder that matches the field', () => {
    for (const chip of BROWSE_LIST_SCREEN_CHIPS) {
      const row = BROWSE_DIRECTORY_FILTER_BY_CHIP[chip];

      expect(row.queryParam).toBe('q');
      expect(row.queryParam).toBe(BROWSE_DIRECTORY_FILTER_QUERY_PARAM);
      expect(row.chip).toBe(chip);

      if (row.field === 'title') {
        expect(row.placeholderKey).toBe(BROWSE_DIRECTORY_FILTER_PLACEHOLDER_KEYS.title);
        expect(row.placeholderKey).toBe('features.browse.filter_by_title');
      } else {
        expect(row.field).toBe('name');
        expect(row.placeholderKey).toBe(BROWSE_DIRECTORY_FILTER_PLACEHOLDER_KEYS.name);
        expect(row.placeholderKey).toBe('features.browse.filter_by_name');
      }
    }
  });

  it('offers title and name only', () => {
    expect(Object.keys(BROWSE_DIRECTORY_FILTER_PLACEHOLDER_KEYS).slice().sort()).toEqual([
      'name',
      'title',
    ]);

    for (const row of Object.values(BROWSE_DIRECTORY_FILTER_BY_CHIP)) {
      const field: string = row.field;
      const placeholderKey: string = row.placeholderKey;

      expect(field).not.toBe('display-name');
      expect(placeholderKey).not.toBe('features.browse.filter_by_display_name');
    }
  });

  it('records the column, document text, match, and list medium for each chip', () => {
    expect(BROWSE_DIRECTORY_FILTER_BY_CHIP.podcasts).toEqual({
      chip: 'podcasts',
      queryParam: 'q',
      field: 'title',
      placeholderKey: 'features.browse.filter_by_title',
      column: 'channel.title',
      documentTextColumn: 'channel.title',
      match: 'case-insensitive-substring',
      listMedium: 'av',
    });
    expect(BROWSE_DIRECTORY_FILTER_BY_CHIP.episodes).toEqual({
      chip: 'episodes',
      queryParam: 'q',
      field: 'title',
      placeholderKey: 'features.browse.filter_by_title',
      column: 'item.title',
      documentTextColumn: 'item.title',
      match: 'case-insensitive-substring',
      listMedium: 'av',
    });
    expect(BROWSE_DIRECTORY_FILTER_BY_CHIP.clips).toEqual({
      chip: 'clips',
      queryParam: 'q',
      field: 'title',
      placeholderKey: 'features.browse.filter_by_title',
      column: 'clip.title',
      documentTextColumn: 'clip.title',
      match: 'case-insensitive-substring',
      listMedium: 'av',
    });
    expect(BROWSE_DIRECTORY_FILTER_BY_CHIP.artists).toEqual({
      chip: 'artists',
      queryParam: 'q',
      field: 'name',
      placeholderKey: 'features.browse.filter_by_name',
      column: 'channel.title',
      documentTextColumn: 'channel.title',
      match: 'case-insensitive-substring',
      listMedium: 'publisher-music',
    });
    expect(BROWSE_DIRECTORY_FILTER_BY_CHIP.albums).toEqual({
      chip: 'albums',
      queryParam: 'q',
      field: 'title',
      placeholderKey: 'features.browse.filter_by_title',
      column: 'channel.title',
      documentTextColumn: 'channel.title',
      match: 'case-insensitive-substring',
      listMedium: 'music',
    });
    expect(BROWSE_DIRECTORY_FILTER_BY_CHIP.tracks).toEqual({
      chip: 'tracks',
      queryParam: 'q',
      field: 'title',
      placeholderKey: 'features.browse.filter_by_title',
      column: 'item.title',
      documentTextColumn: 'item.title',
      match: 'case-insensitive-substring',
      listMedium: 'music',
    });
    expect(BROWSE_DIRECTORY_FILTER_BY_CHIP.livestreams).toEqual({
      chip: 'livestreams',
      queryParam: 'q',
      field: 'title',
      placeholderKey: 'features.browse.filter_by_title',
      column: 'item.title',
      documentTextColumn: 'item.title',
      match: 'case-insensitive-substring',
      listMedium: 'all',
    });
    expect(BROWSE_DIRECTORY_FILTER_BY_CHIP.playlists).toEqual({
      chip: 'playlists',
      queryParam: 'q',
      field: 'title',
      placeholderKey: 'features.browse.filter_by_title',
      column: 'playlist.title',
      documentTextColumn: 'playlist.title',
      match: 'case-insensitive-substring',
      listMedium: null,
    });
    expect(BROWSE_DIRECTORY_FILTER_BY_CHIP.users).toEqual({
      chip: 'users',
      queryParam: 'q',
      field: 'name',
      placeholderKey: 'features.browse.filter_by_name',
      column: 'account_profile.display_name',
      documentTextColumn: 'account_profile.display_name',
      match: 'case-insensitive-substring',
      listMedium: null,
    });
    expect(BROWSE_DIRECTORY_FILTER_BY_CHIP.people).toEqual({
      chip: 'people',
      queryParam: 'q',
      field: 'name',
      placeholderKey: 'features.browse.filter_by_name',
      column: 'person.name_key',
      documentTextColumn: 'person.display_name',
      match: 'person-name-key',
      listMedium: null,
    });

    const namePlaceholder = 'features.browse.filter_by_name';
    expect(BROWSE_DIRECTORY_FILTER_BY_CHIP.users.placeholderKey).toBe(namePlaceholder);
    expect(BROWSE_DIRECTORY_FILTER_BY_CHIP.artists.placeholderKey).toBe(namePlaceholder);
    expect(BROWSE_DIRECTORY_FILTER_BY_CHIP.people.placeholderKey).toBe(namePlaceholder);
  });

  it('hides the field while a category list is open or a category is chosen', () => {
    expect(isBrowseDirectoryFilterVisible({ categoryListOpen: false, categoryChosen: false })).toBe(
      true
    );
    expect(isBrowseDirectoryFilterVisible({ categoryListOpen: true, categoryChosen: false })).toBe(
      false
    );
    expect(isBrowseDirectoryFilterVisible({ categoryListOpen: false, categoryChosen: true })).toBe(
      false
    );
    expect(isBrowseDirectoryFilterVisible({ categoryListOpen: true, categoryChosen: true })).toBe(
      false
    );
  });

  it('trims a term and caps it at 200 characters', () => {
    expect(browseDirectoryFilterTerm('  ')).toBeNull();
    expect(browseDirectoryFilterTerm('  Daily  ')).toBe('Daily');

    const atCap = 'a'.repeat(BROWSE_DIRECTORY_FILTER_MAX_LENGTH);
    const overCap = 'b'.repeat(BROWSE_DIRECTORY_FILTER_MAX_LENGTH + 1);

    expect(browseDirectoryFilterTerm(atCap)).toBe(atCap);
    expect(browseDirectoryFilterTerm(`  ${overCap}  `)).toBe(
      overCap.slice(0, BROWSE_DIRECTORY_FILTER_MAX_LENGTH)
    );
    expect(browseDirectoryFilterTerm(`  ${overCap}  `)).toHaveLength(
      BROWSE_DIRECTORY_FILTER_MAX_LENGTH
    );
  });

  it('names the accessible label', () => {
    expect(BROWSE_DIRECTORY_FILTER_LABEL_KEY).toBe('features.browse.filter_label');
  });
});

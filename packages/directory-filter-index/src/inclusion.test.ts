import { describe, expect, it } from 'vitest';

import { SharableStatusEnum } from '@podverse/helpers';
import { ItemFlagStatusStatusEnum } from '@podverse/orm';

import {
  accountDirectoryDocument,
  channelDirectoryDocument,
  clipDirectoryDocument,
  itemDirectoryDocument,
  personDirectoryDocument,
  playlistDirectoryDocument,
} from './inclusion.js';

const publicChannel = {
  idText: 'ch1',
  title: 'Show',
  hasAbout: true,
  publicVisible: true,
  mediumId: 2,
  popularity: 4,
};

describe('directory filter inclusion', () => {
  it('indexes a public channel and falls back to popularity 0', () => {
    expect(channelDirectoryDocument(publicChannel)).toEqual({
      id: 'ch1',
      values: { text: 'Show', popularity: 4, mediumId: 2 },
    });
    expect(channelDirectoryDocument({ ...publicChannel, popularity: undefined })).toEqual({
      id: 'ch1',
      values: { text: 'Show', popularity: 0, mediumId: 2 },
    });
    expect(
      channelDirectoryDocument({ ...publicChannel, popularity: '15' })?.values.popularity
    ).toBe(15);
    expect(
      channelDirectoryDocument({ ...publicChannel, popularity: '15a' })?.values.popularity
    ).toBe(0);
    expect(
      channelDirectoryDocument({ ...publicChannel, popularity: '9'.repeat(20) })?.values.popularity
    ).toBe(0);
  });

  it('drops a channel with a blank title, no about row, a hidden feed, or no medium', () => {
    expect(channelDirectoryDocument({ ...publicChannel, title: '' })).toBeNull();
    expect(channelDirectoryDocument({ ...publicChannel, title: '   ' })).toBeNull();
    expect(channelDirectoryDocument({ ...publicChannel, title: '\t\n' })).toBeNull();
    expect(channelDirectoryDocument({ ...publicChannel, hasAbout: false })).toBeNull();
    expect(channelDirectoryDocument({ ...publicChannel, publicVisible: false })).toBeNull();
    expect(channelDirectoryDocument({ ...publicChannel, mediumId: null })).toBeNull();
  });

  it('stores the first 10000 characters of a trimmed title', () => {
    const document = channelDirectoryDocument({
      ...publicChannel,
      title: `  ${'a'.repeat(10001)}  `,
    });
    expect(document?.values.text).toBe('a'.repeat(10000));
  });

  it('indexes an active item and sets live only when a live item row is present', () => {
    const item = {
      idText: 'it1',
      title: 'Episode',
      flagStatusId: ItemFlagStatusStatusEnum.Active,
      hasAbout: true,
      publicVisible: true,
      mediumId: 2,
      hasLiveItem: false,
      popularity: null,
    };
    expect(itemDirectoryDocument(item)).toEqual({
      id: 'it1',
      values: { text: 'Episode', popularity: 0, mediumId: 2, live: false },
    });
    expect(itemDirectoryDocument({ ...item, hasLiveItem: true })?.values.live).toBe(true);
    expect(
      itemDirectoryDocument({ ...item, flagStatusId: ItemFlagStatusStatusEnum.PendingArchive })
    ).toBeNull();
    expect(itemDirectoryDocument({ ...item, hasAbout: false })).toBeNull();
    expect(itemDirectoryDocument({ ...item, publicVisible: false })).toBeNull();
    expect(itemDirectoryDocument({ ...item, title: ' ' })).toBeNull();
  });

  it('indexes a public clip on a visible item and drops the rest', () => {
    const clip = {
      idText: 'cl1',
      title: 'Clip',
      sharableStatusId: SharableStatusEnum.Public,
      hasItem: true,
      publicVisible: true,
      mediumId: 4,
      popularity: 3,
    };
    expect(clipDirectoryDocument(clip)).toEqual({
      id: 'cl1',
      values: { text: 'Clip', popularity: 3, mediumId: 4 },
    });
    expect(
      clipDirectoryDocument({ ...clip, sharableStatusId: SharableStatusEnum.Unlisted })
    ).toBeNull();
    expect(
      clipDirectoryDocument({ ...clip, sharableStatusId: SharableStatusEnum.Private })
    ).toBeNull();
    expect(clipDirectoryDocument({ ...clip, hasItem: false })).toBeNull();
    expect(clipDirectoryDocument({ ...clip, publicVisible: false })).toBeNull();
    expect(clipDirectoryDocument({ ...clip, title: '' })).toBeNull();
  });

  it('indexes a public playlist and omits mediumId when the column is null', () => {
    const playlist = {
      idText: 'pl1',
      title: 'List',
      sharableStatusId: SharableStatusEnum.Public,
      mediumId: 3,
      popularity: 1,
    };
    expect(playlistDirectoryDocument(playlist)).toEqual({
      id: 'pl1',
      values: { text: 'List', popularity: 1, mediumId: 3 },
    });
    const withoutMedium = playlistDirectoryDocument({ ...playlist, mediumId: null });
    expect(withoutMedium).toEqual({
      id: 'pl1',
      values: { text: 'List', popularity: 1 },
    });
    expect(withoutMedium?.values).not.toHaveProperty('mediumId');
    expect(
      playlistDirectoryDocument({ ...playlist, sharableStatusId: SharableStatusEnum.Unlisted })
    ).toBeNull();
    expect(
      playlistDirectoryDocument({ ...playlist, sharableStatusId: SharableStatusEnum.Private })
    ).toBeNull();
    expect(playlistDirectoryDocument({ ...playlist, title: '   ' })).toBeNull();
    expect(playlistDirectoryDocument({ ...playlist, mediumId: 'nope' })).toBeNull();
  });

  it('indexes a public account only when the display name is present', () => {
    const account = {
      idText: 'ac1',
      sharableStatusId: SharableStatusEnum.Public,
      displayName: 'Ada',
      popularity: 8,
    };
    expect(accountDirectoryDocument(account)).toEqual({
      id: 'ac1',
      values: { text: 'Ada', popularity: 8 },
    });
    expect(accountDirectoryDocument({ ...account, displayName: null })).toBeNull();
    expect(accountDirectoryDocument({ ...account, displayName: '  ' })).toBeNull();
    expect(
      accountDirectoryDocument({ ...account, sharableStatusId: SharableStatusEnum.Unlisted })
    ).toBeNull();
  });

  it('indexes a person with a display name and a public credit count', () => {
    const person = {
      idText: 'pe1',
      displayName: 'Ada',
      itemAppearanceCount: 2,
      channelCastCount: 0,
      popularity: 6,
    };
    expect(personDirectoryDocument(person)).toEqual({
      id: 'pe1',
      values: { text: 'Ada', popularity: 6 },
    });
    expect(
      personDirectoryDocument({ ...person, itemAppearanceCount: 0, channelCastCount: 0 })
    ).toBeNull();
    expect(personDirectoryDocument({ ...person, displayName: ' ' })).toBeNull();
    expect(personDirectoryDocument({ ...person, itemAppearanceCount: '3' })?.values.text).toBe(
      'Ada'
    );
    expect(
      personDirectoryDocument({ ...person, channelCastCount: 1, itemAppearanceCount: 0 })
    ).not.toBeNull();
  });
});

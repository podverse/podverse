import { describe, expect, it } from 'vitest';

import type { Episode, FeedObject } from '../../types/partytime.js';
import {
  compatChannelImageDtos,
  compatChannelLicenseDto,
  compatChannelLocationDto,
  compatChannelPersonDtos,
  compatChannelTxtDtos,
} from './channel.js';
import {
  compatItemImageDtos,
  compatItemLicenseDto,
  compatItemLocationDto,
  compatItemPersonDtos,
  compatItemTxtDtos,
} from './item.js';

type Surface = 'channel' | 'item';

function feed(overrides: Partial<FeedObject> = {}): FeedObject {
  return {
    title: 'Album',
    explicit: false,
    link: 'https://example.com',
    items: [],
    ...overrides,
  };
}

function episode(overrides: Partial<Episode> = {}): Episode {
  return {
    guid: 'ep-1',
    enclosure: { url: 'https://cdn.example.com/ep.mp3', type: 'audio/mpeg', length: 1 },
    duration: 1,
    explicit: false,
    ...overrides,
  };
}

function licenseDto(surface: Surface, license: FeedObject['license']) {
  if (surface === 'channel') {
    return compatChannelLicenseDto(feed({ license }));
  }
  return compatItemLicenseDto(episode({ license }));
}

function locationDto(surface: Surface, podcastLocation: FeedObject['podcastLocation']) {
  if (surface === 'channel') {
    return compatChannelLocationDto(feed({ podcastLocation }));
  }
  return compatItemLocationDto(episode({ podcastLocation }));
}

function personDtos(surface: Surface, podcastPeople: FeedObject['podcastPeople']) {
  if (surface === 'channel') {
    return compatChannelPersonDtos(feed({ podcastPeople }));
  }
  return compatItemPersonDtos(episode({ podcastPeople }));
}

function txtDtos(surface: Surface, podcastTxt: FeedObject['podcastTxt']) {
  if (surface === 'channel') {
    return compatChannelTxtDtos(feed({ podcastTxt }));
  }
  return compatItemTxtDtos(episode({ podcastTxt }));
}

function imageDtos(surface: Surface, overrides: Pick<FeedObject, 'itunesImage' | 'podcastImages'>) {
  if (surface === 'channel') {
    return compatChannelImageDtos(feed(overrides));
  }
  return compatItemImageDtos(episode(overrides));
}

describe.each(['channel', 'item'] as const)('compat %s license dto', (surface) => {
  it('returns null when the license is missing', () => {
    expect(licenseDto(surface, undefined)).toBeNull();
  });

  it('returns a null url when only the identifier is set', () => {
    expect(licenseDto(surface, { identifier: 'CC' })).toEqual({ identifier: 'CC', url: null });
  });

  it('returns a null url when the license url is not http', () => {
    expect(licenseDto(surface, { identifier: 'CC', url: 'not-a-url' })).toEqual({
      identifier: 'CC',
      url: null,
    });
  });

  it('keeps an http license url', () => {
    expect(licenseDto(surface, { identifier: 'CC', url: 'https://example.com/license' })).toEqual({
      identifier: 'CC',
      url: 'https://example.com/license',
    });
  });

  it('returns null when the identifier is empty', () => {
    expect(licenseDto(surface, { identifier: '' })).toBeNull();
  });

  it('slices the identifier to 255 characters', () => {
    expect(licenseDto(surface, { identifier: 'a'.repeat(256) })).toEqual({
      identifier: 'a'.repeat(255),
      url: null,
    });
  });
});

describe.each(['channel', 'item'] as const)('compat %s location dto', (surface) => {
  it('returns null when the location is missing', () => {
    expect(locationDto(surface, undefined)).toBeNull();
  });

  it('returns null when the location has only a name', () => {
    expect(locationDto(surface, { name: 'Studio' })).toBeNull();
  });

  it('maps geo and leaves osm and name null', () => {
    expect(locationDto(surface, { geo: '1,2' })).toEqual({ geo: '1,2', osm: null, name: null });
  });

  it('maps geo, osm, and name', () => {
    expect(locationDto(surface, { geo: '1,2', osm: 'way/1', name: 'Studio' })).toEqual({
      geo: '1,2',
      osm: 'way/1',
      name: 'Studio',
    });
  });

  it('slices geo to 255 characters', () => {
    expect(locationDto(surface, { geo: 'a'.repeat(256) })).toEqual({
      geo: 'a'.repeat(255),
      osm: null,
      name: null,
    });
  });
});

describe.each(['channel', 'item'] as const)('compat %s person dtos', (surface) => {
  it('returns an empty list when podcast people are missing', () => {
    expect(personDtos(surface, undefined)).toEqual([]);
  });

  it('skips a person with no name', () => {
    expect(personDtos(surface, [{ role: 'Host' }])).toEqual([]);
  });

  it('lowercases role and group and drops a non-http href', () => {
    expect(
      personDtos(surface, [
        {
          name: 'Ada',
          role: 'Host',
          group: 'Crew',
          img: 'https://example.com/a.jpg',
          href: 'not-a-url',
        },
      ])
    ).toEqual([
      {
        name: 'Ada',
        role: 'host',
        person_group: 'crew',
        img: 'https://example.com/a.jpg',
        href: null,
      },
    ]);
  });

  it('defaults person group to cast when group is missing', () => {
    expect(personDtos(surface, [{ name: 'Bea' }])).toEqual([
      {
        name: 'Bea',
        role: null,
        person_group: 'cast',
        img: null,
        href: null,
      },
    ]);
  });

  it('slices the name to 255 characters', () => {
    expect(personDtos(surface, [{ name: 'a'.repeat(256) }])).toEqual([
      {
        name: 'a'.repeat(255),
        role: null,
        person_group: 'cast',
        img: null,
        href: null,
      },
    ]);
  });
});

describe.each(['channel', 'item'] as const)('compat %s txt dtos', (surface) => {
  it('returns an empty list when podcast txt is missing', () => {
    expect(txtDtos(surface, undefined)).toEqual([]);
  });

  it('maps a value and leaves purpose null', () => {
    expect(txtDtos(surface, [{ value: 'hello' }])).toEqual([{ purpose: null, value: 'hello' }]);
  });

  it('slices the value to 2500 characters', () => {
    expect(txtDtos(surface, [{ value: 'a'.repeat(2501) }])).toEqual([
      { purpose: null, value: 'a'.repeat(2500) },
    ]);
  });

  it('slices the purpose to 255 characters', () => {
    expect(txtDtos(surface, [{ purpose: 'a'.repeat(256), value: 'hello' }])).toEqual([
      { purpose: 'a'.repeat(255), value: 'hello' },
    ]);
  });
});

describe.each(['channel', 'item'] as const)('compat %s image dtos', (surface) => {
  it('puts the itunes image first and then a podcast image with a width', () => {
    expect(
      imageDtos(surface, {
        itunesImage: 'https://cdn.example.com/show.jpg',
        podcastImages: [{ parsed: { url: 'https://cdn.example.com/wide.jpg', width: 1400 } }],
      })
    ).toEqual([
      { url: 'https://cdn.example.com/show.jpg', image_width_size: null },
      { url: 'https://cdn.example.com/wide.jpg', image_width_size: 1400 },
    ]);
  });

  it('omits a podcast image that has a url and no width', () => {
    expect(
      imageDtos(surface, {
        podcastImages: [{ parsed: { url: 'https://cdn.example.com/wide.jpg' } }],
      })
    ).toEqual([]);
  });

  it('keeps a non-http podcast image url and a width of 0', () => {
    expect(
      imageDtos(surface, {
        podcastImages: [{ parsed: { url: 'not-a-url', width: 0 } }],
      })
    ).toEqual([{ url: 'not-a-url', image_width_size: 0 }]);
  });

  it('slices a podcast image url to 2083 characters', () => {
    expect(
      imageDtos(surface, {
        podcastImages: [{ parsed: { url: 'a'.repeat(2084), width: 10 } }],
      })
    ).toEqual([{ url: 'a'.repeat(2083), image_width_size: 10 }]);
  });
});

describe('primary image branch', () => {
  it('uses the channel image url when itunes image is missing', () => {
    expect(
      compatChannelImageDtos(feed({ image: { url: 'https://cdn.example.com/show.jpg' } }))
    ).toEqual([{ url: 'https://cdn.example.com/show.jpg', image_width_size: null }]);
  });

  it('uses the item image string when itunes image is missing', () => {
    expect(compatItemImageDtos(episode({ image: 'https://cdn.example.com/ep.jpg' }))).toEqual([
      { url: 'https://cdn.example.com/ep.jpg', image_width_size: null },
    ]);
  });

  it('returns an empty list when the item itunes image is not http', () => {
    expect(compatItemImageDtos(episode({ itunesImage: 'not-a-url' }))).toEqual([]);
  });
});

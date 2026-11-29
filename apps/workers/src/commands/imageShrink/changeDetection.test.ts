import { describe, expect, it } from 'vitest';

import {
  buildShrinkImageKey,
  bytesMatchStoredChecksum,
  imageShrinkMustDownloadOrigin,
  isResizedUrlInOtherFormat,
  trustHeadUnchanged,
} from './changeDetection.js';

describe('trustHeadUnchanged', () => {
  it('trusts matching etag when both sides have etag', () => {
    expect(
      trustHeadUnchanged(
        { etag: '"abc"', lastModified: 'Mon, 01 Jan 2024 00:00:00 GMT' },
        { etag: '"abc"', lastModified: 'Tue, 02 Jan 2024 00:00:00 GMT', contentLength: 100 }
      )
    ).toBe(true);
  });

  it('does not trust content-length when etag differs', () => {
    expect(
      trustHeadUnchanged(
        { etag: '"old"', lastModified: null, contentLength: 500 },
        { etag: '"new"', lastModified: null, contentLength: 500 }
      )
    ).toBe(false);
  });

  it('trusts last-modified when neither side has etag', () => {
    expect(
      trustHeadUnchanged(
        { etag: null, lastModified: 'Mon, 01 Jan 2024 00:00:00 GMT' },
        { etag: null, lastModified: 'Mon, 01 Jan 2024 00:00:00 GMT', contentLength: 10 }
      )
    ).toBe(true);
  });

  it('returns false when source is null', () => {
    expect(trustHeadUnchanged(null, { etag: '"x"', lastModified: null, contentLength: null })).toBe(
      false
    );
  });
});

describe('bytesMatchStoredChecksum', () => {
  const sha = (b: Uint8Array): string => {
    let s = '';
    for (let i = 0; i < b.length; i += 1) {
      s += String.fromCharCode(b[i] ?? 0);
    }
    return s;
  };

  it('matches when checksum equals digest of buffer', () => {
    const buf = new Uint8Array([1, 2, 3]);
    expect(bytesMatchStoredChecksum({ checksumSha256: sha(buf) }, buf, sha)).toBe(true);
  });

  it('returns false when stored checksum missing', () => {
    const buf = new Uint8Array([1]);
    expect(bytesMatchStoredChecksum(null, buf, sha)).toBe(false);
  });
});

describe('buildShrinkImageKey', () => {
  it('embeds url hash, width, checksum prefix, and the format extension', () => {
    const base = {
      entityType: 'item' as const,
      entityId: 42,
      widthPx: 400,
      contentChecksumSha256Hex: 'abcdef0123456789',
      urlHash: 'urlhash',
    };
    expect(buildShrinkImageKey({ ...base, format: 'jpeg' })).toBe(
      'images/item/42/urlhash-w400-cabcdef0123456789.jpg'
    );
    expect(buildShrinkImageKey({ ...base, format: 'webp' })).toBe(
      'images/item/42/urlhash-w400-cabcdef0123456789.webp'
    );
  });
});

describe('imageShrinkMustDownloadOrigin', () => {
  const jpgUrl = 'https://cdn.example.com/images/item/42/h-w400-cabc.jpg';

  it('downloads when no resized row exists, even when a deep recheck is not due', () => {
    expect(
      imageShrinkMustDownloadOrigin({
        deepRecheckDue: false,
        format: 'jpeg',
        resizedUrl: null,
      })
    ).toBe(true);
    expect(
      imageShrinkMustDownloadOrigin({
        deepRecheckDue: false,
        format: 'jpeg',
        resizedUrl: '   ',
      })
    ).toBe(true);
  });

  it('downloads when the resized row is a different format', () => {
    expect(
      imageShrinkMustDownloadOrigin({
        deepRecheckDue: false,
        format: 'jpeg',
        resizedUrl: 'https://cdn.example.com/images/item/42/h-w400-cabc.webp',
      })
    ).toBe(true);
  });

  it('skips the download when a matching resized row exists and a deep recheck is not due', () => {
    expect(
      imageShrinkMustDownloadOrigin({
        deepRecheckDue: false,
        format: 'jpeg',
        resizedUrl: jpgUrl,
      })
    ).toBe(false);
  });

  it('downloads on a deep recheck even when the resized row matches', () => {
    expect(
      imageShrinkMustDownloadOrigin({
        deepRecheckDue: true,
        format: 'jpeg',
        resizedUrl: jpgUrl,
      })
    ).toBe(true);
  });
});

describe('isResizedUrlInOtherFormat', () => {
  it('flags a WebP row when the configured format is JPEG, and the reverse', () => {
    const webpUrl = 'https://cdn.example.com/images/item/42/h-w400-cabc.webp';
    const jpgUrl = 'https://cdn.example.com/images/item/42/h-w400-cabc.jpg?v=1';
    expect(isResizedUrlInOtherFormat(webpUrl, 'jpeg')).toBe(true);
    expect(isResizedUrlInOtherFormat(jpgUrl, 'jpeg')).toBe(false);
    expect(isResizedUrlInOtherFormat(jpgUrl, 'webp')).toBe(true);
    expect(isResizedUrlInOtherFormat(webpUrl, 'webp')).toBe(false);
  });
});
